export default function Loading() {
  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-6 sm:px-6 lg:px-7">
      <div className="mx-auto max-w-[1160px] animate-pulse space-y-4">
        <div className="h-16 rounded-xl border border-[#e6ebf0] bg-white" />
        <div className="h-28 rounded-xl border border-[#e6ebf0] bg-white" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
          <div className="h-[420px] rounded-xl border border-[#e6ebf0] bg-white" />
          <div className="h-[420px] rounded-xl border border-[#e6ebf0] bg-white" />
        </div>
      </div>
    </main>
  );
}
