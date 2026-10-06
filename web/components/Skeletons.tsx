export function JobCardSkeleton() {
  return (
    <div className="border-b border-line px-4 py-3.5">
      <div className="flex gap-3">
        <div className="skeleton h-10 w-10 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <div className="skeleton h-3.5 w-3/5 rounded" />
          <div className="skeleton mt-2 h-3 w-2/5 rounded" />
          <div className="mt-3 flex gap-1.5">
            <div className="skeleton h-4 w-14 rounded-full" />
            <div className="skeleton h-4 w-16 rounded-full" />
            <div className="skeleton h-4 w-10 rounded-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function JobListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <JobCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function DetailSkeleton() {
  return (
    <div className="p-6" aria-hidden>
      <div className="flex items-center gap-3">
        <div className="skeleton h-12 w-12 rounded-xl" />
        <div className="flex-1">
          <div className="skeleton h-5 w-3/5 rounded" />
          <div className="skeleton mt-2 h-3.5 w-2/5 rounded" />
        </div>
      </div>
      <div className="mt-6 flex gap-2">
        <div className="skeleton h-6 w-20 rounded-full" />
        <div className="skeleton h-6 w-24 rounded-full" />
        <div className="skeleton h-6 w-16 rounded-full" />
      </div>
      <div className="mt-6 space-y-2.5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="skeleton h-3.5 rounded" style={{ width: `${92 - i * 7}%` }} />
        ))}
      </div>
    </div>
  );
}
