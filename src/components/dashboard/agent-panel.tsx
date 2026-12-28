'use client';

import { useCallback, useRef, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Bot,
  Info,
  Lightbulb,
  ListChecks,
  Loader2,
  Save,
  Sparkles,
} from 'lucide-react';
import { PromptExamplesModal } from './prompt-examples-modal';
import type { NotifyFn } from './types';
import { formatDateTimeLong } from '@/lib/format';
import {
  MAX_BUSINESS_NAME_LENGTH,
  MAX_SYSTEM_PROMPT_LENGTH,
  MIN_SYSTEM_PROMPT_LENGTH,
} from '@/lib/prompts';
import type { PublicTenant } from '@/lib/types';

interface ApiPayload {
  tenant?: PublicTenant;
  error?: string;
}

const TIPS = [
  {
    title: 'Soyez précis sur vos offres',
    text: 'Listez vos produits ou services avec leurs prix, variantes et délais.',
  },
  {
    title: 'Donnez le ton juste',
    text: 'Chaleureux, professionnel, décontracté : précisez comment parler à vos clients.',
  },
  {
    title: 'Fixez les limites',
    text: 'Interdisez à l’agent d’inventer un prix, un stock ou de promettre une remise.',
  },
  {
    title: 'Testez, puis affinez',
    text: 'Relisez les conversations et ajustez votre prompt au fil de l’eau.',
  },
];

export function AgentPanel({
  tenant,
  onTenantChange,
  onNotify,
}: {
  tenant: PublicTenant;
  onTenantChange: (tenant: PublicTenant) => void;
  onNotify: NotifyFn;
}) {
  const [businessName, setBusinessName] = useState(tenant.business_name);
  const [systemPrompt, setSystemPrompt] = useState(tenant.system_prompt);
  const [businessError, setBusinessError] = useState<string | null>(null);
  const [promptError, setPromptError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);

  const dirty =
    businessName.trim() !== tenant.business_name || systemPrompt.trim() !== tenant.system_prompt;

  const closeModal = useCallback(() => setModalOpen(false), []);

  const handleSelectTemplate = useCallback((prompt: string, templateTitle: string) => {
    setSystemPrompt(prompt);
    setPromptError(null);
    setFormError(null);
    setModalOpen(false);
    onNotify('info', `Modèle « ${templateTitle} » chargé. Personnalisez les crochets puis enregistrez.`);
    window.setTimeout(() => {
      promptRef.current?.focus();
    }, 50);
  }, [onNotify]);

  async function handleToggle() {
    if (toggling) return;
    const nextValue = !tenant.is_active;
    setToggling(true);
    try {
      const response = await fetch('/api/tenant', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: nextValue }),
      });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok || !payload?.tenant) {
        throw new Error(payload?.error ?? 'Impossible de modifier l’état du bot.');
      }
      onTenantChange(payload.tenant);
      onNotify(
        'success',
        nextValue
          ? 'Bot activé : votre agent répond automatiquement à vos clients.'
          : 'Bot mis en pause : aucune réponse automatique ne sera envoyée.',
      );
    } catch (error) {
      onNotify('error', error instanceof Error ? error.message : 'Impossible de modifier l’état du bot.');
    } finally {
      setToggling(false);
    }
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setFormError(null);
    setBusinessError(null);
    setPromptError(null);

    const trimmedName = businessName.trim();
    const trimmedPrompt = systemPrompt.trim();

    let hasError = false;
    if (trimmedName.length < 2) {
      setBusinessError('Le nom de l’entreprise doit contenir au moins 2 caractères.');
      hasError = true;
    }
    if (trimmedPrompt.length < MIN_SYSTEM_PROMPT_LENGTH) {
      setPromptError(`Le prompt système doit contenir au moins ${MIN_SYSTEM_PROMPT_LENGTH} caractères.`);
      hasError = true;
    } else if (trimmedPrompt.length > MAX_SYSTEM_PROMPT_LENGTH) {
      setPromptError(`Le prompt système ne doit pas dépasser ${MAX_SYSTEM_PROMPT_LENGTH} caractères.`);
      hasError = true;
    }
    if (hasError) return;

    setSaving(true);
    try {
      const response = await fetch('/api/tenant', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_name: trimmedName,
          system_prompt: trimmedPrompt,
        }),
      });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok || !payload?.tenant) {
        throw new Error(payload?.error ?? 'Impossible d’enregistrer les modifications.');
      }

      onTenantChange(payload.tenant);
      setBusinessName(payload.tenant.business_name);
      setSystemPrompt(payload.tenant.system_prompt);
      setSavedAt(payload.tenant.updated_at);
      onNotify('success', 'Les réglages de votre agent IA ont été enregistrés.');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Impossible d’enregistrer les modifications.',
      );
    } finally {
      setSaving(false);
    }
  }

  const promptTooLong = systemPrompt.length > MAX_SYSTEM_PROMPT_LENGTH;

  return (
    <>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        {/* Formulaire principal */}
        <form
          onSubmit={handleSave}
          noValidate
          className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-7"
        >
          <div className="flex items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-leaf/10 text-leaf-dark">
              <Bot className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-xl font-bold tracking-tight text-forest-deep sm:text-2xl">
                Agent IA
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Définissez le nom de votre entreprise et les instructions que votre assistant doit suivre
                sur WhatsApp.
              </p>
            </div>
          </div>

          {/* Interrupteur Activer / Désactiver */}
          <div className="mt-6 flex flex-col gap-4 rounded-2xl border border-line bg-paper/60 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <p className="text-sm font-bold text-forest-deep">
                {tenant.is_active ? 'Bot actif' : 'Bot en pause'}
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">
                {tenant.is_active
                  ? 'Votre agent répond automatiquement aux messages texte reçus sur WhatsApp.'
                  : 'Le bot est désactivé : les messages entrants sont ignorés, sans réponse automatique.'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              {toggling ? (
                <Loader2 className="h-4 w-4 animate-spin text-muted" aria-hidden="true" />
              ) : null}
              <span
                className={`text-xs font-bold uppercase tracking-wider ${
                  tenant.is_active ? 'text-leaf-dark' : 'text-muted'
                }`}
                aria-hidden="true"
              >
                {tenant.is_active ? 'Activé' : 'Désactivé'}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={tenant.is_active}
                aria-label={tenant.is_active ? 'Désactiver le bot' : 'Activer le bot'}
                disabled={toggling}
                onClick={handleToggle}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-60 ${
                  tenant.is_active ? 'bg-leaf' : 'bg-forest/15'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
                    tenant.is_active ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          </div>

          {formError ? (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              <p>{formError}</p>
            </div>
          ) : null}

          {/* Nom de l'entreprise */}
          <div className="mt-6">
            <label htmlFor="tenant-business-name" className="mb-2 block text-sm font-bold text-forest-deep">
              Nom de l’entreprise
            </label>
            <input
              id="tenant-business-name"
              name="business_name"
              type="text"
              required
              maxLength={MAX_BUSINESS_NAME_LENGTH}
              value={businessName}
              onChange={(event) => {
                setBusinessName(event.target.value);
                if (businessError) setBusinessError(null);
              }}
              placeholder="Ex. Atelier Kola"
              aria-invalid={businessError ? true : undefined}
              aria-describedby={businessError ? 'tenant-business-error' : 'tenant-business-hint'}
              className={`w-full rounded-2xl border bg-paper/50 px-4 py-3 text-sm text-ink placeholder:text-muted/60 transition focus:bg-white focus:outline-none focus:ring-4 ${
                businessError
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                  : 'border-line focus:border-leaf focus:ring-leaf/10'
              }`}
            />
            {businessError ? (
              <p id="tenant-business-error" className="mt-1.5 text-xs font-medium text-red-600">
                {businessError}
              </p>
            ) : (
              <p id="tenant-business-hint" className="mt-1.5 text-xs text-muted">
                Utilisé dans les réponses de votre agent et visible dans votre tableau de bord.
              </p>
            )}
          </div>

          {/* Prompt système */}
          <div className="mt-6">
            <div className="mb-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <label htmlFor="tenant-system-prompt" className="text-sm font-bold text-forest-deep">
                Prompt système
              </label>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="inline-flex w-fit items-center gap-1.5 rounded-full border border-leaf/30 bg-leaf/5 px-3.5 py-1.5 text-xs font-bold text-leaf-dark transition hover:border-leaf/50 hover:bg-leaf/10"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Exemples de prompts
              </button>
            </div>
            <textarea
              ref={promptRef}
              id="tenant-system-prompt"
              name="system_prompt"
              required
              rows={17}
              value={systemPrompt}
              onChange={(event) => {
                setSystemPrompt(event.target.value);
                if (promptError) setPromptError(null);
              }}
              placeholder="Décrivez votre activité, vos offres, vos tarifs, vos horaires, le ton à adopter et les règles à respecter…"
              aria-invalid={promptError ? true : undefined}
              aria-describedby={promptError ? 'tenant-prompt-error' : 'tenant-prompt-hint'}
              className={`w-full resize-y rounded-2xl border bg-paper/50 px-4 py-3.5 text-[14.5px] leading-relaxed text-ink placeholder:text-muted/60 transition focus:bg-white focus:outline-none focus:ring-4 ${
                promptError
                  ? 'border-red-300 focus:border-red-400 focus:ring-red-100'
                  : 'border-line focus:border-leaf focus:ring-leaf/10'
              }`}
            />
            <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between">
              {promptError ? (
                <p id="tenant-prompt-error" className="text-xs font-medium text-red-600">
                  {promptError}
                </p>
              ) : (
                <p id="tenant-prompt-hint" className="max-w-lg text-xs leading-relaxed text-muted">
                  Ce texte est transmis tel quel à Gemini comme instruction système. Plus il est précis, plus
                  les réponses sont fiables.
                </p>
              )}
              <span
                className={`shrink-0 text-xs font-semibold tabular-nums sm:pl-4 ${
                  promptTooLong ? 'text-red-600' : 'text-muted'
                }`}
              >
                {systemPrompt.length} / {MAX_SYSTEM_PROMPT_LENGTH}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-muted">
              {dirty ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                  Modifications non enregistrées
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                  Dernière mise à jour : {formatDateTimeLong(savedAt ?? tenant.updated_at)}
                </span>
              )}
            </div>
            <button
              type="submit"
              disabled={saving || !dirty}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-forest px-5 py-3 text-sm font-bold text-white shadow-[0_16px_36px_-20px_rgba(11,43,30,0.9)] transition hover:-translate-y-0.5 hover:bg-forest-soft disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Enregistrement…
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" aria-hidden="true" />
                  Enregistrer les modifications
                </>
              )}
            </button>
          </div>
        </form>

        {/* Colonne de conseils */}
        <aside className="space-y-4">
          <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lime text-forest-deep">
                <Lightbulb className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <h3 className="font-display text-base font-bold text-forest-deep">
                Les secrets d’un bon prompt
              </h3>
            </div>
            <ul className="mt-5 space-y-4">
              {TIPS.map((tip, index) => (
                <li key={tip.title} className="flex gap-3">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-paper text-[10px] font-bold text-forest">
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-forest-deep">{tip.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">{tip.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-line bg-white p-5 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-forest/5 text-forest">
                <ListChecks className="h-4.5 w-4.5" aria-hidden="true" />
              </span>
              <h3 className="font-display text-base font-bold text-forest-deep">
                Ce que reçoit Gemini
              </h3>
            </div>
            <ol className="mt-4 space-y-2.5 text-xs leading-relaxed text-muted">
              <li className="flex gap-2.5">
                <span className="font-bold text-leaf-dark">1.</span>
                Votre prompt système, tel quel.
              </li>
              <li className="flex gap-2.5">
                <span className="font-bold text-leaf-dark">2.</span>
                Les 10 derniers messages échangés avec ce client.
              </li>
              <li className="flex gap-2.5">
                <span className="font-bold text-leaf-dark">3.</span>
                Le nouveau message texte du client.
              </li>
            </ol>
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-paper/70 px-3 py-2.5 text-[11px] leading-relaxed text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-leaf-dark" aria-hidden="true" />
              La réponse est ensuite enregistrée et envoyée automatiquement sur WhatsApp.
            </p>
          </div>
        </aside>
      </div>

      <PromptExamplesModal open={modalOpen} onClose={closeModal} onSelect={handleSelectTemplate} />
    </>
  );
}
