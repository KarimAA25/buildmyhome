import { getHealth } from "@/lib/apiClient";
import { EdenFrameLogo } from "@/components/brand/EdenFrameLogo";

export default async function StatusPage() {
  const health = await getHealth();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <a href="/" aria-label="EdenFrame home">
        <EdenFrameLogo markClassName="h-9 w-9" textClassName="text-2xl" />
      </a>
      <div className="card flex flex-col items-center gap-2 px-8 py-6">
        <h1 className="font-display text-xl font-semibold">System Status</h1>
        <p className="flex items-center gap-2 text-sm text-cream/55">
          <span className="h-2 w-2 animate-pulse rounded-full bg-eden" />
          API status: <span className="font-mono text-eden">{health.status}</span>
        </p>
        <p className="font-mono text-xs text-cream/35">{health.timestamp}</p>
      </div>
    </main>
  );
}
