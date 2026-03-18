import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { createExcelImporter } from '../../components/excel-importer.js';
import { toast } from '../../components/toast.js';
import { getGlobalSettings } from '../../lib/settings.js';

export async function renderImportNilai(container) {
  const content = renderLayout(container, {
    title: 'Import Data Nilai',
    subtitle: 'Import nilai siswa secara massal dari file Excel',
  });

  content.innerHTML = `
    <div style="max-width:800px">
      <div class="card" style="margin-bottom:20px">
        <div class="card-body">
          <h3 style="font-size:14px;font-weight:600;margin-bottom:10px;"><i class="ph ph-clipboard-text"></i> Panduan Import Nilai</h3>
          <ul style="font-size:13px;color:var(--gray-600);line-height:2;padding-left:16px;">
            <li>Kolom wajib: <strong>NISN</strong>, <strong>Nama Mapel</strong>, <strong>Semester</strong>.</li>
            <li>Nilai akhir akan dihitung otomatis berdasarkan bobot yang telah dikonfigurasi.</li>
            <li>Semester diisi dengan angka: <strong>1</strong> atau <strong>2</strong>.</li>
            <li>Kolom nilai: <strong>Nilai Harian</strong>, <strong>Nilai Tugas</strong>, <strong>Nilai PTS</strong>, <strong>Nilai PAS</strong> (0-100).</li>
          </ul>
        </div>
      </div>
      <div id="importer-wrapper"></div>
    </div>
  `;

  // Preload lookup maps
  const [siswaRes, mapelRes, kelasRes, bobotRes] = await Promise.all([
    supabase.from('siswa').select('id,nisn,kelas_id'),
    supabase.from('mata_pelajaran').select('id,nama'),
    supabase.from('kelas').select('id,tahun_ajaran'),
    supabase.from('bobot_nilai').select('*').order('tahun_ajaran', { ascending: false }).limit(1),
  ]);

  const siswaMap = {};
  (siswaRes.data || []).forEach(s => { siswaMap[s.nisn] = s; });
  const mapelMap = {};
  (mapelRes.data || []).forEach(m => { mapelMap[m.nama.toLowerCase().trim()] = m.id; });
  const kelasMap = {};
  (kelasRes.data || []).forEach(k => { kelasMap[k.id] = k.tahun_ajaran; });
  const currentBobot = bobotRes.data?.[0];
  const settings = await getGlobalSettings();
  const tahunAjaran = currentBobot?.tahun_ajaran || settings.tahun_ajaran;

  createExcelImporter({
    container: content.querySelector('#importer-wrapper'),
    requiredColumns: [
      { key: 'nisn', label: 'NISN' },
      { key: 'mapel', label: 'Nama Mapel' },
      { key: 'semester', label: 'Semester' },
    ],
    templateHeaders: ['NISN', 'Nama Mapel', 'Semester', 'Nilai Harian', 'Nilai Tugas', 'Nilai PTS', 'Nilai PAS'],
    templateName: 'template-nilai.xlsx',
    onImport: async (rows) => {
      let success = 0;
      let skip = 0;

      for (const row of rows) {
        const nisn = String(row['NISN'] || '').trim();
        const mapelNama = String(row['Nama Mapel'] || '').trim().toLowerCase();
        const semester = parseInt(row['Semester'] || 1);

        const siswa = siswaMap[nisn];
        const mapel_id = mapelMap[mapelNama];

        if (!siswa || !mapel_id || ![1, 2].includes(semester)) {
          console.warn('Skip invalid row', nisn);
          skip++;
          continue;
        }

        const kelas_id = siswa.kelas_id;
        const nilai_harian = parseFloat(row['Nilai Harian']) || 0;
        const nilai_tugas  = parseFloat(row['Nilai Tugas'])  || 0;
        const nilai_pts    = parseFloat(row['Nilai PTS'])    || 0;
        const nilai_pas    = parseFloat(row['Nilai PAS'])    || 0;

        // Calculate nilai_akhir here too (mirrors DB trigger)
        const b = currentBobot || { bobot_harian: 10, bobot_tugas: 30, bobot_pts: 30, bobot_pas: 30 };
        const nilai_akhir = +(
          nilai_harian * b.bobot_harian / 100 +
          nilai_tugas  * b.bobot_tugas  / 100 +
          nilai_pts    * b.bobot_pts    / 100 +
          nilai_pas    * b.bobot_pas    / 100
        ).toFixed(2);

        const payload = {
          siswa_id: siswa.id, mapel_id, kelas_id, semester,
          tahun_ajaran: tahunAjaran,
          nilai_harian, nilai_tugas, nilai_pts, nilai_pas, nilai_akhir,
        };

        const { error } = await supabase.from('nilai').upsert(payload, {
          onConflict: 'siswa_id,mapel_id,kelas_id,semester,tahun_ajaran',
        });

        if (error) { console.warn('Upsert error', error.message); skip++; }
        else success++;
      }

      toast.success('Import Selesai!', `${success} nilai berhasil diimport, ${skip} dilewati karena error.`);
    },
  });
}
