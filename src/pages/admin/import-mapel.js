import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { createExcelImporter } from '../../components/excel-importer.js';
import { toast } from '../../components/toast.js';

export async function renderImportMapel(container) {
  const content = renderLayout(container, {
    title: 'Import Mata Pelajaran',
    subtitle: 'Import data mata pelajaran secara massal dari file Excel',
  });

  content.innerHTML = `
    <div style="max-width:800px">
      <div class="card" style="margin-bottom:20px">
        <div class="card-body">
          <h3 style="font-size:14px;font-weight:600;margin-bottom:10px;"><i class="ph ph-clipboard-text"></i> Panduan Import Mapel</h3>
          <ul style="font-size:13px;color:var(--gray-600);line-height:2;padding-left:16px;">
            <li>Download template Excel, lalu isi data mapel (mata pelajaran) sesuai format yang disediakan.</li>
            <li>Kolom wajib: <strong>Kode Mapel</strong> (mis. BIN, MAT) dan <strong>Nama Mata Pelajaran</strong> (mis. Bahasa Indonesia).</li>
            <li>Pastikan tidak ada baris yang kosong atau terselip di tengah data.</li>
          </ul>
        </div>
      </div>
      <div id="importer-wrapper"></div>
    </div>
  `;

  createExcelImporter({
    container: content.querySelector('#importer-wrapper'),
    requiredColumns: [
      { key: 'kode', label: 'Kode Mapel' },
      { key: 'nama', label: 'Nama Mata Pelajaran' },
    ],
    templateHeaders: ['Kode Mapel', 'Nama Mata Pelajaran'],
    templateName: 'template-mapel.xlsx',
    onImport: async (rows) => {
      let success = 0;
      let skip = 0;
      const errorLogs = [];
      
      for (const row of rows) {
        const kode = String(row['Kode Mapel'] || '').trim();
        const nama = String(row['Nama Mata Pelajaran'] || '').trim();

        if (!kode || !nama) { 
          errorLogs.push('Baris memiliki data kode/nama kosong');
          skip++; 
          continue; 
        }

        const { error } = await supabase.from('mata_pelajaran').insert({
          kode,
          nama
        });

        if (error) {
          console.warn('Skip row', kode, error.message);
          if (!errorLogs.includes(error.message)) errorLogs.push(error.message);
          skip++;
        } else {
          success++;
        }
      }
      
      if (skip > 0) {
        toast.warning('Selesai dengan Kendala', success + ' mapel masuk, ' + skip + ' ditolak. Detail: ' + errorLogs.join(', '));
      } else {
        toast.success('Import Berhasil!', success + ' mata pelajaran baru telah tersimpan.');
      }
    },
  });
}
