'use client';

import { useEffect, useRef } from 'react';
import {
  ArrowRight,
  GraduationCap,
  Scissors,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { PROMPT_TEMPLATES } from '@/lib/prompt-templates';

const TEMPLATE_ICONS: Record<string, LucideIcon> = {
  commerce: ShoppingBag,
  restaurant: UtensilsCrossed,
  beaute: Scissors,
  createur: GraduationCap,
};

export function PromptExamplesModal({
  open,
  onClose,
  onSelect,
}: {
  open: boolean;
  onClose: () => void;
  onSelect: (prompt: string, templateTitle: string) => void;
}) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-forest-deep/60 p-0 backdrop-blur-sm sm:items-center sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="prompt-examples-title"
        className="animate-pop-in flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-soft sm:max-w-3xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-5 sm:px-7">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-lime text-forest-deep">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="prompt-examples-title"
                className="font-display text-xl font-bold tracking-tight text-forest-deep"
              >
                Exemples de prompts
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Choisissez un modèle proche de votre activité, puis remplacez les informations entre
                crochets.
              </p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Fermer les exemples de prompts"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line text-muted transition hover:bg-paper hover:text-forest"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {PROMPT_TEMPLATES.map((template) => {
              const Icon = TEMPLATE_ICONS[template.id] ?? Sparkles;
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => onSelect(template.prompt, template.title)}
                  className="group flex h-full flex-col rounded-2xl border border-line bg-paper/50 p-5 text-left transition hover:-translate-y-0.5 hover:border-leaf hover:bg-white hover:shadow-card"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-forest shadow-sm transition group-hover:bg-lime group-hover:text-forest-deep">
                    <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                  </span>
                  <span className="mt-4 font-display text-base font-bold tracking-tight text-forest-deep">
                    {template.title}
                  </span>
                  <span className="mt-1 text-xs font-medium text-muted">{template.description}</span>
                  <span className="mt-3 line-clamp-4 whitespace-pre-line text-[11.5px] leading-relaxed text-muted/90">
                    {template.prompt}
                  </span>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-leaf-dark">
                    Utiliser ce modèle
                    <ArrowRight
                      className="h-3.5 w-3.5 transition group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-line bg-paper/60 px-5 py-3.5 text-xs text-muted sm:px-7">
          Le modèle choisi remplacera le contenu actuel du champ « Prompt système ». Vous pourrez le
          modifier librement avant d’enregistrer.
        </div>
      </div>
    </div>
  );
}
