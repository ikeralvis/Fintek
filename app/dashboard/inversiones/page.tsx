import { createClient } from '@/lib/supabase/server';
import { fetchAll } from '@/lib/supabase/fetchAll';
import { redirect } from 'next/navigation';
import InvestmentsView from '@/components/dashboard/InvestmentsView';
import { syncInvestmentContributions } from '@/lib/actions/investments';

export default async function InversionesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Antes de cargar: convierte en aportaciones las transferencias nuevas a/desde las cuentas
  // de inversión (pagos automáticos incluidos), para que no cuenten como ganancia.
  await syncInvestmentContributions();

  const [accountsRes, snapshotsRes, contributionsRes] = await Promise.all([
    supabase
      .from('accounts')
      .select('*, banks(name, color, logo_url)')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .eq('type', 'investment')
      .order('name'),
    fetchAll((from, to) => supabase
      .from('investment_snapshots')
      .select('id, account_id, value, snapshot_date')
      .eq('user_id', user.id)
      .order('snapshot_date', { ascending: true })
      .order('id')
      .range(from, to)),
    fetchAll((from, to) => supabase
      .from('investment_contributions')
      .select('*')
      .eq('user_id', user.id)
      .order('contribution_date', { ascending: true })
      .order('id')
      .range(from, to)),
  ]);

  const accounts = (accountsRes.data || []).map((acc: any) => ({
    ...acc,
    banks: Array.isArray(acc.banks) ? acc.banks[0] : acc.banks,
  }));

  return (
    <InvestmentsView
      accounts={accounts}
      snapshots={snapshotsRes.data || []}
      contributions={contributionsRes.data || []}
      userId={user.id}
    />
  );
}
