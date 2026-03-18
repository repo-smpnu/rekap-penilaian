import * as XLSX from 'xlsx';
import { toast } from './toast.js';
import { openModal, closeModal } from './modal.js';

/**
 * Excel Importer Component
 * @param {Object} options
 * @param {HTMLElement} options.container - el to render the upload zone
 * @param {Array} options.requiredColumns - [{ key, label }] required columns
 * @param {Function} options.onImport - async fn(rows) called with parsed + validated rows
 * @param {Array} options.templateHeaders - Array of strings for the template header row
 * @param {string} options.templateName - filename for template download hint
 */
export function createExcelImporter({ container, requiredColumns = [], templateHeaders, onImport, templateName = 'template.xlsx' }) {
  let parsedRows = [];

  const el = document.createElement('div');
  el.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3 class="card-title"><i class="ph ph-download-simple"></i> Import Data dari Excel</h3>
        ${templateHeaders ? `
          <button id="btn-download-template" class="btn btn-secondary btn-sm">
            ⬇️ Download Template
          </button>
        ` : ''}
      </div>
      <div class="card-body">
        <div class="upload-zone" id="upload-zone">
          <div class="upload-icon">📂</div>
          <h3>Drag & drop file Excel di sini</h3>
          <p>atau klik untuk memilih file (.xlsx, .xls)</p>
          <input type="file" id="file-input" accept=".xlsx,.xls" style="display:none" />
        </div>
        <div id="import-result" style="margin-top:16px;display:none"></div>
      </div>
    </div>
  `;

  container.appendChild(el);

  const zone = el.querySelector('#upload-zone');
  const fileInput = el.querySelector('#file-input');
  const resultEl = el.querySelector('#import-result');

  if (templateHeaders) {
    el.querySelector('#btn-download-template').addEventListener('click', () => {
      const ws = XLSX.utils.aoa_to_sheet([templateHeaders]);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Template");
      XLSX.writeFile(wb, templateName);
    });
  }

  zone.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', (e) => handleFile(e.target.files[0]));
  zone.addEventListener('dragover', (e) => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', (e) => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    handleFile(e.dataTransfer.files[0]);
  });

  function handleFile(file) {
    if (!file) return;
    if (!/\.(xlsx|xls)$/.test(file.name)) {
      toast.error('Format Salah', 'Hanya file .xlsx atau .xls yang diterima.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json(ws, { defval: '' });

        if (rawRows.length === 0) {
          toast.warning('File Kosong', 'Sheet pertama tidak mengandung data.');
          return;
        }

        const { valid, errors } = validateRows(rawRows, requiredColumns);
        parsedRows = valid;
        showPreview(rawRows, errors, file.name);
      } catch (err) {
        toast.error('Gagal Membaca File', err.message);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  function validateRows(rows, cols) {
    const valid = [];
    const errors = [];
    rows.forEach((row, i) => {
      const rowErrors = [];
      cols.forEach(col => {
        if (!row[col.label] && row[col.label] !== 0) {
          rowErrors.push(`${col.label} wajib diisi`);
        }
      });
      if (rowErrors.length > 0) {
        errors.push({ row: i + 2, messages: rowErrors });
      } else {
        valid.push(row);
      }
    });
    return { valid, errors };
  }

  function showPreview(rows, errors, filename) {
    const colKeys = Object.keys(rows[0] || {});

    resultEl.style.display = 'block';
    resultEl.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div>
          <span style="font-weight:600;color:var(--gray-800)"><i class="ph ph-clipboard-text"></i> Preview: ${filename}</span>
          <span class="badge badge-blue" style="margin-left:8px">${rows.length} baris</span>
          ${errors.length > 0 ? `<span class="badge badge-red" style="margin-left:6px">${errors.length} error</span>` : ''}
        </div>
        <div style="display:flex;gap:8px;">
          <button class="btn btn-secondary btn-sm" id="cancel-import-btn">✕ Batal</button>
          <button class="btn btn-primary btn-sm" id="confirm-import-btn" ${parsedRows.length === 0 ? 'disabled' : ''}>
            ✅ Import ${parsedRows.length} Data Valid
          </button>
        </div>
      </div>
      ${errors.length > 0 ? `
        <div style="background:var(--danger-50);border:1px solid var(--danger-200);border-radius:var(--radius-sm);padding:12px 16px;margin-bottom:14px;">
          <strong style="color:var(--danger-600);font-size:13px;"><i class="ph ph-warning"></i> ${errors.length} baris memiliki error:</strong>
          <ul style="margin-top:6px;padding-left:16px;font-size:12px;color:var(--danger-600);">
            ${errors.slice(0, 5).map(e => `<li>Baris ${e.row}: ${e.messages.join(', ')}</li>`).join('')}
            ${errors.length > 5 ? `<li style="color:var(--gray-500)">… dan ${errors.length - 5} lainnya</li>` : ''}
          </ul>
        </div>
      ` : ''}
      <div style="overflow-x:auto;max-height:300px;overflow-y:auto;">
        <table class="table">
          <thead><tr>
            ${colKeys.map(k => `<th>${k}</th>`).join('')}
          </tr></thead>
          <tbody>
            ${rows.slice(0, 20).map((row, i) => {
              const hasError = errors.some(e => e.row === i + 2);
              return `<tr style="${hasError ? 'background:var(--danger-50)' : ''}">
                ${colKeys.map(k => `<td>${row[k] ?? ''}</td>`).join('')}
              </tr>`;
            }).join('')}
            ${rows.length > 20 ? `<tr><td colspan="${colKeys.length}" style="text-align:center;color:var(--gray-500);font-style:italic;padding:10px;">… ${rows.length - 20} baris lainnya tidak ditampilkan</td></tr>` : ''}
          </tbody>
        </table>
      </div>
    `;

    resultEl.querySelector('#cancel-import-btn').addEventListener('click', () => {
      resultEl.style.display = 'none';
      fileInput.value = '';
      parsedRows = [];
    });

    resultEl.querySelector('#confirm-import-btn').addEventListener('click', async () => {
      if (parsedRows.length === 0) return;
      const btn = resultEl.querySelector('#confirm-import-btn');
      btn.disabled = true;
      btn.textContent = '⏳ Mengimport...';
      try {
        await onImport(parsedRows);
        resultEl.style.display = 'none';
        fileInput.value = '';
        parsedRows = [];
        toast.success('Import Berhasil!', `${parsedRows.length || 'Semua'} data berhasil diimport.`);
      } catch (err) {
        toast.error('Import Gagal', err.message);
        btn.disabled = false;
        btn.textContent = `✅ Import ${parsedRows.length} Data Valid`;
      }
    });
  }
}
