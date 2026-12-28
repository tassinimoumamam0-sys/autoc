import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth/auth-shell';
import { RegisterForm } from '@/components/auth/register-form';
import { getCurrentUser } from '@/lib/session';

export const metadata: Metadata = {
  title: 'Créer un compte',
  description: 'Créez votre espace autocm et lancez votre agent IA WhatsApp en quelques minutes.',
};

export const dynamic = 'force-dynamic';

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect('/dashboard');

  return (
    <AuthShell
      title="Lancez votre agent IA WhatsApp"
      subtitle="Créez votre espace en 30 secondes. Aucune carte bancaire requise."
      footer={
        <>
          Vous avez déjà un compte ?{' '}
          <Link href="/login" className="font-bold text-leaf-dark hover:underline">
            Se connecter
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
