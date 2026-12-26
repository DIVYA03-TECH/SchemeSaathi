import { Card, CardContent, CardFooter, CardHeader } from '../ui/card';
import { Skeleton } from '../ui/skeleton';

interface OpportunityCardSkeletonProps {
  count?: number;
}

export default function OpportunityCardSkeleton({
  count = 6,
}: OpportunityCardSkeletonProps) {
  return (
    <div
      aria-label="Loading opportunities"
      className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, index) => (
        <Card key={index} className="flex h-full flex-col justify-between">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-3">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
            <Skeleton className="mt-3 h-5 w-4/5" />
            <Skeleton className="mt-1.5 h-3.5 w-1/2" />
          </CardHeader>
          <CardContent className="space-y-4 pb-4">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-11/12" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-[#E5DEC9] pt-3 dark:border-[#75B9B3]/15">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          </CardContent>
          <CardFooter className="flex gap-2 border-t border-[#E5DEC9] pt-4 dark:border-[#75B9B3]/15">
            <Skeleton className="h-9 flex-1 rounded-[14px]" />
            <Skeleton className="h-9 flex-1 rounded-[14px]" />
            <Skeleton className="h-9 w-28 rounded-[14px]" />
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
