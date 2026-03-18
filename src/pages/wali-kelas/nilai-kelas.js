import { supabase } from '../../lib/supabase.js';
import { getUser } from '../../lib/auth.js';
import { renderLayout } from '../../components/navbar.js';
import { DataTable } from '../../components/table.js';
import { exportCSV, exportPDF } from '../../components/export.js';
import { toast } from '../../components/toast.js';

export async function renderWkNilaiKelas(container) {
  const content = renderLayout(container, {
    title: 'Nilai Kelas',
    subtitle: 'Lihat dan ekspor nilai seluruh siswa di kelas Anda',
    actions: `
      <button class="btn btn-secondary btn-sm" id="export-csv-btn"><i class="ph ph-file-text"></i> CSV</button>
      <button class="btn btn-secondary btn-sm" id="export-pdf-btn">📑 PDF</button>
    `,
  });

  content.innerHTML = `<div class="card" id="nilai-table-card"><div class="loading-overlay"><div class="spinner"></div></div></div>`;

  const userId = getUser()?.id;
  const { data: wkData } = await supabase.from('wali_kelas').select('kelas_id').eq('guru_id', userId).maybeSingle();

  if (!wkData) {
    content.querySelector('#nilai-table-card').innerHTML = `
      <div class="empty-state" style="padding:40px">
        <div class="empty-icon"><i class="ph ph-buildings"></i></div><h3>Belum ditugaskan sebagai wali kelas</h3>
      </div>`;
    return;
  }

  let tableInstance;
  let allData = [];

  const { data, error } = await supabase
    .from('nilai')
    .select('*, siswa:siswa_id(nama,nisn), mapel:mapel_id(nama)')
    .eq('kelas_id', wkData.kelas_id)
    .order('updated_at', { ascending: false });

  if (error) { toast.error('Gagal Memuat', error.message); return; }

  allData = (data || []).map(n => ({
    ...n,
    siswa_nama: n.siswa?.nama || '-',
    siswa_nisn: n.siswa?.nisn || '-',
    mapel_nama: n.mapel?.nama || '-',
  }));

  const COLUMNS = [
    { label: '#', render: (r, i, idx) => idx + 1 },
    { label: 'Nama Siswa', key: 'siswa_nama' },
    { label: 'NISN', key: 'siswa_nisn' },
    { label: 'Mata Pelajaran', key: 'mapel_nama' },
    { label: 'Sem.', key: 'semester' },
    { label: 'Harian', render: r => r.nilai_harian ?? '-' },
    { label: 'Tugas', render: r => r.nilai_tugas ?? '-' },
    { label: 'PTS', render: r => r.nilai_pts ?? '-' },
    { label: 'PAS', render: r => r.nilai_pas ?? '-' },
    { label: 'Nilai Akhir', render: r => r.nilai_akhir != null ? `<strong class="badge ${nilaiToBadge(r.nilai_akhir)}">${r.nilai_akhir}</strong>` : '-' },
  ];

  tableInstance = new DataTable({ container: content.querySelector('#nilai-table-card'), columns: COLUMNS, data: allData, perPage: 30 });
  tableInstance.render();

  document.getElementById('export-csv-btn').addEventListener('click', () => {
    exportCSV(allData, [
      { label: 'Nama Siswa', key: 'siswa_nama' },
      { label: 'NISN', key: 'siswa_nisn' },
      { label: 'Mata Pelajaran', key: 'mapel_nama' },
      { label: 'Semester', key: 'semester' },
      { label: 'Nilai Harian', key: 'nilai_harian' },
      { label: 'Nilai Tugas', key: 'nilai_tugas' },
      { label: 'Nilai PTS', key: 'nilai_pts' },
      { label: 'Nilai PAS', key: 'nilai_pas' },
      { label: 'Nilai Akhir', key: 'nilai_akhir' },
    ], 'nilai-kelas.csv');
    toast.success('Export Berhasil', 'File CSV berhasil diunduh.');
  });
  document.getElementById('export-pdf-btn').addEventListener('click', () => {
    exportPDF(allData, [
      { label: 'Nama Siswa', key: 'siswa_nama' },
      { label: 'NISN', key: 'siswa_nisn' },
      { label: 'Mata Pelajaran', key: 'mapel_nama' },
      { label: 'Nilai Akhir', key: 'nilai_akhir' },
    ], 'nilai-kelas.pdf', 'Nilai Kelas');
    toast.success('Export Berhasil', 'File PDF berhasil diunduh.');
  });
}

function nilaiToBadge(v) {
  if (v >= 90) return 'badge-green';
  if (v >= 75) return 'badge-blue';
  if (v >= 60) return 'badge-yellow';
  return 'badge-red';
}
