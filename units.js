const { getSupabaseClient, verifyUserToken } = require('./_supabase');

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

  let supabase;
  try {
    supabase = getSupabaseClient();
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      code: 'ENV_MISSING',
      message: err.message
    });
  }

  try {
    if (req.method === 'GET') {
      let allUnits = [];
      let from = 0;
      const step = 1000;
      let hasMore = true;

      while (hasMore) {
        const { data, error } = await supabase
          .from('units')
          .select('*')
          .order('janji_selesai', { ascending: true })
          .range(from, from + step - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allUnits = allUnits.concat(data);
          from += step;
          if (data.length < step) hasMore = false;
        } else {
          hasMore = false;
        }
      }

      const { data: logs } = await supabase
        .from('stage_logs')
        .select('*')
        .order('changed_at', { ascending: false })
        .limit(50);

      return res.status(200).json({
        status: 'success',
        units: allUnits,
        logs: logs || []
      });
    }

    const user = verifyUserToken(req.headers.authorization);
    if (!user) {
      return res.status(401).json({
        status: 'error',
        code: 'UNAUTHORIZED',
        message: 'Sesi habis atau belum login. Silakan login terlebih dahulu.'
      });
    }

    if (req.method === 'POST') {
      if (user.role !== 'admin') {
        return res.status(403).json({
          status: 'error',
          message: 'Akses ditolak. Hanya Admin / PTM yang dapat menambah atau mengimport unit.'
        });
      }

      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

      // Bulk import dari Excel / CSV PTM 2026
      if (body.action === 'bulk_import' && Array.isArray(body.units)) {
        const today = new Date().toISOString().slice(0, 10);
        const dedupMap = new Map();

        body.units.forEach(item => {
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
            updated_by: user.nama_tampil
          });
        });

        const rowsToUpsert = Array.from(dedupMap.values());
        if (!rowsToUpsert.length) {
          return res.status(400).json({ status: 'error', message: 'Tidak ada baris unit valid yang bisa diimport.' });
        }

        const { error: upsertErr } = await supabase
          .from('units')
          .upsert(rowsToUpsert, { onConflict: 'pkb,nopol' });

        if (upsertErr) throw upsertErr;

        await supabase.from('stage_logs').insert([{
          nopol: `${rowsToUpsert.length} UNIT`,
          pkb: 'IMPORT EXCEL',
          grup: 'ALL',
          aktor: user.nama_tampil,
          dari_stage: 'SPREADSHEET',
          ke_stage: 'DATABASE',
          catatan: `Import / sinkronisasi ${rowsToUpsert.length} unit dari Excel/CSV`
        }]);

        return res.status(200).json({
          status: 'success',
          message: `Berhasil mengimport & menyinkronkan ${rowsToUpsert.length} unit ke database!`
        });
      }

      if (!body.pkb || !body.nopol || !body.tipe_kendaraan || !body.janji_selesai) {
        return res.status(400).json({
          status: 'error',
          message: 'Nomor PKB, Nopol, Tipe Kendaraan, dan Janji Penyerahan wajib diisi.'
        });
      }

      const stage = normalizeStage(body.stage || 'ESTIMASI');
      const isFinished = stage === 'READY TO DELIVERY / SELESAI';

      const newUnit = {
        pkb: String(body.pkb).trim().toUpperCase(),
        nopol: String(body.nopol).trim().toUpperCase(),
        tipe_kendaraan: String(body.tipe_kendaraan).trim(),
        warna: String(body.warna || '').trim(),
        asuransi: String(body.asuransi || 'Biaya Pribadi / Tunai').trim(),
        sa: String(body.sa || '').trim(),
        kategori: String(body.kategori || 'Medium').trim(),
        jumlah_panel: Number(body.jumlah_panel || 1),
        grup: normalizeGrup(body.grup),
        stage,
        tgl_masuk: body.tgl_masuk || new Date().toISOString().slice(0, 10),
        janji_selesai: body.janji_selesai,
        tgl_selesai: isFinished ? (body.tgl_selesai || new Date().toISOString().slice(0, 10)) : null,
        keterangan: String(body.keterangan || '').trim(),
        updated_by: user.nama_tampil
      };

      const { data, error } = await supabase
        .from('units')
        .upsert([newUnit], { onConflict: 'pkb,nopol' })
        .select()
        .single();

      if (error) throw error;

      await supabase.from('stage_logs').insert([{
        unit_id: data.id,
        nopol: data.nopol,
        pkb: data.pkb,
        grup: data.grup,
        aktor: user.nama_tampil,
        dari_stage: 'UNIT BARU',
        ke_stage: data.stage,
        catatan: data.keterangan || 'Input unit baru oleh Admin/PTM'
      }]);

      return res.status(201).json({
        status: 'success',
        message: `Unit ${data.nopol} (${data.pkb}) berhasil disimpan.`,
        unit: data
      });
    }

    if (req.method === 'PATCH') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { id, ...updates } = body;

      if (!id) {
        return res.status(400).json({ status: 'error', message: 'ID unit wajib disertakan.' });
      }

      const { data: oldUnit, error: fetchErr } = await supabase
        .from('units')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchErr) throw fetchErr;

      // Pembatasan Role Kepala Grup
      if (user.role === 'kepala_grup') {
        if (normalizeGrup(oldUnit.grup).toLowerCase() !== normalizeGrup(user.grup).toLowerCase()) {
          return res.status(403).json({
            status: 'error',
            message: `Akses ditolak: Anda login sebagai ${user.nama_tampil}, tidak dapat mengubah unit milik Grup ${oldUnit.grup}.`
          });
        }
      }

      const cleanUpdates = { updated_by: user.nama_tampil };
      const allowedFields = user.role === 'admin'
        ? ['pkb', 'nopol', 'tipe_kendaraan', 'warna', 'asuransi', 'sa', 'kategori', 'jumlah_panel', 'grup', 'stage', 'tgl_masuk', 'janji_selesai', 'tgl_selesai', 'keterangan']
        : ['stage', 'keterangan'];

      for (const key of allowedFields) {
        if (updates[key] !== undefined) {
          cleanUpdates[key] = updates[key];
        }
      }

      if (cleanUpdates.nopol) cleanUpdates.nopol = String(cleanUpdates.nopol).trim().toUpperCase();
      if (cleanUpdates.pkb) cleanUpdates.pkb = String(cleanUpdates.pkb).trim().toUpperCase();
      if (cleanUpdates.grup) cleanUpdates.grup = normalizeGrup(cleanUpdates.grup);
      if (cleanUpdates.jumlah_panel !== undefined) cleanUpdates.jumlah_panel = Number(cleanUpdates.jumlah_panel);

      if (cleanUpdates.stage) {
        cleanUpdates.stage = normalizeStage(cleanUpdates.stage);
        if (cleanUpdates.stage === 'READY TO DELIVERY / SELESAI') {
          if (!cleanUpdates.tgl_selesai && !oldUnit.tgl_selesai) {
            cleanUpdates.tgl_selesai = new Date().toISOString().slice(0, 10);
          }
        } else if (updates.tgl_selesai === undefined) {
          cleanUpdates.tgl_selesai = null;
        }
      }

      const { data: updatedUnit, error: updateErr } = await supabase
        .from('units')
        .update(cleanUpdates)
        .eq('id', id)
        .select()
        .single();

      if (updateErr) throw updateErr;

      if (cleanUpdates.stage && cleanUpdates.stage !== oldUnit.stage) {
        await supabase.from('stage_logs').insert([{
          unit_id: updatedUnit.id,
          nopol: updatedUnit.nopol,
          pkb: updatedUnit.pkb,
          grup: updatedUnit.grup,
          aktor: user.nama_tampil,
          dari_stage: oldUnit.stage,
          ke_stage: updatedUnit.stage,
          catatan: cleanUpdates.keterangan || ''
        }]);
      }

      return res.status(200).json({
        status: 'success',
        message: `Unit ${updatedUnit.nopol} -> ${updatedUnit.stage}`,
        unit: updatedUnit
      });
    }

    if (req.method === 'DELETE') {
      if (user.role !== 'admin') {
        return res.status(403).json({
          status: 'error',
          message: 'Akses ditolak. Hanya Admin / PTM yang dapat menghapus unit.'
        });
      }

      const id = req.query.id || (req.body && req.body.id);
      if (!id) {
        return res.status(400).json({ status: 'error', message: 'ID unit wajib disertakan.' });
      }

      const { error } = await supabase.from('units').delete().eq('id', id);
      if (error) throw error;

      return res.status(200).json({
        status: 'success',
        message: 'Unit berhasil dihapus.'
      });
    }

    return res.status(405).json({ status: 'error', message: 'Method tidak diizinkan.' });
  } catch (err) {
    return res.status(500).json({
      status: 'error',
      message: err.message || 'Terjadi kesalahan server.'
    });
  }
};
