'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Loader2,
  QrCode,
  RefreshCw,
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

interface ApiPayload {
  tenant?: PublicTenant;
  message?: string;
  error?: string;
  code?: number;
  instanceName?: string;
  state?: string;
  qrcode?: string;
  pairingCode?: string;
  token?: string;
  number?: string | null;
  webhookConfigured?: boolean;
  webhookWarning?: string | null;
  evolutionStatus?: number;
  evolutionBody?: unknown;
}

function apiErrorMessage(payload: ApiPayload | null, fallback: string): string {
  const message = payload?.error ?? payload?.message ?? fallback;
  return payload?.code ? `${message} (code ${payload.code})` : message;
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
  const [instanceName, setInstanceName] = useState(tenant.whatsapp.instance_name ?? '');
  const [numberInput, setNumberInput] = useState(tenant.whatsapp.number ?? '');
  const [token, setToken] = useState<string | null>(null);
  const [state, setState] = useState<string>(
    tenant.whatsapp.status === 'connected' ? 'open' : 'close',
  );
  const [qrcode, setQrcode] = useState<string | null>(null);
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [polling, setPolling] = useState(false);
  const [qrGeneratedAt, setQrGeneratedAt] = useState<number | null>(null);
  const [qrCountdown, setQrCountdown] = useState(0);
  const loadedRef = useRef(false);

  const enc = encodeURIComponent(instanceName);

  const fetchStatus = useCallback(
    async (name: string) => {
      if (!name) return null;
      try {
        const response = await fetch(`/api/whatsapp/instances/${encodeURIComponent(name)}/status`);
        const payload = (await response.json().catch(() => null)) as ApiPayload | null;
        if (!response.ok || !payload) {
          const message = apiErrorMessage(payload, `Impossible de vérifier le statut (HTTP ${response.status}).`);
          setError(message);
          // 404 (ou autre erreur client) : inutile de continuer à interroger le serveur.
          if (response.status >= 400 && response.status < 500) setPolling(false);
          return null;
        }
        if (payload?.tenant) onTenantChange(payload.tenant);
        const nextState = payload.state ?? (payload.tenant?.whatsapp?.status === 'connected' ? 'open' : 'close');
        setState(nextState);
        if (payload.token) setToken(payload.token);
        if (nextState === 'open') {
          setQrcode(null);
          setPairingCode(null);
          setQrGeneratedAt(null);
          setPolling(false);
        }
        return payload;
      } catch {
        return null;
      }
    },
    [onTenantChange],
  );

  const fetchConnect = useCallback(
    async (name: string, number?: string) => {
      if (!name) return null;
      setRefreshing(true);
      setError(null);
      try {
        const url = number
          ? `/api/whatsapp/instances/${encodeURIComponent(name)}/connect?number=${encodeURIComponent(number)}`
          : `/api/whatsapp/instances/${encodeURIComponent(name)}/connect`;
        const response = await fetch(url);
        const payload = (await response.json().catch(() => null)) as ApiPayload | null;
        if (!response.ok || !payload) {
          const message = apiErrorMessage(
            payload,
            `Impossible de récupérer le QR Code (HTTP ${response.status}).`,
          );
          setError(message);
          if (response.status >= 400 && response.status < 500) setPolling(false);
          return null;
        }
        if (payload?.tenant) onTenantChange(payload.tenant);
        if (payload.state) setState(payload.state);
        if (payload.token) setToken(payload.token);
        if (payload.qrcode) setQrcode(payload.qrcode);
        else if (!number) setQrcode(null);
        if (payload.pairingCode) setPairingCode(payload.pairingCode);
        if (payload.state === 'open') {
          setQrcode(null);
          setPairingCode(null);
          setQrGeneratedAt(null);
          setPolling(false);
        }
        return payload;
      } catch {
        setError("Impossible de récupérer le QR Code.");
        return null;
      } finally {
        setRefreshing(false);
      }
    },
    [onTenantChange],
  );

  // Chargement initial : statut uniquement, pas de régénération de QR Code.
  useEffect(() => {
    const name = tenant.whatsapp.instance_name;
    if (!name || loadedRef.current) return;
    loadedRef.current = true;
    setInstanceName(name);
    (async () => {
      const statusPayload = await fetchStatus(name);
      if (statusPayload?.state !== 'open') {
        setPolling(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenant.whatsapp.instance_name]);

  useEffect(() => {
    if (tenant.whatsapp.instance_name && tenant.whatsapp.instance_name !== instanceName) {
      setInstanceName(tenant.whatsapp.instance_name);
    }
  }, [tenant.whatsapp.instance_name, instanceName]);

  // Polling du statut uniquement.
  useEffect(() => {
    if (!polling || !instanceName || state === 'open') return;
    const interval = window.setInterval(async () => {
      await fetchStatus(instanceName);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [polling, instanceName, state, fetchStatus]);

  // Compte à rebours visuel du QR Code (25 secondes).
  useEffect(() => {
    if (!qrGeneratedAt) {
      setQrCountdown(0);
      return;
    }
    const update = () => {
      const remaining = 25 - Math.floor((Date.now() - qrGeneratedAt) / 1000);
      setQrCountdown(remaining > 0 ? remaining : 0);
    };
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [qrGeneratedAt]);

  async function handleCreate() {
    if (creating) return;
    setCreating(true);
    setError(null);
    setQrcode(null);
    setPairingCode(null);
    setQrGeneratedAt(null);
    try {
      const response = await fetch('/api/whatsapp/instances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          number: numberInput.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok || !payload) {
        throw new Error(
          apiErrorMessage(payload, `Impossible de créer l'instance (HTTP ${response.status}).`),
        );
      }
      if (payload?.tenant) onTenantChange(payload.tenant);
      const createdName = payload.instanceName ?? `tenant-${tenant.id}`;
      setInstanceName(createdName);
      if (payload.token) setToken(payload.token);
      if (payload.number !== undefined) setNumberInput(payload.number ?? '');
      setPolling(true);
      if (payload.webhookConfigured === false) {
        const warning = `Instance créée, mais le webhook n'a pas pu être configuré : ${payload.webhookWarning ?? 'erreur inconnue'}`;
        setError(warning);
        onNotify('error', warning);
      } else {
        onNotify('success', 'Instance créée. Choisissez un QR Code ou un code de jumelage.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Impossible de créer l'instance.";
      setPolling(false);
      setError(message);
      onNotify('error', message);
    } finally {
      setCreating(false);
    }
  }

  async function handleGenerateQr() {
    if (!instanceName || refreshing) return;
    const payload = await fetchConnect(instanceName);
    if (!payload) {
      setPolling(false);
      return;
    }
    if (payload.state === 'open') {
      setQrGeneratedAt(null);
    } else {
      setQrGeneratedAt(Date.now());
      setPolling(true);
    }
  }

  async function handlePairingCode() {
    if (!instanceName || refreshing) return;
    const cleaned = numberInput.replace(/\D/g, '');
    if (!cleaned) {
      setError('Saisissez un numéro avec indicatif (ex: 229xxxxxxxx).');
      return;
    }
    setError(null);
    const payload = await fetchConnect(instanceName, cleaned);
    if (!payload) {
      setPolling(false);
      return;
    }
    if (payload.state !== 'open') setPolling(true);
  }

  async function handleRetry() {
    if (!instanceName) return;
    setError(null);
    const payload = await fetchStatus(instanceName);
    if (payload?.state !== 'open') setPolling(true);
  }

  async function handleRestart() {
    if (!instanceName || restarting) return;
    setRestarting(true);
    try {
      const response = await fetch(`/api/whatsapp/instances/${enc}/restart`, { method: 'POST' });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok) throw new Error(apiErrorMessage(payload, "Impossible de redémarrer l'instance."));
      onNotify('success', 'Instance redémarrée.');
      await fetchStatus(instanceName);
      setPolling(true);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : "Impossible de redémarrer l'instance.");
    } finally {
      setRestarting(false);
    }
  }

  async function handleDisconnect() {
    if (!instanceName || disconnecting) return;
    setDisconnecting(true);
    try {
      const response = await fetch('/api/whatsapp/logout', { method: 'POST' });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok) throw new Error(apiErrorMessage(payload, 'Impossible de déconnecter WhatsApp.'));
      if (payload?.tenant) onTenantChange(payload.tenant);
      setState('close');
      setQrcode(null);
      setPairingCode(null);
      setQrGeneratedAt(null);
      setPolling(false);
      onNotify('success', 'WhatsApp déconnecté.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Impossible de déconnecter WhatsApp.');
    } finally {
      setDisconnecting(false);
    }
  }

  async function handleResetConnection() {
    if (!instanceName || resetting) return;
    setResetting(true);
    setError(null);
    try {
      const target = instanceName;
      const response = await fetch(`/api/whatsapp/instances/${encodeURIComponent(target)}`, {
        method: 'DELETE',
      });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok) throw new Error(apiErrorMessage(payload, "Impossible de réinitialiser l'instance."));
      if (payload?.tenant) onTenantChange(payload.tenant);

      setInstanceName('');
      setQrcode(null);
      setPairingCode(null);
      setToken(null);
      setState('close');
      setPolling(false);
      setQrGeneratedAt(null);

      const createResponse = await fetch('/api/whatsapp/instances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          number: numberInput.trim() || undefined,
        }),
      });
      const createPayload = (await createResponse.json().catch(() => null)) as ApiPayload | null;
      if (!createResponse.ok || !createPayload) {
        throw new Error(apiErrorMessage(createPayload, "Impossible de recréer l'instance."));
      }
      if (createPayload?.tenant) onTenantChange(createPayload.tenant);
      const createdName = createPayload.instanceName ?? `tenant-${tenant.id}`;
      setInstanceName(createdName);
      if (createPayload.token) setToken(createPayload.token);
      if (createPayload.number !== undefined) setNumberInput(createPayload.number ?? '');
      setPolling(true);
      if (createPayload.webhookConfigured === false) {
        const warning = `Instance recréée, mais le webhook n'a pas pu être configuré : ${createPayload.webhookWarning ?? 'erreur inconnue'}`;
        setError(warning);
        onNotify('error', warning);
      } else {
        onNotify('success', 'Connexion réinitialisée. Choisissez un QR Code ou un code de jumelage.');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Impossible de réinitialiser la connexion.";
      setPolling(false);
      setError(message);
      onNotify('error', message);
    } finally {
      setResetting(false);
    }
  }

  async function handleCopyToken() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      onNotify('success', 'Token copié.');
    } catch {
      onNotify('error', 'Impossible de copier le token.');
    }
  }

  const connected = state === 'open' || tenant.whatsapp.status === 'connected';
  const hasInstance = Boolean(instanceName);
  const qrExpired = Boolean(qrcode) && qrGeneratedAt !== null && qrCountdown === 0;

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
              Créez une instance Evolution, puis scannez le QR Code ou utilisez un code de jumelage.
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
                  ) : state === 'connecting' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                      Connexion en cours
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-red-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden="true" />
                      Déconnecté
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
                {hasInstance ? (
                  <p className="mt-2 text-xs text-muted">
                    Instance : <span className="font-mono text-xs font-semibold text-forest">{instanceName}</span>
                  </p>
                ) : null}
                {!connected && hasInstance ? (
                  <p className="mt-2 text-xs text-muted">
                    {state === 'connecting'
                      ? 'La connexion est en attente. Scannez le QR Code ou utilisez un code de jumelage.'
                      : 'Aucune connexion active. Générez un QR Code ou un code de jumelage.'}
                  </p>
                ) : null}
              </div>
            </div>

            {connected && hasInstance ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleRestart}
                  disabled={restarting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-white px-4 py-3 text-xs font-bold text-forest transition hover:border-forest/30 hover:bg-paper disabled:opacity-60"
                >
                  {restarting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  )}
                  Redémarrer
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={disconnecting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-white px-4 py-3 text-xs font-bold text-forest transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-60"
                >
                  {disconnecting ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Unplug className="h-4 w-4" aria-hidden="true" />
                  )}
                  Déconnecter
                </button>
              </div>
            ) : null}
          </div>

          {connected && hasInstance && tenant.whatsapp.instance_token_masked ? (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2">
              <span className="text-xs text-muted">Token :</span>
              <span className="font-mono text-xs font-semibold text-forest">
                {tenant.whatsapp.instance_token_masked}
              </span>
              <button
                type="button"
                onClick={handleCopyToken}
                disabled={!token}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs font-bold text-forest transition hover:bg-paper disabled:opacity-60"
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copier
              </button>
            </div>
          ) : null}
        </div>

        {/* Création d'instance */}
        {!hasInstance ? (
          <div className="mt-6 rounded-2xl border border-line bg-paper/40 p-4 sm:p-5">
            <h3 className="text-sm font-bold text-forest-deep">Connecter WhatsApp</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Une instance unique est créée automatiquement pour votre compte. Le webhook est configuré
              en même temps.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="flex items-center rounded-2xl border border-line bg-white px-4 py-3 text-sm text-forest">
                <span className="font-mono text-xs font-semibold">{`tenant-${tenant.id}`}</span>
              </div>
              <input
                type="tel"
                value={numberInput}
                onChange={(event) => setNumberInput(event.target.value)}
                placeholder="Numéro (optionnel, sans +)"
                className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-forest outline-none transition focus:border-leaf"
              />
            </div>
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="mt-4 inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#128c7e] px-5 py-3.5 text-sm font-bold text-white shadow-[0_16px_34px_-18px_rgba(18,140,126,0.95)] transition hover:-translate-y-0.5 hover:bg-[#0e7367] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <QrCode className="h-5 w-5" aria-hidden="true" />
              )}
              {creating ? 'Création…' : 'Connecter WhatsApp'}
            </button>
          </div>
        ) : null}

        {/* Instance non connectée : choix QR Code ou code de jumelage */}
        {hasInstance && !connected ? (
          <div className="mt-6 rounded-2xl border border-line bg-paper/40 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-sm font-bold text-forest-deep">Connexion de l'instance</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-forest transition hover:bg-paper disabled:opacity-60"
                >
                  {refreshing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Relancer / Nouvelle tentative
                </button>
                <button
                  type="button"
                  onClick={handleResetConnection}
                  disabled={resetting}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                >
                  {resetting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Réinitialiser la connexion
                </button>
              </div>
            </div>

            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {/* QR Code */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <h4 className="text-xs font-bold uppercase tracking-wide text-forest-deep">
                  QR Code
                </h4>
                <p className="mt-1 text-xs text-muted">
                  Générez le QR Code, puis scannez-le avec WhatsApp.
                </p>
                {qrcode ? (
                  <div className="mt-4 flex flex-col items-center gap-3">
                    <img
                      src={qrcode}
                      alt="QR Code WhatsApp"
                      className={`h-48 w-48 rounded-2xl border border-line bg-white p-2 ${qrExpired ? 'opacity-50' : ''}`}
                    />
                    {qrCountdown > 0 ? (
                      <p className="text-xs font-semibold text-forest">
                        Expire dans {qrCountdown}s
                      </p>
                    ) : (
                      <p className="text-xs font-semibold text-red-700">
                        QR Code expiré
                      </p>
                    )}
                    {polling ? (
                      <p className="text-xs text-muted">Vérification du statut toutes les 4 secondes…</p>
                    ) : null}
                  </div>
                ) : null}
                <button
                  type="button"
                  onClick={handleGenerateQr}
                  disabled={refreshing || (Boolean(qrcode) && qrCountdown > 0)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-forest/15 bg-white px-4 py-3 text-sm font-bold text-forest transition hover:border-forest/30 hover:bg-paper disabled:opacity-60"
                >
                  {refreshing ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                  )}
                  {qrcode && qrCountdown > 0
                    ? 'QR Code actif'
                    : qrcode
                      ? 'Générer un nouveau QR Code'
                      : 'Générer mon QR Code'}
                </button>
              </div>

              {/* Code de jumelage */}
              <div className="rounded-2xl border border-line bg-white p-4">
                <h4 className="text-xs font-bold uppercase tracking-wide text-forest-deep">
                  Code de jumelage (8 chiffres)
                </h4>
                <p className="mt-1 text-xs text-muted">
                  Saisissez un numéro avec indicatif, sans +.
                </p>
                <div className="mt-4 flex flex-col gap-3">
                  <input
                    type="tel"
                    value={numberInput}
                    onChange={(event) => setNumberInput(event.target.value)}
                    placeholder="Numéro (sans +)"
                    className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-forest outline-none transition focus:border-leaf"
                  />
                  <button
                    type="button"
                    onClick={handlePairingCode}
                    disabled={refreshing}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-forest/15 bg-white px-4 py-3 text-sm font-bold text-forest transition hover:border-forest/30 hover:bg-paper disabled:opacity-60"
                  >
                    {refreshing ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Smartphone className="h-4 w-4" aria-hidden="true" />
                    )}
                    Obtenir un code de jumelage (8 chiffres)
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
            </div>
          </div>
        ) : null}

        {/* Messages de retour */}
        {error ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            <p className="leading-relaxed">{error}</p>
          </div>
        ) : null}

        <p className="mt-5 flex items-start gap-2.5 rounded-2xl bg-paper/70 px-4 py-3.5 text-xs leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-leaf-dark" aria-hidden="true" />
          La connexion passe par votre serveur. La clé admin Evolution API n'est jamais exposée au navigateur.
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
              Pour le code de jumelage, un numéro avec indicatif pays, sans +.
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
