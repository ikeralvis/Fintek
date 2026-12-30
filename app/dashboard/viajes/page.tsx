import TripsView, { type TripsTab } from '@/components/dashboard/trips/TripsView';

const TABS: TripsTab[] = ['viajes', 'calendario', 'estadisticas'];

export default async function ViajesPage({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams;
  return <TripsView initialTab={TABS.find(t => t === vista) ?? 'viajes'} />;
}
