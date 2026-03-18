import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { createExcelImporter } from '../../components/excel-importer.js';
import { toast } from '../../components/toast.js';

export async function renderImportSiswa(container) {
  const content = renderLayout(container, {
    title: 'Import Data Siswa',
    subtitle: 'Import data siswa secara massal dari file Excel',
  });

  content.innerHTML = `
    <div style="max-width:800px">
      <div class="card" style="margin-bottom:20px">
        <div class="card-body">
          <h3 style="font-size:14px;font-weight:600;margin-bottom:10px;"><i class="ph ph-clipboard-text"></i> Panduan Import Siswa</h3>
          <ul style="font-size:13px;color:var(--gray-600);line-height:2;padding-left:16px;">
            <li>Download template Excel di bawah, isi data sesuai format.</li>
            <li>Kolom wajib: <strong>NISN</strong> dan <strong>Nama Siswa</strong>.</li>
            <li>Kolom <strong>Nama Kelas</strong> harus sama persis dengan nama kelas yang sudah didaftarkan.</li>
            <li>Jenis Kelamin: gunakan <strong>L</strong> (Laki-laki) atau <strong>P</strong> (Perempuan).</li>
          </ul>
        </div>
      </div>
      <div id="importer-wrapper"></div>
    </div>
  `;

  const { data: kelasList } = await supabase.from('kelas').select('id,nama');
  const kelasMap = {};
  (kelasList || []).forEach(k => { kelasMap[k.nama.toLowerCase().trim()] = k.id; });

  createExcelImporter({
    container: content.querySelector('#importer-wrapper'),
    requiredColumns: [
      { key: 'nisn', label: 'NISN' },
      { key: 'nama', label: 'Nama Siswa' },
    ],
    templateHeaders: ['NISN', 'Nama Siswa', 'Nama Kelas', 'Jenis Kelamin', 'Tanggal Lahir'],
    templateName: 'template-siswa.xlsx',
    onImport: async (rows) => {
      let success = 0;
      let skip = 0;
      for (const row of rows) {
        const kelas_id = kelasMap[String(row['Nama Kelas'] || '').toLowerCase().trim()] || null;
        const payload = {
          nisn: String(row['NISN'] || '').trim(),
          nama: String(row['Nama Siswa'] || '').trim(),
          kelas_id,
          jenis_kelamin: String(row['Jenis Kelamin'] || '').trim().toUpperCase() || null,
          tanggal_lahir: row['Tanggal Lahir'] ? String(row['Tanggal Lahir']) : null,
        };

        const { error } = await supabase.from('siswa').upsert(payload, { onConflict: 'nisn' });
        if (error) { skip++; console.warn('Skip row', payload.nisn, error.message); }
        else success++;
      }
      toast.success('Import Selesai!', `${success} siswa berhasil diimport, ${skip} dilewati karena error.`);
    },
  });
}
