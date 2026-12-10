import GlobalNavbar from "@/components/layout/global-navbar";

export default function Loading() {
  return (
    <div className="min-h-screen bg-background">
      <GlobalNavbar />
      <main className="px-4 py-7 sm:px-6 lg:px-7">
        <div className="mx-auto max-w-[1120px] animate-pulse space-y-4">
          <div className="h-4 w-44 rounded bg-muted" />
          <div className="h-24 rounded-xl bg-card" />
          <div className="h-24 rounded-xl bg-card" />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(300px,0.8fr)]">
            <div className="h-[440px] rounded-xl bg-card" />
            <div className="h-[360px] rounded-xl bg-card" />
          </div>
        </div>
      </main>
    </div>
  );
}
