/**
 * ============================================================================
 * SCRIPT SINKRONISASI OTOMATIS: GOOGLE SPREADSHEET PTM 2026 -> VERCEL / SUPABASE
 * ============================================================================
 * Cara Pasang:
 * 1. Buka Spreadsheet PTM 2026 -> menu Ekstensi -> Apps Script
 * 2. Buat file script baru bernama SyncKeVercel.gs, tempel seluruh kode ini
 * 3. Sesuaikan VERCEL_SYNC_URL dengan URL Vercel Anda + "/api/sync"
 * 4. Jalankan fungsi syncDataDbKeVercel() sekali untuk izinkan akses, lalu pasang
 *    Trigger (Pemicu) setiap 5 menit / 15 menit atau saat ada perubahan!
 */

const VERCEL_SYNC_URL = 'https://jpcb-body-repair-ponjag-gamma.vercel.app/api/sync';
const VERCEL_SYNC_SECRET = 'ptm2026'; // Harus sama dengan ADMIN_PASSWORD / SYNC_SECRET di Vercel
const NAMA_SHEET_DB = 'DATA DB';

function syncDataDbKeVercel() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(NAMA_SHEET_DB);
  if (!sheet) {
    throw new Error('Sheet "' + NAMA_SHEET_DB + '" tidak ditemukan.');
  }

  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return;

  // Cari baris header secara otomatis
  let headerRowIdx = 0;
  for (let r = 0; r < Math.min(10, data.length); r++) {
    const rowStr = data[r].join('|').toUpperCase();
    if (rowStr.includes('NOPOL') || rowStr.includes('PKB')) {
      headerRowIdx = r;
      break;
    }
  }

  const headers = data[headerRowIdx].map(h => String(h).trim().toUpperCase());
  const findCol = (keywords) => headers.findIndex(h => keywords.some(k => h.includes(k)));

  const colPkb = findCol(['PKB']);
  const colNopol = findCol(['NOPOL', 'NO. POL', 'POLICE']);
  const colTipe = findCol(['TYPE', 'TIPE', 'MODEL']);
  const colWarna = findCol(['WARNA', 'COLOR']);
  const colAsuransi = findCol(['ASURANSI', 'PAYMENT']);
  const colSa = findCol(['SA', 'SERVICE ADVISOR']);
  const colKategori = findCol(['KATEGORI', 'REPAIR TYPE']);
  const colPanel = findCol(['PANEL']);
  const colGrup = findCol(['GRUP', 'GROUP']);
  const colStatus = findCol(['STATUS', 'STAGE', 'POSISI']);
  const colTglMasuk = findCol(['TGL MASUK', 'PKB DATE', 'MASUK']);
  const colEta = findCol(['ETA', 'JANJI', 'PROMISE']);
  const colTglSelesai = findCol(['TGL SELESAI', 'DELIVERY DATE', 'AKTUAL']);
  const colKet = findCol(['KETERANGAN', 'CATATAN', 'NOTE']);

  const statusIgnore = ['', 'DELIVERED', 'TUNGGU KENDARAAN', 'CANCEL', 'BATAL'];
  const units = [];

  for (let i = headerRowIdx + 1; i < data.length; i++) {
    const row = data[i];
    const pkb = colPkb >= 0 ? String(row[colPkb] || '').trim() : '';
    const nopol = colNopol >= 0 ? String(row[colNopol] || '').trim() : '';
    const statusRaw = colStatus >= 0 ? String(row[colStatus] || '').trim().toUpperCase() : '';

    if (!pkb && !nopol) continue;
    if (statusIgnore.includes(statusRaw)) continue;

    units.push({
      pkb: pkb || nopol,
      nopol: nopol || pkb,
      tipe_kendaraan: colTipe >= 0 ? String(row[colTipe] || 'Toyota').trim() : 'Toyota',
      warna: colWarna >= 0 ? String(row[colWarna] || '').trim() : '',
      asuransi: colAsuransi >= 0 ? String(row[colAsuransi] || 'Biaya Pribadi / Tunai').trim() : 'Biaya Pribadi / Tunai',
      sa: colSa >= 0 ? String(row[colSa] || '').trim() : '',
      kategori: colKategori >= 0 ? String(row[colKategori] || 'Medium').trim() : 'Medium',
      jumlah_panel: colPanel >= 0 ? (Number(row[colPanel]) || 1) : 1,
      grup: colGrup >= 0 ? String(row[colGrup] || 'Muchtar').trim() : 'Muchtar',
      stage: statusRaw || 'ESTIMASI',
      tgl_masuk: colTglMasuk >= 0 ? formatSheetDate_(row[colTglMasuk]) : '',
      janji_selesai: colEta >= 0 ? formatSheetDate_(row[colEta]) : '',
      tgl_selesai: colTglSelesai >= 0 ? formatSheetDate_(row[colTglSelesai]) : '',
      keterangan: colKet >= 0 ? String(row[colKet] || '').trim() : ''
    });
  }

  if (!units.length) {
    Logger.log('Tidak ada unit aktif yang dikirim.');
    return;
  }

  const response = UrlFetchApp.fetch(VERCEL_SYNC_URL, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify({
      secret: VERCEL_SYNC_SECRET,
      units: units
    }),
    muteHttpExceptions: true
  });

  Logger.log('Status HTTP: ' + response.getResponseCode());
  Logger.log('Respon Vercel: ' + response.getContentText());
}

function formatSheetDate_(val) {
  if (!val) return '';
  if (Object.prototype.toString.call(val) === '[object Date]' && !isNaN(val)) {
    return Utilities.formatDate(val, 'Asia/Jakarta', 'yyyy-MM-dd');
  }
  const s = String(val).trim();
  const m = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-](\d{4})/);
  if (m) {
    return m[3] + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0');
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return '';
}
