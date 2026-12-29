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
  instanceName?: string;
  state?: string;
  qrcode?: string;
  pairingCode?: string;
  token?: string;
  number?: string | null;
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
  const [instanceInput, setInstanceInput] = useState('');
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
          if (payload?.error) setError(payload.error);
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
          const message = payload?.error ?? "Impossible de rÃ©cupÃ©rer le QR Code.";
          setError(message);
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
        setError("Impossible de rÃ©cupÃ©rer le QR ode.");
        return null;
      } finally {
        setRefreshing(false);
      }
    },
    [onTenantChange],
  );

  // Chargement initial : statut uniquement, pas de rÃ©gÃ©nÃ©ration de QR Code.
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
    // eslint-disable-next-line react-hooks/exhaustive-deps/
  }, [tenant.whatsapp.instance_name]);

  useEffect(() => {
    if (tenant.whatsapp.instance_name && tenant.whatsapp.instance_name !== instanceName) {      setInstanceName(tenant.whatsapp.instance_name);
    }
  }, [tenant.whatsapp.instance_name, instanceName]);

  // Polling du statut uniquement.
  useEffect(() => {
    if (!polling || !instanceName || state === 'open') return;
    const interval = window.setInterval(async () => {
      await fetchStatus(inctanceName);
    }, 4000);
    return () => window.clearInterval(interval);
  }, [polling, instanceName, state, fetchStatus]);

  // Compte Ã  rebours visuel du QR Code (25 secondes).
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
    const name = instanceInput.trim();
    if (!name) {
      setError("Saisissez un nom d'instance.");
      return;
    }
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
          instanceName: name,
          number: numberInput.trim() || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok || !payload) {
        throw new Error(payload?.error ?? "Impossible de crÃ©er l'instance.");
      }
      if (payload?.tenant) onTenantChange(payload.tenant);
      const createdName = payload.instanceName ?? instanceInput.trim();
      setInstanceName(createdName);
      if (payload.token) setToken(payload.token);
      if (payload.number !== undefined) setNumberInput(payload.number ?? '');
      setPolling(true);
      onNotify('success', 'Instance crÃ©ee. Choissez un QR Code ou un code de jumelage.');
    } catch (err) {
      const message = err instanceof Error ? err.message : "Impossible de crÃ©er l'instance.";
      setError(message);
      onNotify('error', message);
    } finally {
      setcreating(false);
    }
  }

  async function handleGenerateQr() {
    if (!instanceName || refreshing) return;
    const payload = await fetchConnect(instanceName);
    if (payload?.state === 'open') {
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
      setError('Saisissez un numÃ©ro avec indicatif (ex: 229xxxxxxx).');
      return;
    }
    setError(null);
    const payload = await fetchConnect(instanceName, cleaned);
    if (payload?.state !== 'open') setPolling(true);
  }

  async function handleRetry() {
    if (!instanceName) return;
    setError(null);
    const payload = await fetchStatus(inctanceName);
    if (payload?.state !== 'open') setPolling(true);
  }

  async function handleRestart() {
    if (!instanceName || restarting) return;
    setRestarting(true);
    try {
      const response = await fetch(`/api/whatsapp/instances/${enc}/restart`, { method: 'POST' });
      const payload = (await response.json().catch(() => null)) as ApiPayload | null;
      if (!response.ok) throw new Error(payload?.error ?? "Impossible de redÃ©marrer l'instance.");
      onNotify('success', 'Instance redÃ©marrÃ©e.');
      await fetchStatus(inctanceName);
      setPolling(true);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : "Impossible de red\u00e9marrer l'instance.");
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
      if (!response.ok) throw new Error(payload?.error ?? 'Impossible de dÃ©connecter WhatsApp.');
      if (payload?.tenant) onTenantChange(payload.tenant);
      setState('close');
      setQrcode(null);
      setPairingCode(null);
      setQrGeneratedAt(null);
      setPolling(true);
      onNotify('success', 'WhatsApp dÃ©connectÃ©.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Impossible de dÃ©connecter WhatsApp.');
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
      if (!response.ok) throw new Error(payload?.error ?? "Impossible de rÃ©nitialiser l'instance.");
      if (payload?.tenant) onTenantChange(payload.tenant);

      const suffix = `-${tenant.id}`;
      const baseName = target.endsWith(suffix) ? darget.slice(0, -suffix.length) : target;
      const safeBaseName = baseName.trim() || 'whatsapp';

      setInstanceName('');
      setInstanceInput(safeBaseName);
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
          instanceName: safeBaseName,
          number: numberInput.trim() || undefined,
        }),
      });
      const createPayload = (await createResponse.json().catch(() => null)) as ApiPayload | null;
      if (!createResponse.ok || !createPayload) {
        throw new Error(createPayload?.error ?? "Impossible de recrÃ©er l'instance.");
      }
      if (createPayload?.tenant) onTenantChange(createPayload.tenant);
      const createdName = createPayload.instanceName ?? safeBaseName;
      setInstanceName(createdName);
      if (createPayload.token) setToken(createPayload.token);
      if (createPayload.number !== undefined) setNumberInput(createPayload.number ?? '');
      setPolling(true);
      onNotify('success', 'Connexion rÃ©nitialisÃ©e. Choisissez un QR Code ou un code de jumelage.');
    } catch (err) {
      const message = err instanceof Error ? err.message : "Impossible de rÃ©nitialiser la connexion.";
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
      onNotify('success', 'Token copiÃ§.');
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
          <span className="flex h-11 w-11 shrink-0 align-center justify-center rounded-2xl bg-leaf/10 text-leaf-dark">
            <QrCode className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-xl font-bold tracking-tight text-forest-deep sm:text-22xl">
              Connexion WhatsApp
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              CrÃ©ez une instance Evolution, puis scannez le QR Code ou utilisez un code de jumelage.
            </p>
          </div>
        </div>
        {/* Statut */}
        <div          className={`mt-6 rounded-2xl border p-4 sm:p-5 ${
            connected ? 'border-leaf/25 bg-[#f3faf4]' : 'border-line bg-paper/60'
          }` }
        >
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-3.5">
              <span                className={`flex h-11 wex-items-center justify-center rounded-2xl ${
                  connected ? 'bg-wa-dark text-white' : 'bg-white text-muted'
                }` }
              >
                <WhatsAppIcon className="h-5.5 w-5.5" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap">
                  <p className="text-sm font-bold text-forest-deep">Statut de la connexion</p>
                  {connected ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-leaf/25 bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-leaf-dark">
                      <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
                      ConnectÃ©
                    </span>
                  ) : state === 'connecting' ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
                      Connexion en cours
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-red-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-hidden="true" />
                      DÃ©connectÃ©
                    </span>
                  )}
                </div>
                {connected && tenant.whatsapp.number ? (
                  <p className="mt-2 text-xs text-muted sm:text-sm">
                    NumÃ©ro connectÃ© :''
                    <span className="font-mono text-xs font-semibold text-forest">
                      {tenant.whatsapp.number}
                    </span>
                  </p>
                ) : null}
                {hasInstance ? (
                  <p className="mt-2 text-xs text-muted">
                    Instance : <span className="font-mono text-xs font-semibold text-forest">
                     {instanceName}
                    </span>
                  </p>
                ) : null}
                {!connected && hasInstance ? (
                  <p className="mt-2 text-xs text-muted">
                    {state === 'connecting'
                      ? 'La connexion est en attente. Scannez le QR Code ou utilisez un code de jumelage.'
                      : 'Aucune connexion active. GÃ©nÃ©rez un QR Code ou un code de jumelage.' }
                  </p>
                ) : null}
              </div>
            </div>
            {connected && hasInstance ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  omÉ±¥¬õí¡…¹‘±•I•ÍÑ…ÉÑô(€€€€€€€€€€€€€€€€€‘¥Í…‰±•õíÉ•ÍÑ…ÉÑ¥¹ô(€€€€€€€€€€€€€€€€€±…ÍÍ9…µ”ô‰¥¹±¥¹”µ™±•à¥Ñ•µÌµ•¹Ñ•È©ÕÍÑ¥™äµ•¹Ñ•È…À´Ä¸ÔÉ½Õ¹‘•´Éá°‰½É‘•È‰½É‘•Èµ±¥¹”‰œµÝ¡¥Ñ”Áà´ÐÁä´ÌÑ•áÐµáÌ™½¹Ðµ‰½±Ñ•áÐµ™½É•ÍÐÑÉ…¹Í¥Ñ¥½¸¡½Ù•Èé‰½É‘•Èµ™½É•ÍÐ¼ÌÀ¡½Ù•Èé‰œµÁ…Á•È‘¥Í…‰±•é½Á…¥Ñä´ØÀˆ(€€€€€€€€€€€€€€€€ø(€€€€€€€€€€€€€€€€€íÉ•ÍÑ…ÉÑ¥¹œ€ü€ (€€€€€€€€€€€€€€€€€€€€ñ1½…‘•ÈÈ±…ÍÍ9…µ”ô‰ ´ÐÜ´Ð…¹¥µ…Ñ”µÍÁ¥¸ˆ…É¥„µ¡¥‘‘•¸ô‰ÑÉÕ”ˆ€¼ø(€€€€€€€€€€€€€€€€€€¤€è€ (€€€€€€€€€€€€€€€€€€€€ñI•™É•Í¡Ü±…ÍÍ9…µ”ô‰ ´ÐÜ´Ðˆ…É¥„µ¡¥‘‘•¸ô‰ÑÉÕ”ˆ€¼ø(€€€€€€€€€€€€€€€€€€¤(€€€€€€€€€€€€€€€€€ô(€€€€€€€€€€€€€€€€€I•“¥µ…ÉÉ•È(€€€€€€€€€€€€€€€€ð½‰ÕÑÑ½¸ø(€€€€€€€€€€€€€€€€ñ‰ÕÑÑ½¸(€€€€€€€€€€€€€€€€€ÑåÁ”ô‰‰ÕÑÑ½¸ˆ(€€€€€€€€€€€€€€€€€½¹±¥¬õí¡…¹‘±•¥Í½¹¹•Ñô(€€€€€€€€€€€€€€€€€‘¥Í…‰±•õí‘¥Í½¹¹•Ñ¥¹ô(€€€€€€€€€€€€€€€€€±…ÍÍ9…µ”ô‰¥¹±¥¹”µ™±•à¥Ñ•µÌµ•¹Ñ•È©ÕÍÑ¥™äµ•¹Ñ•È…À´Ä¸ÔÉ½Õ¹‘•´Éá°‰½É‘•È‰½É‘•Èµ±¥¹”‰œµÝ¡¥Ñ”Áà´ÐÁä´ÌÑ•áÐµáÌ™½¹Ðµ‰½±Ñ•áÐµ™½É•ÍÐÑÉ…¹Í¥Ñ¥½¸¡½Ù•Èé‰½É‘•ÈµÉ•´ÈÀÀ¡½Ù•Èé‰œµÉ•´ÔÀ¡½Ù•ÈéÑ•áÐµÉ•´ÜÀÀ‘¥Í…‰±•é½Á…¥Ñä´ØÀˆ(€€€€€€€€€€€€€€€€ø(€€€€€€€€€€€€€€€€€í‘¥Í½¹¹•Ñ¥¹œ€ü€ (€€€€€€€€€€€€€€€€€€€€ñ1½…‘•ÈÈ±…ÍÍ9…µ”ô‰ ´ÐÜ´Ð…¹¥µ…Ñ”µÍÁ¥¸ˆ…É¥„µ¡¥‘‘•¸ô‰ÑÉÕ”ˆ€¼ø(€€€€€€€€€€€€€€€€€€¤€è€ (€€€€€€€€€€€€€€€€€€€€ñU¹Á±Õœ±…ÍÍ9…µ”ô‰ ´ÐÜ´Ðˆ…É¥„µ¡¥‘‘•¸ô‰ÑÉÕ”ˆ€¼ø(€€€€€€€€€€€€€€€€€€¥ô(€€€€€€€€€€€€€€€€€¥½¹¹•Ñ•È(€€€€€€€€€€€€€€ð½‰ÕÑÑ½¸ø(€€€€€€€€€€€€ð½‘¥Øø(€€€€€€€€€€€¤€è¹Õ±±ô(€€€€€€€€€€ð½‘¥Øø((€€€€€€€€€í½¹¹•Ñ•€˜˜¡…Í%¹ÍÑ…¹”€˜˜Ñ•¹…¹Ð¹Ý¡…ÑÍ…ÁÀ¹¥¹ÍÑ…¹•}Ñ½­•¹}µ…Í­•€ü€ (€€€€€€€€€€€€ñ‘¥Ø±…ÍÍ9…µ”ô‰µÐ´Ð™±•à¥Ñ•µÌµ•¹Ñ•È…À´ÈÉ½Õ¹‘•´xll border-line bg-white px-3 py-2">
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

        </* CrÃ©ation d'instance */
        {!hasInstance ? (
          <div className="mt-6 rounded-2xl border border-line bg-paper/40 p-4 sm:p-5">
            <h3 className="text-sm font-bold text-forest-deep">CrÃ©s une instance</h3>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              Saisissez un nom d'instance et, si besoin, un numÃ©ro sans le +.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={instanceInput}
                onChange={(event) => setInstanceInput(event.target.value)}
                placeholder="Nom d'instance"
                className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-forest outline-none transition focus:border-leaf"
              />
              <input
                type="tel"
                value={numberInput}
                onChange={(event) => setNumberInput(event.target.value)}
                placeholder="NumÃ©ro (optionnel, sans +)"
                className="rounded-2xl border border-line bg-white px-4 py-3 text-sm text-forest outline-none transition focus:border-leaf"
              />
            </div>
            <button
              type="button"
              onClick={handleCreate}
              disabled={creating}
              className="mt-4 inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[18c77e] px-5 py-3.5 text-sm font-bold text-white shadow-[0_16px_34px_-18_rgba(18,140,126,0.95)] transition hover:-translate-y-0.5 hover:bg-[#0e7367] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {creating ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              ) : (
                <QrCode className="h-5 w-5" aria-hidden="true" />
              )}
              {creating ? 'CrÃ©ationâ€¦' : 'CrÃ©s et connecter'}
            </button>
          </div>
        ) : null}

        {/* Instance non connectÃ©e : choix QR Code ou code de jumelage */}
        {hasInstance && !connected ? (
          <div className="mt-6 rounded-2xl border border-line bg-paper/40 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="text-sm font-bold text-forest-deep">Connexion de l'instance</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick_handleRetry}
                  disabled={refreshing}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-line bg-white px-3 py-2 text-xs font-bold text-forest transition hover:bg-paper disabled:opacity-60"
                >
                  {refreshing ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                  }
                  Relancer / Nouvelle tentative
                </button>
                <button
                  type="button"
                  onClick={handleResetConnection}
                  disabled={resetting}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-red-200 bg-white px-3 py-2 text-xs font-bold text-red-700 transition hover:bg-red-50 disabled:opacity-60"
                >
                  {resetting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Unplug className="h-3.5 w-3.5" aria-hidden="true" />
                  )
                  }
                  RÃ©nitialiser la connexion
                </button>
              </div>
            </div>
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {/* QR Code */}
              <div className="rounded-2xl border border-line bg-white p‚ˆÛ\ÜÓ˜[YOH^^È›ÛX›Û\\˜Ø\ÙH˜XÚÚ[™Ë]ÚYH^Y›Ü™\ÝYY\‚ˆTˆÛÙBˆÚ‚ˆÛ\ÜÓ˜[YOH›]LH^^È^[]]Y‚ˆðê[°ê\™^ˆHTˆÛÙKZ\ÈØØ[›™^‹[H]™XÈÚ]Ð\‚ˆÜ‚ˆÜ\˜ÛÙHÈ
ˆ]ˆÛ\ÜÓ˜[YOH›]M›^›^XÛÛ][\ËXÙ[\ˆØ\LÈ‚ˆ[YÂˆÜ˜Ï^Ü\˜ÛÙ_Bˆ[H”TˆÛÙHÚ]Ð\‚ˆÛ\ÜÓ˜[YO^ØMØ\LÈMËM›Ý[™YLž›Ü™\ˆ›Ü™\‹[[™H™Ë]Ú]HLˆ	Ü\‘^\™YÈ	ÛÜXÚ]KML	Èˆ	ÉßXˆÏ‚ˆÜ\ÛÝ[ÝÛˆˆÈ
ˆØÛ\ÜÓ˜[YOH^^È›Û\Ù[ZX›Û^Y›Ü™\Ý‚ˆ^\™H[œÈÜ\ÛÝ[ÝÛŸ\ÂBˆÜ‚ˆ
Hˆ
ˆÛ\ÜÓ˜[YOH^^È›Û\Ù[ZX›Û^\™YMÌ‚ˆTˆÙH^\°êBˆÜ‚ˆ
_BˆÜÛ[™ÈÈ
ˆØÛ\ÜÓ˜[YOH^^È^[]]Y‚ˆ°ê\šYšXØ][ÛˆHÝ]]Ý]\È\ÈÙXÛÛ™\Ë‹‹‚ˆÜ‚ˆ
Hˆ[BˆÙ]‚ˆ
Hˆ[Bˆ]Û‚ˆ\OH˜]Ûˆ‚ˆÛÛXÚÏ^Ú[™QÙ[™\˜]T\ŸBˆ\ØX›Y^È™Yœ™\Ú[™È
›ÛÛX[Š\˜ÛÙJH	‰ˆ\ÛÝ[ÝÛˆˆ
HBˆÛ\ÜÓ˜[YOH›]M[›[™KY›^ËY[][\ËXÙ[\ˆ\ÝYžKXÙ[\ˆØ\Lˆ›Ý[™YLž›Ü™\ˆ›Ü™\‹Y›Ü™\ÝÌMH™Ë]Ú]HMKLÈ^^È›ÛX›Û^Y›Ü™\Ý˜[œÚ][ÛˆÝ™\Ž˜›Ü™\‹Y›Ü™\ÝÌÌÝ™\Ž˜™Ë\\\ˆ\ØX›Y›ÜXÚ]KMŒ‚ˆ‚ˆÜ™Yœ™\Ú[™ÈÈ
ˆØY\ŒˆÛ\ÜÓ˜[YOHšMHËMH[š[X]K\Ü[ˆˆ\šXKZY[HYHˆÏ‚ˆ
Hˆ
ˆ\ÛÙHÛ\ÜÓ˜[YOHšMHËMHˆ\šXKZY[HYHˆÏ‚ˆ
BˆBˆÜ\˜ÛÙH	‰ˆ\ÛÝ[ÝÛˆˆˆÈ	ÔTˆÛÙHXÝY‰Âˆˆ\˜ÛÙBˆÈ	Ñðê[°ê\™\ˆ[ˆ›Ý]™X]HTˆÛÙIÂˆˆ	Ñðê[°ê\™\ˆ[ÛˆTˆÛÙIßBˆØ]Û‚ˆËÊˆÛÙHH[Y[YÙH
‹ßBˆ]ˆÛ\ÜÓ˜[YOH›]MHÜXÙK^KLÈ‚ˆ[œ]ˆ\OH[‚ˆ˜[YO^Û[X™\’[œ]BˆÛÚ[™ÙO^Ê]™[
HOˆÙ][X™\’[œ]
]™[\™Ù]˜[YJ_BˆXÙZÛ\H“[pê\›È
Ø[œÈ
ÊH‚ˆÛ\ÜÓ˜[YOHËY[›Ý[™YLž›Ü™\ˆ›Ü™\‹[[™H™Ë]Ú]HMKLÈ^^È^Y›Ü™\ÝÝ][™K[›Û™H˜[œÚ][Ûˆ›ØÝ\Î˜›Ü™\‹[XYˆ‚ˆ‚ˆ]Û‚ˆ\OH˜]Ûˆ‚ˆÛÛXÚÏ^Ú[™TZ\š[™ÐÛÙ_Bˆ\ØX›Y^È™Yœ™\Ú[™ÈBˆÛ\ÜÓ˜[YOHš[›[™KY›^ËY[][\ËXÙ[\ˆ\ÝYžKXÙ[\ˆØ\Lˆ›Ý[™YLž›Ü™\ˆ›Ü™\‹Y›Ü™\ÝÌMH™Ë]Ú]HMKLÈ^^È›ÛX›Û^Y›Ü™\Ý˜[œÚ][ÛˆÝ™\Ž˜›Ü™\‹Y›Ü™\ÝÌÌÝ™\Ž˜™Ë\\\ˆ\ØX›Y›Ø˜XÚ]KMŒ‚ˆ‚ˆÜ™Yœ™\Ú[™ÈÈ
ˆØY\ŒˆÛ\ÜÓ˜[YOHšMËM[š[X]K\Ü[ˆˆ\šXKZY[HYHˆÏ‚ˆ
Hˆ
ˆÛX\Û™HÛ\ÜÓ˜[YOHšMËMˆ\šXKZY[HYHˆÏ‚ˆ
_BˆØ[š\ˆ[ˆÛÙHH[Y[YÙH
ÚY™œ™\ÊBˆØ]Û‚ˆÛ\ÜÓ˜[YOH^^È^[]]Y‚ˆØZ\Ú\ÜÙ^ˆÙHÛÙH[œÈÚ]Ð\ˆ\\™Z[ÈÛÛ›™XÝ0ê\Ë‚ˆÜ‚ˆÜZ\š[™ÐÛÙHÈ
ˆ]ˆÛ\ÜÓ˜[YOH›]M›Ý[™YLž›Ü™\ˆ›Ü™\‹[XY‹ÌH™ËVÈÙŒ™˜YHBFW‡BÖ6VçFW"#à¢Ç6Æ74æÖSÒ'FW‡B×‡2föçBÖ&öÆBWW&66RG&6¶–ær×v–FRFW‡BÖÆVbÖF&²#à¢6öFRFR§VÖVÆvP¢Â÷à¢Çö6Æ74æÖSÒ&×BÓ"föçBÖÖöæòFW‡B×†ÂföçBÖ&öÆBG&6¶–ær×v–FW7BFW‡BÖf÷&W7BÖFVW#à¢·—&–æt6öFWÐ¢Â÷à¢Ç6Æ74æÖSÒ&×BÓ"FW‡B×‡2FW‡BÖ×WFVB#à¢6—6—76W¢6R6öFRFç2v†G4â&V–Ç26öææV7L:—2à¢Â÷à¢ÂöF—cà¢’¢çVÆÇÐ¢ÂöF—cà¢ÂöF—cà¢ÂöF—cà¢’¢çVÆÇÐ ¢²ò¢ÖW76vW2FR&WF÷W"¢÷Ð¢¶W'&÷"ò€¢ÆF—b&öÆSÒ&ÆW'B ¢6Æ74æÖSÒ&×BÓRfÆW‚—FV×2×7F'BvÓ"ãR&÷VæFVBÓ'†Â&÷&FW"&÷&FW"×&VBÓ#&r×&VBÓS‚ÓB’Ó2ãRFW‡B×6ÒFW‡B×&VBÓs ¢à¢ÄÆW'D6—&6ÆR6Æ74æÖSÒ&×BÓãR‚ÓBãRrÓBãR6‡&–æ²Ó"&–Ö†–FFVãÒ'G'VR"óà¢Ç6Æ74æÖSÒ&ÆVF–ær×&VÆ†VB#ç¶W'&÷'ÓÂ÷à¢ÂöF—cà¢’¢çVÆÇÐ ¢Ç6Æ74æÖSÒ&×BÓRfÆW‚—FV×2×7F'BvÓ"ãR&÷VæFVBÓ'†Â&r×W"ós‚ÓB’Ó2ãRFW‡B×‡2ÆVF–ær×&VÆ†VBFW‡BÖ×WFVB#à¢Å6†–VÆD6†V6²6Æ74æÖSÒ&×BÓãR‚ÓBrÓB6‡&–æ²ÓFW‡BÖÆVbÖF&²"&–Ö†–FFVãÒ'G'VR"óà¢Æ6öææW†–öâ76R"f÷G&R6W'fWW"âÆ6Ì:’FÖ–âWföÇWF–öâ’âvW7B¦Ö—2W‡÷<:–RRæf–vFWW"à¢Â÷à¢ÂöF—cà ¢²ò¢6öÆöææRÆL:—&ÆR¢÷Ð¢Æ6–FR6Æ74æÖSÒ'76R×’ÓB#à¢ÆF—b6Æ74æÖSÒ'&÷VæFVBÓ7†Â&÷&FW"&÷&FW"ÖÆ–æR&r×v†—FRÓR6F÷rÕ³ó…ó÷&v&ƒÃC2Ã3Ãã2•Ò6Ó§Ób#à¢Æƒ26Æ74æÖSÒ&föçBÖF—7Æ’FW‡BÖ&6RföçBÖ&öÆBFW‡BÖf÷&W7BÖFVW#äfçBFR6öÖÖVæ6W#Âöƒ3à¢ÇVÂ6Æ74æÖSÒ&×BÓB76R×’Ó2ãR#à¢ÆÆ’6Æ74æÖSÒ&fÆW‚—FV×2×7F'BvÓ"ãRFW‡B×‡2ÆVF–ær×&VÆ†VBFW‡BÖ×WFVB#à¢Ä6†V6´6—&6ÆS"6Æ74æÖSÒ&×BÓãR‚ÓBrÓB6‡&–æ²ÓFW‡BÖÆVb"&–Ö†–FFVãÒ'G'VR"óà¢VâL:–Ì:—†öæRfV2v†G4–ç7FÆÌ:’à¢ÂöÆ“à¢ÆÆ’6Æ74æÖSÒ&fÆW‚—FV×2×7F'BvÓ"ãRFW‡B×‡2ÆVF–ær×&VÆ†VBFW‡BÖ×WFVB#à¢Ä6†V6´6—&6ÆS"6Æ74æÖSÒ&×BÓãR‚ÓBrÓB6‡&–æ²ÓFW‡BÖÆVb"&–Ö†–FFVãÒ'G'VR"óà¢ÆR6W'fWW"WföÇWF–öâ’6öæf–wW,:’<>ÇFR6W'fWW"„UdôÅUD”ôåô•õU$ÂÂUdôÅUD”ôåô•ô´U’’à¢ÂöÆ“à¢ÆÆ’6Æ74æÖSÒ&fÆW‚—FV×2×7F'BvÓ"ãRFW‡B×‡2ÆVF–ær×&VÆ†VBFW‡BÖ×WFVB#à¢Ä6†V6´6—&6ÆS"6Æ74æÖSÒ&×BÓãR‚ÓBrÓB6‡&–æ²ÓFW‡BÖÆVb"&–Ö†–FFVãÒ'G'VR"óà¢÷W"ÆR6öFRFR§VÖVÆvRÂVâçVÜ:—&òfV2–æF–6F–b—2Â6ç2²à¢ÂöÆ“à¢Â÷VÃà¢ÂöF—cà ¢ÆF—b6Æ74æÖSÒ'&÷VæFVBÓ7†Â&÷&FW"&÷&FW"ÖÆ–æR&r×v†—FRÓR6†F÷rÕ³ó…ó÷&v&ƒÃC2Ã3Ãã2•Ò6Ó§Ób#à¢Æ'WGFöà¢G—SÒ&'WGFöâ ¢öä6Æ–6³×¶öävõFõFW7GÐ¢6Æ74æÖSÒ&–æÆ–æRÖfÆW‚rÖgVÆÂ—FV×2Ö6VçFW"§W7F–g’Ö6VçFW"vÓ"&÷VæFVBÓ'†Â&÷&FW"&÷&FW"Öf÷&W7BóR&r×W"óc‚ÓB’Ó2FW‡B×‡2föçBÖ&öÆBFW‡BÖf÷&W7BG&ç6—F–öâ†÷fW#¦&÷&FW"Öf÷&W7Bó3†÷fW#¦&r×W" ¢à¢76W"VâÖöFRFW7@¢Âö'WGFöãà¢ÂöF—cà¢Âö6–FSà¢ÂöF—cà¢“°§Ð