import { redirect } from 'next/navigation';
import { format } from 'date-fns';
import { createClient } from '@/lib/supabase/server';
import { fetchAll } from '@/lib/supabase/fetchAll';
import NetWorthView from '@/components/dashboard/NetWorthView';
import { planContributionSync, type InvContribution, type InvSnapshot, type InvTransfer } from '@/lib/investments';
import type { NwTx } from '@/lib/netWorth';

export default async function GraficosPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const today = format(new Date(), 'yyyy-MM-dd');
  const yearStart = `${today.slice(0, 4)}-01-01`;

  const [accountsRes, txRes, snapshotsRes, contributionsRes] = await Promise.all([
    supabase.from('accounts').select('*, banks(name)').eq('user_id', user.id).eq('is_active', true),
    fetchAll<NwTx & { id: string }>((from, to) => supabase
      .from('transactions')
      .select('id, account_id, related_account_id, type, amount, transaction_date')
      .eq('user_id', user.id)
      .gte('transaction_date', yearStart)
      .order('id')
      .range(from, to)),
    fetchAll<InvSnapshot>((from, to) => supabase
      .from('investment_snapshots')
      .select('id, account_id, value, snapshot_date')
      .eq('user_id', user.id)
      .order('id')
      .range(from, to)),
    fetchAll<InvContribution>((from, to) => supabase
      .from('investment_contributions')
      .select('*')
      .eq('user_id', user.id)
      .order('id')
      .range(from, to)),
  ]);

  const accounts = (accountsRes.data || []).map((acc: any) => ({
    id: acc.id as string,
    name: acc.name as string,
    type: acc.type as string | null,
    current_balance: Number(acc.current_balance),
    bankName: ((Array.isArray(acc.banks) ? acc.banks[0] : acc.banks)?.name ?? 'Otros') as string,
  }));

  // Transferencias a inversión que aún no tienen aportación (eso se guarda al abrir Inversiones):
  // se calculan aquí sin escribir nada, para no contarlas como ganancia.
  // Sin la tabla o columna (SQL de inversiones sin aplicar) se sigue sin esos datos.
  let contributions = contributionsRes.data;
  if (!contributionsRes.error) {
    const { inserts } = planContributionSync({
      accounts: (accountsRes.data || []).filter((a: any) => a.type === 'investment'),
      transfers: txRes.data.filter(t => t.type === 'transfer') as InvTransfer[],
      contributions,
      today,
    });
    contributions = [...contributions, ...inserts.map((c, i) => ({ ...c, id: `new-${i}` }))];
  }

  return (
    <NetWorthView
      accounts={accounts}
      data={{ transactions: txRes.data, snapshots: snapshotsRes.data, contributions }}
      today={today}
      incomplete={!!accountsRes.error || !!txRes.error}
    />
  );
}
