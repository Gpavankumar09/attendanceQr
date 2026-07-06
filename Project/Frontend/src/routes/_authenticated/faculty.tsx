import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { QRCodeCanvas } from "qrcode.react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { startSession, rotateQr, endSession } from "@/lib/attendance.functions";

type Session = { id: string; subject_id: string; section_id: string; current_qr_token: string; qr_expires_at: string; active: boolean };
type Subject = { id: string; code: string; name: string };
type Section = { id: string; name: string };
type Record = { id: string; student_id: string; status: string; marked_at: string; reason: string | null };

export const Route = createFileRoute("/_authenticated/faculty")({
  head: () => ({ meta: [{ title: "Faculty — AttendAI" }] }),
  component: FacultyPage,
});

function FacultyPage() {
  const navigate = useNavigate();
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [sections, setSections] = useState<Section[]>([]);
  const [subjectId, setSubjectId] = useState<string>("");
  const [sectionId, setSectionId] = useState<string>("");
  const [session, setSession] = useState<Session | null>(null);
  const [records, setRecords] = useState<Record[]>([]);
  const [nameById, setNameById] = useState<Map<string, string>>(new Map());
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [starting, setStarting] = useState(false);

  const startFn = useServerFn(startSession);
  const rotateFn = useServerFn(rotateQr);
  const endFn = useServerFn(endSession);

  useEffect(() => {
    supabase.from("subjects").select("*").order("code").then(({ data }) => setSubjects(data ?? []));
    supabase.from("sections").select("*").order("name").then(({ data }) => setSections(data ?? []));
  }, []);

  // Countdown + auto-rotate QR
  useEffect(() => {
    if (!session?.active) return;
    const tick = () => {
      const remaining = Math.max(0, Math.round((new Date(session.qr_expires_at).getTime() - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        rotateFn({ data: { session_id: session.id } })
          .then((s) => s && setSession(s as Session))
          .catch(() => {});
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [session, rotateFn]);

  // Realtime subscription to records for this session
  useEffect(() => {
    if (!session) return;
    supabase
      .from("attendance_records")
      .select("*")
      .eq("session_id", session.id)
      .order("marked_at", { ascending: false })
      .then(({ data }) => setRecords((data ?? []) as Record[]));

    const channel = supabase
      .channel(`records-${session.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "attendance_records", filter: `session_id=eq.${session.id}` },
        (payload) => setRecords((prev) => [payload.new as Record, ...prev]),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [session]);

  // Load names for records
  useEffect(() => {
    const missing = records.map((r) => r.student_id).filter((id) => !nameById.has(id));
    if (missing.length === 0) return;
    supabase.from("profiles").select("id,full_name").in("id", missing).then(({ data }) => {
      if (!data) return;
      setNameById((prev) => {
        const next = new Map(prev);
        data.forEach((p) => next.set(p.id, p.full_name || "Unnamed"));
        return next;
      });
    });
  }, [records, nameById]);

  const presentCount = useMemo(() => records.filter((r) => r.status === "present").length, [records]);

  const handleStart = async () => {
    if (!subjectId || !sectionId) return toast.error("Pick subject and section");
    setStarting(true);
    try {
      const s = await startFn({ data: { subject_id: subjectId, section_id: sectionId } });
      setSession(s as Session);
      toast.success("Session started");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to start");
    } finally {
      setStarting(false);
    }
  };

  const handleEnd = async () => {
    if (!session) return;
    await endFn({ data: { session_id: session.id } });
    setSession(null);
    setRecords([]);
    toast.success("Session ended");
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  const qrPayload = session
    ? JSON.stringify({ sid: session.id, tok: session.current_qr_token })
    : "";

  return (
    <div className="min-h-screen bg-muted/20 p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Faculty console</h1>
            <p className="text-sm text-muted-foreground">Start a session and display the QR to your class.</p>
          </div>
          <Button variant="outline" onClick={signOut}>Sign out</Button>
        </header>

        {!session ? (
          <Card>
            <CardHeader><CardTitle>New attendance session</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label>Subject</Label>
                  <Select value={subjectId} onValueChange={setSubjectId}>
                    <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
                    <SelectContent>
                      {subjects.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.code} — {s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Section</Label>
                  <Select value={sectionId} onValueChange={setSectionId}>
                    <SelectTrigger><SelectValue placeholder="Select section" /></SelectTrigger>
                    <SelectContent>
                      {sections.map((s) => (
                        <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button onClick={handleStart} disabled={starting} size="lg">
                {starting ? "Starting..." : "Start session"}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Live QR</span>
                  <Badge variant={secondsLeft > 10 ? "default" : "destructive"}>{secondsLeft}s</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col items-center gap-4">
                <div className="rounded-lg bg-white p-4">
                  <QRCodeCanvas value={qrPayload} size={280} level="M" />
                </div>
                <p className="text-center text-sm text-muted-foreground">
                  QR regenerates every 60s. Students must scan while it's live.
                </p>
                <Button variant="destructive" onClick={handleEnd}>End session</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center justify-between">
                  <span>Present</span>
                  <Badge variant="secondary">{presentCount}</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {records.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Waiting for scans…</p>
                ) : (
                  <ul className="divide-y">
                    {records.map((r) => (
                      <li key={r.id} className="flex items-center justify-between py-2">
                        <div>
                          <div className="text-sm font-medium">{nameById.get(r.student_id) ?? "Loading…"}</div>
                          <div className="text-xs text-muted-foreground">
                            {new Date(r.marked_at).toLocaleTimeString()}
                            {r.reason ? ` — ${r.reason}` : ""}
                          </div>
                        </div>
                        <Badge variant={r.status === "present" ? "default" : "destructive"}>{r.status}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}