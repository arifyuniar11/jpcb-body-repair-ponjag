const STAGES = [
  'Estimasi',
  'Waiting Body',
  'Proses Body',
  'Waiting Putty',
  'Proses Putty',
  'Waiting Painting',
  'Proses Painting',
  'Waiting Polespasang',
  'Proses Polespasang',
  'Waiting FI',
  'Proses FI',
  'Finish FI Not Ready',
  'Job Stoppage',
  'Siap Serah / Selesai'
];

const GROUPS = ['Muchtar', 'Iyus', 'Wawan', 'Ponco', 'Ruli'];

let state = {
  units: [],
  logs: [],
  demoMode: false
};

const todayStr = () => new Date().toISOString().slice(0, 10);

function getEtaInfo(unit) {
  const today = todayStr();
  if (unit.stage === 'Siap Serah / Selesai') {
    const onTime = !unit.tgl_selesai || unit.tgl_selesai <= unit.janji_selesai;
    return {
      code: 'DONE',
      label: onTime ? 'Selesai (On-Time)' : 'Selesai (Telat)',
      badgeClass: onTime ? 'badge-done' : 'badge-overdue',
      cardClass: 'eta-done',
      onTime
    };
  }
  if (unit.janji_selesai < today) {
    return {
      code: 'OVERDUE',
      label: `Telat (${unit.janji_selesai})`,
      badgeClass: 'badge-overdue',
      cardClass: 'eta-overdue',
      onTime: false
    };
  }
  if (unit.janji_selesai === today) {
    return {
      code: 'TODAY',
      label: 'Target Hari Ini',
      badgeClass: 'badge-today',
      cardClass: 'eta-today',
      onTime: true
    };
  }
  return {
    code: 'UPCOMING',
    label: `ETA ${unit.janji_selesai}`,
    badgeClass: 'badge-upcoming',
    cardClass: '',
    onTime: true
  };
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add('hidden'), 3200);
}

function populateStageSelects() {
  document.querySelectorAll('.stage-select').forEach(sel => {
    sel.innerHTML = STAGES.map(s => `<option value="${s}">${s}</option>`).join('');
  });
}

// LocalStorage fallback jika ENV Supabase belum diisi
function loadLocalDemoData() {
  const saved = localStorage.getItem('jpcb_ponjag_demo_units');
  if (saved) {
    state.units = JSON.parse(saved);
    state.logs = JSON.parse(localStorage.getItem('jpcb_ponjag_demo_logs') || '[]');
    return;
  }
  const t = todayStr();
  state.units = [
    {
      id: 'demo-1', pkb: 'PKB-2612-001', nopol: 'B 1842 WZW', tipe_kendaraan: 'Innova Zenix',
      warna: 'Attitude Black', asuransi: 'Asuransi Astra Buana', sa: 'Andi', kategori: 'Medium',
      jumlah_panel: 3, grup: 'Muchtar', stage: 'Proses Painting', tgl_masuk: t, janji_selesai: t,
      keterangan: 'Cat bumper depan & fender kiri'
    },
    {
      id: 'demo-2', pkb: 'PKB-2612-002', nopol: 'B 2491 KLM', tipe_kendaraan: 'Avanza Veloz',
      warna: 'Platinum White', asuransi: 'Asuransi Astra Buana', sa: 'Budi', kategori: 'Light',
      jumlah_panel: 2, grup: 'Iyus', stage: 'Proses Putty', tgl_masuk: t, janji_selesai: '2026-12-26',
      keterangan: 'Dempul pintu kanan depan'
    },
    {
      id: 'demo-3', pkb: 'PKB-2612-003', nopol: 'B 1093 PQR', tipe_kendaraan: 'Fortuner GR',
      warna: 'Silver Metallic', asuransi: 'Tunai / Umum', sa: 'Andi', kategori: 'Heavy',
      jumlah_panel: 6, grup: 'Wawan', stage: 'Job Stoppage', tgl_masuk: '2026-12-19', janji_selesai: '2026-12-22',
      keterangan: 'Tunggu part headlamp kanan'
    }
  ];
  saveLocalDemoData();
}

function saveLocalDemoData() {
  localStorage.setItem('jpcb_ponjag_demo_units', JSON.stringify(state.units));
  localStorage.setItem('jpcb_ponjag_demo_logs', JSON.stringify(state.logs));
}

async function fetchUnits() {
  const pill = document.getElementById('connStatus');
  try {
    const res = await fetch('/api/units');
    const data = await res.json();
    if (!res.ok) {
      if (data.code === 'ENV_MISSING') {
        state.demoMode = true;
        pill.textContent = 'Mode Lokal (Belum Connect Supabase)';
        pill.className = 'status-pill status-demo';
        document.getElementById('demoBanner').classList.remove('hidden');
        loadLocalDemoData();
        renderAll();
        return;
      }
      throw new Error(data.message || 'Gagal memuat data');
    }
    state.demoMode = false;
    state.units = data.units || [];
    state.logs = data.logs || [];
    pill.textContent = 'Live • Supabase Connected';
    pill.className = 'status-pill status-online';
    document.getElementById('demoBanner').classList.add('hidden');
    renderAll();
  } catch (err) {
    state.demoMode = true;
    pill.textContent = 'Mode Lokal Offline';
    pill.className = 'status-pill status-demo';
    loadLocalDemoData();
    renderAll();
  }
}

async function createUnit(payload) {
  if (state.demoMode) {
    const newUnit = {
      ...payload,
      id: 'demo-' + Date.now(),
      pkb: payload.pkb.toUpperCase(),
      nopol: payload.nopol.toUpperCase(),
      jumlah_panel: Number(payload.jumlah_panel || 1),
      tgl_selesai: payload.stage === 'Siap Serah / Selesai' ? todayStr() : null
    };
    state.units.unshift(newUnit);
    state.logs.unshift({
      changed_at: new Date().toISOString(),
      nopol: newUnit.nopol,
      pkb: newUnit.pkb,
      grup: newUnit.grup,
      dari_stage: 'UNIT BARU',
      ke_stage: newUnit.stage,
      catatan: newUnit.keterangan
    });
    saveLocalDemoData();
    renderAll();
    showToast(`Unit ${newUnit.nopol} berhasil ditambahkan.`);
    return;
  }

  const res = await fetch('/api/units', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  showToast(data.message);
  await fetchUnits();
}

async function updateUnit(id, updates) {
  if (state.demoMode) {
    const idx = state.units.findIndex(u => u.id === id);
    if (idx === -1) return;
    const oldStage = state.units[idx].stage;
    state.units[idx] = { ...state.units[idx], ...updates };
    if (updates.stage && updates.stage !== oldStage) {
      if (updates.stage === 'Siap Serah / Selesai') {
        state.units[idx].tgl_selesai = todayStr();
      }
      state.logs.unshift({
        changed_at: new Date().toISOString(),
        nopol: state.units[idx].nopol,
        pkb: state.units[idx].pkb,
        grup: state.units[idx].grup,
        dari_stage: oldStage,
        ke_stage: updates.stage,
        catatan: updates.keterangan || ''
      });
    }
    saveLocalDemoData();
    renderAll();
    showToast(`Unit ${state.units[idx].nopol} diperbarui.`);
    return;
  }

  const res = await fetch('/api/units', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ...updates })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  showToast(data.message);
  await fetchUnits();
}

async function deleteUnit(id) {
  if (state.demoMode) {
    state.units = state.units.filter(u => u.id !== id);
    saveLocalDemoData();
    renderAll();
    showToast('Unit dihapus.');
    return;
  }
  const res = await fetch(`/api/units?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  showToast(data.message);
  await fetchUnits();
}

function getFilteredUnits() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const groupFilter = document.getElementById('filterGroup').value;
  const etaFilter = document.getElementById('filterEta').value;

  return state.units.filter(u => {
    if (groupFilter !== 'ALL' && u.grup !== groupFilter) return false;
    const eta = getEtaInfo(u);
    if (etaFilter !== 'ALL' && eta.code !== etaFilter) return false;
    if (q) {
      const hay = `${u.pkb} ${u.nopol} ${u.tipe_kendaraan} ${u.warna} ${u.asuransi} ${u.sa} ${u.grup} ${u.keterangan}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderKpis() {
  const wipUnits = state.units.filter(u => u.stage !== 'Siap Serah / Selesai');
  const finishedUnits = state.units.filter(u => u.stage === 'Siap Serah / Selesai');
  const wipPanels = wipUnits.reduce((acc, u) => acc + Number(u.jumlah_panel || 0), 0);

  let overdue = 0;
  let todayCount = 0;
  wipUnits.forEach(u => {
    const code = getEtaInfo(u).code;
    if (code === 'OVERDUE') overdue++;
    if (code === 'TODAY') todayCount++;
  });

  const onTimeFinished = finishedUnits.filter(u => getEtaInfo(u).onTime).length;
  const otdRate = finishedUnits.length
    ? Math.round((onTimeFinished / finishedUnits.length) * 100)
    : 100;

  document.getElementById('kpiWip').textContent = wipUnits.length;
  document.getElementById('kpiWipPanels').textContent = `${wipPanels} Panel berjalan`;
  document.getElementById('kpiOverdue').textContent = overdue;
  document.getElementById('kpiToday').textContent = todayCount;
  document.getElementById('kpiFinished').textContent = finishedUnits.length;
  document.getElementById('kpiOtdRate').textContent = `OTD Selesai: ${otdRate}% (${onTimeFinished}/${finishedUnits.length})`;

  // Render per-group summary
  const groupBar = document.getElementById('groupSummaryBar');
  groupBar.innerHTML = GROUPS.map(g => {
    const gUnits = state.units.filter(u => u.grup === g);
    const gWip = gUnits.filter(u => u.stage !== 'Siap Serah / Selesai');
    const gPanels = gWip.reduce((s, u) => s + Number(u.jumlah_panel || 0), 0);
    const gOverdue = gWip.filter(u => getEtaInfo(u).code === 'OVERDUE').length;
    return `
      <div class="group-chip">
        <div class="group-chip-top">
          <span>Grup ${g}</span>
          <span>${gWip.length} WIP</span>
        </div>
        <div class="group-chip-meta">
          <span>${gPanels} Panel</span>
          <span style="color:${gOverdue ? '#b91c1c' : '#059669'};font-weight:600;">
            ${gOverdue ? gOverdue + ' Telat' : 'On Track'}
          </span>
        </div>
      </div>
    `;
  }).join('');
}

function renderBoard() {
  const board = document.getElementById('kanbanBoard');
  const filtered = getFilteredUnits();

  board.innerHTML = STAGES.map(stage => {
    const items = filtered.filter(u => u.stage === stage);
    const headerClass =
      stage === 'Job Stoppage' ? 'stage-stoppage' :
      stage === 'Siap Serah / Selesai' ? 'stage-done' : '';

    const cardsHtml = items.map(u => {
      const eta = getEtaInfo(u);
      const stageOptions = STAGES.map(s =>
        `<option value="${s}" ${s === u.stage ? 'selected' : ''}>${s}</option>`
      ).join('');

      return `
        <div class="unit-card ${eta.cardClass}">
          <div class="card-top">
            <div>
              <div class="card-nopol">${u.nopol}</div>
              <div class="card-pkb">${u.pkb}</div>
            </div>
            <span class="badge badge-grup">${u.grup}</span>
          </div>
          <div class="card-vehicle">${u.tipe_kendaraan}${u.warna ? ' • ' + u.warna : ''}</div>
          <div class="card-meta">
            <span>${u.asuransi}</span>
            <span>&bull; ${u.jumlah_panel} Panel</span>
            ${u.sa ? `<span>&bull; SA: ${u.sa}</span>` : ''}
          </div>
          <div>
            <span class="badge ${eta.badgeClass}">${eta.label}</span>
          </div>
          ${u.keterangan ? `<div class="card-notes">${u.keterangan}</div>` : ''}
          <div class="card-footer">
            <select class="quick-stage-select" onchange="handleQuickStageChange('${u.id}', this.value)">
              ${stageOptions}
            </select>
            <button class="btn btn-secondary btn-sm" onclick="openEditModal('${u.id}')">Edit</button>
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="stage-col">
        <div class="stage-header ${headerClass}">
          <span>${stage}</span>
          <span class="stage-count">${items.length}</span>
        </div>
        <div class="stage-cards">${cardsHtml}</div>
      </div>
    `;
  }).join('');
}

function renderTable() {
  const tbody = document.getElementById('unitsTableBody');
  const filtered = getFilteredUnits();

  tbody.innerHTML = filtered.map(u => {
    const eta = getEtaInfo(u);
    return `
      <tr>
        <td><strong>${u.pkb}</strong></td>
        <td><strong>${u.nopol}</strong></td>
        <td>${u.tipe_kendaraan} ${u.warna ? '(' + u.warna + ')' : ''}</td>
        <td>${u.asuransi}</td>
        <td>${u.sa || '-'}</td>
        <td><span class="badge badge-grup">${u.grup}</span></td>
        <td>${u.jumlah_panel}</td>
        <td>${u.stage}</td>
        <td>${u.janji_selesai}</td>
        <td><span class="badge ${eta.badgeClass}">${eta.label}</span></td>
        <td>${u.keterangan || '-'}</td>
        <td>
          <button class="btn btn-secondary btn-sm" onclick="openEditModal('${u.id}')">Edit / Stage</button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderLogs() {
  const tbody = document.getElementById('logsTableBody');
  tbody.innerHTML = state.logs.map(l => {
    const dt = l.changed_at ? new Date(l.changed_at).toLocaleString('id-ID') : '-';
    return `
      <tr>
        <td>${dt}</td>
        <td><strong>${l.nopol}</strong></td>
        <td>${l.pkb}</td>
        <td>${l.grup || '-'}</td>
        <td>${l.dari_stage || '-'}</td>
        <td><strong>${l.ke_stage}</strong></td>
        <td>${l.catatan || '-'}</td>
      </tr>
    `;
  }).join('');
}

function renderAll() {
  renderKpis();
  renderBoard();
  renderTable();
  renderLogs();
}

window.handleQuickStageChange = async function(id, newStage) {
  try {
    await updateUnit(id, { stage: newStage });
  } catch (err) {
    showToast('Gagal update stage: ' + err.message);
  }
};

window.openEditModal = function(id) {
  const u = state.units.find(item => item.id === id);
  if (!u) return;
  const form = document.getElementById('modalUnitForm');
  document.getElementById('modalTitle').textContent = `Edit Unit — ${u.nopol} (${u.pkb})`;
  document.getElementById('modalUnitId').value = u.id;
  document.getElementById('btnDeleteUnit').classList.remove('hidden');

  ['pkb', 'nopol', 'tipe_kendaraan', 'warna', 'asuransi', 'sa', 'kategori', 'jumlah_panel', 'grup', 'stage', 'tgl_masuk', 'janji_selesai', 'keterangan']
    .forEach(field => {
      if (form.elements[field]) form.elements[field].value = u[field] ?? '';
    });

  document.getElementById('unitModal').classList.remove('hidden');
};

function openNewModal() {
  const form = document.getElementById('modalUnitForm');
  form.reset();
  document.getElementById('modalTitle').textContent = 'Input Unit Baru';
  document.getElementById('modalUnitId').value = '';
  document.getElementById('btnDeleteUnit').classList.add('hidden');
  form.elements['tgl_masuk'].value = todayStr();
  form.elements['asuransi'].value = 'Asuransi Astra Buana';
  document.getElementById('unitModal').classList.remove('hidden');
}

function closeModal() {
  document.getElementById('unitModal').classList.add('hidden');
}

function exportCsv() {
  const headers = ['PKB', 'Nopol', 'Tipe Kendaraan', 'Warna', 'Asuransi', 'SA', 'Kategori', 'Panel', 'Grup', 'Stage', 'Tgl Masuk', 'Janji Selesai', 'Tgl Selesai', 'Status OTD', 'Keterangan'];
  const rows = getFilteredUnits().map(u => {
    const eta = getEtaInfo(u);
    return [
      u.pkb, u.nopol, u.tipe_kendaraan, u.warna, u.asuransi, u.sa,
      u.kategori, u.jumlah_panel, u.grup, u.stage, u.tgl_masuk,
      u.janji_selesai, u.tgl_selesai || '', eta.label, u.keterangan
    ].map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `Control_Board_Ponjag_${todayStr()}.csv`;
  link.click();
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
  populateStageSelects();
  document.getElementById('inlineTglMasuk').value = todayStr();

  // Tabs
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
    });
  });

  // Filters
  document.getElementById('searchInput').addEventListener('input', renderAll);
  document.getElementById('filterGroup').addEventListener('change', renderAll);
  document.getElementById('filterEta').addEventListener('change', renderAll);

  // Buttons
  document.getElementById('btnRefresh').addEventListener('click', fetchUnits);
  document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
  document.getElementById('btnOpenInput').addEventListener('click', openNewModal);
  document.getElementById('btnCloseModal').addEventListener('click', closeModal);
  document.getElementById('btnCancelModal').addEventListener('click', closeModal);
  document.getElementById('modalBackdrop').addEventListener('click', closeModal);

  // Inline Form Submit
  document.getElementById('inlineUnitForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = Object.fromEntries(new FormData(e.target).entries());
    try {
      await createUnit(formData);
      e.target.reset();
      document.getElementById('inlineTglMasuk').value = todayStr();
      document.querySelector('[data-tab="board"]').click();
    } catch (err) {
      showToast('Gagal menyimpan: ' + err.message);
    }
  });

  // Modal Form Submit (Create or Update)
  document.getElementById('modalUnitForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = Object.fromEntries(new FormData(e.target).entries());
    const id = formData.id;
    delete formData.id;
    try {
      if (id) {
        await updateUnit(id, formData);
      } else {
        await createUnit(formData);
      }
      closeModal();
    } catch (err) {
      showToast('Gagal menyimpan: ' + err.message);
    }
  });

  // Delete Unit
  document.getElementById('btnDeleteUnit').addEventListener('click', async () => {
    const id = document.getElementById('modalUnitId').value;
    if (!id) return;
    if (!confirm('Yakin hapus unit ini dari Control Board?')) return;
    try {
      await deleteUnit(id);
      closeModal();
    } catch (err) {
      showToast('Gagal menghapus: ' + err.message);
    }
  });

  fetchUnits();
});
