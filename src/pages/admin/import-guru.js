import { supabase, supabaseAdmin } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { createExcelImporter } from '../../components/excel-importer.js';
import { toast } from '../../components/toast.js';

export async function renderImportGuru(container) {
  const content = renderLayout(container, {
    title: 'Import Data Guru',
    subtitle: 'Import data guru secara massal dari file Excel',
  });

  content.innerHTML = `
    <div style="max-width:800px">
      <div class="card" style="margin-bottom:20px">
        <div class="card-body">
          <h3 style="font-size:14px;font-weight:600;margin-bottom:10px;"><i class="ph ph-clipboard-text"></i> Panduan Import Guru</h3>
          <ul style="font-size:13px;color:var(--gray-600);line-height:2;padding-left:16px;">
            <li>Download template Excel di bawah, isi data sesuai format.</li>
            <li>Kolom wajib: <strong>NIP</strong>, <strong>Nama Guru</strong>, dan <strong>Email</strong>.</li>
            <li>Email akan digunakan sebagai akun login. Password default: <strong>password123</strong> (ubah setelah login).</li>
            <li>Kolom <strong>Peran</strong>: isi dengan <code>guru</code>, <code>wali_kelas</code>, atau <code>kepala_sekolah</code>.</li>
          </ul>
        </div>
      </div>
      <div id="importer-wrapper"></div>
    </div>
  `;

  createExcelImporter({
    container: content.querySelector('#importer-wrapper'),
    requiredColumns: [
      { key: 'nip', label: 'NIP' },
      { key: 'nama', label: 'Nama Guru' },
      { key: 'email', label: 'Email' },
    ],
    templateHeaders: ['NIP', 'Nama Guru', 'Email', 'Peran'],
    templateName: 'template-guru.xlsx',
    onImport: async (rows) => {
      let success = 0;
      let skip = 0;
      const errorLogs = [];
      for (const row of rows) {
        const email = String(row['Email'] || '').trim().toLowerCase();
        const nama = String(row['Nama Guru'] || '').trim();
        const nip = String(row['NIP'] || '').trim();
        const role = String(row['Peran'] || 'guru').trim().toLowerCase();

        try {
          if (!email) throw new Error('Email kosong');

          // Create auth user via secondary client with profile data
          const { data: userData, error: authErr } = await supabaseAdmin.auth.signUp({
            email,
            password: 'password123',
            options: {
              data: {
                full_name: nama,
                role: role,
                nip: nip
              }
            }
          });

          let userId = userData?.user?.id;

          if (authErr && authErr.message.includes('already registered')) {
            const { data: existingProfile } = await supabase.from('profiles').select('id').eq('email', email).single();
            if (existingProfile) {
              userId = existingProfile.id;
            } else {
              throw new Error('Terdaftar di Auth namun tanpa profil');
            }
          } else if (authErr) {
            throw authErr;
          }

          if (!userId) { skip++; continue; }

          const { error: profileErr } = await supabase.from('profiles').upsert({
            id: userId, full_name: nama, email, nip, role,
          }, { onConflict: 'id' });

          if (profileErr) throw profileErr;

          success++;
        } catch (err) {
          console.warn('Skip row', email, err.message);
          if (!errorLogs.includes(err.message)) errorLogs.push(err.message);
          skip++;
        }
      }
      
      if (skip > 0) {
        toast.warning('Import dengan Kendala', success + ' Sukses, ' + skip + ' Gagal: ' + errorLogs.join(', '));
      } else {
        toast.success('Import Selesai!', success + ' guru berhasil diimport.');
      }
    },
  });
}
