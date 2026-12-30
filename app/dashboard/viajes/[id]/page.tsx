import TripDetailView from '@/components/dashboard/trips/TripDetailView';

export default async function ViajePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ nuevo?: string }>;
}) {
  const [{ id }, { nuevo }] = await Promise.all([params, searchParams]);
  return <TripDetailView key={id} tripId={id} isNew={nuevo === '1'} />;
}
