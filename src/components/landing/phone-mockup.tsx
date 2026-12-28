import { BadgeCheck, CheckCheck, MessageCircle, Send, Zap } from 'lucide-react';

/** Aperçu décoratif d'une conversation WhatsApp gérée par l'agent IA. */
export function PhoneMockup() {
  return (
    <div
      className="relative mx-auto w-full max-w-[390px]"
      role="img"
      aria-label="Aperçu d'une conversation WhatsApp entre un client et l'agent IA de l'Atelier Kola"
    >
      <div
        aria-hidden="true"
        className="absolute -inset-10 -z-10 rounded-full bg-lime/45 blur-3xl"
      />

      <div className="relative rounded-[2.7rem] border border-forest/10 bg-forest-deep p-2.5 shadow-[0_45px_100px_-38px_rgba(6,23,15,0.7)]">
        <div className="overflow-hidden rounded-[2.15rem] bg-[#f4f1e8]">
          {/* En-tête de la discussion */}
          <div className="bg-forest px-4 pb-4 pt-3 text-white">
            <div className="mx-auto mb-3.5 h-1.5 w-20 rounded-full bg-white/15" />
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-lime font-display text-sm font-bold text-forest-deep">
                AK
                <span className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-forest bg-leaf-light" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1 text-sm font-bold">
                  Atelier Kola
                  <BadgeCheck className="h-4 w-4 text-lime" aria-hidden="true" />
                </p>
                <p className="text-[11px] text-white/60">Agent IA · répond en quelques secondes</p>
              </div>
              <span className="rounded-full bg-white/10 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-lime">
                IA
              </span>
            </div>
          </div>

          {/* Fil de discussion */}
          <div className="chat-wallpaper space-y-2.5 px-3.5 py-4">
            <div className="mx-auto w-fit rounded-full bg-white/85 px-3 py-1 text-[10px] font-semibold text-muted shadow-sm">
              Aujourd’hui · 02:47
            </div>

            <div className="flex justify-start">
              <p className="max-w-[82%] rounded-2xl rounded-tl-md bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-ink shadow-sm">
                Bonsoir, vous avez le sac en raphia en stock ?
              </p>
            </div>

            <div className="flex justify-end">
              <p className="max-w-[88%] rounded-2xl rounded-tr-md bg-[#d9fdd3] px-3.5 py-2.5 text-[13px] leading-relaxed text-ink shadow-sm">
                Bonsoir 👋 Oui, il en reste 4 ! Il est à{' '}
                <strong className="font-bold">18 500 FCFA</strong>, en naturel ou en noir.
                <span className="ml-1.5 inline-flex translate-y-0.5 items-center gap-0.5 text-[10px] font-medium text-muted">
                  02:47
                  <CheckCheck className="h-3 w-3 text-wa-dark" aria-hidden="true" />
                </span>
              </p>
            </div>

            <div className="flex justify-start">
              <p className="max-w-[82%] rounded-2xl rounded-tl-md bg-white px-3.5 py-2.5 text-[13px] leading-relaxed text-ink shadow-sm">
                Super ! Vous livrez à Cocody ?
              </p>
            </div>

            <div className="flex justify-end">
              <p className="max-w-[88%] rounded-2xl rounded-tr-md bg-[#d9fdd3] px-3.5 py-2.5 text-[13px] leading-relaxed text-ink shadow-sm">
                Oui, livraison à Cocody sous 24 h pour 1 500 FCFA 🛵 Je vous en réserve un ?
                <span className="ml-1.5 inline-flex translate-y-0.5 items-center gap-0.5 text-[10px] font-medium text-muted">
                  02:48
                  <CheckCheck className="h-3 w-3 text-wa-dark" aria-hidden="true" />
                </span>
              </p>
            </div>
          </div>

          {/* Barre de saisie décorative */}
          <div className="flex items-center gap-2 bg-[#f4f1e8] px-3.5 py-3">
            <div className="flex h-9 flex-1 items-center rounded-full bg-white px-4 text-[12px] text-muted shadow-sm">
              Écrire un message…
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-wa-dark text-white">
              <Send className="h-4 w-4" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      {/* Cartes flottantes */}
      <div className="animate-float absolute -left-2 top-24 z-10 flex items-center gap-2.5 rounded-2xl border border-line bg-white/95 px-3.5 py-2.5 shadow-card backdrop-blur sm:-left-10">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-lime text-forest-deep">
          <Zap className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[11px] font-bold leading-tight text-ink">Réponse envoyée</p>
          <p className="text-[10px] text-muted">en 1,8 seconde</p>
        </div>
      </div>

      <div className="animate-float-delayed absolute -right-2 bottom-24 z-10 hidden items-center gap-2.5 rounded-2xl border border-line bg-white/95 px-3.5 py-2.5 shadow-card backdrop-blur sm:flex sm:-right-9">
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest text-lime">
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <p className="text-[11px] font-bold leading-tight text-ink">24h/24, 7j/7</p>
          <p className="text-[10px] text-muted">aucun message manqué</p>
        </div>
      </div>
    </div>
  );
}
