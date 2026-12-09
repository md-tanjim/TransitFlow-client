export default function Loading() {
  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-7 sm:px-6 lg:px-7">
      <div className="mx-auto max-w-[1160px] animate-pulse space-y-5">
        <div className="h-12 w-64 rounded bg-[#e7edf3]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-20 rounded-xl border border-[#e5eaf0] bg-white" />
          ))}
        </div>
        <div className="h-14 rounded-xl border border-[#e5eaf0] bg-white" />
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div key={index} className="h-32 rounded-xl border border-[#e5eaf0] bg-white" />
          ))}
        </div>
      </div>
    </main>
  );
}
