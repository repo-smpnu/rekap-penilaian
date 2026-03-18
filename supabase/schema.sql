-- =============================================================
-- REKAP NILAI SISWA -- Database Schema
-- Run this in Supabase SQL Editor
-- =============================================================

-- 1. PROFILES (linked to auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'kepala_sekolah', 'wali_kelas', 'guru')),
  nip TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. KELAS (Classes)
CREATE TABLE IF NOT EXISTS public.kelas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL,
  tingkat INTEGER NOT NULL CHECK (tingkat BETWEEN 1 AND 12),
  tahun_ajaran TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. MATA PELAJARAN (Subjects)
CREATE TABLE IF NOT EXISTS public.mata_pelajaran (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nama TEXT NOT NULL,
  kode TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. SISWA (Students)
CREATE TABLE IF NOT EXISTS public.siswa (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nisn TEXT UNIQUE NOT NULL,
  nama TEXT NOT NULL,
  kelas_id UUID REFERENCES public.kelas(id) ON DELETE SET NULL,
  jenis_kelamin TEXT CHECK (jenis_kelamin IN ('L', 'P')),
  tanggal_lahir DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. GURU_MAPEL_KELAS (Teacher assignments)
CREATE TABLE IF NOT EXISTS public.guru_mapel_kelas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guru_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  mapel_id UUID REFERENCES public.mata_pelajaran(id) ON DELETE CASCADE,
  kelas_id UUID REFERENCES public.kelas(id) ON DELETE CASCADE,
  tahun_ajaran TEXT NOT NULL,
  UNIQUE(guru_id, mapel_id, kelas_id, tahun_ajaran)
);

-- 6. WALI_KELAS
CREATE TABLE IF NOT EXISTS public.wali_kelas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guru_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  kelas_id UUID REFERENCES public.kelas(id) ON DELETE CASCADE,
  tahun_ajaran TEXT NOT NULL,
  UNIQUE(kelas_id, tahun_ajaran)
);

-- 7. BOBOT NILAI (Grade weights)
CREATE TABLE IF NOT EXISTS public.bobot_nilai (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tahun_ajaran TEXT NOT NULL UNIQUE,
  bobot_harian NUMERIC NOT NULL DEFAULT 10,
  bobot_tugas NUMERIC NOT NULL DEFAULT 30,
  bobot_pts NUMERIC NOT NULL DEFAULT 30,
  bobot_pas NUMERIC NOT NULL DEFAULT 30,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. NILAI (Grades)
CREATE TABLE IF NOT EXISTS public.nilai (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siswa_id UUID REFERENCES public.siswa(id) ON DELETE CASCADE,
  mapel_id UUID REFERENCES public.mata_pelajaran(id) ON DELETE CASCADE,
  kelas_id UUID REFERENCES public.kelas(id) ON DELETE CASCADE,
  guru_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  semester INTEGER NOT NULL CHECK (semester IN (1, 2)),
  tahun_ajaran TEXT NOT NULL,
  nilai_harian NUMERIC CHECK (nilai_harian BETWEEN 0 AND 100),
  nilai_tugas NUMERIC CHECK (nilai_tugas BETWEEN 0 AND 100),
  nilai_pts NUMERIC CHECK (nilai_pts BETWEEN 0 AND 100),
  nilai_pas NUMERIC CHECK (nilai_pas BETWEEN 0 AND 100),
  nilai_akhir NUMERIC GENERATED ALWAYS AS (
    NULL
  ) STORED,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(siswa_id, mapel_id, kelas_id, semester, tahun_ajaran)
);

-- Drop the generated column and re-add as regular column
ALTER TABLE public.nilai DROP COLUMN IF EXISTS nilai_akhir;
ALTER TABLE public.nilai ADD COLUMN nilai_akhir NUMERIC;

-- 9. CATATAN SISWA (Student notes by wali kelas)
CREATE TABLE IF NOT EXISTS public.catatan_siswa (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  siswa_id UUID REFERENCES public.siswa(id) ON DELETE CASCADE,
  wali_kelas_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  semester INTEGER NOT NULL CHECK (semester IN (1, 2)),
  tahun_ajaran TEXT NOT NULL,
  catatan TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(siswa_id, semester, tahun_ajaran)
);

-- =============================================================
-- ROW LEVEL SECURITY
-- =============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mata_pelajaran ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.siswa ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guru_mapel_kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wali_kelas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bobot_nilai ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nilai ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catatan_siswa ENABLE ROW LEVEL SECURITY;

-- Helper function to get current user's role
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS TEXT AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$ LANGUAGE SQL SECURITY DEFINER;

-- PROFILES policies
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT USING (id = auth.uid());

CREATE POLICY "Admin can view all profiles" ON public.profiles
  FOR SELECT USING (public.get_my_role() IN ('admin', 'kepala_sekolah'));

CREATE POLICY "Admin can insert profiles" ON public.profiles
  FOR INSERT WITH CHECK (public.get_my_role() = 'admin');

CREATE POLICY "Admin can update profiles" ON public.profiles
  FOR UPDATE USING (public.get_my_role() = 'admin');

CREATE POLICY "Admin can delete profiles" ON public.profiles
  FOR DELETE USING (public.get_my_role() = 'admin');

CREATE POLICY "Users can update own profile" ON public.profiles
  FOR UPDATE USING (id = auth.uid());

-- KELAS policies (all authenticated users can read)
CREATE POLICY "All authenticated can read kelas" ON public.kelas
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admin can manage kelas" ON public.kelas
  FOR ALL USING (public.get_my_role() = 'admin');

-- MATA PELAJARAN policies
CREATE POLICY "All authenticated can read mapel" ON public.mata_pelajaran
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admin can manage mapel" ON public.mata_pelajaran
  FOR ALL USING (public.get_my_role() = 'admin');

-- SISWA policies
CREATE POLICY "Admin and KS can view all siswa" ON public.siswa
  FOR SELECT USING (public.get_my_role() IN ('admin', 'kepala_sekolah'));

CREATE POLICY "WK can view siswa in their class" ON public.siswa
  FOR SELECT USING (
    public.get_my_role() = 'wali_kelas' AND
    kelas_id IN (
      SELECT kelas_id FROM public.wali_kelas
      WHERE guru_id = auth.uid()
    )
  );

CREATE POLICY "Guru can view siswa in their assigned classes" ON public.siswa
  FOR SELECT USING (
    public.get_my_role() = 'guru' AND
    kelas_id IN (
      SELECT kelas_id FROM public.guru_mapel_kelas
      WHERE guru_id = auth.uid()
    )
  );

CREATE POLICY "Admin can manage siswa" ON public.siswa
  FOR ALL USING (public.get_my_role() = 'admin');

-- GURU_MAPEL_KELAS policies
CREATE POLICY "All authenticated can read guru_mapel_kelas" ON public.guru_mapel_kelas
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admin can manage guru_mapel_kelas" ON public.guru_mapel_kelas
  FOR ALL USING (public.get_my_role() = 'admin');

-- WALI_KELAS policies
CREATE POLICY "All authenticated can read wali_kelas" ON public.wali_kelas
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admin can manage wali_kelas" ON public.wali_kelas
  FOR ALL USING (public.get_my_role() = 'admin');

-- BOBOT NILAI policies
CREATE POLICY "All authenticated can read bobot" ON public.bobot_nilai
  FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admin can manage bobot" ON public.bobot_nilai
  FOR ALL USING (public.get_my_role() = 'admin');

-- NILAI policies
CREATE POLICY "Admin and KS can view all nilai" ON public.nilai
  FOR SELECT USING (public.get_my_role() IN ('admin', 'kepala_sekolah'));

CREATE POLICY "WK can view nilai in their class" ON public.nilai
  FOR SELECT USING (
    public.get_my_role() = 'wali_kelas' AND
    kelas_id IN (
      SELECT kelas_id FROM public.wali_kelas WHERE guru_id = auth.uid()
    )
  );

CREATE POLICY "Guru can manage nilai they entered" ON public.nilai
  FOR ALL USING (
    public.get_my_role() = 'guru' AND
    guru_id = auth.uid()
  );

CREATE POLICY "Guru can insert nilai" ON public.nilai
  FOR INSERT WITH CHECK (
    public.get_my_role() = 'guru' AND
    guru_id = auth.uid() AND
    (mapel_id, kelas_id) IN (
      SELECT mapel_id, kelas_id FROM public.guru_mapel_kelas WHERE guru_id = auth.uid()
    )
  );

-- CATATAN SISWA policies
CREATE POLICY "Admin and KS can view all catatan" ON public.catatan_siswa
  FOR SELECT USING (public.get_my_role() IN ('admin', 'kepala_sekolah'));

CREATE POLICY "WK can manage catatan in their class" ON public.catatan_siswa
  FOR ALL USING (wali_kelas_id = auth.uid());

-- =============================================================
-- INITIAL DATA: Default bobot nilai
-- =============================================================
INSERT INTO public.bobot_nilai (tahun_ajaran, bobot_harian, bobot_tugas, bobot_pts, bobot_pas)
VALUES ('2024/2025', 10, 30, 30, 30)
ON CONFLICT (tahun_ajaran) DO NOTHING;

-- =============================================================
-- FUNCTION: Auto-calculate nilai_akhir on insert/update
-- =============================================================
CREATE OR REPLACE FUNCTION public.calculate_nilai_akhir()
RETURNS TRIGGER AS $$
DECLARE
  v_bobot RECORD;
BEGIN
  SELECT bobot_harian, bobot_tugas, bobot_pts, bobot_pas
  INTO v_bobot
  FROM public.bobot_nilai
  WHERE tahun_ajaran = NEW.tahun_ajaran
  LIMIT 1;

  IF v_bobot IS NULL THEN
    -- Fallback default weights
    NEW.nilai_akhir := ROUND(
      (COALESCE(NEW.nilai_harian, 0) * 0.10 +
       COALESCE(NEW.nilai_tugas, 0) * 0.30 +
       COALESCE(NEW.nilai_pts, 0) * 0.30 +
       COALESCE(NEW.nilai_pas, 0) * 0.30)::NUMERIC, 2
    );
  ELSE
    NEW.nilai_akhir := ROUND(
      (COALESCE(NEW.nilai_harian, 0) * v_bobot.bobot_harian / 100 +
       COALESCE(NEW.nilai_tugas, 0) * v_bobot.bobot_tugas / 100 +
       COALESCE(NEW.nilai_pts, 0) * v_bobot.bobot_pts / 100 +
       COALESCE(NEW.nilai_pas, 0) * v_bobot.bobot_pas / 100)::NUMERIC, 2
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_calculate_nilai_akhir
  BEFORE INSERT OR UPDATE ON public.nilai
  FOR EACH ROW EXECUTE FUNCTION public.calculate_nilai_akhir();
