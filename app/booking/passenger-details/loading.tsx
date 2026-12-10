import GlobalNavbar from "@/components/layout/global-navbar";

export default function Loading() {
  return (
    <div className="min-h-screen bg-background">
      <GlobalNavbar />
      <main className="px-4 py-6 sm:px-6 lg:px-7">
        <div className="mx-auto max-w-[1160px] animate-pulse space-y-4">
          <div className="h-16 rounded-xl border border-border bg-card" />
          <div className="h-28 rounded-xl border border-border bg-card" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(320px,0.8fr)]">
            <div className="h-[420px] rounded-xl border border-border bg-card" />
            <div className="h-[420px] rounded-xl border border-border bg-card" />
          </div>
        </div>
      </main>
    </div>
  );
}
