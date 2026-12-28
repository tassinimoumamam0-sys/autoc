'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ArrowRight,
  Bot,
  CheckCircle2,
  FlaskConical,
  Info,
  Loader2,
  LogOut,
  MessageCircle,
  MessagesSquare,
  QrCode,
  Users,
  X,
} from 'lucide-react';
import { Brand } from '@/components/brand';
import { formatNumber } from '@/lib/format';
import type { DashboardData, PublicTenant, TenantStats } from '@/lib/types';
import { AgentPanel } from './agent-panel';
import { HistoryPanel } from './history-panel';
import { TestModePanel } from './test-mode-panel';
import type { DashboardTab, NotifyFn, NotifyKind } from './types';
import { WhatsAppPanel } from './whatsapp-panel';

const TABS: Array<{ id: DashboardTab; label: string; icon: typeof Bot }> = [
  { id: 'agent', label: 'Agent IA', icon: Bot },
  { id: 'whatsapp', label: 'Connexion WhatsApp', icon: QrCode },
  { id: 'test', label: 'Mode Test (Manuel)', icon: FlaskConical },
  { id: 'history', label: 'Historique des conversations', icon: MessagesSquare },
];

function StatusTile({
  icon: Icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: typeof Bot;
  label: string;
  value: string;
  hint: string;
  tone: 'green' | 'amber' | 'neutral';
}) {
  const dotClass =
    tone === 'green' ? 'bg-leaf' : tone === 'amber' ? 'bg-amber-400' : 'bg-forest/25';
  const valueClass = tone === 'amber' ? 'text-amber-700' : 'text-forest-deep';

  return (
    <div className="rounded-2xl border border-line bg-white/80 p-4 shadow-[0_1px_0_rgba(11,43,30,0.03)] sm:p-5">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-muted">
        <Icon className="h-4 w-4 text-leaf-dark" aria-hidden="true" />
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-2.5 flex items-center gap-2">
        {tone !== 'neutral' ? (
          <span className={`relative flex h-2.5 w-2.5 shrink-0 ${dotClass} rounded-full`} aria-hidden="true" />
        ) : null}
        <p className={`truncate font-display text-xl font-bold tracking-tight sm:text-2xl ${tone === 'neutral' ? 'text-forest-deep' : valueClass}`}>
          {value}
        </p>
      </div>
      <p className="mt-1 truncate text-[11px] text-muted sm:text-xs">{hint}</p>
    </div>
  );
}

export function DashboardShell({
  initialData,
  metaAppId,
  metaConfigId,
}: {
  initialData: DashboardData;
  metaAppId: string;
  metaConfigId: string;
}) {
  const router = useRouter();
  const [tenant, setTenant] = useState<PublicTenant>(initialData.tenant);
  const [stats, setStats] = useState<TenantStats>(initialData.stats);
  const [activeTab, setActiveTab] = useState<DashboardTab>('agent');
  const [loggingOut, setLoggingOut] = useState(false);
  const [toast, setToast] = useState<{ id: number; kind: NotifyKind; message: string } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback<NotifyFn>((kind, message) => {
    setToast({ id: Date.now(), kind, message });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const handleTenantChange = useCallback((updated: PublicTenant) => {
    setTenant(updated);
  }, []);

  const handleStatsUpdate = useCallback((nextStats: TenantStats) => {
    setStats(nextStats);
  }, []);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) throw new Error('Logout failed');
      router.replace('/login');
      router.refresh();
    } catch {
      setLoggingOut(false);
      notify('error', 'Impossible de vous déconnecter pour le moment. Réessayez.');
    }
  }

  const ToastIcon = toast?.kind === 'success' ? CheckCircle2 : toast?.kind === 'error' ? AlertCircle : Info;
  const toastStyles =
    toast?.kind === 'success'
      ? 'border-leaf/25 text-forest-deep'
      : toast?.kind === 'error'
        ? 'border-red-200 text-red-800'
        : 'border-line text-forest-deep';
  const toastIconStyles =
    toast?.kind === 'success'
      ? 'text-leaf'
      : toast?.kind === 'error'
        ? 'text-red-500'
        : 'text-leaf-dark';

  return (
    <div className="min-h-screen bg-paper text-ink">
      {/* Barre supérieure */}
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link href="/" aria-label="autocm — accueil" className="rounded-xl">
            <Brand />
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden max-w-[240px] items-center gap-2 rounded-full border border-line bg-white/70 px-3.5 py-2 text-xs font-semibold text-muted sm:inline-flex">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-forest text-[10px] font-bold text-lime">
                {initialData.user.email.slice(0, 1).toUpperCase()}
              </span>
              <span className="truncate">{initialData.user.email}</span>
            </span>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/75 px-3.5 py-2 text-xs font-bold text-forest transition hover:border-forest/20 hover:bg-white disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
            >
              {loggingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        {/* En-tête du tableau de bord */}
        <div className="flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-leaf-dark">Espace client</p>
          <h1 className="font-display text-[1.75rem] font-bold tracking-[-0.03em] text-forest-deep sm:text-3xl">
            Bonjour, {tenant.business_name}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            Configurez votre agent IA, connectez votre WhatsApp Business et suivez les échanges avec vos
            clients.
          </p>
        </div>

        {/* Indicateurs clés */}
        <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <StatusTile
            icon={Bot}
            label="Agent IA"
            value={tenant.is_active ? 'Activé' : 'En pause'}
            hint={tenant.is_active ? 'Répond automatiquement' : 'Aucune réponse envoyée'}
            tone={tenant.is_active ? 'green' : 'amber'}
          />
          <StatusTile
            icon={MessageCircle}
            label="WhatsApp"
            value={tenant.whatsapp.connected ? 'Connecté' : 'Non connecté'}
            hint={
              tenant.whatsapp.connected
                ? tenant.whatsapp.phone_number_id_masked ?? 'Numéro relié'
                : 'Numéro à relier'
            }
            tone={tenant.whatsapp.connected ? 'green' : 'amber'}
          />
          <StatusTile
            icon={Users}
            label="Conversations"
            value={formatNumber(stats.conversations)}
            hint="Clients uniques"
            tone="neutral"
          />
          <StatusTile
            icon={MessagesSquare}
            label="Messages échangés"
            value={formatNumber(stats.messages)}
            hint="Clients + agent IA"
            tone="neutral"
          />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          {/* Navigation latérale (desktop) */}
          <aside className="hidden lg:block">
            <div className="sticky top-24 space-y-4">
              <nav
                aria-label="Navigation du tableau de bord"
                className="rounded-3xl border border-line bg-white/85 p-2 shadow-[0_1px_0_rgba(11,43,30,0.03)]"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      aria-current={active ? 'page' : undefined}
                      className={`flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-left text-sm font-bold transition ${
                        active
                          ? 'bg-forest text-white shadow-[0_14px_30px_-18px_rgba(11,43,30,0.9)]'
                          : 'text-ink/70 hover:bg-paper hover:text-forest'
                      }`}
                    >
                      <Icon
                        className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-lime' : 'text-muted'}`}
                        aria-hidden="true"
                      />
                      <span className="leading-snug">{tab.label}</span>
                      {tab.id === 'whatsapp' ? (
                        <span
                          className={`ml-auto h-2 w-2 shrink-0 rounded-full ${
                            tenant.whatsapp.connected ? 'bg-leaf-light' : 'bg-amber-400'
                          }`}
                          aria-hidden="true"
                        />
                      ) : null}
                    </button>
                  );
                })}
              </nav>

              <div className="relative overflow-hidden rounded-3xl bg-forest p-5 text-white">
                <div aria-hidden="true" className="absolute inset-0 bg-dot-grid-light opacity-50" />
                <div
                  aria-hidden="true"
                  className="absolute -right-10 -top-12 h-32 w-32 rounded-full bg-leaf/30 blur-2xl"
                />
                <div className="relative">
                  <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-lime">
                    Besoin d’un coup de main ?
                  </p>
                  <p className="mt-2 text-sm font-bold leading-snug">Un bon prompt fait toute la différence.</p>
                  <p className="mt-2 text-xs leading-relaxed text-white/65">
                    Inspirez-vous de nos exemples prêts à l’emploi ou testez votre agent avec le mode manuel.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('agent')}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-bold text-lime transition hover:bg-white/15"
                  >
                    Voir les exemples
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </aside>

          {/* Contenu principal */}
          <div className="min-w-0">
            {/* Navigation mobile */}
            <div className="-mx-4 mb-4 overflow-x-auto px-4 no-scrollbar sm:mx-0 sm:px-0 lg:hidden">
              <div
                role="tablist"
                aria-label="Sections du tableau de bord"
                className="flex w-max gap-1.5 rounded-2xl border border-line bg-white/85 p-1.5"
              >
                {TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                        active ? 'bg-forest text-white' : 'text-ink/65 hover:bg-paper hover:text-forest'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${active ? 'text-lime' : 'text-muted'}`}
                        aria-hidden="true"
                      />
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <section aria-label={TABS.find((tab) => tab.id === activeTab)?.label}>
              {activeTab === 'agent' ? (
                <AgentPanel tenant={tenant} onTenantChange={handleTenantChange} onNotify={notify} />
              ) : null}

              {activeTab === 'whatsapp' ? (
                <WhatsAppPanel
                  tenant={tenant}
                  metaAppId={metaAppId}
                  metaConfigId={metaConfigId}
                  onTenantChange={handleTenantChange}
                  onNotify={notify}
                  onGoToTest={() => setActiveTab('test')}
                />
              ) : null}

              {activeTab === 'test' ? (
                <TestModePanel tenant={tenant} onTenantChange={handleTenantChange} onNotify={notify} />
              ) : null}

              {activeTab === 'history' ? (
                <HistoryPanel
                  whatsappConnected={tenant.whatsapp.connected}
                  onStatsUpdate={handleStatsUpdate}
                  onNotify={notify}
                />
              ) : null}
            </section>
          </div>
        </div>
      </main>

      {/* Toast global */}
      {toast ? (
        <div className="pointer-events-none fixed inset-x-4 bottom-5 z-50 flex justify-center sm:inset-x-auto sm:right-6 sm:justify-end">
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className={`animate-pop-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border bg-white p-4 shadow-soft ${toastStyles}`}
          >
            <ToastIcon className={`mt-0.5 h-5 w-5 shrink-0 ${toastIconStyles}`} aria-hidden="true" />
            <p className="flex-1 text-sm font-semibold leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Fermer la notification"
              className="-mr-1 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-paper"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
