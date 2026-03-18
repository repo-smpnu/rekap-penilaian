-- Jalankan skrip ini untuk menambahkan kolom pengunci nilai
ALTER TABLE public.pengaturan
ADD COLUMN IF NOT EXISTS kunci_pts BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS kunci_pas BOOLEAN DEFAULT false;
