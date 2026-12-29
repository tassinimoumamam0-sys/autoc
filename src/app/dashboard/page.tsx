import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { DashboardShell } from '@/components/dashboard/dashboard-shell';
import { getTenantMessageStats } from '@/lib/messages';
import { getCurrentUser } from '@/lib/session';
import { getTenantByUserId, toPublicTenant } from '@/lib/tenants';
import type { DashboardData } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Tableau de bord',
  description: 'Gérez votre agent IA WhatsApp, vos connexions et vos conversations.',
};

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/login');

  const tenant = await getTenantByUserId(user.id);
  if (!tenant) redirect('/login');

  const stats = await getTenantMessageStats(tenant.id);

  const initialData: DashboardData = {
    user: { id: user.id, email: user.email, created_at: user.created_at },
    tenant: toPublicTenant(tenant),
    stats,
  };

  return <DashboardShell initialData={initialData} />;
}
