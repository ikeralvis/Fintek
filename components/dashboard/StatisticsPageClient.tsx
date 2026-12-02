'use client';

import { useDashboard } from '@/lib/DashboardContext';
import StatisticsView from './StatisticsView';
import type { StatTx } from '@/lib/statistics';

export default function StatisticsPageClient() {
  // Gastos compartidos a su parte y sin reembolsos: las estadísticas reflejan lo que gastas tú.
  const { analysisTransactions: transactions, accounts, categories, userId } = useDashboard();

  return (
    <StatisticsView
      transactions={transactions as unknown as StatTx[]}
      accounts={accounts}
      categories={categories}
      userId={userId}
    />
  );
}
