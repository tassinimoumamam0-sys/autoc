import Link from 'next/link';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Check,
  CheckCircle2,
  Clock,
  FlaskConical,
  GraduationCap,
  History,
  LockKeyhole,
  MessagesSquare,
  PlayCircle,
  Plus,
  Scissors,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from 'lucide-react';
import { Brand, BrandMark } from '@/components/brand';
import { MobileNav } from '@/components/landing/mobile-nav';
import { PhoneMockup } from '@/components/landing/phone-mockup';

const STEPS: Array<{ number: string; title: string; description: string; icon: LucideIcon }> = [
  {
    number: '01',
    title: 'Créez votre espace',
    description:
      'Inscrivez-vous en 30 secondes et donnez un nom à votre entreprise. Votre agent IA est créé automatiquement avec un prompt de départ.',
    icon: Bot,
  },
  {
    number: '02',
    title: 'Connectez votre WhatsApp',
    description:
      'Reliez votre numéro WhatsApp Business en quelques clics grâce au parcours officiel Meta Embedded Signup. Aucune ligne de code.',
    icon: ShieldCheck,
  },
  {
    number: '03',
    title: 'Décrivez votre activité',
    description:
      'Renseignez vos offres, tarifs, horaires et consignes. Gemini prend le relais et répond à vos clients jour et nuit.',
    icon: Sparkles,
  },
];

const STATS = [
  { value: '24h/24', label: 'Toujours disponible, même les jours fériés' },
  { value: '< 3 s', label: 'Pour répondre à chaque message client' },
  { value: '10', label: 'Messages de contexte mémorisés par client' },
  { value: '100 %', label: 'Automatique, sans application à installer' },
];

const AUDIENCES: Array<{ title: string; example: string; icon: LucideIcon }> = [
  { title: 'Commerces & boutiques', example: 'Catalogue, stock, commandes', icon: ShoppingBag },
  { title: 'Restaurants & traiteurs', example: 'Menu, horaires, réservations', icon: UtensilsCrossed },
  { title: 'Salons & prestataires', example: 'Tarifs, créneaux, rendez-vous', icon: Scissors },
  { title: 'Créateurs & coachs', example: 'Offres, programmes, liens', icon: GraduationCap },
];

const FAQS = [
  {
    question: 'Ai-je besoin de l’API WhatsApp Business officielle ?',
    answer:
      'Oui, autocm s’appuie sur la Cloud API officielle de Meta via Embedded Signup. Vous vous connectez simplement avec votre compte Meta : aucun développement ni serveur à gérer de votre côté.',
  },
  {
    question: 'Mon entreprise n’est pas encore validée par Meta, puis-je tester ?',
    answer:
      'Bien sûr. L’onglet « Mode Test (Manuel) » de votre tableau de bord vous permet de saisir un phone_number_id et un jeton d’accès de test Cloud API pour valider votre agent immédiatement, sans attendre la validation publique de Meta.',
  },
  {
    question: 'L’agent peut-il inventer des prix ou promettre des remises ?',
    answer:
      'Votre prompt système lui interdit explicitement d’inventer un prix, un stock ou un délai. Vous listez vos offres et vos règles, et l’agent s’y tient. Si une information manque, il l’indique et propose qu’un membre de votre équipe revienne vers le client.',
  },
  {
    question: 'Mes conversations et mes identifiants sont-ils protégés ?',
    answer:
      'Chaque entreprise dispose d’un espace isolé : un tenant ne voit jamais les messages d’un autre. Les jetons d’accès WhatsApp sont chiffrés avec AES-256-GCM et ne sont jamais renvoyés au navigateur.',
  },
  {
    question: 'Combien de temps faut-il pour être opérationnel ?',
    answer:
      'Environ 5 minutes : créez votre compte, connectez votre numéro (ou utilisez le mode test), adaptez votre prompt et c’est parti. Votre agent répond automatiquement à chaque message texte entrant.',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-paper text-ink">
      {/* ================= HEADER ================= */}
      <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-xl">
        <div className="relative mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Brand />
          <nav
            aria-label="Navigation principale"
            className="hidden items-center gap-8 text-sm font-semibold text-ink/70 md:flex"
          >
            <a href="#fonctionnalites" className="transition hover:text-forest">
              Fonctionnalités
            </a>
            <a href="#comment-ca-marche" className="transition hover:text-forest">
              Comment ça marche
            </a>
            <a href="#faq" className="transition hover:text-forest">
              FAQ
            </a>
          </nav>
          <div className="hidden items-center gap-3 md:flex">
            <Link
              href="/login"
              className="rounded-full px-4 py-2.5 text-sm font-bold text-forest transition hover:bg-white"
            >
              Connexion
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-5 py-2.5 text-sm font-bold text-white shadow-[0_12px_28px_-16px_rgba(11,43,30,0.8)] transition hover:-translate-y-0.5 hover:bg-forest-soft"
            >
              Commencer gratuitement
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <MobileNav />
        </div>
      </header>

      <main>
        {/* ================= HERO ================= */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-dot-grid opacity-50 [mask-image:linear-gradient(to_bottom,black,transparent_88%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-40 top-4 h-[540px] w-[540px] rounded-full bg-lime/45 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-40 bottom-0 h-[420px] w-[420px] rounded-full bg-leaf-light/20 blur-3xl"
          />

          <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-5 pb-16 pt-14 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pb-24 lg:pt-24">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-2 rounded-full border border-forest/10 bg-white/85 px-3.5 py-1.5 text-xs font-semibold text-forest shadow-sm">
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping-soft rounded-full bg-leaf" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-leaf" />
                </span>
                Propulsé par Google Gemini · WhatsApp Business
              </span>

              <h1 className="mt-6 font-display text-[2.45rem] font-bold leading-[1.07] tracking-[-0.045em] text-forest-deep sm:text-6xl lg:text-[4.1rem]">
                Votre meilleur vendeur répond sur WhatsApp,{' '}
                <span className="relative inline-block text-leaf-dark">
                  même à 3 h du matin.
                  <svg
                    className="absolute -bottom-1.5 left-0 h-2.5 w-full text-lime sm:-bottom-2.5 sm:h-3.5"
                    viewBox="0 0 300 12"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M3 8.5C64 3 155 2.5 297 7"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeLinecap="round"
                      fill="none"
                    />
                  </svg>
                </span>
              </h1>

              <p className="mt-7 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
                autocm transforme votre WhatsApp Business en assistant commercial intelligent. Il connaît
                vos produits, vos prix et vos consignes, et répond à chaque client en quelques secondes —
                jour et nuit.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Link
                  href="/register"
                  className="group inline-flex items-center justify-center gap-3 rounded-full bg-forest py-2 pl-6 pr-2 text-sm font-bold text-white shadow-[0_20px_45px_-20px_rgba(11,43,30,0.85)] transition hover:-translate-y-0.5 hover:bg-forest-soft"
                >
                  Commencer gratuitement
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime text-forest-deep transition group-hover:translate-x-0.5">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </Link>
                <a
                  href="#comment-ca-marche"
                  className="inline-flex items-center justify-center gap-2 rounded-full border border-forest/15 bg-white/70 px-6 py-3.5 text-sm font-bold text-forest transition hover:border-forest/30 hover:bg-white"
                >
                  <PlayCircle className="h-4.5 w-4.5" aria-hidden="true" />
                  Voir comment ça marche
                </a>
              </div>

              <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-muted sm:text-sm">
                {['Sans carte bancaire', 'Prêt en 5 minutes', 'Sans engagement'].map((item) => (
                  <li key={item} className="flex items-center gap-1.5">
                    <Check className="h-4 w-4 text-leaf" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="animate-fade-up [animation-delay:120ms]">
              <PhoneMockup />
            </div>
          </div>
        </section>

        {/* ================= STATS ================= */}
        <section aria-label="Chiffres clés" className="border-y border-line bg-white/55">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-8 px-5 py-10 sm:px-8 lg:grid-cols-4 lg:py-12">
            {STATS.map((stat) => (
              <div key={stat.value} className="lg:border-l lg:border-line lg:pl-7 lg:first:border-l-0 lg:first:pl-0">
                <p className="font-display text-3xl font-bold tracking-tight text-forest-deep sm:text-4xl">
                  {stat.value}
                </p>
                <p className="mt-2 max-w-[220px] text-xs leading-relaxed text-muted sm:text-sm">{stat.label}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ================= COMMENT ÇA MARCHE ================= */}
        <section id="comment-ca-marche" className="relative scroll-mt-20 overflow-hidden bg-forest py-20 text-white sm:py-28">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-dot-grid-light opacity-60" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 top-0 h-80 w-80 rounded-full bg-leaf/25 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 bottom-0 h-80 w-80 rounded-full bg-lime/15 blur-3xl"
          />

          <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-lime">Comment ça marche</span>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.03em] sm:text-5xl">
                Opérationnel en 3 étapes. Vraiment.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-white/65 sm:text-lg">
                Pas de développeur, pas de tunnel technique. Vous décrivez votre activité, on s’occupe du reste.
              </p>
            </div>

            <ol className="mt-14 grid gap-5 lg:grid-cols-3">
              {STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <li
                    key={step.number}
                    className="group rounded-[1.75rem] border border-white/10 bg-white/[0.06] p-7 backdrop-blur-sm transition hover:border-lime/30 hover:bg-white/[0.09] sm:p-8"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lime text-forest-deep">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <span className="font-display text-4xl font-bold tracking-tight text-white/15 transition group-hover:text-lime/60">
                        {step.number}
                      </span>
                    </div>
                    <h3 className="mt-7 font-display text-xl font-bold tracking-tight">{step.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-white/65 sm:text-[15px]">{step.description}</p>
                  </li>
                );
              })}
            </ol>

            <div className="mt-11 flex justify-center">
              <Link
                href="/register"
                className="group inline-flex items-center gap-2 rounded-full bg-lime px-6 py-3.5 text-sm font-bold text-forest-deep transition hover:-translate-y-0.5 hover:bg-[#d5f786]"
              >
                Créer mon agent gratuitement
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* ================= FONCTIONNALITÉS ================= */}
        <section id="fonctionnalites" className="relative scroll-mt-20 py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-leaf-dark">Fonctionnalités</span>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.03em] text-forest-deep sm:text-5xl">
                Tout ce qu’il faut pour vendre pendant que vous dormez.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
                Un agent IA prêt à l’emploi, un prompt que vous maîtrisez, et une connexion WhatsApp officielle.
              </p>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {/* Carte principale : prompt système */}
              <article className="relative overflow-hidden rounded-[1.75rem] bg-forest p-7 text-white shadow-card sm:p-9 md:col-span-2">
                <div aria-hidden="true" className="absolute inset-0 bg-dot-grid-light opacity-50" />
                <div
                  aria-hidden="true"
                  className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-leaf/30 blur-3xl"
                />
                <div className="relative flex h-full flex-col gap-8 lg:flex-row lg:items-center">
                  <div className="max-w-md">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime text-forest-deep">
                      <Sparkles className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-5 font-display text-2xl font-bold tracking-tight sm:text-[1.7rem]">
                      Un agent qui connaît votre entreprise par cœur.
                    </h3>
                    <p className="mt-3 text-sm leading-relaxed text-white/70 sm:text-[15px]">
                      Décrivez vos produits, tarifs, horaires, délais et le ton à adopter. Votre agent s’appuie
                      sur ces instructions pour chaque réponse, sans jamais improviser. Des exemples de prompts
                      sont fournis pour démarrer en quelques secondes.
                    </p>
                  </div>

                  <div className="w-full shrink-0 rounded-2xl border border-white/10 bg-forest-deep/75 p-4 lg:w-[46%]">
                    <div className="flex items-center justify-between border-b border-white/10 pb-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-lime">
                        Prompt système
                      </span>
                      <span className="flex gap-1.5" aria-hidden="true">
                        <span className="h-1.5 w-1.5 rounded-full bg-white/25" />
                        <span className="h-1.5 w-1.5 rounded-full bg-white/25" />
                        <span className="h-1.5 w-1.5 rounded-full bg-lime" />
                      </span>
                    </div>
                    <div className="mt-3.5 space-y-2 text-[11.5px] leading-relaxed text-white/70">
                      <p>
                        <span className="mr-2 text-white/30">01</span>
                        Tu es l’assistant de <span className="font-semibold text-lime">« Atelier Kola »</span>.
                      </p>
                      <p>
                        <span className="mr-2 text-white/30">02</span>
                        <span className="text-lime">Offres :</span> sac raphia — 18 500 FCFA
                      </p>
                      <p>
                        <span className="mr-2 text-white/30">03</span>
                        <span className="text-lime">Livraison :</span> Cocody, 24 h, 1 500 FCFA
                      </p>
                      <p>
                        <span className="mr-2 text-white/30">04</span>
                        <span className="text-lime">Ton :</span> chaleureux, réponses courtes
                      </p>
                      <p>
                        <span className="mr-2 text-white/30">05</span>
                        Ne jamais inventer un prix.
                      </p>
                      <span className="inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-lime align-middle" />
                    </div>
                  </div>
                </div>
              </article>

              {/* Connexion WhatsApp */}
              <article className="flex flex-col rounded-[1.75rem] border border-line bg-white p-7 shadow-[0_1px_0_rgba(11,43,30,0.03)] transition hover:-translate-y-1 hover:shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-leaf/10 text-leaf-dark">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-forest-deep">
                  Connexion WhatsApp officielle
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
                  Reliez votre numéro WhatsApp Business via Meta Embedded Signup. Aucun code, aucune
                  configuration technique.
                </p>
                <div className="mt-6 flex items-center justify-between rounded-2xl border border-line bg-paper px-4 py-3">
                  <span className="flex items-center gap-2 text-xs font-bold text-forest">
                    <span className="h-2 w-2 rounded-full bg-leaf" aria-hidden="true" />
                    Connecté
                  </span>
                  <span className="font-mono text-[11px] text-muted">••••••••4821</span>
                </div>
              </article>

              {/* Gemini */}
              <article className="flex flex-col rounded-[1.75rem] border border-line bg-white p-7 shadow-[0_1px_0_rgba(11,43,30,0.03)] transition hover:-translate-y-1 hover:shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-lime text-forest-deep">
                  <Zap className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-forest-deep">
                  Réponses IA avec Google Gemini
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Gemini 2.5 Flash comprend le contexte et répond comme un conseiller humain, dans la langue
                  de votre client, en quelques secondes.
                </p>
              </article>

              {/* Mémoire */}
              <article className="flex flex-col rounded-[1.75rem] border border-line bg-white p-7 shadow-[0_1px_0_rgba(11,43,30,0.03)] transition hover:-translate-y-1 hover:shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest/5 text-forest">
                  <MessagesSquare className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-forest-deep">
                  Mémoire de conversation
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Pour chaque client, l’agent relit les 10 derniers messages avant de répondre. Les échanges
                  restent fluides et cohérents du premier au dernier message.
                </p>
              </article>

              {/* Mode test */}
              <article className="flex flex-col rounded-[1.75rem] border border-line bg-white p-7 shadow-[0_1px_0_rgba(11,43,30,0.03)] transition hover:-translate-y-1 hover:shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                  <FlaskConical className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-forest-deep">
                  Mode test manuel
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Pas encore validé par Meta ? Saisissez un numéro et un jeton de test Cloud API pour essayer
                  votre agent immédiatement, sans attendre.
                </p>
              </article>

              {/* Historique */}
              <article className="flex flex-col gap-6 rounded-[1.75rem] border border-line bg-white p-7 shadow-[0_1px_0_rgba(11,43,30,0.03)] transition hover:-translate-y-1 hover:shadow-card md:col-span-2 lg:flex-row lg:items-center lg:p-8">
                <div className="max-w-md">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest/5 text-forest">
                    <History className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-forest-deep">
                    Historique des conversations
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted">
                    Retrouvez chaque échange entre vos clients et votre agent dans un espace clair. Filtrez
                    par client, relisez les réponses et améliorez votre prompt en toute connaissance de cause.
                  </p>
                </div>
                <div className="w-full flex-1 rounded-2xl border border-line bg-paper p-3">
                  <div className="flex items-center gap-3 rounded-xl bg-white px-3.5 py-3 shadow-sm">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-forest text-xs font-bold text-lime">
                      +229
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-ink">Client · il y a 2 min</p>
                      <p className="truncate text-[11px] text-muted">Oui, livraison à Cocody sous 24 h…</p>
                    </div>
                    <span className="rounded-full bg-leaf/10 px-2 py-0.5 text-[10px] font-bold text-leaf-dark">
                      IA
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3 rounded-xl px-3.5 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-forest">
                      +225
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-ink">Client · il y a 12 min</p>
                      <p className="truncate text-[11px] text-muted">Vous avez le sac en raphia en stock ?</p>
                    </div>
                  </div>
                </div>
              </article>

              {/* Sécurité */}
              <article className="flex flex-col rounded-[1.75rem] border border-line bg-white p-7 shadow-[0_1px_0_rgba(11,43,30,0.03)] transition hover:-translate-y-1 hover:shadow-card">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest/5 text-forest">
                  <LockKeyhole className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold tracking-tight text-forest-deep">
                  Sécurité par défaut
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-muted">
                  Jetons WhatsApp chiffrés (AES-256-GCM), données isolées par entreprise et secrets gardés
                  strictement côté serveur. Chaque client ne voit que son propre espace.
                </p>
              </article>
            </div>

            {/* Pour qui ? */}
            <div className="mt-5 rounded-[1.75rem] border border-line bg-white/70 p-6 sm:p-8">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf-dark">Pour qui ?</p>
                  <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-forest-deep sm:text-2xl">
                    Pensé pour tous ceux qui répondent à des clients toute la journée.
                  </h3>
                </div>
              </div>
              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {AUDIENCES.map((audience) => {
                  const Icon = audience.icon;
                  return (
                    <div
                      key={audience.title}
                      className="flex items-center gap-3 rounded-2xl border border-line bg-paper/70 p-4"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-forest shadow-sm">
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-bold text-forest-deep">{audience.title}</p>
                        <p className="text-xs text-muted">{audience.example}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ================= FAQ ================= */}
        <section id="faq" className="scroll-mt-20 border-t border-line bg-white/45 py-20 sm:py-28">
          <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div>
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-leaf-dark">FAQ</span>
              <h2 className="mt-4 font-display text-3xl font-bold tracking-[-0.03em] text-forest-deep sm:text-4xl">
                Questions fréquentes
              </h2>
              <p className="mt-4 max-w-sm text-base leading-relaxed text-muted">
                Tout ce qu’il faut savoir avant de lancer votre agent IA sur WhatsApp.
              </p>
              <div className="mt-7 inline-flex items-center gap-3 rounded-2xl border border-line bg-white px-4 py-3 text-sm text-muted shadow-sm">
                <Clock className="h-4.5 w-4.5 text-leaf" aria-hidden="true" />
                Mise en route : moins de 5 minutes
              </div>
            </div>

            <div className="space-y-3">
              {FAQS.map((faq, index) => (
                <details
                  key={faq.question}
                  className="group rounded-2xl border border-line bg-white px-5 py-4 shadow-[0_1px_0_rgba(11,43,30,0.03)] open:shadow-card sm:px-6 sm:py-5"
                  open={index === 0}
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-[15px] font-bold text-forest-deep [&::-webkit-details-marker]:hidden">
                    {faq.question}
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper text-forest transition group-open:rotate-45 group-open:bg-lime">
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </summary>
                  <p className="mt-3 pr-8 text-sm leading-relaxed text-muted">{faq.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ================= CTA FINAL ================= */}
        <section className="pb-20 pt-16 sm:pb-28 sm:pt-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="relative overflow-hidden rounded-[2.5rem] bg-forest px-6 py-14 text-center text-white sm:px-12 sm:py-20">
              <div aria-hidden="true" className="absolute inset-0 bg-dot-grid-light opacity-50" />
              <div
                aria-hidden="true"
                className="absolute -left-20 -top-24 h-72 w-72 rounded-full bg-leaf/30 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="absolute -bottom-28 -right-16 h-80 w-80 rounded-full bg-lime/20 blur-3xl"
              />
              <div className="relative">
                <BrandMark className="mx-auto h-12 w-12" />
                <h2 className="mx-auto mt-6 max-w-2xl font-display text-3xl font-bold tracking-[-0.035em] sm:text-5xl">
                  Pendant que vous dormez, votre agent vend.
                </h2>
                <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-white/70 sm:text-lg">
                  Créez votre agent IA WhatsApp en quelques minutes. Gratuit pour commencer, sans carte
                  bancaire.
                </p>
                <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                  <Link
                    href="/register"
                    className="group inline-flex items-center gap-2.5 rounded-full bg-lime px-6 py-3.5 text-sm font-bold text-forest-deep transition hover:-translate-y-0.5 hover:bg-[#d5f786]"
                  >
                    Commencer gratuitement
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3.5 text-sm font-bold text-white transition hover:bg-white/10"
                  >
                    J’ai déjà un compte
                  </Link>
                </div>
                <div className="mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-white/55">
                  {['Sans carte bancaire', 'Connexion WhatsApp officielle', 'Support de Gemini 2.5 Flash'].map(
                    (item) => (
                      <span key={item} className="flex items-center gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-lime" aria-hidden="true" />
                        {item}
                      </span>
                    ),
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-line bg-white/60">
        <div className="mx-auto max-w-7xl px-5 py-11 sm:px-8">
          <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
            <div>
              <Brand />
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
                L’agent IA WhatsApp qui répond à vos clients 24h/24, propulsé par Google Gemini.
              </p>
            </div>
            <nav aria-label="Navigation de pied de page" className="flex flex-wrap gap-x-7 gap-y-3 text-sm font-semibold text-ink/70">
              <a href="#fonctionnalites" className="transition hover:text-forest">
                Fonctionnalités
              </a>
              <a href="#comment-ca-marche" className="transition hover:text-forest">
                Comment ça marche
              </a>
              <a href="#faq" className="transition hover:text-forest">
                FAQ
              </a>
              <Link href="/login" className="transition hover:text-forest">
                Connexion
              </Link>
              <Link href="/register" className="transition hover:text-forest">
                Créer un compte
              </Link>
            </nav>
          </div>
          <div className="mt-9 flex flex-col gap-2 border-t border-line pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
            <p>© {new Date().getFullYear()} autocm. Tous droits réservés.</p>
            <p>autocm n’est pas affilié à Meta Platforms, Inc. WhatsApp est une marque de Meta.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
