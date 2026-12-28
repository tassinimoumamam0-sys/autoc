'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FlaskConical,
  Info,
  Loader2,
  QrCode,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import { loadFacebookSdk } from '@/lib/facebook-sdk';
import type { PublicTenant } from '@/lib/types';
import type { NotifyFn } from './types';

function WhatsAppIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

const STEPS = [
  {
    title: 'Lancez la connexion',
    text: 'Cliquez sur « Connecter mon WhatsApp » et laissez-vous guider par Meta.',
  },
  {
    title: 'Choisissez votre numéro',
    text: 'Sélectionnez votre compte Business puis le numéro WhatsApp Business à relier.',
  },
  {
    title: 'Autorisez autocm',
    text: 'Validez les permissions : votre agent est opérationnel dans quelques secondes.',
  },
];

const PREREQUISITES = [
  'Un compte WhatsApp Business (Meta Business Suite).',
  'Un numéro dédié à votre entreprise, non utilisé sur l’application WhatsApp classique.',
  'Le téléphone associé au numéro à portée de main pour recevoir le code de vérification.',
];

type Feedback = { kind: 'success' | 'error' | 'info'; message: string };

interface ApiPayload {
  tenant?: PublicTenant;
  message?: string;
  error?: string;
}

export function WhatsAppPanel({
  tenant,
  metaAppId,
  metaConfigId,
  onTenantChange,
  onNotify,
  onGoToTest,
}: {
  tenant: PublicTenant;
  metaAppId: string;
  metaConfigId: string;
  onTenantChange: (tenant: PublicTenant) => void;
  onNotify: NotifyFn;
  onGoToTest: () => void;
}) {
  const [sdkReady, setSdkReady] = useState(false);
  const [sdkError, setSdkError] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const codeRef = useRef<string | null>(null);
  const sessionRef = useRef<{ phoneNumberId?: string; wabaId?: string } | null>(null);
  const exchangeStartedRef = useRef(false);
  const fallbackTimerRef = useRef<number | null>(null);

  const metaConfigured = Boolean(metaAppId && metaConfigId);
  const { connected, phone_number_id_masked: maskedPhone, waba_id_masked: maskedWaba } = tenant.whatsapp;

  const resetFlow = useCallback(() => {
    codeRef.current = null;
    sessionRef.current = null;
    exchangeStartedRef.current = false;
    if (fallbackTimerRef.current) {
      window.clearTimeout(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
  }, []);

  const finalizeExchange = useCallback(
    async (code: string, info: { phoneNumberId?: string; wabaId?: string }) => {
      if (exchangeStartedRef.current) return;
      exchangeStartedRef.current = true;
      if (fallbackTimerRef.current) {
        window.clearTimeout(fallbackTimerRef.current);
        fallbackTimerRef.current = null;
      }

      setConnecting(true);
      setFeedback(null);

      try {
        const response = await fetch('/api/meta/exchange-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            phone_number_id: info.phoneNumberId ?? '',
            waba_id: info.wabaId ?? '',
          }),
        });
        const payload = (await response.json().catch(() => null)) as ApiPayload | null;

        if (!response.ok || !payload?.tenant) {
          throw new Error(payload?.error ?? 'Impossible de finaliser la connexion WhatsApp.');
        }

        onTenantChange(payload.tenant);
        setFeedback({
          kind: 'success',
          message: payload.message ?? 'WhatsApp connecté avec succès.',
        });
        onNotify('success', 'WhatsApp connecté avec succès.');
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Erreur inattendue lors de la connexion WhatsApp.';
        setFeedback({ kind: 'error', message });
        onNotify('error', message);
      } finally {
        setConnecting(false);
        resetFlow();
      }
    },
    [onNotify, onTenantChange, resetFlow],
  );

  const tryFinalize = useCallback(() => {
    const code = codeRef.current;
    const info = sessionRef.current;
    if (!code || !info || exchangeStartedRef.current) return;
    if (!info.phoneNumberId && !info.wabaId) return;
    void finalizeExchange(code, info);
  }, [finalizeExchange]);

  // Précharge le SDK dès l'ouverture de l'onglet pour que FB.login reste dans le geste utilisateur.
  useEffect(() => {
    if (!metaConfigured) return;
    let cancelled = false;
    setSdkError(null);
    setSdkReady(false);

    loadFacebookSdk(metaAppId)
      .then(() => {
        if (!cancelled) setSdkReady(true);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setSdkError(
            error instanceof Error ? error.message : 'Impossible de charger le SDK Facebook.',
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [metaAppId, metaConfigured]);

  // Écoute les messages de session renvoyés par Embedded Signup (phone_number_id, waba_id).
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      if (
        typeof event.origin !== 'string' ||
        !/^https:\/\/([a-z0-9-]+\.)*facebook\.com$/i.test(event.origin)
      ) {
        return;
      }

      let data: unknown = event.data;
      if (typeof data === 'string') {
        try {
          data = JSON.parse(data);
        } catch {
          return;
        }
      }
      if (!data || typeof data !== 'object') return;

      const payload = data as {
        type?: unknown;
        event?: unknown;
        data?: { phone_number_id?: unknown; waba_id?: unknown };
      };

      if (payload.type !== 'WA_EMBEDDED_SIGNUP' || typeof payload.event !== 'string') return;

      if (payload.event.startsWith('FINISH')) {
        const rawPhone = payload.data?.phone_number_id;
        const rawWaba = payload.data?.waba_id;
        sessionRef.current = {
          phoneNumberId:
            typeof rawPhone === 'string' && rawPhone.trim() ? rawPhone.trim() : undefined,
          wabaId: typeof rawWaba === 'string' && rawWaba.trim() ? rawWaba.trim() : undefined,
        };
        tryFinalize();
        return;
      }

      if (payload.event === 'CANCEL') {
        resetFlow();
        setConnecting(false);
        setFeedback({
          kind: 'info',
          message: 'Connexion annulée. Vous pouvez réessayer quand vous le souhaitez.',
        });
        return;
      }

      if (payload.event === 'ERROR') {
        resetFlow();
        setConnecting(false);
        setFeedback({
          kind: 'error',
          message: 'Meta a signalé une erreur pendant la connexion. Réessayez dans quelques instants.',
        });
      }
    }

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [resetFlow, tryFinalize]);

  useEffect(() => {
    return () => resetFlow();
  }, [resetFlow]);

  async function handleConnect() {
    if (connecting) return;

    if (!metaConfigured) {
      setFeedback({
        kind: 'error',
        message:
          'Configuration Meta incomplète : META_APP_ID et META_CONFIG_ID doivent être définis côté serveur.',
      });
      return;
    }

    resetFlow();
    setFeedback(null);
    setConnecting(true);

    try {
      const sdk = await loadFacebookSdk(metaAppId);
      setSdkReady(true);
      setSdkError(null);

      sdk.login(
        (response) => {
          const code = response.authResponse?.code;

          if (typeof code !== 'string' || !code) {
            if (!exchangeStartedRef.current) {
              resetFlow();
              setConnecting(false);
              setFeedback({
                kind: 'info',
                message: 'Connexion Meta interrompue ou non autorisée. Relancez l’opération.',
              });
            }
            return;
          }

          codeRef.current = code;

          if (sessionRef.current) {
            tryFinalize();
            return;
          }

          // Le code est arrivé avant l'événement de session : on lui laisse quelques secondes.
          if (fallbackTimerRef.current) window.clearTimeout(fallbackTimerRef.current);
          fallbackTimerRef.current = window.setTimeout(() => {
            fallbackTimerRef.current = null;
            if (exchangeStartedRef.current) return;
            if (sessionRef.current) {
              tryFinalize();
              return;
            }
            resetFlow();
            setConnecting(false);
            setFeedback({
              kind: 'error',
              message:
                'Meta n’a pas renvoyé les informations de votre numéro WhatsApp. Relancez la connexion et allez jusqu’au bout des étapes.',
            });
          }, 6000);
        },
        {
          config_id: metaConfigId,
          response_type: 'code',
          override_default_response_type: true,
          extras: { setup: {}, featureType: '', sessionInfoVersion: '3' },
        },
      );
    } catch (error) {
      resetFlow();
      setConnecting(false);
      const message =
        error instanceof Error ? error.message : 'Impossible de lancer la connexion WhatsApp.';
      setSdkError(message);
      setFeedback({ kind: 'error', message });
    }
  }

  async function handleDisconnect() {
    if (disconnecting) return;
    setDisconnecting(true);
    try {
      const response = await fetch('/api/whatsapp/connection', { method: 'DELETE' });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok || !payload?.tenant) {
        throw new Error(payload?.error ?? 'Impossible de déconnecter WhatsApp.');
      }
      onTenantChange(payload.tenant);
      setConfirmDisconnect(false);
      setFeedback({ kind: 'info', message: payload.message ?? 'WhatsApp déconnecté.' });
      onNotify('success', 'WhatsApp déconnecté.');
    } catch (error) {
      onNotify(
        'error',
        error instanceof Error ? error.message : 'Impossible de déconnecter WhatsApp.',
      );
    } finally {
      setDisconnecting(false);
    }
  }

  const feedbackStyles =
    feedback?.kind === 'error'
      ? 'border-red-200 bg-red-50 text-red-700'
      : feedback?.kind === 'success'
        ? 'border-leaf/25 bg-[#f2faf4] text-forest-deep'
        : 'border-line bg-paper/70 text-forest-deep';

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-7">
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-leaf/10 text-leaf-dark">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-forest-deep sm:text-2xl">
              Connexion WhatsApp
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Reliez votre numéro WhatsApp Business officiel en quelques clics grâce à Meta Embedded
              Signup.
            </p>
          </div>
        </div>

        {/* Statut de la connexion */}
        <div
          className={`mt-6 rounded-2xl border p-4 sm:p-5 ${
            connected ? 'border-leaf/25 bg-[#f3faf4]' : 'border-line bg-paper/60'
          }`}
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <span
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                  connected ? 'bg-wa-dark text-white' : 'bg-white text-muted'
                }`}
              >
                <WhatsAppIcon className="h-5.5 w-5.5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-forest-deep">Statut de la connexion</p>
                  {connected ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-leaf/25 bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-leaf-dark">
                      <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                      Connecté
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                      Non connecté
                    </span>
                  )}
                </div>
                {connected ? (
                  <div className="mt-2 space-y-1 text-xs text-muted sm:text-sm">
                    <p>
                      Identifiant du numéro :{' '}
                      <span className="font-mono text-xs font-semibold text-forest">
                        {maskedPhone ?? '••••'}
                      </span>
                    </p>
                    {maskedWaba ? (
                      <p>
                        WABA :{' '}
                        <span className="font-mono text-xs font-semibold text-forest">{maskedWaba}</span>
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-muted sm:text-sm">
                    Aucun numéro WhatsApp Business n’est encore relié à votre espace.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row xl:items-center">
              <button
                type="button"
                onClick={handleConnect}
                disabled={connecting}
                className="inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#128c7e] px-5 py-3.5 text-sm font-bold text-white shadow-[0_16px_34px_-18px_rgba(18,140,126,0.95)] transition hover:-translate-y-0.5 hover:bg-[#0e7367] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {connecting ? (
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                ) : (
                  <WhatsAppIcon className="h-5 w-5" />
                )}
                {connecting ? 'Connexion en cours…' : 'Connecter mon WhatsApp'}
              </button>

              {connected ? (
                <button
                  type="button"
                  onClick={() => setConfirmDisconnect((value) => !value)}
                  disabled={disconnecting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-white px-4 py-3 text-xs font-bold text-forest transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                >
                  <Unplug className="h-4 w-4" aria-hidden="true" />
                  Déconnecter
                </button>
              ) : null}
            </div>
          </div>

          {confirmDisconnect && connected ? (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-red-800">
                Confirmez-vous la déconnexion ? Les messages entrants ne recevront plus de réponse tant
                qu’aucun numéro ne sera reconnecté.
              </p>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDisconnect(false)}
                  disabled={disconnecting}
                  className="rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-bold text-forest transition hover:bg-paper disabled:opacity-60"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={disconnecting}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
                >
                  {disconnecting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Déconnecter
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Messages de retour */}
        {feedback ? (
          <div
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`mt-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3.5 text-sm ${feedbackStyles}`}
          >
            {feedback.kind === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-leaf" aria-hidden="true" />
            ) : feedback.kind === 'error' ? (
              <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            ) : (
              <Info className="mt-0.5 h-4.5 w-4.5 shrink-0 text-leaf-dark" aria-hidden="true" />
            )}
            <p className="leading-relaxed">{feedback.message}</p>
          </div>
        ) : null}

        {!metaConfigured ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-800">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">
              La connexion Meta n’est pas configurée sur le serveur : renseignez{' '}
              <code className="rounded bg-white/70 px-1 py-0.5 text-xs">META_APP_ID</code> et{' '}
              <code className="rounded bg-white/70 px-1 py-0.5 text-xs">META_CONFIG_ID</code>.
            </p>
          </div>
        ) : null}

        {sdkError && feedback?.kind !== 'error' ? (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-sm text-amber-800">
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">{sdkError}</p>
          </div>
        ) : null}

        {metaConfigured && sdkReady && !sdkError ? (
          <p className="mt-3 text-[11px] font-medium text-muted">
            SDK Meta Embedded Signup chargé et prêt.
          </p>
        ) : null}

        {/* Étapes */}
        <div className="mt-7">
          <h3 className="text-sm font-bold text-forest-deep">Comment ça marche ?</h3>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {STEPS.map((step, index) => (
              <div key={step.title} className="rounded-2xl border border-line bg-paper/50 p-4">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-forest font-display text-xs font-bold text-lime">
                  {index + 1}
                </span>
                <p className="mt-3 text-sm font-bold text-forest-deep">{step.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{step.text}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="mt-5 flex items-start gap-2.5 rounded-2xl bg-paper/70 px-4 py-3.5 text-xs leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leaf-dark" aria-hidden="true" />
          Vos identifiants Meta ne transitent jamais par notre formulaire. Le jeton d’accès renvoyé par
          Meta est chiffré (AES-256-GCM) et stocké uniquement côté serveur.
        </p>
      </div>

      {/* Colonne latérale */}
      <aside className="space-y-4">
        <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-6">
          <h3 className="font-display text-base font-bold text-forest-deep">Avant de commencer</h3>
          <ul className="mt-4 space-y-3.5">
            {PREREQUISITES.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-xs leading-relaxed text-muted">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-6">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <FlaskConical className="h-4.5 w-4.5" aria-hidden="true" />
          </span>
          <h3 className="mt-4 font-display text-base font-bold text-forest-deep">
            En attendant la validation Meta ?
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Validez votre agent dès maintenant avec un numéro et un jeton de test Cloud API, sans attendre
            la validation publique de Meta.
          </p>
          <button
            type="button"
            onClick={onGoToTest}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-forest/15 bg-paper/60 px-4 py-3 text-xs font-bold text-forest transition hover:border-forest/30 hover:bg-paper"
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Passer en mode test
          </button>
        </div>
      </aside>
    </div>
  );
}
