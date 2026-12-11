import { LoadingRegion, Skeleton, SkeletonCircle, SkeletonText } from "@/app/skeleton"

export default function Loading() {
  return (
    <LoadingRegion className="space-y-4">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="card">
          <div className="card-body">
            <div className="flex items-start gap-3">
              <SkeletonCircle className="h-10 w-10" />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
            <SkeletonText lines={3} className="mt-4" />
          </div>
        </div>
      ))}
    </LoadingRegion>
  )
}
