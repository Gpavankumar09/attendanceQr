import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { QrCode, ShieldCheck, MapPin } from "lucide-react";

// No head() here: the home route inherits title/description/og/twitter from
// __root.tsx, and ships no og:image so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  component: Index,
});

// IMPORTANT: Replace this placeholder. See ./README.md for routing conventions.
function Index() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/40">
      <header className="mx-auto flex max-w-6xl items-center justify-between p-6">
        <div className="text-xl font-semibold">AttendAI</div>
        <div className="flex gap-2">
          <Button asChild variant="outline"><Link to="/auth">Sign in</Link></Button>
          <Button asChild><Link to="/auth">Get started</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-6 py-24 text-center">
        <h1 className="text-5xl font-bold tracking-tight sm:text-6xl">
          Attendance you can trust.
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          Dynamic QR codes, geofence checks, and one-scan enforcement keep proxy attendance out — automatically.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button asChild size="lg"><Link to="/auth">Launch app</Link></Button>
        </div>
        <div className="mt-16 grid grid-cols-1 gap-6 text-left sm:grid-cols-3">
          <Feature icon={<QrCode className="h-5 w-5" />} title="Rotating QR" body="A fresh QR every 60 seconds — screenshots die instantly." />
          <Feature icon={<MapPin className="h-5 w-5" />} title="Geofence" body="Scans outside the campus radius are rejected server-side." />
          <Feature icon={<ShieldCheck className="h-5 w-5" />} title="Anti-proxy" body="One scan per student per session, device fingerprint logged." />
        </div>
      </main>
    </div>
  );
}

function Feature({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="rounded-lg border bg-card p-5">
      <div className="mb-2 inline-flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
        {icon}
      </div>
      <div className="font-semibold">{title}</div>
      <div className="mt-1 text-sm text-muted-foreground">{body}</div>
    </div>
  );
}
