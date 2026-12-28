import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';
import { getCurrentUser } from '@/lib/session';

export const metadata: Metadata = {
  title: 'Connexion',
  description: 'Connectez-vous à votre espace autocm pour gérer votre agent IA WhatsApp.',
};

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  return (
    <AuthShell
      title="Bon retour parmi nous 👋"
      subtitle="Connectez-vous pour retrouver votre agent IA et vos conversations WhatsApp."
      footer={
        <>
          Pas encore de compte ?{' '}
          <Link href="/register" className="font-bold text-leaf-dark hover:underline">
            Créer un compte gratuitement
          </Link>
        </>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
