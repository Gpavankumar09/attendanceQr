
-- Roles
CREATE TYPE public.app_role AS ENUM ('admin', 'faculty', 'student');

CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles read all authed" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles update own" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles insert own" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);

CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user_roles read own" ON public.user_roles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

-- Signup trigger: create profile + default 'student' role
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  requested_role public.app_role;
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));

  requested_role := COALESCE((NEW.raw_user_meta_data->>'role')::public.app_role, 'student');
  IF requested_role = 'admin' THEN
    requested_role := 'student';
  END IF;
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, requested_role);
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Subjects
CREATE TABLE public.subjects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);
GRANT SELECT ON public.subjects TO authenticated;
GRANT ALL ON public.subjects TO service_role;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subjects read authed" ON public.subjects FOR SELECT TO authenticated USING (true);
CREATE POLICY "subjects admin write" ON public.subjects FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Sections
CREATE TABLE public.sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE
);
GRANT SELECT ON public.sections TO authenticated;
GRANT ALL ON public.sections TO service_role;
ALTER TABLE public.sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sections read authed" ON public.sections FOR SELECT TO authenticated USING (true);
CREATE POLICY "sections admin write" ON public.sections FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- Campus config (single row)
CREATE TABLE public.campus_config (
  id INT PRIMARY KEY DEFAULT 1,
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  radius_m INTEGER NOT NULL DEFAULT 50000000, -- placeholder: effectively worldwide
  allowed_ip_cidrs TEXT[] NOT NULL DEFAULT ARRAY['0.0.0.0/0']::TEXT[],
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT single_row CHECK (id = 1)
);
GRANT SELECT ON public.campus_config TO authenticated;
GRANT ALL ON public.campus_config TO service_role;
ALTER TABLE public.campus_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY "campus_config read authed" ON public.campus_config FOR SELECT TO authenticated USING (true);
CREATE POLICY "campus_config admin write" ON public.campus_config FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

INSERT INTO public.campus_config (id) VALUES (1);

-- Attendance sessions
CREATE TABLE public.attendance_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  faculty_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  subject_id UUID NOT NULL REFERENCES public.subjects(id),
  section_id UUID NOT NULL REFERENCES public.sections(id),
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  active BOOLEAN NOT NULL DEFAULT true,
  current_qr_token TEXT NOT NULL,
  qr_expires_at TIMESTAMPTZ NOT NULL
);
GRANT SELECT, INSERT, UPDATE ON public.attendance_sessions TO authenticated;
GRANT ALL ON public.attendance_sessions TO service_role;
ALTER TABLE public.attendance_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "sessions read authed" ON public.attendance_sessions FOR SELECT TO authenticated USING (true);
CREATE POLICY "sessions faculty insert" ON public.attendance_sessions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = faculty_id AND public.has_role(auth.uid(), 'faculty'));
CREATE POLICY "sessions faculty update own" ON public.attendance_sessions FOR UPDATE TO authenticated
  USING (auth.uid() = faculty_id) WITH CHECK (auth.uid() = faculty_id);

-- Attendance records
CREATE TABLE public.attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.attendance_sessions(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  marked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  status TEXT NOT NULL CHECK (status IN ('present','rejected')),
  reason TEXT,
  ip_address TEXT,
  gps_lat DOUBLE PRECISION,
  gps_lng DOUBLE PRECISION,
  device_fp TEXT,
  UNIQUE (session_id, student_id)
);
GRANT SELECT, INSERT ON public.attendance_records TO authenticated;
GRANT ALL ON public.attendance_records TO service_role;
ALTER TABLE public.attendance_records ENABLE ROW LEVEL SECURITY;
CREATE POLICY "records student read own" ON public.attendance_records FOR SELECT TO authenticated
  USING (student_id = auth.uid()
      OR EXISTS (SELECT 1 FROM public.attendance_sessions s WHERE s.id = session_id AND s.faculty_id = auth.uid())
      OR public.has_role(auth.uid(), 'admin'));
-- Inserts go through server function (service role), no client insert policy needed, but allow student to self-insert as a fallback:
CREATE POLICY "records student self insert" ON public.attendance_records FOR INSERT TO authenticated
  WITH CHECK (student_id = auth.uid());

CREATE INDEX idx_records_session ON public.attendance_records(session_id);
CREATE INDEX idx_sessions_active ON public.attendance_sessions(active, faculty_id);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_records;
ALTER PUBLICATION supabase_realtime ADD TABLE public.attendance_sessions;
