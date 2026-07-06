import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const QR_TTL_SECONDS = 60;

function genToken() {
  return crypto.randomUUID().replace(/-/g, "") + Date.now().toString(36);
}

function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export const startSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z.object({ subject_id: z.string().uuid(), section_id: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: isFaculty } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "faculty",
    });
    if (!isFaculty) throw new Error("Only faculty can start sessions");

    const token = genToken();
    const expires = new Date(Date.now() + QR_TTL_SECONDS * 1000).toISOString();
    const { data: session, error } = await supabase
      .from("attendance_sessions")
      .insert({
        faculty_id: userId,
        subject_id: data.subject_id,
        section_id: data.section_id,
        current_qr_token: token,
        qr_expires_at: expires,
        active: true,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return session;
  });

export const rotateQr = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ session_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const token = genToken();
    const expires = new Date(Date.now() + QR_TTL_SECONDS * 1000).toISOString();
    const { data: session, error } = await supabase
      .from("attendance_sessions")
      .update({ current_qr_token: token, qr_expires_at: expires })
      .eq("id", data.session_id)
      .eq("faculty_id", userId)
      .eq("active", true)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return session;
  });

export const endSession = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ session_id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("attendance_sessions")
      .update({ active: false, ended_at: new Date().toISOString() })
      .eq("id", data.session_id)
      .eq("faculty_id", userId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const markAttendance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        session_id: z.string().uuid(),
        token: z.string().min(1),
        gps_lat: z.number(),
        gps_lng: z.number(),
        device_fp: z.string().max(500),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: isStudent } = await supabase.rpc("has_role", {
      _user_id: userId,
      _role: "student",
    });
    if (!isStudent) throw new Error("Only students can mark attendance");

    const { data: session } = await supabase
      .from("attendance_sessions")
      .select("*")
      .eq("id", data.session_id)
      .maybeSingle();

    const { data: campus } = await supabase
      .from("campus_config")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    const insertRejection = async (reason: string) => {
      await supabase.from("attendance_records").insert({
        session_id: data.session_id,
        student_id: userId,
        status: "rejected",
        reason,
        gps_lat: data.gps_lat,
        gps_lng: data.gps_lng,
        device_fp: data.device_fp,
      });
      return { status: "rejected" as const, reason };
    };

    if (!session) return { status: "rejected" as const, reason: "Session not found" };
    if (!session.active) return insertRejection("Session has ended");
    if (session.current_qr_token !== data.token) return insertRejection("Expired or invalid QR");
    if (new Date(session.qr_expires_at).getTime() < Date.now())
      return insertRejection("QR code expired");

    if (campus && campus.radius_m > 0) {
      const dist = distanceMeters(
        campus.latitude,
        campus.longitude,
        data.gps_lat,
        data.gps_lng,
      );
      if (dist > campus.radius_m) return insertRejection("Outside campus geofence");
    }

    const { error } = await supabase.from("attendance_records").insert({
      session_id: data.session_id,
      student_id: userId,
      status: "present",
      gps_lat: data.gps_lat,
      gps_lng: data.gps_lng,
      device_fp: data.device_fp,
    });
    if (error) {
      if (error.code === "23505") return { status: "rejected" as const, reason: "Already marked" };
      throw new Error(error.message);
    }
    return { status: "present" as const };
  });