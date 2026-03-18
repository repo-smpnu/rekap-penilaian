import { supabase } from './supabase.js';

export async function getGlobalSettings() {
  const { data, error } = await supabase
    .from('pengaturan')
    .select('tahun_ajaran, semester, kunci_pts, kunci_pas')
    .eq('id', 1)
    .single();

  if (error || !data) {
    console.warn('Gagal memuat pengaturan global. Memakai pengaturan bawaan (2024/2025 Semester 1).', error?.message);
    return {
      tahun_ajaran: '2024/2025',
      semester: 1,
      kunci_pts: false,
      kunci_pas: false
    };
  }

  return data;
}

export async function updateGlobalSettings(tahun_ajaran, semester, kunci_pts = false, kunci_pas = false) {
  const { data, error } = await supabase
    .from('pengaturan')
    .update({ tahun_ajaran, semester, kunci_pts, kunci_pas, updated_at: new Date().toISOString() })
    .eq('id', 1)
    .select()
    .single();

  if (error) {
    throw error;
  }
  return data;
}
