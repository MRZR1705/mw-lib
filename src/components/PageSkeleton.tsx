import { useEffect, useState } from 'react';

export type PageTab = 'catalog' | 'builder' | 'compare' | 'market';

interface PageSkeletonProps {
  tab: PageTab;
}

function Bone({ className }: { className: string }) {
  return <div className={`rounded-md bg-raised animate-pulse ${className}`} />;
}

export function PageSkeleton({ tab }: PageSkeletonProps) {
  const [visible, setVisible] = useState(false);

  // Anti-flash delay (~150ms) so fast chunk loads don't flicker harshly
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timer);
  }, [tab]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Loading ${tab} view`}
      className={`min-h-[60vh] transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {tab === 'catalog' && <CatalogSkeleton />}
      {tab === 'compare' && <CompareSkeleton />}
      {tab === 'builder' && <BuilderSkeleton />}
      {tab === 'market' && <MarketSkeleton />}
    </div>
  );
}

function CatalogSkeleton() {
  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <Bone className="hidden lg:block h-9 w-28 rounded-lg" />
          <Bone className="lg:hidden h-9 w-24 rounded-lg" />
          <Bone className="h-9 w-48 rounded-lg" />
          <Bone className="hidden sm:block h-4 w-16" />
        </div>
        <div className="flex items-center gap-2">
          <Bone className="h-9 w-28 rounded-lg" />
          <Bone className="size-9 rounded-lg" />
        </div>
      </div>

      {/* Sidebar + Card Grid */}
      <div className="flex items-start gap-6">
        <aside className="hidden lg:block w-64 shrink-0 bridge-panel rounded-xl p-4 space-y-5">
          <div className="flex items-center justify-between">
            <Bone className="h-4 w-16" />
            <Bone className="h-4 w-12" />
          </div>
          <div className="space-y-2 border-t border-line pt-4">
            <Bone className="h-4 w-12" />
            <Bone className="h-9 w-full rounded-lg" />
          </div>
          <div className="space-y-2 border-t border-line pt-4">
            <Bone className="h-4 w-14" />
            {Array.from({ length: 4 }).map((_, i) => (
              <Bone key={i} className="h-7 w-full rounded-lg" />
            ))}
          </div>
          <div className="space-y-2 border-t border-line pt-4">
            <Bone className="h-4 w-16" />
            {Array.from({ length: 5 }).map((_, i) => (
              <Bone key={i} className="h-7 w-full rounded-lg" />
            ))}
          </div>
        </aside>

        <div className="flex-1 min-w-0 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="bridge-panel rounded-xl overflow-hidden flex flex-col"
            >
              <div className="h-44 w-full bg-raised animate-pulse border-b border-line" />
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <Bone className="h-3.5 w-24" />
                  <Bone className="h-3.5 w-14" />
                </div>
                <div className="space-y-2">
                  <Bone className="h-5 w-3/4" />
                  <Bone className="h-3.5 w-1/3" />
                </div>
                <div className="space-y-2 border-t border-line pt-4">
                  <Bone className="h-3 w-16" />
                  <Bone className="h-6 w-28" />
                  <Bone className="h-1.5 w-full rounded-full" />
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2">
                  <Bone className="h-9 w-full rounded-lg" />
                  <Bone className="h-9 w-full rounded-lg" />
                  <Bone className="h-9 w-full rounded-lg" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CompareSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header & segmented controls */}
      <div className="flex flex-col gap-5 border-b border-line pb-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <Bone className="h-7 w-60" />
            <Bone className="h-4 w-72 max-w-full" />
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Bone className="h-9 w-44 rounded-lg" />
            <Bone className="h-9 w-40 rounded-lg" />
            <Bone className="h-9 w-28 rounded-lg" />
          </div>
        </div>

        {/* Unit A & Unit B cards (50% / 50%) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="bridge-panel rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <Bone className="h-3.5 w-16" />
                <Bone className="h-3.5 w-14" />
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-canvas border border-line p-2.5">
                <Bone className="w-14 h-10 shrink-0" />
                <div className="flex-1 space-y-1.5">
                  <Bone className="h-4 w-2/5" />
                  <Bone className="h-3 w-3/5" />
                </div>
              </div>
              <Bone className="h-9 w-full rounded-lg" />
            </div>
          ))}
        </div>
      </div>

      {/* Radar chart + head-to-head table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bridge-panel rounded-xl p-5 space-y-4">
          <div className="space-y-1.5">
            <Bone className="h-5 w-40" />
            <Bone className="h-3.5 w-56 max-w-full" />
          </div>
          <div className="h-72 flex items-center justify-center">
            <div className="size-52 rounded-full bg-raised animate-pulse" />
          </div>
        </div>

        <div className="lg:col-span-7 bridge-panel rounded-xl p-5 space-y-3">
          <Bone className="h-5 w-48 mb-4" />
          {Array.from({ length: 9 }).map((_, i) => (
            <div
              key={i}
              className="grid grid-cols-4 gap-3 py-2 border-b border-line last:border-b-0"
            >
              <Bone className="h-4 w-full" />
              <Bone className="h-4 w-16 ml-auto" />
              <Bone className="h-4 w-16 ml-auto" />
              <Bone className="h-4 w-14 ml-auto" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function BuilderSkeleton() {
  return (
    <div className="space-y-6">
      {/* Ship selector header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-line pb-5">
        <div className="flex items-center gap-3 flex-1 max-w-lg bridge-panel rounded-xl p-3">
          <Bone className="w-16 h-11 rounded-lg shrink-0" />
          <div className="flex-1 space-y-2">
            <Bone className="h-3 w-36" />
            <Bone className="h-5 w-48" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Bone className="h-9 w-36 rounded-lg" />
          <Bone className="h-9 w-20 rounded-lg" />
        </div>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bridge-panel rounded-xl p-5 space-y-3">
            <Bone className="h-3.5 w-24" />
            <Bone className="h-7 w-32" />
            <Bone className="h-3 w-20" />
          </div>
        ))}
      </div>

      {/* Slots list + sticky DPM summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          <Bone className="h-5 w-40" />
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bridge-panel rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <Bone className="h-4 w-28" />
                <Bone className="h-8 w-52 max-w-[60%] rounded-lg" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-line pt-3">
                <Bone className="h-7 w-full" />
                <Bone className="h-7 w-full" />
                <Bone className="h-7 w-full" />
                <Bone className="h-7 w-full" />
              </div>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 bridge-panel rounded-xl p-5 space-y-4">
          <div className="space-y-1.5">
            <Bone className="h-5 w-48" />
            <Bone className="h-3.5 w-64 max-w-full" />
          </div>
          <Bone className="h-56 w-full rounded-lg" />
          <div className="space-y-2.5 border-t border-line pt-3">
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-4/5" />
            <Bone className="h-4 w-3/5" />
          </div>
        </div>
      </div>
    </div>
  );
}

function MarketSkeleton() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-line pb-5">
        <div className="space-y-2">
          <Bone className="h-7 w-52" />
          <Bone className="h-4 w-80 max-w-full" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bone key={i} className="h-7 w-24 rounded-lg" />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="bridge-panel rounded-xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-line pb-3">
              <Bone className="h-5 w-40" />
              <Bone className="h-3.5 w-14" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Bone className="h-3.5 w-24" />
                <Bone className="h-11 w-full rounded-lg" />
              </div>
              <div className="space-y-2">
                <Bone className="h-3.5 w-28" />
                <Bone className="h-11 w-full rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 border-t border-line pt-5">
              <div className="space-y-2">
                <Bone className="h-3.5 w-20" />
                <Bone className="h-6 w-24" />
              </div>
              <div className="space-y-2">
                <Bone className="h-3.5 w-20" />
                <Bone className="h-6 w-24" />
              </div>
              <div className="hidden sm:block space-y-2">
                <Bone className="h-3.5 w-20" />
                <Bone className="h-6 w-24" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default PageSkeleton;
