'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { AlertCircle, Building2, Eye, EyeOff, Loader2, LockKeyhole, Mail } from 'lucide-react';

const INPUT_CLASSES =
  'w-full rounded-2xl border border-line bg-paper/60 py-3.5 pl-11 pr-4 text-sm text-ink placeholder:text-muted/60 transition focus:border-leaf focus:bg-white focus:outline-none focus:ring-4 focus:ring-leaf/10';

export function RegisterForm() {
  const router = useRouter();
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    setError(null);

    if (businessName.trim().length < 2) {
      setError('Le nom de l’entreprise doit contenir au moins 2 caractères.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Veuillez saisir une adresse email valide.');
      return;
    }
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_name: businessName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const payload = (await response.json().catch(() => null)) as { error?: string } | null;

      if (!response.ok) {
        setError(payload?.error ?? 'Impossible de créer votre compte pour le moment.');
        setLoading(false);
        return;
      }

      router.replace('/dashboard');
      router.refresh();
    } catch {
      setError('Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.');
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      {error ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}

      <div>
        <label htmlFor="register-business" className="mb-2 block text-sm font-bold text-forest-deep">
          Nom de l’entreprise
        </label>
        <div className="relative">
          <Building2
            className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="register-business"
            name="business_name"
            type="text"
            autoComplete="organization"
            required
            maxLength={80}
            value={businessName}
            onChange={(event) => setBusinessName(event.target.value)}
            placeholder="Ex. Atelier Kola"
            className={INPUT_CLASSES}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted">C’est le nom que verront vos clients dans les réponses.</p>
      </div>

      <div>
        <label htmlFor="register-email" className="mb-2 block text-sm font-bold text-forest-deep">
          Adresse email
        </label>
        <div className="relative">
          <Mail
            className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="register-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="vous@entreprise.com"
            className={INPUT_CLASSES}
          />
        </div>
      </div>

      <div>
        <label htmlFor="register-password" className="mb-2 block text-sm font-bold text-forest-deep">
          Mot de passe
        </label>
        <div className="relative">
          <LockKeyhole
            className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            id="register-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="8 caractères minimum"
            className={`${INPUT_CLASSES} pr-12`}
            aria-describedby="register-password-hint"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted transition hover:bg-white hover:text-forest"
          >
            {showPassword ? (
              <EyeOff className="h-4.5 w-4.5" aria-hidden="true" />
            ) : (
              <Eye className="h-4.5 w-4.5" aria-hidden="true" />
            )}
          </button>
        </div>
        <p id="register-password-hint" className="mt-1.5 text-xs text-muted">
          8 caractères minimum. Utilisez une phrase de passe unique.
        </p>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-forest px-5 py-3.5 text-sm font-bold text-white shadow-[0_18px_40px_-20px_rgba(11,43,30,0.85)] transition hover:-translate-y-0.5 hover:bg-forest-soft disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Création de votre espace…
          </>
        ) : (
          'Créer mon espace gratuit'
        )}
      </button>
    </form>
  );
}
