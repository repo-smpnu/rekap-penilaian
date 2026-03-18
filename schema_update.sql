-- Jalankan skrip ini melalui Supabase SQL Editor untuk fitur Pengaturan Global

CREATE TABLE IF NOT EXISTS public.pengaturan (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  tahun_ajaran TEXT NOT NULL,
  semester INTEGER NOT NULL CHECK (semester IN (1, 2)),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Masukkan pengaturan bawaan apabila belum ada
INSERT INTO public.pengaturan (id, tahun_ajaran, semester)
VALUES (1, '2024/2025', 1)
ON CONFLICT (id) DO NOTHING;

-- Aktifkan RLS
ALTER TABLE public.pengaturan ENABLE ROW LEVEL SECURITY;

-- Policy agar semua user yang login bisa Meliat (READ) pengaturan
CREATE POLICY "Semua user autentikasi bisa melihat pengaturan" ON public.pengaturan
  FOR SELECT USING (auth.uid() IS NOT NULL);

-- Policy agar hanya DMIN yang bisa Mengubah (UPDATE) pengaturan
CREATE POLICY "Admin bisa mengubah pengaturan" ON public.pengaturan
  FOR UPDATE USING (public.get_my_role() = 'admin');

-- Karena kita hanya butuh 1 baris, INSERT dan DELETE dilarang.
