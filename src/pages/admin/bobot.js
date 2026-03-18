import { supabase } from '../../lib/supabase.js';
import { renderLayout } from '../../components/navbar.js';
import { getGlobalSettings } from '../../lib/settings.js';
import { toast } from '../../components/toast.js';

export async function renderBobot(container) {
  const content = renderLayout(container, {
    title: 'Bobot Nilai',
    subtitle: 'Atur bobot perhitungan nilai akhir siswa per tahun ajaran',
  });

  content.innerHTML = `
    <div class="card" style="max-width:560px">
      <div class="card-header">
        <span class="card-title"><i class="ph ph-scales"></i> Konfigurasi Bobot Nilai</span>
      </div>
      <div class="card-body">
        <div class="loading-overlay"><div class="spinner"></div></div>
      </div>
    </div>
  `;

  const cardBody = content.querySelector('.card-body');

  async function loadBobot() {
    const { data, error } = await supabase
      .from('bobot_nilai')
      .select('*')
      .order('tahun_ajaran', { ascending: false });

    if (error) { toast.error('Gagal Memuat', error.message); return; }

    const settings = await getGlobalSettings();
    const current = data?.[0] || { tahun_ajaran: settings.tahun_ajaran, bobot_harian: 10, bobot_tugas: 30, bobot_pts: 30, bobot_pas: 30 };

    cardBody.innerHTML = `
      <div style="background:var(--primary-50);border:1px solid var(--primary-200);border-radius:var(--radius-sm);padding:14px 16px;margin-bottom:24px;font-size:13px;color:var(--primary-700);">
        💡 Total bobot harus <strong>= 100%</strong>. Nilai akhir dihitung otomatis saat guru menyimpan nilai.
      </div>

      <form id="bobot-form">
        <div class="form-group">
          <label class="form-label">Tahun Ajaran</label>
          <input type="text" class="form-control" id="tahun_ajaran" value="${current.tahun_ajaran}" placeholder="Contoh: 2024/2025" required />
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:8px;">
          ${[
            { id: 'bobot_harian', label: 'Nilai Harian (%)', val: current.bobot_harian },
            { id: 'bobot_tugas',  label: 'Nilai Tugas (%)',  val: current.bobot_tugas  },
            { id: 'bobot_pts',    label: 'Nilai PTS (%)',    val: current.bobot_pts    },
            { id: 'bobot_pas',    label: 'Nilai PAS (%)',    val: current.bobot_pas    },
          ].map(b => `
            <div class="form-group">
              <label class="form-label">${b.label}</label>
              <input type="number" class="form-control bobot-input" id="${b.id}" value="${b.val}" min="0" max="100" step="0.5" required />
            </div>
          `).join('')}
        </div>

        <div id="bobot-total-display" style="text-align:right;font-size:13.5px;color:var(--gray-600);margin-bottom:16px;"></div>

        <div id="form-error" style="display:none;color:var(--danger-600);font-size:13px;padding:10px;background:var(--danger-50);border-radius:6px;margin-bottom:12px;"></div>

        <div style="display:flex;gap:10px;justify-content:flex-end;">
          <button type="button" class="btn btn-secondary" id="reset-btn">↺ Reset Default</button>
          <button type="submit" class="btn btn-primary" id="save-btn"><i class="ph ph-floppy-disk"></i> Simpan Bobot</button>
        </div>
      </form>

      ${data && data.length > 1 ? `
        <div class="divider"></div>
        <h4 style="font-size:13px;font-weight:600;color:var(--gray-700);margin-bottom:12px;">Riwayat Bobot Nilai</h4>
        <div class="table-wrapper">
          <table class="table">
            <thead><tr><th>Tahun Ajaran</th><th>Harian</th><th>Tugas</th><th>PTS</th><th>PAS</th></tr></thead>
            <tbody>
              ${data.map(b => `
                <tr>
                  <td><strong>${b.tahun_ajaran}</strong></td>
                  <td>${b.bobot_harian}%</td>
                  <td>${b.bobot_tugas}%</td>
                  <td>${b.bobot_pts}%</td>
                  <td>${b.bobot_pas}%</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      ` : ''}
    `;

    const inputs = cardBody.querySelectorAll('.bobot-input');
    const totalDisplay = cardBody.querySelector('#bobot-total-display');

    function updateTotal() {
      const total = Array.from(inputs).reduce((sum, el) => sum + (parseFloat(el.value) || 0), 0);
      const isOk = Math.abs(total - 100) < 0.01;
      totalDisplay.innerHTML = `Total: <strong style="color:${isOk ? 'var(--success-600)' : 'var(--danger-500)'}">${total.toFixed(1)}%</strong> ${isOk ? '✅' : '<i class="ph ph-warning"></i> Harus 100%'}`;
    }

    inputs.forEach(el => el.addEventListener('input', updateTotal));
    updateTotal();

    cardBody.querySelector('#reset-btn').addEventListener('click', () => {
      cardBody.querySelector('#bobot_harian').value = 10;
      cardBody.querySelector('#bobot_tugas').value = 30;
      cardBody.querySelector('#bobot_pts').value = 30;
      cardBody.querySelector('#bobot_pas').value = 30;
      updateTotal();
    });

    cardBody.querySelector('#bobot-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errorEl = cardBody.querySelector('#form-error');
      const saveBtn = cardBody.querySelector('#save-btn');
      errorEl.style.display = 'none';

      const tahun_ajaran = cardBody.querySelector('#tahun_ajaran').value.trim();
      const bobot_harian = parseFloat(cardBody.querySelector('#bobot_harian').value);
      const bobot_tugas  = parseFloat(cardBody.querySelector('#bobot_tugas').value);
      const bobot_pts    = parseFloat(cardBody.querySelector('#bobot_pts').value);
      const bobot_pas    = parseFloat(cardBody.querySelector('#bobot_pas').value);
      const total = bobot_harian + bobot_tugas + bobot_pts + bobot_pas;

      if (Math.abs(total - 100) >= 0.01) {
        errorEl.textContent = `Total bobot harus 100%. Saat ini: ${total.toFixed(1)}%`;
        errorEl.style.display = 'block';
        return;
      }

      saveBtn.disabled = true;
      saveBtn.textContent = '⏳ Menyimpan...';

      const { error } = await supabase.from('bobot_nilai').upsert({
        tahun_ajaran, bobot_harian, bobot_tugas, bobot_pts, bobot_pas, updated_at: new Date().toISOString(),
      }, { onConflict: 'tahun_ajaran' });

      if (error) {
        errorEl.textContent = error.message;
        errorEl.style.display = 'block';
        toast.error('Gagal Simpan', error.message);
      } else {
        toast.success('Bobot Disimpan!', `Bobot nilai untuk ${tahun_ajaran} berhasil diperbarui.`);
        await loadBobot();
      }

      saveBtn.disabled = false;
      saveBtn.textContent = '<i class="ph ph-floppy-disk"></i> Simpan Bobot';
    });
  }

  await loadBobot();
}
