export default function Loading() {
  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-6 sm:px-6 lg:px-7">
      <div className="mx-auto max-w-[1160px] animate-pulse space-y-4">
        <div className="h-4 w-48 rounded bg-[#e8edf2]" />
        <div className="h-28 rounded-xl border border-[#e7ebf0] bg-white" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.85fr)]">
          <div className="h-[620px] rounded-xl border border-[#e7ebf0] bg-white" />
          <div className="h-[390px] rounded-xl border border-[#e7ebf0] bg-white" />
        </div>
      </div>
    </main>
  );
}
