/**
 * Reusable paginated table component
 */

export class DataTable {
  constructor({ container, columns, data = [], perPage = 15, searchable = true, emptyText = 'Tidak ada data.' }) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.columns = columns;
    this.allData = data;
    this.filteredData = [...data];
    this.perPage = perPage;
    this.currentPage = 1;
    this.searchable = searchable;
    this.emptyText = emptyText;
    this.searchQuery = '';
  }

  setData(data) {
    this.allData = data;
    this.search(this.searchQuery);
  }

  search(query) {
    this.searchQuery = query.toLowerCase();
    if (!this.searchQuery) {
      this.filteredData = [...this.allData];
    } else {
      this.filteredData = this.allData.filter(row =>
        Object.values(row).some(v =>
          String(v).toLowerCase().includes(this.searchQuery)
        )
      );
    }
    this.currentPage = 1;
    this.render();
  }

  get totalPages() {
    return Math.max(1, Math.ceil(this.filteredData.length / this.perPage));
  }

  get pageData() {
    const start = (this.currentPage - 1) * this.perPage;
    return this.filteredData.slice(start, start + this.perPage);
  }

  render() {
    if (!this.container) return;

    const start = (this.currentPage - 1) * this.perPage + 1;
    const end = Math.min(this.currentPage * this.perPage, this.filteredData.length);
    const total = this.filteredData.length;

    const tableHTML = `
      ${this.searchable ? `
        <div class="card-header">
          <div class="search-bar" style="flex:1;max-width:320px;">
            <span><i class="ph ph-magnifying-glass"></i></span>
            <input type="text" placeholder="Cari data..." id="table-search" value="${this.searchQuery}" />
          </div>
          <div class="per-page-select">
            <span style="font-size:12.5px;color:var(--gray-500)">Tampilkan:</span>
            <select id="per-page-sel">
              ${[15, 30, 50, 100].map(n => `<option value="${n}" ${n === this.perPage ? 'selected' : ''}>${n}</option>`).join('')}
            </select>
          </div>
        </div>
      ` : ''}
      <div class="table-wrapper">
        <table class="table">
          <thead>
            <tr>${this.columns.map(c => `<th>${c.label}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${this.pageData.length === 0 ? `
              <tr><td colspan="${this.columns.length}">
                <div class="empty-state" style="padding:40px">
                  <div class="empty-icon"><i class="ph ph-clipboard-text"></i></div>
                  <h3>${this.emptyText}</h3>
                </div>
              </td></tr>
            ` : this.pageData.map((row, index) => `
              <tr>${this.columns.map(c => `<td>${c.render ? c.render(row, start + index - 1, start + index - 1) : (row[c.key] ?? '-')}</td>`).join('')}</tr>
            `).join('')}
          </tbody>
        </table>
      </div>
      <div class="pagination">
        <span class="pagination-info">
          ${total === 0 ? 'Tidak ada data' : `Menampilkan ${start}–${end} dari ${total} data`}
        </span>
        <div class="pagination-controls">
          <button class="page-btn" id="prev-page" ${this.currentPage <= 1 ? 'disabled' : ''}>‹</button>
          ${this._renderPageNumbers()}
          <button class="page-btn" id="next-page" ${this.currentPage >= this.totalPages ? 'disabled' : ''}>›</button>
        </div>
      </div>
    `;

    this.container.innerHTML = tableHTML;
    this._bindEvents();
  }

  _renderPageNumbers() {
    const pages = [];
    const tp = this.totalPages;
    const cp = this.currentPage;
    let start = Math.max(1, cp - 2);
    let end = Math.min(tp, cp + 2);
    if (start > 1) pages.push(`<button class="page-btn" data-page="1">1</button>`);
    if (start > 2) pages.push(`<span style="padding:0 4px;color:var(--gray-400)">…</span>`);
    for (let i = start; i <= end; i++) {
      pages.push(`<button class="page-btn ${i === cp ? 'active' : ''}" data-page="${i}">${i}</button>`);
    }
    if (end < tp - 1) pages.push(`<span style="padding:0 4px;color:var(--gray-400)">…</span>`);
    if (end < tp) pages.push(`<button class="page-btn" data-page="${tp}">${tp}</button>`);
    return pages.join('');
  }

  _bindEvents() {
    const search = this.container.querySelector('#table-search');
    if (search) search.addEventListener('input', (e) => this.search(e.target.value));

    const perPageSel = this.container.querySelector('#per-page-sel');
    if (perPageSel) perPageSel.addEventListener('change', (e) => {
      this.perPage = parseInt(e.target.value);
      this.currentPage = 1;
      this.render();
    });

    this.container.querySelector('#prev-page')?.addEventListener('click', () => {
      if (this.currentPage > 1) { this.currentPage--; this.render(); }
    });
    this.container.querySelector('#next-page')?.addEventListener('click', () => {
      if (this.currentPage < this.totalPages) { this.currentPage++; this.render(); }
    });
    this.container.querySelectorAll('[data-page]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.currentPage = parseInt(btn.dataset.page);
        this.render();
      });
    });
  }
}
