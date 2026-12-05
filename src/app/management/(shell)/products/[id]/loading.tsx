/**
 * Loading UI for /management/products/[id] mirroring header, chips, chart, and table.
 */

import {
  LoadingRegion,
  Skeleton,
  SkeletonHeading,
  SkeletonTable,
} from "@/app/skeleton"

export default function ProductDetailLoading() {
  return (
    <LoadingRegion>
      <main>
        <Skeleton className="h-4 w-24" />
        <SkeletonHeading />

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Skeleton className="h-6 w-40 rounded-full" />
          <Skeleton className="h-6 w-24 rounded-full" />
          <Skeleton className="h-6 w-36 rounded-full" />
          <Skeleton className="h-6 w-56 rounded-full" />
        </div>

        <section className="mt-4 rounded-2xl border border-line bg-surface p-4 shadow-e1">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="mt-3 h-24 w-full max-w-[520px]" />
        </section>

        <SkeletonTable cols={3} rows={6} className="mt-4" />
      </main>
    </LoadingRegion>
  )
}
