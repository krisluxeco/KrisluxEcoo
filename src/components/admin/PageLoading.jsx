/** Shown for a moment while an admin page opens. Same shape as the real pages, so nothing jumps. */
export default function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-3 animate-pulse">
      <div className="h-8 w-56 rounded-lg bg-[#E8DDD0]/70" />
      <div className="flex flex-wrap gap-1.5">{[0, 1, 2, 3, 4].map((i) => <div key={i} className="h-8 w-24 rounded-full bg-[#E8DDD0]/50" />)}</div>
      <div className="h-9 rounded-lg bg-[#E8DDD0]/40" />
      <div className="bg-white border border-[#E8DDD0] rounded-xl p-3 space-y-3">{[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="h-9 rounded bg-[#FAF7F2]" />)}</div>
    </div>
  );
}
