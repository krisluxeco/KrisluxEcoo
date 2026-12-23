export default function ProfileLoading() {
  return (
    <div className="min-h-screen bg-[#FAF7F2]" role="status" aria-label="Loading your account">
      <div className="h-[60px] bg-[#0D140F]" />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 space-y-4 animate-pulse">
        <div className="h-10 w-72 max-w-full rounded-lg bg-[#E8DDD0]" />
        <div className="h-24 rounded-xl bg-white border border-[#E8DDD0]" />
        <div className="h-48 rounded-xl bg-white border border-[#E8DDD0]" />
      </div>
    </div>
  );
}
