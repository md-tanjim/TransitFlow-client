export default function Loading() {
  return (
    <main className="min-h-screen bg-[#f7f9fc] px-4 py-7 sm:px-6 lg:px-7">
      <div className="mx-auto max-w-[1120px] animate-pulse space-y-4">
        <div className="h-4 w-44 rounded bg-[#e7edf3]" />
        <div className="h-24 rounded-xl bg-white" />
        <div className="h-24 rounded-xl bg-white" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.8fr)]">
          <div className="h-[440px] rounded-xl bg-white" />
          <div className="h-[360px] rounded-xl bg-white" />
        </div>
      </div>
    </main>
  );
}
