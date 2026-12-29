const STAGES = [
  'ESTIMASI',
  'WAITING BODY',
  'PROSES BODY',
  'WAITING PUTTY',
  'PROSES PUTTY',
  'WAITING PAINTING',
  'PROSES PAINTING',
  'WAITING POLESPASANG',
  'PROSES POLESPASANG',
  'WAITING FI',
  'PROSES FI',
  'FINISH FI NOT READY',
  'JOB STOPPAGE',
  'READY TO DELIVERY / SELESAI'
];

const MATRIX_COLUMNS = [
  { id: 'ESTIMASI', title: 'ESTIMASI', stages: ['ESTIMASI'] },
  { id: 'BODY', title: 'BODY REPAIR', stages: ['WAITING BODY', 'PROSES BODY'] },
  { id: 'PUTTY', title: 'PUTTY / DEMPUL', stages: ['WAITING PUTTY', 'PROSES PUTTY'] },
  { id: 'PAINTING', title: 'PAINTING / OVEN', stages: ['WAITING PAINTING', 'PROSES PAINTING'] },
  { id: 'POLES', title: 'POLES & PASANG', stages: ['WAITING POLESPASANG', 'PROSES POLESPASANG'] },
  { id: 'FI', title: 'FINAL INSPECTION', stages: ['WAITING FI', 'PROSES FI', 'FINISH FI NOT READY'] },
  { id: 'STOPPAGE', title: 'JOB STOPPAGE', stages: ['JOB STOPPAGE'], isStoppage: true }
];

const GROUPS = ['Muchtar', 'Iyus', 'Wawan', 'Ponco', 'Ruli'];

const ASURANSI_LIST = [
  'Asuransi Astra Buana',
  'Garda Oto',
  'Biaya Pribadi / Tunai',
  'Zurich Insurance Indonesia',
  'Autocillin (Adira Dinamika)',
  'Asuransi Umum BCA',
  'Asuransi MSIG Indonesia',
  'Asuransi Sinar Mas',
  'Asuransi Sompo',
  'Asuransi Raksa',
  'Asuransi ACA',
  'Asuransi Ramayana, Tbk',
  'Asuransi Bina Dana Arta (ABDA / OONA)',
  'Asuransi Wahana Tata (ASWATA)',
  'BRI Insurance',
  'Toyota Insurance',
  'Multi Artha Guna (MAG)',
  'Asuransi Reliance',
  'Pan Pacific Auto Guard',
  'Mandiri AXA General Insurance',
  'Asuransi Bintang',
  'Asuransi Cakrawala Proteksi Indonesia',
  'Intra Asia',
  'Asuransi Jasa Indonesia (Jasindo)',
  'Asuransi Malacca',
  'MPM Insurance',
  'Asuransi Simas Insurtech',
  'Asuransi Total Bersama',
  'Tugu Pratama Indonesia',
  'Asuransi Sarana Lindung Upaya',
  'Asuransi KSK / Sunday',
  'Asuransi MNC',
  'KB Insurance',
  'Asuransi Mega',
  'Asuransi Rama Satria',
  'Asuransi Tap Auto',
  'Asuransi Harta',
  'Asuransi Buana Independent',
  'Warranty',
  'Memo OPO',
  'Return'
];

const SA_LIST = [
  'Tri Rohmadi',
  'Firmansyah',
  'Ariza Falahudin',
  'Achmad Budiyono',
  'Daris Andre Purwanto',
  'Dodi Supono',
  'Syarifudin',
  'Darto',
  'Moh Thopik Rizal',
  'Jazmi Adlan Nadhir'
];

const TIPE_KENDARAAN_LIST = [
  'Avanza', 'Innova', 'Innova Zenix', 'Fortuner', 'Raize', 'Agya', 'Calya',
  'Yaris', 'Yaris Cross', 'Corolla Cross', 'Voxy', 'Rush', 'Alphard',
  'Vellfire', 'Camry', 'Hilux', 'Hi-Ace', 'Non Toyota'
];

const WARNA_LIST = [
  'Attitude Black', 'Platinum White Pearl', 'Super White', 'Silver Metallic',
  'Grey Metallic', 'Dark Red Mica', 'Two Tone Red', 'Citrine Yellow',
  'Bronze Mica', 'Dark Blue Mica'
];

const KATEGORI_LIST = [
  'LIGHT', 'MEDIUM', 'HEAVY', 'ACCS', 'GANTI KACA', 'ALL BODY', 'TOWING', 'WARRANTY'
];

let state = {
  units: [],
  logs: [],
  demoMode: false,
  user: null,
  token: localStorage.getItem('jpcb_ponjag_v4_token') || '',
  etaFilter: 'ALL',
  boardMode: 'matrix', // 'matrix' | 'kanban' | 'schedule'
  tvMode: false,
  parsedImportRows: []
};

let charts = { monthly: null, insurance: null, group: null };

function todayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function diffDaysFromToday(dateStr) {
  if (!dateStr) return 99;
  const t = new Date(todayStr() + 'T00:00:00');
  const e = new Date(dateStr.slice(0, 10) + 'T00:00:00');
  return Math.round((e - t) / (1000 * 60 * 60 * 24));
}

function formatDisplayDate(dateStr) {
  if (!dateStr) return '-';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function getStageStatusBadge(stage) {
  const s = String(stage || '').toUpperCase();
  if (s.startsWith('PROSES')) return { text: 'PROSES', cls: 'st-proses' };
  if (s.startsWith('WAITING')) return { text: 'WAIT', cls: 'st-wait' };
  if (s === 'ESTIMASI') return { text: 'ESTIMASI', cls: 'st-est' };
  if (s === 'FINISH FI NOT READY') return { text: 'NOT READY', cls: 'st-notready' };
  if (s === 'JOB STOPPAGE') return { text: 'STOPPAGE', cls: 'st-stop' };
  return { text: 'SELESAI', cls: 'st-done' };
}

function getBottleneckInfo(unit) {
  if (unit.stage === 'READY TO DELIVERY / SELESAI') {
    return { hours: 0, label: '', isStuck: false };
  }
  const ref = unit.updated_at || unit.created_at || (unit.tgl_masuk ? unit.tgl_masuk + 'T08:00:00' : '');
  if (!ref) return { hours: 0, label: '', isStuck: false };
  const diffMs = Date.now() - new Date(ref).getTime();
  const hours = Math.max(1, Math.floor(diffMs / (1000 * 60 * 60)));
  const isStuck = hours >= 24 || unit.stage === 'JOB STOPPAGE';
  const label = hours >= 48 ? `${Math.floor(hours / 24)}hri` : `${hours}h`;
  return { hours, label, isStuck };
}

function getEtaInfo(unit) {
  if (unit.stage === 'READY TO DELIVERY / SELESAI') {
    const onTime = !unit.tgl_selesai || unit.tgl_selesai <= unit.janji_selesai;
    return {
      code: 'DONE',
      cardClass: 'card-done',
      urgencyText: onTime ? 'SELESAI ON-TIME' : 'SELESAI (TELAT)',
      shortLabel: onTime ? 'Selesai On-Time' : 'Selesai Telat',
      shortBadge: onTime ? 'ON-TIME' : 'TELAT',
      onTime
    };
  }

  const diff = diffDaysFromToday(unit.janji_selesai);
  if (diff < 0) {
    return {
      code: 'OVERDUE',
      cardClass: 'card-overdue',
      urgencyText: `Terlambat ${Math.abs(diff)} Hari`,
      shortLabel: `Telat ${Math.abs(diff)} Hari`,
      shortBadge: `${Math.abs(diff)}h`,
      onTime: false
    };
  }
  if (diff === 0) {
    return {
      code: 'TODAY',
      cardClass: 'card-today',
      urgencyText: 'HARUS HARI INI',
      shortLabel: 'Hari Ini',
      shortBadge: 'Hari Ini',
      onTime: true
    };
  }
  if (diff === 1) {
    return {
      code: 'TOMORROW',
      cardClass: 'card-tomorrow',
      urgencyText: 'JANJI BESOK (H+1)',
      shortLabel: 'Besok',
      shortBadge: 'H+1',
      onTime: true
    };
  }
  if (diff <= 3) {
    return {
      code: 'H3',
      cardClass: 'card-h3',
      urgencyText: `PANTAU H-${diff}`,
      shortLabel: `H-${diff}`,
      shortBadge: `H-${diff}`,
      onTime: true
    };
  }
  return {
    code: 'SAFE',
    cardClass: 'card-safe',
    urgencyText: `AMAN (H-${diff})`,
    shortLabel: `Aman (H-${diff})`,
    shortBadge: `H-${diff}`,
    onTime: true
  };
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.add('hidden'), 3600);
}

window.fillLogin = function(user, pass) {
  document.getElementById('gateUsername').value = user;
  document.getElementById('gatePassword').value = pass;
};

// =========================================================================
// NAVIGASI ATAS & MODE LAYAR TV
// =========================================================================
window.switchTopSection = function(sectionName, btnEl) {
  document.querySelectorAll('.top-nav-btn[data-nav]').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  document.querySelectorAll('.main-section').forEach(sec => sec.classList.remove('active'));
  const target = document.getElementById('section-' + sectionName);
  if (target) target.classList.add('active');

  if (sectionName === 'kpi-report') renderReportsAndCharts();
  if (sectionName === 'mobile-grup') renderMobileGroupView();
};

window.switchBoardMode = function(mode, btnEl) {
  state.boardMode = mode;
  document.querySelectorAll('.mode-pill').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  document.querySelectorAll('.board-subview').forEach(v => v.classList.remove('active'));
  const target = document.getElementById('view-' + mode);
  if (target) target.classList.add('active');

  renderActiveBoardView();
};

window.switchAdminSubtab = function(subName, btnEl) {
  document.querySelectorAll('.subtab-btn').forEach(b => b.classList.remove('active'));
  if (btnEl) btnEl.classList.add('active');

  document.querySelectorAll('.admin-subview').forEach(v => v.classList.remove('active'));
  const target = document.getElementById('subtab-' + subName);
  if (target) target.classList.add('active');
};

window.toggleTvDisplayMode = function() {
  state.tvMode = !state.tvMode;
  const btn = document.getElementById('btnToggleTv');
  if (state.tvMode) {
    document.body.classList.add('tv-mode-active', 'tv-compact');
    document.getElementById('viewDensity').value = 'compact';
    btn.classList.add('active');
    switchTopSection('board', document.querySelector('.top-nav-btn[data-nav="board"]'));
    showToast('Mode Layar TV Aktif — Klik "Layar TV" lagi untuk kembali normal.');
  } else {
    document.body.classList.remove('tv-mode-active', 'tv-compact');
    document.getElementById('viewDensity').value = 'normal';
    btn.classList.remove('active');
  }
  renderActiveBoardView();
};

// =========================================================================
// ROLE & HAK AKSES
// =========================================================================
function enterAppWithUser(user, token = '') {
  state.user = user;
  state.token = token;
  if (token) {
    localStorage.setItem('jpcb_ponjag_v4_token', token);
    localStorage.setItem('jpcb_ponjag_v4_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('jpcb_ponjag_v4_token');
    localStorage.removeItem('jpcb_ponjag_v4_user');
  }

  document.getElementById('loginGate').classList.add('hidden');
  document.getElementById('mainApp').classList.remove('hidden');

  const isAdmin = user.role === 'admin';
  const isKepalaGrup = user.role === 'kepala_grup';
  const isTv = user.role === 'tv';

  const badge = document.getElementById('activeUserBadge');
  if (isAdmin) {
    badge.innerHTML = `&#128737; ADMIN • ${user.nama_tampil}`;
    document.getElementById('boardHeadline').textContent = 'Cabang Pondok Jagung • ALL GRUP';
  } else if (isKepalaGrup) {
    badge.innerHTML = `&#128100; ${user.nama_tampil.toUpperCase()}`;
    document.getElementById('boardHeadline').textContent = `Cabang Pondok Jagung • ${user.nama_tampil.toUpperCase()}`;
  } else {
    badge.innerHTML = `&#128250; MONITOR TV`;
    document.getElementById('boardHeadline').textContent = 'Cabang Pondok Jagung • LIVE MONITOR';
  }

  document.querySelectorAll('.admin-only').forEach(el => {
    if (isAdmin) el.classList.remove('hidden');
    else el.classList.add('hidden');
  });

  const filterGroup = document.getElementById('filterGroup');
  const mobileGrpSel = document.getElementById('mobileGroupSelect');
  if (isKepalaGrup) {
    filterGroup.value = user.grup;
    filterGroup.disabled = true;
    mobileGrpSel.value = user.grup;
    mobileGrpSel.disabled = true;
  } else {
    filterGroup.value = 'ALL';
    filterGroup.disabled = false;
    mobileGrpSel.value = 'ALL';
    mobileGrpSel.disabled = false;
  }

  if (isTv) {
    state.tvMode = true;
    document.body.classList.add('tv-mode-active', 'tv-compact');
    document.getElementById('viewDensity').value = 'compact';
    document.getElementById('btnToggleTv').classList.add('active');
  }

  fetchUnits();
}

function logoutUser() {
  state.user = null;
  state.token = '';
  state.tvMode = false;
  document.body.classList.remove('tv-mode-active', 'tv-compact');
  localStorage.removeItem('jpcb_ponjag_v4_token');
  localStorage.removeItem('jpcb_ponjag_v4_user');
  document.getElementById('mainApp').classList.add('hidden');
  document.getElementById('loginGate').classList.remove('hidden');
}

function populateDropdowns() {
  document.querySelectorAll('.stage-select').forEach(sel => {
    sel.innerHTML = STAGES.map(s => `<option value="${s}">${s}</option>`).join('');
  });

  document.querySelectorAll('.grup-select').forEach(sel => {
    sel.innerHTML = GROUPS.map(g => `<option value="${g}">${g}</option>`).join('');
  });

  document.querySelectorAll('.kategori-select').forEach(sel => {
    sel.innerHTML = KATEGORI_LIST.map(k => `<option value="${k}" ${k === 'MEDIUM' ? 'selected' : ''}>${k}</option>`).join('');
  });

  document.querySelectorAll('.asuransi-select').forEach(sel => {
    sel.innerHTML = [
      ...ASURANSI_LIST.map(a => `<option value="${a}">${a}</option>`),
      `<option value="__CUSTOM__">+ Ketik Manual (Asuransi Lainnya)...</option>`
    ].join('');
  });

  document.querySelectorAll('.sa-select').forEach(sel => {
    sel.innerHTML = [
      `<option value="">-- Pilih Service Advisor (SA) --</option>`,
      ...SA_LIST.map(sa => `<option value="${sa}">${sa}</option>`),
      `<option value="__CUSTOM__">+ Ketik Manual (SA Baru)...</option>`
    ].join('');
  });

  document.getElementById('filterSa').innerHTML =
    `<option value="ALL">Semua SA</option>` + SA_LIST.map(s => `<option value="${s}">${s}</option>`).join('');

  document.getElementById('filterAsuransi').innerHTML =
    `<option value="ALL">Semua Asuransi</option>` + ASURANSI_LIST.map(a => `<option value="${a}">${a}</option>`).join('');

  document.getElementById('filterKategori').innerHTML =
    `<option value="ALL">Semua Kategori</option>` + KATEGORI_LIST.map(k => `<option value="${k}">${k}</option>`).join('');

  document.getElementById('listTipeKendaraan').innerHTML =
    TIPE_KENDARAAN_LIST.map(t => `<option value="${t}"></option>`).join('');

  document.getElementById('listWarnaKendaraan').innerHTML =
    WARNA_LIST.map(w => `<option value="${w}"></option>`).join('');
}

window.toggleCustomInput = function(selectEl, inputId) {
  const customInput = document.getElementById(inputId);
  if (!customInput) return;
  if (selectEl.value === '__CUSTOM__') {
    customInput.classList.remove('hidden');
    customInput.required = true;
    customInput.focus();
  } else {
    customInput.classList.add('hidden');
    customInput.required = false;
    customInput.value = '';
  }
};

window.resetCustomInputs = function(formId) {
  const form = document.getElementById(formId);
  if (!form) return;
  form.querySelectorAll('.custom-manual-input').forEach(inp => {
    inp.classList.add('hidden');
    inp.required = false;
    inp.value = '';
  });
};

function resolveFormPayload(form, asuransiCustomId, saCustomId) {
  const data = Object.fromEntries(new FormData(form).entries());
  if (data.asuransi === '__CUSTOM__') {
    data.asuransi = document.getElementById(asuransiCustomId).value.trim() || 'Biaya Pribadi / Tunai';
  }
  if (data.sa === '__CUSTOM__') {
    data.sa = document.getElementById(saCustomId).value.trim();
  }
  return data;
}

function setSelectWithFallback(selectEl, customInputId, value) {
  const customInput = document.getElementById(customInputId);
  const val = value || '';
  const hasOption = Array.from(selectEl.options).some(opt => opt.value === val);
  if (hasOption) {
    selectEl.value = val;
    if (customInput) {
      customInput.classList.add('hidden');
      customInput.required = false;
      customInput.value = '';
    }
  } else if (val) {
    selectEl.value = '__CUSTOM__';
    if (customInput) {
      customInput.classList.remove('hidden');
      customInput.value = val;
    }
  } else {
    selectEl.selectedIndex = 0;
    if (customInput) {
      customInput.classList.add('hidden');
      customInput.value = '';
    }
  }
}

// =========================================================================
// DATA FETCH & CRUD
// =========================================================================
function loadLocalDemoData() {
  const saved = localStorage.getItem('jpcb_ponjag_demo_v4');
  if (saved) {
    state.units = JSON.parse(saved);
    state.logs = JSON.parse(localStorage.getItem('jpcb_ponjag_logs_v4') || '[]');
    return;
  }
  const t = todayStr();
  state.units = [
    { id: 'd1', pkb: '11486', nopol: 'B 1775 HZK', tipe_kendaraan: 'Avanza', warna: 'Silver', asuransi: 'Asuransi Astra Buana', sa: 'Darto', kategori: 'LIGHT', jumlah_panel: 2, grup: 'Iyus', stage: 'WAITING BODY', tgl_masuk: '2026-12-10', janji_selesai: '2026-12-15', tgl_selesai: null, keterangan: '' },
    { id: 'd2', pkb: '11403', nopol: 'B 2116 UZV', tipe_kendaraan: 'Innova', warna: 'Hitam', asuransi: 'Asuransi Astra Buana', sa: 'Darto', kategori: 'TOWING', jumlah_panel: 5, grup: 'Wawan', stage: 'PROSES BODY', tgl_masuk: '2026-12-01', janji_selesai: '2026-12-09', tgl_selesai: null, keterangan: 'Tunggu part fender' },
    { id: 'd3', pkb: '11772', nopol: 'B 2219 PKQ', tipe_kendaraan: 'Raize', warna: 'Putih', asuransi: 'Garda Oto', sa: 'Dodi Supono', kategori: 'LIGHT', jumlah_panel: 2, grup: 'Muchtar', stage: 'WAITING PUTTY', tgl_masuk: '2026-12-20', janji_selesai: '2026-12-26', tgl_selesai: null, keterangan: '' },
    { id: 'd4', pkb: '11196', nopol: 'B 1961 NZT', tipe_kendaraan: 'Innova Zenix', warna: 'Attitude Black', asuransi: 'Asuransi Astra Buana', sa: 'Daris Andre Purwanto', kategori: 'MEDIUM', jumlah_panel: 3, grup: 'Muchtar', stage: 'PROSES PUTTY', tgl_masuk: '2026-12-18', janji_selesai: '2026-12-22', tgl_selesai: null, keterangan: '' },
    { id: 'd5', pkb: '7619', nopol: 'B 2627 FKO', tipe_kendaraan: 'Calya', warna: 'Silver', asuransi: 'Asuransi Astra Buana', sa: 'Achmad Budiyono', kategori: 'LIGHT', jumlah_panel: 2, grup: 'Muchtar', stage: 'WAITING PAINTING', tgl_masuk: '2026-12-24', janji_selesai: t, tgl_selesai: null, keterangan: '' }
  ];
}

function saveLocalDemoData() {
  localStorage.setItem('jpcb_ponjag_demo_v4', JSON.stringify(state.units));
  localStorage.setItem('jpcb_ponjag_logs_v4', JSON.stringify(state.logs));
}

function updateTimestamp() {
  const now = new Date();
  const str = now.toLocaleDateString('id-ID') + ' ' + now.toTimeString().slice(0, 8);
  document.getElementById('lastUpdateText').textContent = `Update ${str}`;
}

async function fetchUnits() {
  const pill = document.getElementById('connStatus');
  try {
    const res = await fetch('/api/units');
    const data = await res.json();
    if (!res.ok) {
      if (data.code === 'ENV_MISSING') {
        state.demoMode = true;
        pill.innerHTML = '&#9679; MODE LOKAL';
        pill.className = 'live-status-pill offline';
        document.getElementById('demoBanner').classList.remove('hidden');
        loadLocalDemoData();
        updateTimestamp();
        renderAll();
        return;
      }
      throw new Error(data.message || 'Gagal memuat data');
    }
    state.demoMode = false;
    state.units = data.units || [];
    state.logs = data.logs || [];
    pill.innerHTML = '&#9679; LIVE: Supabase Sync';
    pill.className = 'live-status-pill';
    document.getElementById('demoBanner').classList.add('hidden');
    updateTimestamp();
    renderAll();
  } catch {
    state.demoMode = true;
    pill.innerHTML = '&#9679; MODE LOKAL';
    pill.className = 'live-status-pill offline';
    document.getElementById('demoBanner').classList.remove('hidden');
    loadLocalDemoData();
    updateTimestamp();
    renderAll();
  }
}

async function createUnit(payload) {
  if (!state.user || state.user.role !== 'admin') {
    showToast('Hanya Admin / PTM yang dapat menambah unit.');
    return false;
  }

  if (state.demoMode) {
    const newUnit = {
      ...payload,
      id: 'd-' + Date.now(),
      pkb: payload.pkb.toUpperCase(),
      nopol: payload.nopol.toUpperCase(),
      jumlah_panel: Number(payload.jumlah_panel || 1),
      tgl_selesai: payload.stage === 'READY TO DELIVERY / SELESAI' ? (payload.tgl_selesai || todayStr()) : null
    };
    state.units.unshift(newUnit);
    state.logs.unshift({
      changed_at: new Date().toISOString(),
      aktor: state.user.nama_tampil,
      grup: newUnit.grup,
      nopol: newUnit.nopol,
      pkb: newUnit.pkb,
      dari_stage: 'UNIT BARU',
      ke_stage: newUnit.stage,
      catatan: newUnit.keterangan
    });
    saveLocalDemoData();
    renderAll();
    showToast(`Unit ${newUnit.nopol} disimpan (Mode Lokal).`);
    return true;
  }

  const res = await fetch('/api/units', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${state.token}`
    },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  showToast(data.message);
  await fetchUnits();
  return true;
}

async function updateUnit(id, updates) {
  if (!state.user || state.user.role === 'tv') {
    showToast('Mode Monitor TV tidak dapat mengubah data.');
    renderAll();
    return false;
  }

  if (state.demoMode) {
    const idx = state.units.findIndex(u => u.id === id);
    if (idx === -1) return false;
    const old = state.units[idx];
    if (state.user.role === 'kepala_grup' && old.grup.toLowerCase() !== state.user.grup.toLowerCase()) {
      showToast(`Anda hanya bisa mengubah unit milik ${state.user.nama_tampil}`);
      renderAll();
      return false;
    }
    state.units[idx] = { ...old, ...updates };
    if (updates.stage && updates.stage !== old.stage) {
      state.logs.unshift({
        changed_at: new Date().toISOString(),
        aktor: state.user.nama_tampil,
        grup: old.grup,
        nopol: old.nopol,
        pkb: old.pkb,
        dari_stage: old.stage,
        ke_stage: updates.stage,
        catatan: updates.keterangan || ''
      });
    }
    saveLocalDemoData();
    renderAll();
    showToast(`Unit ${old.nopol} diperbarui.`);
    return true;
  }

  const res = await fetch('/api/units', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${state.token}`
    },
    body: JSON.stringify({ id, ...updates })
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  showToast(data.message);
  await fetchUnits();
  return true;
}

async function deleteUnit(id) {
  if (!state.user || state.user.role !== 'admin') return false;
  if (state.demoMode) {
    state.units = state.units.filter(u => u.id !== id);
    saveLocalDemoData();
    renderAll();
    showToast('Unit dihapus.');
    return true;
  }
  const res = await fetch(`/api/units?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${state.token}` }
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message);
  showToast(data.message);
  await fetchUnits();
  return true;
}

// =========================================================================
// FILTERING & SUMMARY
// =========================================================================
window.selectEtaFilter = function(code, cardEl) {
  state.etaFilter = code;
  document.querySelectorAll('.kpi-box').forEach(c => c.classList.remove('active-filter'));
  if (cardEl) cardEl.classList.add('active-filter');
  renderAll();
};

function getBaseScopeUnits() {
  if (state.user && state.user.role === 'kepala_grup') {
    return state.units.filter(u => (u.grup || '').toLowerCase() === state.user.grup.toLowerCase());
  }
  const groupVal = document.getElementById('filterGroup').value;
  if (groupVal !== 'ALL') {
    return state.units.filter(u => (u.grup || '').toLowerCase() === groupVal.toLowerCase());
  }
  return state.units;
}

function getFilteredUnits() {
  const q = document.getElementById('searchInput').value.trim().toLowerCase();
  const saVal = document.getElementById('filterSa').value;
  const asurVal = document.getElementById('filterAsuransi').value;
  const katVal = document.getElementById('filterKategori').value;

  return getBaseScopeUnits().filter(u => {
    if (saVal !== 'ALL' && (u.sa || '') !== saVal) return false;
    if (asurVal !== 'ALL' && (u.asuransi || '') !== asurVal) return false;
    if (katVal !== 'ALL' && (u.kategori || '').toUpperCase() !== katVal.toUpperCase()) return false;

    const eta = getEtaInfo(u);
    const bn = getBottleneckInfo(u);

    if (state.etaFilter === 'DONE') {
      if (eta.code !== 'DONE') return false;
    } else if (state.etaFilter === 'STOPPAGE') {
      if (u.stage !== 'JOB STOPPAGE') return false;
    } else if (state.etaFilter === 'STUCK') {
      if (eta.code === 'DONE' || !bn.isStuck) return false;
    } else if (state.etaFilter !== 'ALL') {
      if (eta.code !== state.etaFilter) return false;
    } else {
      if (eta.code === 'DONE') return false;
    }

    if (q) {
      const hay = `${u.pkb} ${u.nopol} ${u.tipe_kendaraan} ${u.warna} ${u.asuransi} ${u.sa} ${u.grup} ${u.keterangan}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderSummaryCards() {
  const scopeUnits = getBaseScopeUnits();
  const wipUnits = scopeUnits.filter(u => u.stage !== 'READY TO DELIVERY / SELESAI');
  const doneUnits = scopeUnits.filter(u => u.stage === 'READY TO DELIVERY / SELESAI');

  let overdue = 0, today = 0, tomorrow = 0, h3 = 0, safe = 0, stoppage = 0, stuck = 0;
  let totalPanels = 0;

  wipUnits.forEach(u => {
    totalPanels += Number(u.jumlah_panel || 0);
    const code = getEtaInfo(u).code;
    if (code === 'OVERDUE') overdue++;
    else if (code === 'TODAY') today++;
    else if (code === 'TOMORROW') tomorrow++;
    else if (code === 'H3') h3++;
    else safe++;

    if (u.stage === 'JOB STOPPAGE') stoppage++;
    if (getBottleneckInfo(u).isStuck) stuck++;
  });

  const onTimeDone = doneUnits.filter(u => getEtaInfo(u).onTime).length;
  const otdPct = doneUnits.length ? Math.round((onTimeDone / doneUnits.length) * 100) : 100;

  document.getElementById('sumTotal').textContent = wipUnits.length;
  document.getElementById('sumTotalPanel').textContent = `${Math.round(totalPanels * 10) / 10}p`;
  document.getElementById('sumOverdue').textContent = overdue;
  document.getElementById('sumToday').textContent = today;
  document.getElementById('sumTomorrow').textContent = tomorrow;
  document.getElementById('sumH3').textContent = h3;
  document.getElementById('sumSafe').textContent = safe;
  document.getElementById('sumStoppage').textContent = stoppage;
  document.getElementById('sumStuck').textContent = stuck;
  document.getElementById('sumDone').textContent = doneUnits.length;
  document.getElementById('sumOtdPct').textContent = `OTD: ${otdPct}%`;
}

function renderLiveFeedTicker() {
  const ticker = document.getElementById('liveFeedTicker');
  if (!state.logs || !state.logs.length) {
    ticker.innerHTML = `<strong>&#9889; Live Feed:</strong> <span>Belum ada riwayat perpindahan stage terbaru.</span>`;
    return;
  }
  const latest = state.logs[0];
  const dt = latest.changed_at
    ? new Date(latest.changed_at).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : '';
  const actor = latest.aktor || (latest.grup ? `Grup ${latest.grup}` : 'Admin');
  ticker.innerHTML = `
    <strong>&#9889; Live Feed:</strong>
    <span>[${dt}] <strong>${actor}</strong> &rarr; <strong>${latest.nopol}</strong> (${latest.ke_stage})</span>
  `;
}

// =========================================================================
// BUILD MODERN JPCB CARD (DIPAKAI DI MATRIX, KANBAN & JADWAL)
// =========================================================================
function buildJpcbUnitCard(u, options = {}) {
  const eta = getEtaInfo(u);
  const stBadge = getStageStatusBadge(u.stage);
  const bn = getBottleneckInfo(u);
  const isAdmin = state.user && state.user.role === 'admin';
  const isKepalaGrup = state.user && state.user.role === 'kepala_grup';
  const canMove = !state.tvMode && (isAdmin || (isKepalaGrup && (u.grup || '').toLowerCase() === state.user.grup.toLowerCase()));

  const etaBadgeHtml = eta.code === 'OVERDUE'
    ? `<span class="card-alert-tag tag-overdue">&#9888; ${eta.shortBadge}</span>`
    : eta.code === 'TODAY'
    ? `<span class="card-alert-tag tag-today">&#128293; Hari Ini</span>`
    : eta.code === 'TOMORROW'
    ? `<span class="card-alert-tag tag-tomorrow">Besok</span>`
    : eta.code === 'H3'
    ? `<span class="card-alert-tag tag-h3">${eta.shortBadge}</span>`
    : eta.code === 'DONE'
    ? `<span class="card-alert-tag tag-done">${eta.shortBadge}</span>`
    : `<span class="card-alert-tag tag-safe">${eta.shortBadge}</span>`;

  const stageOptions = STAGES.map(s =>
    `<option value="${s}" ${s === u.stage ? 'selected' : ''}>${s}</option>`
  ).join('');

  const quickBarHtml = canMove
    ? `
      <div class="jpcb-card-actions" onclick="event.stopPropagation()">
        <select class="jpcb-stage-dd" onchange="handleQuickStageChange('${u.id}', this.value)">
          ${stageOptions}
        </select>
        <button type="button" class="jpcb-edit-btn" onclick="openEditModal('${u.id}')">${isAdmin ? 'Edit' : 'Note'}</button>
      </div>
    `
    : '';

  const dragAttrs = (options.draggable && canMove)
    ? `draggable="true" ondragstart="handleDragStart(event, '${u.id}')"`
    : '';

  return `
    <div class="jpcb-card ${eta.cardClass}" ${dragAttrs} onclick="openEditModal('${u.id}')">
      <div class="jpcb-card-top">
        <span class="jpcb-nopol">${u.nopol}</span>
        <span class="st-pill ${stBadge.cls}">${stBadge.text}</span>
      </div>
      <div class="jpcb-spec-line">
        <strong>${u.tipe_kendaraan || 'Toyota'}</strong> &bull; ${u.jumlah_panel || 1}p &bull; ${u.kategori || 'MEDIUM'}
      </div>
      <div class="jpcb-meta-line hide-compact">
        PKB: ${u.pkb} &bull; SA: ${u.sa || '-'} ${options.showGroup ? `&bull; <strong>${u.grup}</strong>` : ''}
      </div>
      <div class="jpcb-ins-line hide-compact">${u.asuransi || '-'}</div>
      <div class="jpcb-card-bottom">
        <span class="jpcb-eta-date">${u.janji_selesai ? u.janji_selesai.slice(0, 10) : '-'}</span>
        <div class="jpcb-right-tags">
          ${bn.label ? `<span class="bn-chip ${bn.isStuck ? 'bn-stuck' : ''}" title="Durasi di tahap ini">${bn.label}</span>` : ''}
          ${etaBadgeHtml}
        </div>
      </div>
      ${u.keterangan ? `<div class="jpcb-note-strip hide-compact">&#128221; ${u.keterangan}</div>` : ''}
      ${quickBarHtml}
    </div>
  `;
}

// =========================================================================
// VIEW 1A: MATRIX GRUP x TAHAP (PERSIS SEPERTI /BOARD)
// =========================================================================
function renderMatrixBoard() {
  const container = document.getElementById('matrixBoardContainer');
  const filtered = getFilteredUnits();

  // Jika filter Unit Selesai aktif, tambahkan kolom Ready to Delivery
  const cols = state.etaFilter === 'DONE'
    ? [...MATRIX_COLUMNS, { id: 'DONE', title: 'READY TO DELIVERY', stages: ['READY TO DELIVERY / SELESAI'], isDone: true }]
    : MATRIX_COLUMNS;

  // Hitung total unit & panel per kolom tahap
  const colTotals = cols.map(col => {
    const colItems = filtered.filter(u => col.stages.includes(u.stage));
    const panels = colItems.reduce((sum, u) => sum + (Number(u.jumlah_panel) || 0), 0);
    return { count: colItems.length, panels: Math.round(panels * 10) / 10 };
  });

  // Tentukan daftar grup yang tampil
  const groupFilter = document.getElementById('filterGroup').value;
  let visibleGroups = [...GROUPS];
  if (state.user && state.user.role === 'kepala_grup') {
    visibleGroups = [state.user.grup];
  } else if (groupFilter !== 'ALL') {
    visibleGroups = [groupFilter];
  }

  // Tambahkan grup lain jika ada di data luar 5 grup utama
  filtered.forEach(u => {
    const g = (u.grup || '').trim();
    if (g && !visibleGroups.some(vg => vg.toLowerCase() === g.toLowerCase())) {
      visibleGroups.push(g);
    }
  });

  const headHtml = `
    <thead>
      <tr>
        <th class="matrix-th-group">GRUP &amp; BEBAN</th>
        ${cols.map((col, idx) => `
          <th class="matrix-th-stage ${col.isStoppage ? 'th-stoppage' : ''} ${col.isDone ? 'th-done' : ''}">
            <div class="th-stage-inner">
              <span>${col.title}</span>
              <span class="th-load-pill">${colTotals[idx].count}U &bull; ${colTotals[idx].panels}P</span>
            </div>
          </th>
        `).join('')}
      </tr>
    </thead>
  `;

  const bodyHtml = visibleGroups.map(grp => {
    const grpUnits = filtered.filter(u => (u.grup || '').toLowerCase() === grp.toLowerCase());
    const grpPanels = Math.round(grpUnits.reduce((s, u) => s + (Number(u.jumlah_panel) || 0), 0) * 10) / 10;
    const grpLate = grpUnits.filter(u => getEtaInfo(u).code === 'OVERDUE').length;

    const cellsHtml = cols.map(col => {
      const cellUnits = grpUnits.filter(u => col.stages.includes(u.stage));
      const defaultDropStage = col.stages[0];
      if (!cellUnits.length) {
        return `
          <td class="matrix-td-cell empty-cell"
              ondragover="event.preventDefault()"
              ondrop="handleMatrixDrop(event, '${grp}', '${defaultDropStage}')">
            <div class="empty-dash">&mdash;</div>
          </td>
        `;
      }
      return `
        <td class="matrix-td-cell"
            ondragover="event.preventDefault()"
            ondrop="handleMatrixDrop(event, '${grp}', '${defaultDropStage}')">
          <div class="matrix-cards-stack">
            ${cellUnits.map(u => buildJpcbUnitCard(u, { draggable: true, showGroup: false })).join('')}
          </div>
        </td>
      `;
    }).join('');

    return `
      <tr>
        <td class="matrix-td-group">
          <div class="grp-name-title">${grp}</div>
          <div class="grp-stats-row">
            <span class="grp-stat-chip">${grpUnits.length} Unit</span>
            <span class="grp-stat-chip chip-panel">${grpPanels} Panel</span>
          </div>
          ${grpLate > 0 ? `<div class="grp-late-pill">&#128293; ${grpLate} Late</div>` : `<div class="grp-ok-pill">&#9989; On Track</div>`}
        </td>
        ${cellsHtml}
      </tr>
    `;
  }).join('');

  container.innerHTML = `<table class="jpcb-matrix-table">${headHtml}<tbody>${bodyHtml}</tbody></table>`;
}

// =========================================================================
// VIEW 1B: KANBAN DRAG & DROP 14 TAHAPAN
// =========================================================================
function renderKanbanBoard() {
  const board = document.getElementById('kanbanBoard');
  const filtered = getFilteredUnits();

  board.innerHTML = STAGES.map(stage => {
    const items = filtered.filter(u => u.stage === stage);
    const panels = Math.round(items.reduce((s, u) => s + (Number(u.jumlah_panel) || 0), 0) * 10) / 10;
    const headerClass =
      stage === 'JOB STOPPAGE' ? 'stage-stoppage' :
      stage === 'READY TO DELIVERY / SELESAI' ? 'stage-done' : '';

    const cardsHtml = items.map(u => buildJpcbUnitCard(u, { draggable: true, showGroup: true })).join('');

    return `
      <div class="stage-col"
           ondragover="event.preventDefault()"
           ondrop="handleStageDrop(event, '${stage}')">
        <div class="stage-header ${headerClass}">
          <span>${stage}</span>
          <span class="col-count-pill">${items.length}U • ${panels}P</span>
        </div>
        <div class="stage-cards">${cardsHtml || '<div class="empty-dash" style="padding:18px 0;">Kosong</div>'}</div>
      </div>
    `;
  }).join('');
}

// =========================================================================
// VIEW 1C: JADWAL JANJI SERAH (GROUP BY ETA)
// =========================================================================
function renderScheduleBoard() {
  const board = document.getElementById('scheduleBoard');
  const filtered = getFilteredUnits();

  const buckets = [
    { code: 'OVERDUE', title: 'TELAT ETA (OVERDUE)', cls: 'stage-stoppage' },
    { code: 'TODAY', title: 'DEADLINE HARI INI', cls: 'stage-today' },
    { code: 'TOMORROW', title: 'JANJI BESOK (H+1)', cls: 'stage-tomorrow' },
    { code: 'H3', title: 'PANTAU H-2 s/d H-3', cls: 'stage-h3' },
    { code: 'SAFE', title: 'AMAN (> 3 HARI)', cls: 'stage-safe' }
  ];

  board.innerHTML = buckets.map(b => {
    const items = filtered.filter(u => getEtaInfo(u).code === b.code);
    const panels = Math.round(items.reduce((s, u) => s + (Number(u.jumlah_panel) || 0), 0) * 10) / 10;
    return `
      <div class="stage-col" style="min-width:270px;max-width:270px;">
        <div class="stage-header ${b.cls}">
          <span>${b.title}</span>
          <span class="col-count-pill">${items.length}U • ${panels}P</span>
        </div>
        <div class="stage-cards">
          ${items.map(u => buildJpcbUnitCard(u, { draggable: false, showGroup: true })).join('') || '<div class="empty-dash" style="padding:18px 0;">Tidak ada unit</div>'}
        </div>
      </div>
    `;
  }).join('');
}

function renderActiveBoardView() {
  if (state.boardMode === 'matrix') renderMatrixBoard();
  else if (state.boardMode === 'kanban') renderKanbanBoard();
  else renderScheduleBoard();
}

// =========================================================================
// SECTION 2: MODE MOBILE KEPALA GRUP
// =========================================================================
window.renderMobileGroupView = function() {
  const container = document.getElementById('mobileGroupContainer');
  const selGrp = document.getElementById('mobileGroupSelect').value;

  const units = state.units.filter(u => {
    if (u.stage === 'READY TO DELIVERY / SELESAI') return false;
    if (selGrp !== 'ALL' && (u.grup || '').toLowerCase() !== selGrp.toLowerCase()) return false;
    return true;
  });

  if (!units.length) {
    container.innerHTML = `<div class="form-card" style="text-align:center;color:#64748b;">Tidak ada unit WIP aktif untuk grup ini.</div>`;
    return;
  }

  container.innerHTML = units.map(u => buildJpcbUnitCard(u, { draggable: false, showGroup: true })).join('');
};

// =========================================================================
// DRAG & DROP HANDLERS
// =========================================================================
window.handleDragStart = function(e, unitId) {
  e.dataTransfer.setData('text/plain', unitId);
};

window.handleStageDrop = async function(e, targetStage) {
  e.preventDefault();
  const unitId = e.dataTransfer.getData('text/plain');
  if (!unitId) return;
  const u = state.units.find(item => item.id === unitId);
  if (!u || u.stage === targetStage) return;
  try {
    await updateUnit(unitId, { stage: targetStage });
  } catch (err) {
    showToast('Gagal memindahkan unit: ' + err.message);
  }
};

window.handleMatrixDrop = async function(e, targetGrup, targetStage) {
  e.preventDefault();
  const unitId = e.dataTransfer.getData('text/plain');
  if (!unitId) return;
  const u = state.units.find(item => item.id === unitId);
  if (!u) return;

  const isAdmin = state.user && state.user.role === 'admin';
  const updates = { stage: targetStage };
  if (isAdmin && u.grup.toLowerCase() !== targetGrup.toLowerCase()) {
    updates.grup = targetGrup;
  }
  try {
    await updateUnit(unitId, updates);
  } catch (err) {
    showToast('Gagal memindahkan unit: ' + err.message);
  }
};

// =========================================================================
// TABEL DATA LENGKAP & LOGS
// =========================================================================
function renderTable() {
  const tbody = document.getElementById('unitsTableBody');
  const filtered = getFilteredUnits();
  const isAdmin = state.user && state.user.role === 'admin';
  const isKepalaGrup = state.user && state.user.role === 'kepala_grup';

  tbody.innerHTML = filtered.map(u => {
    const eta = getEtaInfo(u);
    const canEdit = isAdmin || (isKepalaGrup && (u.grup || '').toLowerCase() === state.user.grup.toLowerCase());
    const btn = canEdit
      ? `<button class="btn btn-secondary btn-sm" onclick="openEditModal('${u.id}')">${isAdmin ? 'Edit' : 'Update Stage'}</button>`
      : `<span style="color:#94a3b8;font-size:11px;">Read-Only</span>`;

    return `
      <tr>
        <td><strong>${u.pkb}</strong></td>
        <td><strong>${u.nopol}</strong></td>
        <td>${u.tipe_kendaraan} ${u.warna ? '(' + u.warna + ')' : ''}</td>
        <td>${u.asuransi || '-'}</td>
        <td>${u.sa || '-'}</td>
        <td><strong>${u.grup}</strong></td>
        <td>${u.kategori || '-'}</td>
        <td>${u.jumlah_panel || 1}</td>
        <td>${u.stage}</td>
        <td>${formatDisplayDate(u.janji_selesai)}</td>
        <td><strong>${eta.shortLabel}</strong></td>
        <td>${u.keterangan || '-'}</td>
        <td>${btn}</td>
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
        <td><strong>${l.aktor || '-'}</strong></td>
        <td>${l.grup || '-'}</td>
        <td><strong>${l.nopol}</strong></td>
        <td>${l.pkb}</td>
        <td>${l.dari_stage || '-'}</td>
        <td><strong>${l.ke_stage}</strong></td>
        <td>${l.catatan || '-'}</td>
      </tr>
    `;
  }).join('');
}

// =========================================================================
// GRAFIK & LAPORAN OTD
// =========================================================================
function getReportDataset() {
  const from = document.getElementById('repDateFrom').value;
  const to = document.getElementById('repDateTo').value;
  return getBaseScopeUnits().filter(u => {
    const refDate = u.janji_selesai || u.tgl_masuk;
    if (from && refDate < from) return false;
    if (to && refDate > to) return false;
    return true;
  });
}

function buildSummaryMap(dataset, keyFn, defaultKeys = []) {
  const map = new Map();
  defaultKeys.forEach(k => map.set(k, { name: k, total: 0, panels: 0, wip: 0, onTime: 0, late: 0 }));

  dataset.forEach(u => {
    const key = keyFn(u) || 'Lainnya';
    if (!map.has(key)) map.set(key, { name: key, total: 0, panels: 0, wip: 0, onTime: 0, late: 0 });
    const row = map.get(key);
    row.total += 1;
    row.panels += Number(u.jumlah_panel || 0);
    if (u.stage === 'READY TO DELIVERY / SELESAI') {
      if (getEtaInfo(u).onTime) row.onTime += 1;
      else row.late += 1;
    } else {
      row.wip += 1;
    }
  });

  return Array.from(map.values()).map(r => {
    const done = r.onTime + r.late;
    const otdPct = done > 0 ? Math.round((r.onTime / done) * 100) : 100;
    return { ...r, done, otdPct };
  });
}

function renderReportsAndCharts() {
  const dataset = getReportDataset();
  const insSummary = buildSummaryMap(dataset, u => u.asuransi).sort((a, b) => b.total - a.total);
  const grpSummary = buildSummaryMap(dataset, u => u.grup, GROUPS);

  document.getElementById('insuranceReportBody').innerHTML = insSummary.map(r => `
    <tr>
      <td><strong>${r.name}</strong></td>
      <td>${r.total}</td>
      <td>${r.panels}</td>
      <td>${r.wip}</td>
      <td style="color:#059669;font-weight:700;">${r.onTime}</td>
      <td style="color:${r.late ? '#dc2626' : '#64748b'};font-weight:700;">${r.late}</td>
      <td><strong>${r.otdPct}% (${r.onTime}/${r.done})</strong></td>
    </tr>
  `).join('');

  document.getElementById('groupReportBody').innerHTML = grpSummary.map(r => `
    <tr>
      <td><strong>Grup ${r.name}</strong></td>
      <td>${r.total}</td>
      <td>${r.panels}</td>
      <td>${r.wip}</td>
      <td style="color:#059669;font-weight:700;">${r.onTime}</td>
      <td style="color:${r.late ? '#dc2626' : '#64748b'};font-weight:700;">${r.late}</td>
      <td><strong>${r.otdPct}% (${r.onTime}/${r.done})</strong></td>
    </tr>
  `).join('');

  if (typeof window.Chart === 'undefined') return;
  if (charts.monthly) charts.monthly.destroy();
  if (charts.insurance) charts.insurance.destroy();
  if (charts.group) charts.group.destroy();

  const monthMap = new Map();
  dataset.forEach(u => {
    const ym = (u.janji_selesai || u.tgl_masuk || todayStr()).slice(0, 7);
    if (!monthMap.has(ym)) monthMap.set(ym, { ym, onTime: 0, late: 0, wip: 0 });
    const m = monthMap.get(ym);
    if (u.stage === 'READY TO DELIVERY / SELESAI') {
      if (getEtaInfo(u).onTime) m.onTime += 1;
      else m.late += 1;
    } else {
      m.wip += 1;
    }
  });
  const months = Array.from(monthMap.values()).sort((a, b) => a.ym.localeCompare(b.ym));

  charts.monthly = new Chart(document.getElementById('chartMonthlyOtd').getContext('2d'), {
    data: {
      labels: months.map(m => m.ym),
      datasets: [
        { type: 'bar', label: 'Selesai On-Time', data: months.map(m => m.onTime), backgroundColor: '#10b981', yAxisID: 'y' },
        { type: 'bar', label: 'Selesai Telat', data: months.map(m => m.late), backgroundColor: '#ef4444', yAxisID: 'y' },
        { type: 'bar', label: 'Masih WIP', data: months.map(m => m.wip), backgroundColor: '#3b82f6', yAxisID: 'y' },
        {
          type: 'line',
          label: 'OTD Rate (%)',
          data: months.map(m => (m.onTime + m.late) > 0 ? Math.round((m.onTime / (m.onTime + m.late)) * 100) : 100),
          borderColor: '#f59e0b',
          backgroundColor: '#f59e0b',
          borderWidth: 3,
          yAxisID: 'y1'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { beginAtZero: true },
        y1: { beginAtZero: true, max: 100, position: 'right', grid: { drawOnChartArea: false } }
      }
    }
  });

  charts.insurance = new Chart(document.getElementById('chartInsurance').getContext('2d'), {
    type: 'doughnut',
    data: {
      labels: insSummary.slice(0, 8).map(r => `${r.name} (${r.total})`),
      datasets: [{
        data: insSummary.slice(0, 8).map(r => r.total),
        backgroundColor: ['#dc2626', '#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4', '#ec4899', '#14b8a6']
      }]
    },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }
  });

  charts.group = new Chart(document.getElementById('chartGroupOtd').getContext('2d'), {
    type: 'bar',
    data: {
      labels: grpSummary.map(g => `Grup ${g.name}`),
      datasets: [
        { label: 'Selesai On-Time', data: grpSummary.map(g => g.onTime), backgroundColor: '#10b981' },
        { label: 'Selesai Telat', data: grpSummary.map(g => g.late), backgroundColor: '#ef4444' },
        { label: 'WIP Aktif', data: grpSummary.map(g => g.wip), backgroundColor: '#3b82f6' }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true } } }
  });
}

function renderAll() {
  renderSummaryCards();
  renderLiveFeedTicker();
  renderActiveBoardView();
  renderMobileGroupView();
  renderTable();
  renderLogs();
  if (document.getElementById('section-kpi-report').classList.contains('active')) {
    renderReportsAndCharts();
  }
}

// =========================================================================
// ASISTEN AI MENGAMBANG (ANALISA WORKSHOP BAHASA SEHARI-HARI)
// =========================================================================
window.toggleAiPanel = function() {
  document.getElementById('aiAssistantBox').classList.toggle('hidden');
};

function appendAiMsg(text, role) {
  const box = document.getElementById('aiChatMessages');
  const div = document.createElement('div');
  div.className = `ai-msg ${role}`;
  div.innerHTML = text;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

window.askWorkshopAi = function(topic) {
  const wip = state.units.filter(u => u.stage !== 'READY TO DELIVERY / SELESAI');
  const totalPanel = Math.round(wip.reduce((s, u) => s + (Number(u.jumlah_panel) || 0), 0) * 10) / 10;
  const overdue = wip.filter(u => getEtaInfo(u).code === 'OVERDUE');
  const todayList = wip.filter(u => getEtaInfo(u).code === 'TODAY');
  const stoppage = wip.filter(u => u.stage === 'JOB STOPPAGE');

  if (topic === 'ringkasan') {
    appendAiMsg(
      `Saat ini bengkel memegang <strong>${wip.length} unit aktif (${totalPanel} panel)</strong>.<br>` +
      `• Telat ETA: <strong>${overdue.length} unit</strong><br>` +
      `• Deadline Hari Ini: <strong>${todayList.length} unit</strong><br>` +
      `• Job Stoppage: <strong>${stoppage.length} unit</strong>`,
      'bot'
    );
  } else if (topic === 'overdue') {
    const top5 = overdue.slice(0, 5).map(u => `• <strong>${u.nopol}</strong> (${u.grup} - ${u.stage}, ETA ${formatDisplayDate(u.janji_selesai)})`).join('<br>');
    appendAiMsg(
      overdue.length
        ? `Ada <strong>${overdue.length} unit lewat janji serah</strong>. Prioritas utama:<br>${top5}`
        : `Mantap! Tidak ada unit yang lewat janji serah saat ini.`,
      'bot'
    );
  } else if (topic === 'grup') {
    const lines = GROUPS.map(g => {
      const gu = wip.filter(u => (u.grup || '').toLowerCase() === g.toLowerCase());
      const gp = Math.round(gu.reduce((s, u) => s + (Number(u.jumlah_panel) || 0), 0) * 10) / 10;
      const gl = gu.filter(u => getEtaInfo(u).code === 'OVERDUE').length;
      return `• <strong>${g}</strong>: ${gu.length} unit (${gp}p) — ${gl} telat`;
    }).join('<br>');
    appendAiMsg(`Distribusi beban kerja aktif per grup:<br>${lines}`, 'bot');
  } else if (topic === 'bottleneck') {
    const stuck = wip.filter(u => getBottleneckInfo(u).isStuck);
    const list = stuck.slice(0, 5).map(u => `• <strong>${u.nopol}</strong> di <em>${u.stage}</em> (${u.grup})`).join('<br>');
    appendAiMsg(
      stuck.length
        ? `Ditemukan <strong>${stuck.length} unit</strong> tertahan &gt;24 jam atau Job Stoppage:<br>${list}`
        : `Aliran produksi lancar, belum ada bottleneck &gt;24 jam.`,
      'bot'
    );
  }
};

window.handleAiSubmit = function(e) {
  e.preventDefault();
  const input = document.getElementById('aiPromptInput');
  const q = input.value.trim();
  if (!q) return;
  appendAiMsg(q, 'user');
  input.value = '';

  const low = q.toLowerCase();
  // Cek apakah mencari Nopol atau PKB spesifik
  const matchedUnit = state.units.find(u =>
    low.includes((u.nopol || '').toLowerCase()) ||
    (u.pkb && low.includes(String(u.pkb).toLowerCase()))
  );

  if (matchedUnit) {
    const eta = getEtaInfo(matchedUnit);
    appendAiMsg(
      `Unit <strong>${matchedUnit.nopol}</strong> (PKB ${matchedUnit.pkb} • ${matchedUnit.tipe_kendaraan}):<br>` +
      `• Posisi: <strong>${matchedUnit.stage}</strong><br>` +
      `• Grup: <strong>${matchedUnit.grup}</strong> | SA: ${matchedUnit.sa || '-'}<br>` +
      `• Janji Serah: ${formatDisplayDate(matchedUnit.janji_selesai)} (${eta.shortLabel})`,
      'bot'
    );
    return;
  }

  if (low.includes('telat') || low.includes('overdue')) return askWorkshopAi('overdue');
  if (low.includes('grup') || low.includes('muchtar') || low.includes('iyus') || low.includes('wawan') || low.includes('ponco') || low.includes('ruli')) {
    return askWorkshopAi('grup');
  }
  if (low.includes('stuck') || low.includes('stoppage') || low.includes('lama')) return askWorkshopAi('bottleneck');
  return askWorkshopAi('ringkasan');
};

// =========================================================================
// IMPORT EXCEL / CSV
// =========================================================================
function parseExcelDate(raw) {
  if (!raw) return '';
  if (raw instanceof Date && !isNaN(raw)) return raw.toISOString().slice(0, 10);
  if (typeof raw === 'number' && raw > 20000) {
    const d = new Date(Math.round((raw - 25569) * 86400 * 1000));
    if (!isNaN(d)) return d.toISOString().slice(0, 10);
  }
  const s = String(raw).trim();
  const m = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return '';
}

function handleExcelUpload(file) {
  if (!file || typeof window.XLSX === 'undefined') return;
  const reader = new FileReader();
  reader.onload = (e) => {
    const wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
    const targetSheetName = wb.SheetNames.find(n => n.toUpperCase().includes('DATA DB')) || wb.SheetNames[0];
    const sheet = wb.Sheets[targetSheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

    let headerIdx = 0;
    for (let r = 0; r < Math.min(10, rows.length); r++) {
      const joined = rows[r].join('|').toUpperCase();
      if (joined.includes('NOPOL') || joined.includes('PKB')) {
        headerIdx = r;
        break;
      }
    }

    const headers = rows[headerIdx].map(h => String(h).trim().toUpperCase());
    const findCol = (keys) => headers.findIndex(h => keys.some(k => h.includes(k)));

    const cPkb = findCol(['PKB']);
    const cNopol = findCol(['NOPOL', 'NO. POL', 'POLICE']);
    const cTipe = findCol(['TYPE', 'TIPE', 'KENDARAAN']);
    const cWarna = findCol(['WARNA']);
    const cAsuransi = findCol(['ASURANSI', 'PAYMENT']);
    const cSa = findCol(['SA', 'ADVISOR']);
    const cKat = findCol(['KATEGORI', 'REPAIR TYPE']);
    const cPanel = findCol(['PANEL']);
    const cGrup = findCol(['GRUP', 'GROUP']);
    const cStage = findCol(['STATUS', 'STAGE']);
    const cMasuk = findCol(['TGL MASUK', 'MASUK', 'PKB DATE']);
    const cEta = findCol(['ETA', 'JANJI', 'PROMISE']);
    const cSelesai = findCol(['TGL SELESAI', 'SELESAI', 'AKTUAL']);
    const cKet = findCol(['KETERANGAN', 'CATATAN', 'NOTE']);

    const statusIgnore = ['', 'DELIVERED', 'TUNGGU KENDARAAN', 'CANCEL', 'BATAL'];
    const parsed = [];

    for (let i = headerIdx + 1; i < rows.length; i++) {
      const r = rows[i];
      const pkb = cPkb >= 0 ? String(r[cPkb] || '').trim() : '';
      const nopol = cNopol >= 0 ? String(r[cNopol] || '').trim() : '';
      const st = cStage >= 0 ? String(r[cStage] || '').trim().toUpperCase() : '';
      if (!pkb && !nopol) continue;
      if (statusIgnore.includes(st)) continue;

      parsed.push({
        pkb: pkb || nopol,
        nopol: nopol || pkb,
        tipe_kendaraan: cTipe >= 0 ? String(r[cTipe] || 'Toyota').trim() : 'Toyota',
        warna: cWarna >= 0 ? String(r[cWarna] || '').trim() : '',
        asuransi: cAsuransi >= 0 ? String(r[cAsuransi] || 'Biaya Pribadi / Tunai').trim() : 'Biaya Pribadi / Tunai',
        sa: cSa >= 0 ? String(r[cSa] || '').trim() : '',
        kategori: cKat >= 0 ? String(r[cKat] || 'MEDIUM').trim().toUpperCase() : 'MEDIUM',
        jumlah_panel: cPanel >= 0 ? (Number(r[cPanel]) || 1) : 1,
        grup: cGrup >= 0 ? String(r[cGrup] || 'Muchtar').trim() : 'Muchtar',
        stage: st || 'ESTIMASI',
        tgl_masuk: cMasuk >= 0 ? parseExcelDate(r[cMasuk]) : todayStr(),
        janji_selesai: cEta >= 0 ? parseExcelDate(r[cEta]) : todayStr(),
        tgl_selesai: cSelesai >= 0 ? parseExcelDate(r[cSelesai]) : '',
        keterangan: cKet >= 0 ? String(r[cKet] || '').trim() : ''
      });
    }

    state.parsedImportRows = parsed;
    const box = document.getElementById('importPreviewBox');
    box.classList.remove('hidden');
    document.getElementById('importPreviewSummary').textContent =
      `Ditemukan ${parsed.length} unit aktif dari sheet "${targetSheetName}". Siap di-upload ke database!`;
  };
  reader.readAsArrayBuffer(file);
}

// =========================================================================
// MODAL & INTERAKSI
// =========================================================================
window.handleQuickStageChange = async function(id, newStage) {
  try {
    await updateUnit(id, { stage: newStage });
  } catch (err) {
    showToast('Gagal pindah stage: ' + err.message);
    renderAll();
  }
};

window.openEditModal = function(id) {
  if (!state.user || state.user.role === 'tv' || state.tvMode) return;
  const u = state.units.find(item => item.id === id);
  if (!u) return;

  const isAdmin = state.user.role === 'admin';
  const form = document.getElementById('modalUnitForm');
  document.getElementById('modalTitle').textContent = isAdmin
    ? `Edit Master Unit — ${u.nopol} (${u.pkb})`
    : `Update Progres & Catatan — ${u.nopol} (${u.pkb})`;
  document.getElementById('modalUnitId').value = u.id;

  const delBtn = document.getElementById('btnDeleteUnit');
  if (isAdmin) delBtn.classList.remove('hidden');
  else delBtn.classList.add('hidden');

  ['pkb', 'nopol', 'tipe_kendaraan', 'warna', 'kategori', 'jumlah_panel', 'grup', 'stage', 'tgl_masuk', 'janji_selesai', 'tgl_selesai', 'keterangan']
    .forEach(field => {
      if (form.elements[field]) form.elements[field].value = u[field] ?? '';
    });

  setSelectWithFallback(form.elements['asuransi'], 'modalAsuransiCustom', u.asuransi);
  setSelectWithFallback(form.elements['sa'], 'modalSaCustom', u.sa);

  form.querySelectorAll('.master-field').forEach(el => {
    el.disabled = !isAdmin;
  });

  document.getElementById('unitModal').classList.remove('hidden');
};

function openNewModal() {
  if (!state.user || state.user.role !== 'admin') return;
  const form = document.getElementById('modalUnitForm');
  form.reset();
  resetCustomInputs('modalUnitForm');
  form.querySelectorAll('.master-field').forEach(el => { el.disabled = false; });
  document.getElementById('modalTitle').textContent = 'Input PKB / Unit Baru (Admin / PTM)';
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
  const headers = ['PKB', 'Nopol', 'Tipe', 'Warna', 'Asuransi', 'SA', 'Kategori', 'Panel', 'Grup', 'Stage', 'Tgl Masuk', 'ETA', 'Tgl Selesai', 'Keterangan'];
  const rows = getFilteredUnits().map(u => [
    u.pkb, u.nopol, u.tipe_kendaraan, u.warna, u.asuransi, u.sa, u.kategori,
    u.jumlah_panel, u.grup, u.stage, u.tgl_masuk, u.janji_selesai, u.tgl_selesai || '', u.keterangan
  ].map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','));

  const blob = new Blob(['\uFEFF' + [headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Control_Board_Ponjag_${todayStr()}.csv`;
  a.click();
}

function exportReportCsv() {
  const dataset = getReportDataset();
  const insSummary = buildSummaryMap(dataset, u => u.asuransi);
  const grpSummary = buildSummaryMap(dataset, u => u.grup, GROUPS);
  const lines = [
    'REKAP ASURANSI',
    'Asuransi,Total Unit,Total Panel,WIP,Selesai On-Time,Selesai Telat,OTD (%)',
    ...insSummary.map(r => `"${r.name}",${r.total},${r.panels},${r.wip},${r.onTime},${r.late},${r.otdPct}%`),
    '',
    'REKAP GRUP',
    'Grup,Total Unit,Total Panel,WIP,Selesai On-Time,Selesai Telat,OTD (%)',
    ...grpSummary.map(r => `"${r.name}",${r.total},${r.panels},${r.wip},${r.onTime},${r.late},${r.otdPct}%`)
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Laporan_KPI_OTD_Ponjag_${todayStr()}.csv`;
  a.click();
}

document.addEventListener('DOMContentLoaded', () => {
  populateDropdowns();
  document.getElementById('inlineTglMasuk').value = todayStr();
  document.getElementById('syncEndpointUrl').textContent = `${window.location.origin}/api/sync`;

  const savedUser = localStorage.getItem('jpcb_ponjag_v4_user');
  if (savedUser && state.token) {
    try {
      enterAppWithUser(JSON.parse(savedUser), state.token);
    } catch {
      logoutUser();
    }
  }

  document.getElementById('gateLoginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('gateUsername').value.trim().toLowerCase();
    const password = document.getElementById('gatePassword').value.trim();

    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (res.ok && data.user) {
        showToast(data.message);
        enterAppWithUser(data.user, data.token);
        return;
      }
      if (res.status === 401) {
        showToast(data.message || 'Username atau password salah');
        return;
      }
      throw new Error('API fallback');
    } catch {
      const localAccounts = {
        arif: { username: 'arif', nama_tampil: 'Arif (PTM)', role: 'admin', grup: 'ALL', pass: 'ptm2026' },
        admin: { username: 'admin', nama_tampil: 'Admin BP', role: 'admin', grup: 'ALL', pass: 'admin123' },
        muchtar: { username: 'muchtar', nama_tampil: 'Grup Muchtar', role: 'kepala_grup', grup: 'Muchtar', pass: 'muchtar123' },
        iyus: { username: 'iyus', nama_tampil: 'Grup Iyus', role: 'kepala_grup', grup: 'Iyus', pass: 'iyus123' },
        wawan: { username: 'wawan', nama_tampil: 'Grup Wawan', role: 'kepala_grup', grup: 'Wawan', pass: 'wawan123' },
        ponco: { username: 'ponco', nama_tampil: 'Grup Ponco', role: 'kepala_grup', grup: 'Ponco', pass: 'ponco123' },
        ruli: { username: 'ruli', nama_tampil: 'Grup Ruli', role: 'kepala_grup', grup: 'Ruli', pass: 'ruli123' }
      };
      const acc = localAccounts[username];
      if (acc && acc.pass === password) {
        enterAppWithUser(acc, 'LOCAL_TOKEN');
      } else {
        showToast('Username atau password salah!');
      }
    }
  });

  document.getElementById('btnTvMode').addEventListener('click', () => {
    enterAppWithUser({ username: 'tv', nama_tampil: 'Monitor TV', role: 'tv', grup: 'ALL' }, '');
  });

  document.getElementById('btnLogout').addEventListener('click', logoutUser);

  ['searchInput', 'filterSa', 'filterAsuransi', 'filterGroup', 'filterKategori'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderAll);
    document.getElementById(id).addEventListener('change', renderAll);
  });

  document.getElementById('viewDensity').addEventListener('change', (e) => {
    if (e.target.value === 'compact') document.body.classList.add('tv-compact');
    else document.body.classList.remove('tv-compact');
  });

  document.getElementById('btnResetFilters').addEventListener('click', () => {
    document.getElementById('searchInput').value = '';
    document.getElementById('filterSa').value = 'ALL';
    document.getElementById('filterAsuransi').value = 'ALL';
    document.getElementById('filterKategori').value = 'ALL';
    if (!state.user || state.user.role !== 'kepala_grup') {
      document.getElementById('filterGroup').value = 'ALL';
    }
    selectEtaFilter('ALL', document.querySelector('.kpi-box[data-etafilter="ALL"]'));
  });

  document.getElementById('excelFileInput').addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) handleExcelUpload(e.target.files[0]);
  });

  document.getElementById('btnConfirmImport').addEventListener('click', async () => {
    if (!state.parsedImportRows.length) return;
    if (state.demoMode) {
      state.parsedImportRows.forEach((r, idx) => {
        state.units.push({ ...r, id: 'imp-' + Date.now() + '-' + idx });
      });
      saveLocalDemoData();
      renderAll();
      showToast(`Import ${state.parsedImportRows.length} unit selesai.`);
      switchTopSection('board', document.querySelector('.top-nav-btn[data-nav="board"]'));
      return;
    }

    try {
      const res = await fetch('/api/units', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${state.token}`
        },
        body: JSON.stringify({ action: 'bulk_import', units: state.parsedImportRows })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      showToast(data.message);
      document.getElementById('importPreviewBox').classList.add('hidden');
      await fetchUnits();
      switchTopSection('board', document.querySelector('.top-nav-btn[data-nav="board"]'));
    } catch (err) {
      showToast('Gagal import: ' + err.message);
    }
  });

  document.getElementById('repDateFrom').addEventListener('change', renderReportsAndCharts);
  document.getElementById('repDateTo').addEventListener('change', renderReportsAndCharts);
  document.getElementById('btnRepThisMonth').addEventListener('click', () => {
    const now = new Date();
    document.getElementById('repDateFrom').value = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    document.getElementById('repDateTo').value = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().slice(0, 10);
    renderReportsAndCharts();
  });
  document.getElementById('btnRepAll').addEventListener('click', () => {
    document.getElementById('repDateFrom').value = '';
    document.getElementById('repDateTo').value = '';
    renderReportsAndCharts();
  });
  document.getElementById('btnExportReportCsv').addEventListener('click', exportReportCsv);

  document.getElementById('btnRefresh').addEventListener('click', fetchUnits);
  document.getElementById('btnExportCsv').addEventListener('click', exportCsv);
  document.getElementById('btnOpenInput').addEventListener('click', openNewModal);
  document.getElementById('btnCloseModal').addEventListener('click', closeModal);
  document.getElementById('btnCancelModal').addEventListener('click', closeModal);
  document.getElementById('modalBackdrop').addEventListener('click', closeModal);

  document.getElementById('inlineUnitForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = resolveFormPayload(e.target, 'inlineAsuransiCustom', 'inlineSaCustom');
    try {
      const ok = await createUnit(payload);
      if (ok) {
        e.target.reset();
        resetCustomInputs('inlineUnitForm');
        document.getElementById('inlineTglMasuk').value = todayStr();
        switchTopSection('board', document.querySelector('.top-nav-btn[data-nav="board"]'));
      }
    } catch (err) {
      showToast('Gagal menyimpan: ' + err.message);
    }
  });

  document.getElementById('modalUnitForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const isAdmin = state.user && state.user.role === 'admin';
    const id = document.getElementById('modalUnitId').value;

    const payload = isAdmin
      ? resolveFormPayload(form, 'modalAsuransiCustom', 'modalSaCustom')
      : { stage: form.elements['stage'].value, keterangan: form.elements['keterangan'].value };

    delete payload.id;

    try {
      const ok = id ? await updateUnit(id, payload) : await createUnit(payload);
      if (ok) closeModal();
    } catch (err) {
      showToast('Gagal menyimpan: ' + err.message);
    }
  });

  document.getElementById('btnDeleteUnit').addEventListener('click', async () => {
    const id = document.getElementById('modalUnitId').value;
    if (!id || !confirm('Yakin hapus unit ini dari Control Board?')) return;
    try {
      const ok = await deleteUnit(id);
      if (ok) closeModal();
    } catch (err) {
      showToast('Gagal menghapus: ' + err.message);
    }
  });
});
