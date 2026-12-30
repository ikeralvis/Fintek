import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <div className="mx-auto max-w-5xl space-y-3 px-4 pt-6 md:px-6">
      <Skeleton className="h-9 w-32" />
      <Skeleton className="h-11 rounded-xl" />
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-24 rounded-2xl" />
    </div>
  );
}
