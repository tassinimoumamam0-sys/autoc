'use client';

import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Info,
  KeyRound,
  Loader2,
  Save,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import type { PublicTenant } from '@/lib/types';
import type { NotifyFn } from './types';

interface ApiPayload {
  tenant?: PublicTenant;
  message?: string;
  error?: string;
}

const WHEN_TO_USE = [
  'Tester votre agent avec un numéro de test fourni par Meta (WhatsApp Cloud API).',
  'Valider votre prompt et vos réponses avant la mise en production.',
  'Basculer ensuite vers la Connexion WhatsApp officielle pour vos clients réels.',
];

export function TestModePanel({
  tenant,
  onTenantChange,
  onNotify,
}: {
  tenant: PublicTenant;
  onTenantChange: (tenant: PublicTenant) => void;
  onNotify: NotifyFn;
}) {
  const [phoneNumberId, setPhoneNumberId] = useState(tenant.whatsapp.phone_number_id ?? '');
  const [accessToken, setAccessToken] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [tokenError, setTokenError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setFeedback(null);
    setPhoneError(null);
    setTokenError(null);

    const cleanPhoneId = phoneNumberId.trim();
    const cleanToken = accessToken.trim();

    let hasError = false;
    if (!cleanPhoneId) {
      setPhoneError('Le phone_number_id est requis.');
      hasError = true;
    } else if (!/^[A-Za-z0-9_-]{3,128}$/.test(cleanPhoneId)) {
      setPhoneError('Utilisez uniquement des lettres, chiffres, tirets ou underscores (3 caractères minimum).');
      hasError = true;
    }

    if (!cleanToken) {
      setTokenError('Le jeton d’accès WhatsApp est requis.');
      hasError = true;
    } else if (/\s/.test(cleanToken)) {
      setTokenError('Le jeton d’accès ne doit pas contenir d’espaces.');
      hasError = true;
    }

    if (hasError) return;

    setSaving(true);
    try {
      const response = await fetch('/api/whatsapp/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone_number_id: cleanPhoneId,
          access_token: cleanToken,
        }),
      });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;

      if (!response.ok || !payload?.tenant) {
        throw new Error(payload?.error ?? 'Impossible d’enregistrer la connexion de test.');
      }

      onTenantChange(payload.tenant);
      setPhoneNumberId(payload.tenant.whatsapp.phone_number_id ?? '');
      setAccessToken('');
      setShowToken(false);
      setFeedback({
        kind: 'success',
        message:
          payload.message ??
          'Connexion de test enregistrée. Votre agent est prêt à recevoir des messages.',
      });
      onNotify('success', 'Connexion de test enregistrée.');
    } catch (error) {
      setFeedback({
        kind: 'error',
        message:
          error instanceof Error ? error.message : 'Impossible d’enregistrer la connexion de test.',
      });
    } finally {
      setSaving(false);
    }
  }

  const { connected, phone_number_id_masked: maskedPhone } = tenant.whatsapp;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-7"
      >
        <div className="flex items-start gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <FlaskConical className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-forest-deep sm:text-2xl">
              Mode Test (Manuel)
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              Renseignez manuellement les identifiants d’un numéro de test WhatsApp Cloud API pour
              valider votre bot sans attendre la validation publique de Meta.
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3.5 text-xs leading-relaxed text-amber-800 sm:text-sm">
          <Info className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-bold">Mode test uniquement</p>
            <p className="mt-0.5">
              Cette connexion remplace votre connexion active. Pour la production, privilégiez
              l’onglet « Connexion WhatsApp ».
            </p>
          </div>
        </div>

        {connected ? (
          <div className="mt-5 flex flex-wrap items-center gap-2.5 rounded-2xl border border-line bg-paper/60 px-4 py-3 text-xs text-muted sm:text-sm">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-leaf/25 bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-leaf-dark">
              <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
              Connecté
            </span>
            <span>
              Numéro actuel :{' '}
              <span className="font-mono text-xs font-semibold text-forest">{maskedPhone ?? '••••'}</span>
            </span>
          </div>
        ) : null}

        {feedback ? (
          <div
            role={feedback.kind === 'error' ? 'alert' : 'status'}
            className={`mt-5 flex items-start gap-2.5 rounded-2xl border px-4 py-3.5 text-sm ${
              feedback.kind === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-leaf/25 bg-[#f2faf4] text-forest-deep'
            }`}
          >
            {feedback.kind === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-leaf" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            )}
            <p className="leading-relaxed">{feedback.message}</p>
          </div>
        ) : null}

        <div className="mt-6">
          <label htmlFor="test-phone-number-id" className="mb-2 block text-sm font-bold text-forest-deep">
            whatsapp_phone_number_id
          </label>
          <div className="relative">
            <Smartphone
              className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="test-phone-number-id"
              name="phone_number_id"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={phoneNumberId}
              onChange={(event) => {
                setPhoneNumberId(event.target.value);
                if (phoneError) setPhoneError(null);
              }}
              placeholder="Ex. 123456789012345"
              aria-invalid={phoneError ? true : undefined}
              aria-describedby={phoneError ? 'test-phone-error' : 'test-phone-hint'}
              className={`w-full rounded-2xl border bg-paper/50 py-3.5 pl-11 pr-4 font-mono text-sm text-ink placeholder:font-sans placeholder:text-muted/60 transition focus:bg-white focus:outline-none focus:ring-4 ${
                phoneError
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                  : 'border-line focus:border-leaf focus:ring-leaf/10'
              }`}
            />
          </div>
          {phoneError ? (
            <p id="test-phone-error" className="mt-1.5 text-xs font-medium text-red-600">
              {phoneError}
            </p>
          ) : (
            <p id="test-phone-hint" className="mt-1.5 text-xs leading-relaxed text-muted">
              Disponible dans la console Meta for Developers, section WhatsApp &gt; API Setup, à côté de
              votre numéro de test.
            </p>
          )}
        </div>

        <div className="mt-6">
          <label htmlFor="test-access-token" className="mb-2 block text-sm font-bold text-forest-deep">
            whatsapp_access_token
          </label>
          <div className="relative">
            <KeyRound
              className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted"
              aria-hidden="true"
            />
            <input
              id="test-access-token"
              name="access_token"
              type={showToken ? 'text' : 'password'}
              autoComplete="off"
              spellCheck={false}
              value={accessToken}
              onChange={(event) => {
                setAccessToken(event.target.value);
                if (tokenError) setTokenError(null);
              }}
              placeholder="Collez ici le jeton d’accès Cloud API (EAAG…)"
              aria-invalid={tokenError ? true : undefined}
              aria-describedby={tokenError ? 'test-token-error' : 'test-token-hint'}
              className={`w-full rounded-2xl border bg-paper/50 py-3.5 pl-11 pr-12 text-sm text-ink placeholder:text-muted/60 transition focus:bg-white focus:outline-none focus:ring-4 ${
                tokenError
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                  : 'border-line focus:border-leaf focus:ring-leaf/10'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowToken((value) => !value)}
              aria-label={showToken ? 'Masquer le jeton d’accès' : 'Afficher le jeton d’accès'}
              className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-white hover:text-forest"
            >
              {showToken ? (
                <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
              ) : (
                <Eye className="h-4.5 w-4.5" aria-hidden="true" />
              )}
            </button>
          </div>
          {tokenError ? (
            <p id="test-token-error" className="mt-1.5 text-xs font-medium text-red-600">
              {tokenError}
            </p>
          ) : (
            <p id="test-token-hint" className="mt-1.5 text-xs leading-relaxed text-muted">
              Le jeton est chiffré (AES-256-GCM) dès son enregistrement et n’est jamais réaffiché, même
              partiellement.
            </p>
          )}
        </div>

        <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted sm:max-w-xs">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leaf-dark" aria-hidden="true" />
            Stockage chiffré, usage serveur uniquement.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-forest px-5 py-3 text-sm font-bold text-white shadow-[0_16px_36px_-20px_rgba(11,43,30,0.9)] transition hover:-translate-y-0.5 hover:bg-forest-soft disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Enregistrement…
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                Enregistrer la connexion de test
              </>
            )}
          </button>
        </div>
      </form>

      <aside className="space-y-4">
        <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-6">
          <h3 className="font-display text-base font-bold text-forest-deep">
            Quand utiliser le mode test ?
          </h3>
          <ul className="mt-4 space-y-3.5">
            {WHEN_TO_USE.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-xs leading-relaxed text-muted">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-leaf" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-6">
          <h3 className="font-display text-base font-bold text-forest-deep">Bon à savoir</h3>
          <p className="mt-2 text-xs leading-relaxed text-muted">
            Le webhook de votre application doit pointer vers{' '}
            <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px] text-forest">
              /api/webhook
            </code>{' '}
            avec le jeton de vérification configuré. Une fois vos tests concluants, reconnectez votre
            numéro officiel via « Connexion WhatsApp ».
          </p>
        </div>
      </aside>
    </div>
  );
}
