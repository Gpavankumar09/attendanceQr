import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Html5Qrcode } from "html5-qrcode";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { markAttendance } from "@/lib/attendance.functions";

type Rec = {
  id: string;
  session_id: string;
  status: string;
  marked_at: string;
  reason: string | null;
};

export const Route = createFileRoute("/_authenticated/student")({
  head: () => ({ meta: [{ title: "Student — AttendAI" }] }),
  component: StudentPage,
});

function StudentPage() {
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [records, setRecords] = useState<Rec[]>([]);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const submittingRef = useRef(false);
  const markFn = useServerFn(markAttendance);

  const loadHistory = async () => {
    const { data } = await supabase
      .from("attendance_records")
      .select("*")
      .order("marked_at", { ascending: false })
      .limit(20);
    setRecords((data ?? []) as Rec[]);
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const stopScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        await scannerRef.current.clear();
      } catch {
        // ignore
      }
      scannerRef.current = null;
    }
    setScanning(false);
  };

  const submitScan = async (raw: string) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      const parsed = JSON.parse(raw) as { sid?: string; tok?: string };
      if (!parsed.sid || !parsed.tok) throw new Error("Invalid QR");

      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        if (!navigator.geolocation) return reject(new Error("Geolocation unavailable"));
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 });
      });

      const device_fp = `${navigator.userAgent}|${navigator.language}|${screen.width}x${screen.height}`;

      const result = await markFn({
        data: {
          session_id: parsed.sid,
          token: parsed.tok,
          gps_lat: position.coords.latitude,
          gps_lng: position.coords.longitude,
          device_fp: device_fp.slice(0, 500),
        },
      });

      if (result.status === "present") toast.success("Attendance marked — Present");
      else toast.error(`Rejected: ${result.reason ?? "Validation failed"}`);
      await loadHistory();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Scan failed");
    } finally {
      submittingRef.current = false;
      await stopScanner();
    }
  };

  const startScanner = async () => {
    setScanning(true);
    // Wait for the DOM node to mount
    await new Promise((r) => setTimeout(r, 50));
    try {
      const scanner = new Html5Qrcode("qr-reader");
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: "environment" },
        { fps: 10, qrbox: 250 },
        (decoded) => {
          submitScan(decoded);
        },
        () => {},
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Camera unavailable");
      setScanning(false);
    }
  };

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  const presentCount = records.filter((r) => r.status === "present").length;
  const pct = records.length > 0 ? Math.round((presentCount / records.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-muted/20 p-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">My attendance</h1>
            <p className="text-sm text-muted-foreground">Scan the QR displayed by your faculty.</p>
          </div>
          <Button variant="outline" onClick={signOut}>Sign out</Button>
        </header>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Scan QR</span>
              <Badge variant="secondary">{pct}% present</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!scanning ? (
              <Button size="lg" onClick={startScanner}>Start camera</Button>
            ) : (
              <>
                <div id="qr-reader" className="mx-auto w-full max-w-sm overflow-hidden rounded-lg border" />
                <Button variant="outline" onClick={stopScanner}>Cancel</Button>
              </>
            )}
            <p className="text-xs text-muted-foreground">
              Requires camera and location permission. Attendance is validated against QR expiry and campus geofence.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent history</CardTitle></CardHeader>
          <CardContent>
            {records.length === 0 ? (
              <p className="text-sm text-muted-foreground">No attendance recorded yet.</p>
            ) : (
              <ul className="divide-y">
                {records.map((r) => (
                  <li key={r.id} className="flex items-center justify-between py-2">
                    <div>
                      <div className="text-sm">{new Date(r.marked_at).toLocaleString()}</div>
                      {r.reason && <div className="text-xs text-muted-foreground">{r.reason}</div>}
                    </div>
                    <Badge variant={r.status === "present" ? "default" : "destructive"}>{r.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}