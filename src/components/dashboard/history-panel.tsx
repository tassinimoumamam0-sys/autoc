'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  CheckCheck,
  Inbox,
  Loader2,
  MessagesSquare,
  RefreshCw,
  Search,
  User,
  X,
} from 'lucide-react';
import {
  formatDayLabel,
  formatMessageTime,
  formatNumber,
  formatPhone,
  formatRelativeShort,
  isSameCalendarDay,
} from '@/lib/format';
import { LEAD_STATUSES, type ConversationSummary, type HistoryMessage, type LeadStatus, type TenantStats } from '@/lib/types';
import type { NotifyFn } from './types';

interface ConversationsPayload {
  conversations?: ConversationSummary[];
  stats?: TenantStats;
  error?: string;
}

interface ThreadPayload {
  phone?: string;
  messages?: HistoryMessage[];
  error?: string;
}

const AUTO_REFRESH_MS = 20_000;

const LEAD_FILTERS: Array<{ id: 'all' | LeadStatus; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'commande', label: 'Commandé' },
  { id: 'qualifie', label: 'Qualifié' },
  { id: 'nouveau', label: 'Nouveau' },
  { id: 'sav', label: 'SAV' },
  { id: 'perdu', label: 'Perdu' },
];

const LEAD_LABELS: Record<LeadStatus, string> = {
  nouveau: 'Nouveau',
  qualifie: 'Qualifié',
  commande: 'Commandé',
  sav: 'SAV',
  perdu: 'Perdu',
};

const LEAD_BADGE_CLASSES: Record<LeadStatus, string> = {
  commande: 'bg-emerald-100 text-emerald-700',
  qualifie: 'bg-sky-100 text-sky-700',
  sav: 'bg-orange-100 text-orange-700',
  perdu: 'bg-gray-200 text-gray-600',
  nouveau: 'bg-stone-100 text-stone-600',
};

function LeadBadge({ status }: { status: LeadStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${LEAD_BADGE_CLASSES[status]}`}
    >
      {LEAD_LABELS[status]}
    </span>
  );
}

function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

function lastTwoDigits(phone: string): string {
  const digits = digitsOnly(phone);
  return digits.length >= 2 ? digits.slice(-2) : digits || '•';
}

function ListSkeleton() {
  return (
    <div className="space-y-1.5 p-1" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((index) => (
        <div key={index} className="flex animate-pulse items-center gap-3 rounded-2xl px-3 py-3.5">
          <span className="h-10 w-10 shrink-0 rounded-full bg-paper-dark" />
          <span className="min-w-0 flex-1 space-y-2">
            <span className="block h-3 w-2/5 rounded-full bg-paper-dark" />
            <span className="block h-2.5 w-4/5 rounded-full bg-paper-dark/70" />
          </span>
        </div>
      ))}
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <div className="space-y-4 px-4 py-6 sm:px-6" aria-hidden="true">
      {[
        { agent: false, width: 'w-[62%]', height: 'h-16' },
        { agent: true, width: 'w-[70%]', height: 'h-20' },
        { agent: false, width: 'w-[48%]', height: 'h-12' },
        { agent: true, width: 'w-[64%]', height: 'h-16' },
      ].map((item, index) => (
        <div key={index} className={`flex ${item.agent ? 'justify-end' : 'justify-start'}`}>
          <div
            className={`animate-pulse rounded-2xl bg-paper-dark/80 ${item.width} ${item.height} ${
              item.agent ? 'rounded-tr-md' : 'rounded-tl-md'
            }`}
          />
        </div>
      ))}
    </div>
  );
}

export function HistoryPanel({
  whatsappConnected,
  onStatsUpdate,
  onNotify,
}: {
  whatsappConnected: boolean;
  onStatsUpdate: (stats: TenantStats) => void;
  onNotify: NotifyFn;
}) {
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [listRefreshing, setListRefreshing] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | LeadStatus>('all');
  const [statusSaving, setStatusSaving] = useState(false);
  const [selectedPhone, setSelectedPhone] = useState<string | null>(null);

  const [messages, setMessages] = useState<HistoryMessage[]>([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [threadRefreshing, setThreadRefreshing] = useState(false);
  const [threadError, setThreadError] = useState<string | null>(null);

  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const selectedPhoneRef = useRef<string | null>(null);
  const listRequestRef = useRef(0);
  const threadRequestRef = useRef(0);
  const autoSelectedRef = useRef(false);
  const threadScrollRef = useRef<HTMLDivElement>(null);
  const lastScrollKeyRef = useRef('');

  /* ------------------------------------------------------------------ */
  /* Chargement de la liste des conversations                            */
  /* ------------------------------------------------------------------ */

  const loadConversations = useCallback(
    async (mode: 'initial' | 'refresh' | 'silent' = 'refresh') => {
      const requestId = ++listRequestRef.current;

      if (mode === 'initial') setListLoading(true);
      else if (mode === 'refresh') setListRefreshing(true);

      try {
        const response = await fetch('/api/conversations?limit=100', { cache: 'no-store' });
        const payload = (await response.json().catch(() => null)) as ConversationsPayload | null;

        if (requestId !== listRequestRef.current) return;

        if (!response.ok || !payload?.conversations) {
          throw new Error(payload?.error ?? 'Impossible de charger les conversations.');
        }

        const list = payload.conversations;
        setConversations(list);
        setListError(null);
        setLastUpdatedAt(new Date().toISOString());
        if (payload.stats) onStatsUpdate(payload.stats);

        const currentPhone = selectedPhoneRef.current;
        if (currentPhone && !list.some((item) => item.customer_phone === currentPhone)) {
          // La conversation sélectionnée n'existe plus (ou plus dans la limite renvoyée).
          selectedPhoneRef.current = null;
          setSelectedPhone(null);
          setMessages([]);
          setThreadError(null);
        } else if (!currentPhone && !autoSelectedRef.current && list.length > 0) {
          autoSelectedRef.current = true;
          // Sur grand écran, on ouvre directement la conversation la plus récente.
          if (window.matchMedia('(min-width: 1024px)').matches) {
            selectedPhoneRef.current = list[0].customer_phone;
            setSelectedPhone(list[0].customer_phone);
          }
        }
      } catch (error) {
        if (requestId !== listRequestRef.current) return;
        const message =
          error instanceof Error ? error.message : 'Impossible de charger les conversations.';
        setListError(message);
        if (mode === 'refresh') onNotify('error', message);
      } finally {
        if (requestId === listRequestRef.current) {
          setListLoading(false);
          setListRefreshing(false);
        }
      }
    },
    [onNotify, onStatsUpdate],
  );

  /* ------------------------------------------------------------------ */
  /* Chargement d'un fil de conversation                                 */
  /* ------------------------------------------------------------------ */

  const loadThread = useCallback(
    async (phone: string, mode: 'initial' | 'refresh' | 'silent' = 'initial') => {
      const requestId = ++threadRequestRef.current;

      if (mode === 'initial') {
        setThreadLoading(true);
        setMessages([]);
      } else if (mode === 'refresh') {
        setThreadRefreshing(true);
      }

      try {
        const response = await fetch(`/api/conversations/${encodeURIComponent(phone)}`, {
          cache: 'no-store',
        });
        const payload = (await response.json().catch(() => null)) as ThreadPayload | null;

        if (requestId !== threadRequestRef.current || selectedPhoneRef.current !== phone) return;

        if (!response.ok || !payload?.messages) {
          throw new Error(payload?.error ?? 'Impossible de charger la conversation.');
        }

        setMessages(payload.messages);
        setThreadError(null);
      } catch (error) {
        if (requestId !== threadRequestRef.current || selectedPhoneRef.current !== phone) return;
        setThreadError(
          error instanceof Error ? error.message : 'Impossible de charger la conversation.',
        );
      } finally {
        if (requestId === threadRequestRef.current) {
          setThreadLoading(false);
          setThreadRefreshing(false);
        }
      }
    },
    [],
  );

  /* ------------------------------------------------------------------ */
  /* Effets                                                              */
  /* ------------------------------------------------------------------ */

  // Premier chargement de la liste.
  useEffect(() => {
    mountedRef.current = true;
    void loadConversations('initial');
    return () => {
      mountedRef.current = false;
    };
  }, [loadConversations]);

  // À chaque changement de conversation sélectionnée, on charge son fil.
  useEffect(() => {
    if (!selectedPhone) {
      threadRequestRef.current += 1;
      setMessages([]);
      setThreadLoading(false);
      setThreadRefreshing(false);
      setThreadError(null);
      return;
    }
    setThreadError(null);
    void loadThread(selectedPhone, 'initial');
  }, [selectedPhone, loadThread]);

  const refreshAll = useCallback(
    async (mode: 'refresh' | 'silent') => {
      if (!mountedRef.current) return;
      await loadConversations(mode);
      const phone = selectedPhoneRef.current;
      if (phone) await loadThread(phone, mode);
    },
    [loadConversations, loadThread],
  );

  // Rafraîchissement automatique discret (onglet visible) + au retour sur l'onglet.
  useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshAll('silent');
    }, AUTO_REFRESH_MS);

    function handleVisibilityChange() {
      if (document.visibilityState === 'visible') void refreshAll('silent');
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refreshAll]);

  // Défilement automatique vers le dernier message (sans arracher la lecture en cours).
  useEffect(() => {
    const container = threadScrollRef.current;
    if (!container || threadLoading || !selectedPhone) return;

    const key = `${selectedPhone}:${messages.length}`;
    if (lastScrollKeyRef.current === key) return;

    const previousKey = lastScrollKeyRef.current;
    lastScrollKeyRef.current = key;

    const switchedConversation = !previousKey.startsWith(`${selectedPhone}:`);
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;

    if (switchedConversation || distanceFromBottom < 140) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, threadLoading, selectedPhone]);

  /* ------------------------------------------------------------------ */
  /* Actions                                                             */
  /* ------------------------------------------------------------------ */

  const selectConversation = useCallback(
    (phone: string) => {
      if (selectedPhoneRef.current === phone) {
        void loadThread(phone, 'refresh');
        return;
      }
      selectedPhoneRef.current = phone;
      setSelectedPhone(phone);
    },
    [loadThread],
  );

  const closeConversation = useCallback(() => {
    selectedPhoneRef.current = null;
    setSelectedPhone(null);
  }, []);

  const handleManualRefresh = useCallback(() => {
    void refreshAll('refresh');
  }, [refreshAll]);

  /* ------------------------------------------------------------------ */
  /* Données dérivées                                                    */
  /* ------------------------------------------------------------------ */

  const filteredConversations = useMemo(() => {
    const byStatus =
      statusFilter === 'all'
        ? conversations
        : conversations.filter((conversation) => conversation.lead_status === statusFilter);
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return byStatus;
    const queryDigits = digitsOnly(trimmed);
    return byStatus.filter((conversation) => {
      if (conversation.customer_phone.toLowerCase().includes(trimmed)) return true;
      if (queryDigits && digitsOnly(conversation.customer_phone).includes(queryDigits)) return true;
      if (conversation.last_message.toLowerCase().includes(trimmed)) return true;
      return false;
    });
  }, [conversations, query, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<'all' | LeadStatus, number> = {
      all: conversations.length,
      nouveau: 0,
      qualifie: 0,
      commande: 0,
      sav: 0,
      perdu: 0,
    };
    for (const conversation of conversations) {
      counts[conversation.lead_status] += 1;
    }
    return counts;
  }, [conversations]);

  const handleStatusChange = useCallback(
    async (phone: string, status: LeadStatus) => {
      setStatusSaving(true);
      try {
        const response = await fetch(
          `/api/conversations/${encodeURIComponent(phone)}/status`,
          {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ status }),
          },
        );
        const payload = (await response.json().catch(() => null)) as {
          status?: LeadStatus;
          error?: string;
        } | null;
        if (!response.ok || !payload?.status) {
          throw new Error(payload?.error ?? 'Impossible de mettre à jour le statut.');
        }
        const nextStatus = payload.status;
        setConversations((current) =>
          current.map((item) =>
            item.customer_phone === phone ? { ...item, lead_status: nextStatus } : item,
          ),
        );
        onNotify('success', `Statut mis à jour : ${LEAD_LABELS[nextStatus]}.`);
      } catch (error) {
        onNotify(
          'error',
          error instanceof Error ? error.message : 'Impossible de mettre à jour le statut.',
        );
      } finally {
        setStatusSaving(false);
      }
    },
    [onNotify],
  );

  const selectedSummary = useMemo(
    () => conversations.find((item) => item.customer_phone === selectedPhone) ?? null,
    [conversations, selectedPhone],
  );

  const totalMessages = useMemo(
    () => conversations.reduce((sum, conversation) => sum + conversation.message_count, 0),
    [conversations],
  );

  const selectedPhoneDigits = selectedPhone ? digitsOnly(selectedPhone) : '';
  const selectedPhoneMessageCount = selectedPhoneDigits
    ? messages.length || selectedSummary?.message_count || 0
    : 0;

  const busy = listRefreshing || threadRefreshing;

  return (
    <div className="space-y-4">
      <div className="flex min-h-0 flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-[0_1px_0_rgba(11,43,30,0.03)] lg:h-[calc(100vh-390px)] lg:max-h-[860px] lg:min-h-[560px]">
        {/* ================= EN-TÊTE ================= */}
        <div className="flex flex-col gap-3 border-b border-line px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 items-start gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-leaf/10 text-leaf-dark">
              <MessagesSquare className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold tracking-tight text-forest-deep sm:text-2xl">
                Historique des conversations
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-muted sm:mt-1 sm:text-sm">
                {listLoading
                  ? 'Chargement de vos échanges…'
                  : conversations.length === 0
                    ? 'Relisez ici chaque échange entre vos clients et votre agent IA.'
                    : `${formatNumber(conversations.length)} conversation${
                        conversations.length > 1 ? 's' : ''
                      } · ${formatNumber(totalMessages)} message${
                        totalMessages > 1 ? 's' : ''
                      } échangé${totalMessages > 1 ? 's' : ''}`}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end">
            <span className="text-[11px] font-medium text-muted">
              {lastUpdatedAt ? `Mis à jour à ${formatMessageTime(lastUpdatedAt)}` : 'Mise à jour auto'}
            </span>
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={busy || listLoading}
              className="inline-flex items-center gap-2 rounded-2xl border border-line bg-paper/60 px-3.5 py-2 text-xs font-bold text-forest transition hover:border-forest/20 hover:bg-paper disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
              )}
              Actualiser
            </button>
          </div>
        </div>

        {/* ================= CORPS : LISTE + FIL ================= */}
        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* ---------- Liste des conversations ---------- */}
          <aside
            aria-label="Liste des conversations"
            className={`${
              selectedPhone ? 'hidden lg:flex' : 'flex'
            } min-h-0 flex-col border-line lg:w-[320px] lg:shrink-0 lg:border-r xl:w-[350px]`}
          >
            <div className="border-b border-line p-3">
              <div
                role="tablist"
                aria-label="Filtrer par statut"
                className="mb-2.5 flex gap-1 overflow-x-auto no-scrollbar"
              >
                {LEAD_FILTERS.map((filter) => {
                  const active = statusFilter === filter.id;
                  return (
                    <button
                      key={filter.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(filter.id)}
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                        active
                          ? 'bg-forest text-white'
                          : 'bg-paper text-ink/65 hover:bg-white hover:text-forest'
                      }`}
                    >
                      {filter.label}
                      <span
                        className={`rounded-full px-1.5 text-[10px] ${
                          active ? 'bg-white/15 text-lime' : 'bg-white text-muted'
                        }`}
                      >
                        {formatNumber(statusCounts[filter.id])}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="relative">
                <label htmlFor="history-search" className="sr-only">
                  Rechercher une conversation
                </label>
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                  aria-hidden="true"
                />
                <input
                  id="history-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Rechercher un numéro, un message…"
                  autoComplete="off"
                  className="w-full rounded-xl border border-line bg-paper/60 py-2.5 pl-10 pr-9 text-sm text-ink placeholder:text-muted/70 transition focus:border-leaf focus:bg-white focus:outline-none focus:ring-4 focus:ring-leaf/10 [&::-webkit-search-cancel-button]:appearance-none"
                />
                {query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Effacer la recherche"
                    className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-white hover:text-forest"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>

            {listError && conversations.length > 0 ? (
              <div className="mx-3 mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] leading-relaxed text-amber-800">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <p>Actualisation impossible pour le moment. Les derniers échanges chargés restent affichés.</p>
              </div>
            ) : null}

            <div className="max-h-[62vh] min-h-0 flex-1 overflow-y-auto p-2 lg:max-h-none">
              {listLoading ? (
                <ListSkeleton />
              ) : listError && conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
                    <AlertCircle className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <p className="mt-4 text-sm font-bold text-forest-deep">
                    Impossible de charger les conversations
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{listError}</p>
                  <button
                    type="button"
                    onClick={handleManualRefresh}
                    className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-forest px-4 py-2.5 text-xs font-bold text-white transition hover:bg-forest-soft"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Réessayer
                  </button>
                </div>
              ) : conversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-3xl bg-paper text-forest">
                    <Inbox className="h-7 w-7" aria-hidden="true" />
                    <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-lime text-forest-deep">
                      <Bot className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  </span>
                  <p className="mt-4 text-sm font-bold text-forest-deep">Aucune conversation pour l’instant</p>
                  <p className="mt-1.5 max-w-[250px] text-xs leading-relaxed text-muted">
                    {whatsappConnected
                      ? 'Dès qu’un client écrira à votre numéro WhatsApp, son échange avec votre agent IA apparaîtra ici.'
                      : 'Connectez votre WhatsApp Business ou activez le mode test pour commencer à recevoir des messages.'}
                  </p>
                </div>
              ) : filteredConversations.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-muted">
                    <Search className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <p className="mt-3 text-sm font-bold text-forest-deep">Aucun résultat</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Aucune conversation ne correspond à « {query.trim()} ».
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="mt-3 text-xs font-bold text-leaf-dark hover:underline"
                  >
                    Effacer la recherche
                  </button>
                </div>
              ) : (
                <ul className="space-y-1">
                  {filteredConversations.map((conversation) => {
                    const isActive = conversation.customer_phone === selectedPhone;
                    return (
                      <li key={conversation.customer_phone}>
                        <button
                          type="button"
                          onClick={() => selectConversation(conversation.customer_phone)}
                          aria-current={isActive ? 'true' : undefined}
                          className={`group flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition ${
                            isActive
                              ? 'bg-forest text-white shadow-[0_14px_28px_-18px_rgba(11,43,30,0.9)]'
                              : 'hover:bg-paper'
                          }`}
                        >
                          <span
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-xs font-bold ${
                              isActive
                                ? 'bg-lime text-forest-deep'
                                : 'bg-paper text-forest group-hover:bg-white'
                            }`}
                            aria-hidden="true"
                          >
                            {lastTwoDigits(conversation.customer_phone)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-baseline justify-between gap-2">
                              <span
                                className={`truncate text-sm font-bold ${
                                  isActive ? 'text-white' : 'text-forest-deep'
                                }`}
                              >
                                {formatPhone(conversation.customer_phone)}
                              </span>
                              <span
                                className={`shrink-0 text-[10px] font-medium ${
                                  isActive ? 'text-white/60' : 'text-muted'
                                }`}
                              >
                                {formatRelativeShort(conversation.last_at)}
                              </span>
                            </span>
                            <span
                              className={`mt-1 block truncate text-xs ${
                                isActive ? 'text-white/75' : 'text-muted'
                              }`}
                            >
                              {conversation.last_role === 'model' ? 'Agent IA : ' : 'Client : '}
                              {conversation.last_message}
                            </span>
                            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                  isActive
                                    ? 'bg-white/10 text-lime'
                                    : 'bg-paper text-forest group-hover:bg-white'
                                }`}
                              >
                                {formatNumber(conversation.message_count)} message
                                {conversation.message_count > 1 ? 's' : ''}
                              </span>
                              <LeadBadge status={conversation.lead_status} />
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* ---------- Fil de conversation ---------- */}
          <section
            aria-label="Fil de conversation"
            className={`${
              selectedPhone ? 'flex' : 'hidden lg:flex'
            } min-h-0 min-w-0 flex-1 flex-col`}
          >
            {selectedPhone ? (
              <>
                {/* En-tête du fil */}
                <div className="flex items-center gap-3 border-b border-line bg-white px-4 py-3 sm:px-6">
                  <button
                    type="button"
                    onClick={closeConversation}
                    aria-label="Revenir à la liste des conversations"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line text-forest transition hover:bg-paper lg:hidden"
                  >
                    <ArrowLeft className="h-4.5 w-4.5" aria-hidden="true" />
                  </button>
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest font-display text-xs font-bold text-lime"
                    aria-hidden="true"
                  >
                    {lastTwoDigits(selectedPhone)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-forest-deep">
                      {formatPhone(selectedPhone)}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted">
                      <span>
                        {selectedPhoneMessageCount > 0
                          ? `${formatNumber(selectedPhoneMessageCount)} message${
                              selectedPhoneMessageCount > 1 ? 's' : ''
                            }`
                          : 'Conversation'}
                      </span>
                      {selectedSummary?.last_at ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">
                            Dernier échange {formatRelativeShort(selectedSummary.last_at)}
                          </span>
                        </>
                      ) : null}
                    </p>
                    {selectedSummary?.lead_note ? (
                      <p className="mt-0.5 truncate text-[11px] italic text-muted">
                        {selectedSummary.lead_note}
                      </p>
                    ) : null}
                  </div>
                  <label htmlFor="conversation-status" className="sr-only">
                    Statut de la conversation
                  </label>
                  <select
                    id="conversation-status"
                    value={selectedSummary?.lead_status ?? 'nouveau'}
                    disabled={statusSaving || !selectedSummary}
                    onChange={(event) => {
                      if (selectedPhone) void handleStatusChange(selectedPhone, event.target.value as LeadStatus);
                    }}
                    className="h-9 shrink-0 rounded-xl border border-line bg-white px-2 text-xs font-bold text-forest transition hover:bg-paper focus:outline-none focus:ring-4 focus:ring-leaf/10 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {LEAD_STATUSES.map((status) => (
                      <option key={status} value={status}>
                        {LEAD_LABELS[status]}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => void loadThread(selectedPhone, 'refresh')}
                    disabled={threadRefreshing || threadLoading}
                    aria-label="Actualiser cette conversation"
                    title="Actualiser cette conversation"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line text-forest transition hover:bg-paper disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {threadRefreshing ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Messages */}
                <div
                  ref={threadScrollRef}
                  className="chat-wallpaper max-h-[60vh] min-h-[320px] flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:max-h-none"
                >
                  {threadLoading ? (
                    <ThreadSkeleton />
                  ) : threadError && messages.length === 0 ? (
                    <div className="flex h-full min-h-[280px] flex-col items-center justify-center px-6 text-center">
                      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-500">
                        <AlertCircle className="h-6 w-6" aria-hidden="true" />
                      </span>
                      <p className="mt-4 text-sm font-bold text-forest-deep">
                        Impossible de charger cette conversation
                      </p>
                      <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-muted">
                        {threadError}
                      </p>
                      <button
                        type="button"
                        onClick={() => void loadThread(selectedPhone, 'initial')}
                        className="mt-4 inline-flex items-center gap-2 rounded-2xl bg-forest px-4 py-2.5 text-xs font-bold text-white transition hover:bg-forest-soft"
                      >
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                        Réessayer
                      </button>
                    </div>
                  ) : messages.length === 0 ? (
                    <div className="flex h-full min-h-[280px] flex-col items-center justify-center px-6 text-center">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-muted shadow-sm">
                        <Inbox className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <p className="mt-3 text-sm font-bold text-forest-deep">Aucun message</p>
                      <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted">
                        Cette conversation ne contient plus de message.
                      </p>
                    </div>
                  ) : (
                    <ol className="space-y-2.5">
                      {threadError ? (
                        <li className="mx-auto flex w-fit max-w-full items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800">
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          Dernière actualisation impossible. Les messages affichés peuvent être légèrement
                          en retard.
                        </li>
                      ) : null}

                      {messages.map((message, index) => {
                        const previous = index > 0 ? messages[index - 1] : null;
                        const showDaySeparator =
                          !previous || !isSameCalendarDay(previous.created_at, message.created_at);
                        const isAgent = message.role === 'model';

                        return (
                          <Fragment key={message.id}>
                            {showDaySeparator ? (
                              <li className="flex justify-center py-1.5">
                                <span className="rounded-full bg-white/90 px-3 py-1 text-[10px] font-semibold text-muted shadow-sm">
                                  {formatDayLabel(message.created_at)}
                                </span>
                              </li>
                            ) : null}
                            <li className={`flex ${isAgent ? 'justify-end' : 'justify-start'}`}>
                              <div
                                className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-sm sm:max-w-[78%] ${
                                  isAgent
                                    ? 'rounded-tr-md bg-[#d9fdd3] text-ink'
                                    : 'rounded-tl-md border border-line/70 bg-white text-ink'
                                }`}
                              >
                                <div
                                  className={`mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${
                                    isAgent ? 'text-leaf-dark' : 'text-muted'
                                  }`}
                                >
                                  {isAgent ? (
                                    <Bot className="h-3 w-3" aria-hidden="true" />
                                  ) : (
                                    <User className="h-3 w-3" aria-hidden="true" />
                                  )}
                                  {isAgent ? 'Agent IA' : 'Client'}
                                </div>
                                <p className="whitespace-pre-wrap break-words">{message.content}</p>
                                <div
                                  className={`mt-1 flex items-center justify-end gap-1 text-[10px] font-medium ${
                                    isAgent ? 'text-muted' : 'text-muted/80'
                                  }`}
                                >
                                  {formatMessageTime(message.created_at)}
                                  {isAgent ? (
                                    <CheckCheck className="h-3 w-3 text-wa-dark" aria-hidden="true" />
                                  ) : null}
                                </div>
                              </div>
                            </li>
                          </Fragment>
                        );
                      })}
                    </ol>
                  )}
                </div>

                {/* Pied du fil */}
                <div className="hidden items-center justify-between gap-3 border-t border-line bg-white px-6 py-3 text-[11px] text-muted lg:flex">
                  <span>
                    {messages.length > 0
                      ? `${formatNumber(messages.length)} message${
                          messages.length > 1 ? 's' : ''
                        } affiché${messages.length > 1 ? 's' : ''} (200 derniers maximum)`
                      : 'Conversation'}
                  </span>
                  <span>Votre agent IA mémorise les 10 derniers messages de chaque client.</span>
                </div>
              </>
            ) : (
              /* Aucune conversation sélectionnée (desktop) */
              <div className="flex flex-1 flex-col items-center justify-center px-8 py-14 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-paper text-forest">
                  <MessagesSquare className="h-7 w-7" aria-hidden="true" />
                </span>
                <p className="mt-4 font-display text-lg font-bold tracking-tight text-forest-deep">
                  Sélectionnez une conversation
                </p>
                <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-muted">
                  Choisissez un client dans la liste pour relire ses échanges avec votre agent IA.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      <p className="px-1 text-[11px] leading-relaxed text-muted">
        Les conversations sont isolées par entreprise : vous ne voyez que les messages échangés avec les
        clients de votre propre numéro WhatsApp. La liste se met à jour automatiquement toutes les 20
        secondes.
      </p>
    </div>
  );
}
