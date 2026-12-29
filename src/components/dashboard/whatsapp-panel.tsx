'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  QrCode,
  ShieldCheck,
  Smartphone,
  Unplug,
} from 'lucide-react';
import type { PublicTenant } from '@/lib/types';
import type { NotifyFn } from './types';

function WhatsAppIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
    </svg>
  );
}

type Feedback = { kind: 'success' | 'error' | 'info'; message: string };

interface ApiPayload {
  tenant?: PublicTenant;
  message?: string;
  error?: string;
  qrcode?: string;
  pairingCode?: string;
  status?: string;
}

export function WhatsAppPanel({
  tenant,
  onTenantChange,
  onNotify,
  onGoToTest,
}: {
  tenant: PublicTenant;
  onTenantChange: (tenant: PublicTenant) => void;
  onNotify: NotifyFn;
  onGoToTest: () => void;
}) {
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [polling, setPolling] = useState(false);

  const status = tenant.whatsapp.status;
  const connected = status === 'connected' || tenant.whatsapp.connected;

  const pollRef = useRef<number | null>(null);

  useEffect(() => {
    if (!polling) return;
    const interval = window.setInterval(async () => {
      try {
        const response = await fetch('/api/whatsapp/status');
        const payload = (await response.json().catch(() => null)) as ApiPayload | null;
        if (payload?.tenant) onTenantChange(payload.tenant);
        const nextStatus = payload?.tenant?.whatsapp?.status ?? payload?.status;
        if (nextStatus === 'connected') {
          setPolling(false);
          setQrCode(null);
          setPairingCode(null);
          setFeedback({ kind: 'success', message: 'WhatsApp connecté avec succès.' });
          onNotify('success', 'WhatsApp connecté avec succès.');
        }
      } catch {
        // Ignorer les erreurs transitoires pendant le polling.
      }
    }, 5000);
    pollRef.current = interval;
    return () => {
      window.clearInterval(interval);
      pollRef.current = null;
    };
  }, [polling, onTenantChange, onNotify]);

  useEffect(() => {
    return () => {
      if (pollRef.current) window.clearInterval(pollRef.current);
    };
  }, []);

  async function handleGenerateQr() {
    if (connecting) return;
    setConnecting(true);
    setQrCode(null);
    setPairingCode(null);
    setFeedback(null);
    try {
      const response = await fetch('/api/whatsapp/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok || !payload) {
        throw new Error(payload?.error ?? "Impossible de générer le QR Code.");
      }
      if (payload.tenant) onTenantChange(payload.tenant);
      if (payload.qrcode) {
        const raw = payload.qrcode.trim();
        setQrCode(raw.startsWith('data:image') ? raw : `data:image/png;base64,${raw}`);
        setPolling(true);
        setFeedback({ kind: 'info', message: 'Scannez le QR Code avec WhatsApp > Appareils connectés.' });
      } else {
        setFeedback({ kind: 'error', message: "Aucun QR Code renvoyé par le serveur." });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Impossible de générer le QR Code.";
      setFeedback({ kind: 'error', message });
      onNotify('error', message);
    } finally {
      setConnecting(false);
    }
  }

  async function handlePairingCode() {
    if (connecting) return;
    const cleaned = phoneNumber.replace(/\D/g, '');
    if (!cleaned) {
      setFeedback({ kind: 'error', message: 'Saisissez un numéro avec indicatif (ex: 229xxxxxxxx).' });
      return;
    }
    setConnecting(true);
    setQrCode(null);
    setPairingCode(null);
    setFeedback(null);
    try {
      const response = await fetch('/api/whatsapp/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone_number: cleaned }),
      });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok || !payload) {
        throw new Error(payload?.error ?? "Impossible d'obtenir le code de jumelage.");
      }
      if (payload.tenant) onTenantChange(payload.tenant);
      if (payload.pairingCode) {
        setPairingCode(payload.pairingCode);
        setPolling(true);
        setFeedback({
          kind: 'info',
          message: 'Saisissez ce code dans WhatsApp > Appareils connectés.',
        });
      } else {
        setFeedback({ kind: 'error', message: "Aucun code de jumelage renvoyé par le serveur." });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Impossible d'obtenir le code de jumelage.";
      setFeedback({ kind: 'error', message });
      onNotify('error', message);
    } finally {
      setConnecting(false);
    }
  }

  async function handleDisconnect() {
    if (disconnecting) return;
    setDisconnecting(true);
    setPolling(false);
    try {
      const response = await fetch('/api/whatsapp/logout', { method: 'POST' });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok || !payload?.tenant) {
        throw new Error(payload?.error ?? 'Impossible de déconnecter WhatsApp.');
      }
      onTenantChange(payload.tenant);
      setConfirmDisconnect(false);
      setQrCode(null);
      setPairingCode(null);
      setFeedback({ kind: 'info', message: payload.message ?? 'WhatsApp déconnecté.' });
      onNotify('success', 'WhatsApp déconnecté.');
    } catch (error) {
      onNotify('error', error instanceof Error ? error.message : 'Impossible de déconnecter WhatsApp.');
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
              Reliez votre numéro WhatsApp en scannant un QR Code ou en saisissant un code de jumelage.
            </p>
          </div>
        </div>

        {/* Statut */}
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
                  ) : status === 'connecting' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                      Connexion en cours
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                      Non connecté
                    </span>
                  )}
                </div>
                {connected && tenant.whatsapp.number ? (
                  <p className="mt-2 text-xs text-muted sm:text-sm">
                    Numéro connecté :{' '}
                    <span className="font-mono text-xs font-semibold text-forest">
                      {tenant.whatsapp.number}
                    </span>
                  </p>
                ) : null}
              </div>
            </div>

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

          {confirmDisconnect && connected ? (
            <div className="mt-4 flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50/80 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs leading-relaxed text-red-800">
                Confirmez-vous la déconnexion ? Les messages entrants ne recevront plus de réponse tant
                qu&apos;aucun numéro ne sera reconnecté.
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

        {/* Méthode 1 : QR Code */}
        {!connected ? (
          <div className="mt-6 rounded-2xl border border-line bg-paper/40 p-4 sm:p-5">
            <h3 className="text-sm font-bold text-forest-deep">Méthode 1 — QR Code (recommandé)</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Générez un QR Code puis scannez-le dans WhatsApp &gt; Appareils connectés.
            </p>
            <button
              type="button"
              onClick={handleGenerateQr}
              disabled={connecting}
              className="mt-4 inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#128c7e] px-5 py-3.5 text-sm font-bold text-white shadow-[0_16px_34px_-18px_rgba(18,140,126,0.95)] transition hover:-translate-y-0.5 hover:bg-[#0e7367] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {connecting ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <QrCode className="h-5 w-5" aria-hidden="true" />
              )}
              {connecting ? 'Génération…' : 'Générer mon QR Code'}
            </button>

            {qrCode ? (
              <div className="mt-5 flex flex-col items-center gap-3">
                <img
                  src={qrCode}
                  alt="QR Code WhatsApp"
                  className="h-56 w-56 rounded-2xl border border-line bg-white p-2"
                />
                {polling ? (
                  <p className="text-xs text-muted">Vérification du statut toutes les 5 secondes…</p>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Méthode 2 : numéro de téléphone */}
        {!connected ? (
          <div className="mt-4 rounded-2xl border border-line bg-paper/40 p-4 sm:p-5">
            <h3 className="text-sm font-bold text-forest-deep">Méthode 2 — Code de jumelage</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Saisissez votre numéro avec indicatif (ex: 229xxxxxxxx) pour obtenir un code à 8 chiffres.
            </p>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                type="tel"
                value={phoneNumber}
                onChange={(event) => setPhoneNumber(event.target.value)}
                placeholder="229xxxxxxxx"
                className="flex-1 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-forest outline-none transition focus:border-leaf"
              />
              <button
                type="button"
                onClick={handlePairingCode}
                disabled={connecting}
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-forest/15 bg-white px-4 py-3 text-sm font-bold text-forest transition hover:border-forest/30 hover:bg-paper disabled:opacity-60"
              >
                {connecting ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Smartphone className="h-4 w-4" aria-hidden="true" />
                )}
                Obtenir le code
              </button>
            </div>

            {pairingCode ? (
              <div className="mt-4 rounded-2xl border border-leaf/25 bg-[#f2faf4] p-4 text-center">
                <p className="text-xs font-bold uppercase tracking-wide text-leaf-dark">
                  Code de jumelage
                </p>
                <p className="mt-2 font-mono text-2xl font-bold tracking-widest text-forest-deep">
                  {pairingCode}
                </p>
                <p className="mt-2 text-xs text-muted">
                  Saisissez ce code dans WhatsApp &gt; Appareils connectés.
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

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

        <p className="mt-5 flex items-start gap-2.5 rounded-2xl bg-paper/70 px-4 py-3.5 text-xs leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leaf-dark" aria-hidden="true" />
          La connexion passe par votre serveur Evolution API. Aucun SDK Facebook n&apos;est utilisé.
        </p>
      </div>

      {/* Colonne latérale */}
      <aside className="space-y-4">
        <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-6">
          <h3 className="font-display text-base font-bold text-forest-deep">Avant de commencer</h3>
          <ul className="mt-4 space-y-3.5">
            <li className="flex items-start gap-2.5 text-xs leading-relaxed text-muted">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
              Un téléphone avec WhatsApp installé.
            </li>
            <li className="flex items-start gap-2.5 text-xs leading-relaxed text-muted">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
              Le serveur Evolution API configuré côté serveur (EVOLUTION_API_URL, EVOLUTION_API_KEY).
            </li>
            <li className="flex items-start gap-2.5 text-xs leading-relaxed text-muted">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
              Pour le code de jumelage, un numéro avec indicatif pays.
            </li>
          </ul>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-6">
          <button
            type="button"
            onClick={onGoToTest}
            className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-forest/15 bg-paper/60 px-4 py-3 text-xs font-bold text-forest transition hover:border-forest/30 hover:bg-paper"
          >
            Passer en mode test
          </button>
        </div>
      </aside>
    </div>
  );
}
