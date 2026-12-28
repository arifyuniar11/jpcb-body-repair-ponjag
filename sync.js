const { getSupabaseClient } = require('./_supabase');

function normalizeStage(rawStage) {
  const s = String(rawStage || '').trim().toUpperCase();
  if (!s || s === 'ESTIMASI') return 'ESTIMASI';
  if (s === 'WAITING BODY') return 'WAITING BODY';
  if (s === 'PROSES BODY') return 'PROSES BODY';
  if (s === 'WAITING PUTTY') return 'WAITING PUTTY';
  if (s === 'PROSES PUTTY') return 'PROSES PUTTY';
  if (s === 'WAITING PAINTING') return 'WAITING PAINTING';
  if (s === 'PROSES PAINTING') return 'PROSES PAINTING';
  if (s === 'WAITING POLESPASANG' || s === 'WAITING POLES PASANG') return 'WAITING POLESPASANG';
  if (s === 'PROSES POLESPASANG' || s === 'PROSES POLES PASANG') return 'PROSES POLESPASANG';
  if (s === 'WAITING FI') return 'WAITING FI';
  if (s === 'PROSES FI') return 'PROSES FI';
  if (s === 'FINISH FI NOT READY') return 'FINISH FI NOT READY';
  if (s === 'JOB STOPPAGE') return 'JOB STOPPAGE';
  if (s.includes('READY TO DELIVERY') || s.includes('SELESAI') || s === 'DELIVERED') {
    return 'READY TO DELIVERY / SELESAI';
  }
  return s;
}

function normalizeGrup(rawGrup) {
  const g = String(rawGrup || '').trim().toLowerCase();
  if (g.includes('muchtar')) return 'Muchtar';
  if (g.includes('iyus')) return 'Iyus';
  if (g.includes('wawan')) return 'Wawan';
  if (g.includes('ponco')) return 'Ponco';
  if (g.includes('ruli') || g.includes('rully')) return 'Ruli';
  return rawGrup ? String(rawGrup).trim() : 'Muchtar';
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    return res.status(405).json({ status: 'error', message: 'Gunakan POST untuk sync spreadsheet.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const expectedSecret = process.env.SYNC_SECRET || process.env.ADMIN_PASSWORD || 'ptm2026';

    if (body.secret !== expectedSecret) {
      return res.status(401).json({ status: 'error', message: 'Sync Secret tidak cocok.' });
    }

    const units = Array.isArray(body.units) ? body.units : [];
    if (!units.length) {
      return res.status(400).json({ status: 'error', message: 'Data units kosong.' });
    }

    const supabase = getSupabaseClient();
    const today = new Date().toISOString().slice(0, 10);
    const dedupMap = new Map();

    units.forEach(item => {
      const pkb = String(item.pkb || '').trim().toUpperCase();
      const nopol = String(item.nopol || '').trim().toUpperCase();
      if (!pkb && !nopol) return;
      const key = `${pkb || nopol}__${nopol || pkb}`;
      const stage = normalizeStage(item.stage);
      const isDone = stage === 'READY TO DELIVERY / SELESAI';
      dedupMap.set(key, {
        pkb: pkb || nopol,
        nopol: nopol || pkb,
        tipe_kendaraan: String(item.tipe_kendaraan || 'Toyota').trim(),
        warna: String(item.warna || '').trim(),
        asuransi: String(item.asuransi || 'Biaya Pribadi / Tunai').trim(),
        sa: String(item.sa || '').trim(),
        kategori: String(item.kategori || 'Medium').trim(),
        jumlah_panel: Number(item.jumlah_panel || 1) || 1,
        grup: normalizeGrup(item.grup),
        stage,
        tgl_masuk: item.tgl_masuk || today,
        janji_selesai: item.janji_selesai || today,
        tgl_selesai: isDone ? (item.tgl_selesai || today) : null,
        keterangan: String(item.keterangan || '').trim(),
        updated_by: 'Google Sheets Sync'
      });
    });

    const rows = Array.from(dedupMap.values());
    const { error } = await supabase.from('units').upsert(rows, { onConflict: 'pkb,nopol' });
    if (error) throw error;

    await supabase.from('stage_logs').insert([{
      nopol: `${rows.length} UNIT`,
      pkb: 'SHEETS SYNC',
      grup: 'ALL',
      aktor: 'PTM 2026 Spreadsheet',
      dari_stage: 'DATA DB',
      ke_stage: 'CONTROL BOARD',
      catatan: `Sinkronisasi otomatis ${rows.length} unit dari Google Sheets`
    }]);

    return res.status(200).json({
      status: 'success',
      synced: rows.length,
      message: `Sinkronisasi sukses: ${rows.length} unit diperbarui dari Spreadsheet.`
    });
  } catch (err) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
};
