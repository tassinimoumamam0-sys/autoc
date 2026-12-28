import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import { Brand } from '@/components/brand';

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-paper">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-44 -top-28 h-[500px] w-[500px] rounded-full bg-lime/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-44 bottom-0 h-[440px] w-[440px] rounded-full bg-leaf-light/15 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-5 py-6 sm:px-8 lg:py-8">
        <header className="flex items-center justify-between">
          <Brand />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-muted transition hover:bg-white hover:text-forest"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Retour à l’accueil</span>
            <span className="sm:hidden">Accueil</span>
          </Link>
        </header>

        <main className="flex flex-1 items-center justify-center py-8 lg:py-10">
          <div className="grid w-full items-stretch gap-6 lg:grid-cols-[1fr_0.95fr]">
            <aside className="relative hidden overflow-hidden rounded-[2rem] bg-forest p-9 text-white lg:flex lg:flex-col lg:justify-between xl:p-10">
              <div aria-hidden="true" className="absolute inset-0 bg-dot-grid-light opacity-50" />
              <div
                aria-hidden="true"
                className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-leaf/30 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-28 -left-16 h-72 w-72 rounded-full bg-lime/15 blur-3xl"
              />

              <div className="relative">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-lime">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Agent IA WhatsApp · 24h/24
                </span>
                <h2 className="mt-7 font-display text-4xl font-bold leading-[1.1] tracking-[-0.035em] xl:text-[2.75rem]">
                  Vos clients écrivent.
                  <br />
                  <span className="text-lime">Votre agent répond.</span>
                </h2>
                <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
                  Créez votre assistant, connectez votre WhatsApp Business et laissez Gemini répondre aux
                  questions de vos clients, même quand vous êtes occupé.
                </p>

                <ul className="mt-8 space-y-3.5 text-sm text-white/80">
                  {[
                    'Réponses instantanées, 24h/24 et 7j/7',
                    'Vos offres, tarifs et consignes respectés',
                    'Connexion officielle Meta Embedded Signup',
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-lime" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="relative mt-10 rounded-2xl border border-white/10 bg-white/[0.07] p-5 backdrop-blur-sm">
                <div className="flex items-center gap-2 text-xs font-semibold text-white/60">
                  <span className="h-2 w-2 rounded-full bg-leaf-light" aria-hidden="true" />
                  Aperçu d’une conversation
                </div>
                <div className="mt-4 space-y-2.5 text-[13px]">
                  <div className="flex justify-start">
                    <p className="max-w-[82%] rounded-2xl rounded-tl-md bg-white/95 px-3.5 py-2.5 text-ink">
                      Vous êtes ouverts le dimanche ?
                    </p>
                  </div>
                  <div className="flex justify-end">
                    <p className="max-w-[86%] rounded-2xl rounded-tr-md bg-lime px-3.5 py-2.5 text-forest-deep">
                      Oui ! Nous vous attendons de 10 h à 18 h. Je peux vous aider à réserver ?
                    </p>
                  </div>
                </div>
              </div>
            </aside>

            <section className="flex items-center justify-center rounded-[2rem] border border-line bg-white/85 p-6 shadow-soft backdrop-blur-sm sm:p-10">
              <div className="w-full max-w-md">
                <h1 className="font-display text-3xl font-bold tracking-[-0.03em] text-forest-deep">{title}</h1>
                <p className="mt-2 text-sm leading-relaxed text-muted">{subtitle}</p>
                <div className="mt-7">{children}</div>
                <div className="mt-7 text-center text-sm text-muted">{footer}</div>
              </div>
            </section>
          </div>
        </main>

        <footer className="pb-1 text-center text-xs text-muted">
          © {new Date().getFullYear()} autocm · Propulsé par Google Gemini et WhatsApp Business
        </footer>
      </div>
    </div>
  );
}
