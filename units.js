const { getSupabaseClient } = require('./_supabase');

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
    // GET: Ambil seluruh data unit + log terbaru
    if (req.method === 'GET') {
      const { data: units, error } = await supabase
        .from('units')
        .select('*')
        .order('janji_selesai', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) throw error;

      const { data: logs } = await supabase
        .from('stage_logs')
        .select('*')
        .order('changed_at', { ascending: false })
        .limit(50);

      return res.status(200).json({
        status: 'success',
        units: units || [],
        logs: logs || []
      });
    }

    // POST: Input unit baru
    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;

      if (!body.pkb || !body.nopol || !body.tipe_kendaraan || !body.janji_selesai) {
        return res.status(400).json({
          status: 'error',
          message: 'PKB, Nopol, Tipe Kendaraan, dan Janji Penyerahan wajib diisi.'
        });
      }

      const stage = body.stage || 'Estimasi';
      const isFinished = stage === 'Siap Serah / Selesai';

      const newUnit = {
        pkb: String(body.pkb).trim().toUpperCase(),
        nopol: String(body.nopol).trim().toUpperCase(),
        tipe_kendaraan: String(body.tipe_kendaraan).trim(),
        warna: String(body.warna || '').trim(),
        asuransi: String(body.asuransi || 'Tunai / Umum').trim(),
        sa: String(body.sa || '').trim(),
        kategori: String(body.kategori || 'Medium').trim(),
        jumlah_panel: Number(body.jumlah_panel || 1),
        grup: String(body.grup || 'Muchtar').trim(),
        stage: stage,
        tgl_masuk: body.tgl_masuk || new Date().toISOString().slice(0, 10),
        janji_selesai: body.janji_selesai,
        tgl_selesai: isFinished ? new Date().toISOString().slice(0, 10) : null,
        keterangan: String(body.keterangan || '').trim()
      };

      const { data, error } = await supabase
        .from('units')
        .insert([newUnit])
        .select()
        .single();

      if (error) throw error;

      // Catat ke stage_logs
      await supabase.from('stage_logs').insert([{
        unit_id: data.id,
        nopol: data.nopol,
        pkb: data.pkb,
        grup: data.grup,
        dari_stage: 'UNIT BARU',
        ke_stage: data.stage,
        catatan: data.keterangan || 'Input unit baru'
      }]);

      return res.status(201).json({
        status: 'success',
        message: `Unit ${data.nopol} (${data.pkb}) berhasil ditambahkan.`,
        unit: data
      });
    }

    // PATCH: Update data unit atau pindah stage
    if (req.method === 'PATCH') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { id, ...updates } = body;

      if (!id) {
        return res.status(400).json({ status: 'error', message: 'ID unit wajib disertakan.' });
      }

      // Ambil data lama untuk deteksi perubahan stage
      const { data: oldUnit, error: fetchErr } = await supabase
        .from('units')
        .select('*')
        .eq('id', id)
        .single();

      if (fetchErr) throw fetchErr;

      const cleanUpdates = {};
      const allowedFields = [
        'pkb', 'nopol', 'tipe_kendaraan', 'warna', 'asuransi', 'sa',
        'kategori', 'jumlah_panel', 'grup', 'stage', 'tgl_masuk',
        'janji_selesai', 'tgl_selesai', 'keterangan'
      ];

      for (const key of allowedFields) {
        if (updates[key] !== undefined) {
          cleanUpdates[key] = updates[key];
        }
      }

      if (cleanUpdates.nopol) cleanUpdates.nopol = String(cleanUpdates.nopol).trim().toUpperCase();
      if (cleanUpdates.pkb) cleanUpdates.pkb = String(cleanUpdates.pkb).trim().toUpperCase();
      if (cleanUpdates.jumlah_panel !== undefined) cleanUpdates.jumlah_panel = Number(cleanUpdates.jumlah_panel);

      // Otomatis isi tgl_selesai jika pindah ke Siap Serah / Selesai
      if (cleanUpdates.stage) {
        if (cleanUpdates.stage === 'Siap Serah / Selesai' && !oldUnit.tgl_selesai) {
          cleanUpdates.tgl_selesai = new Date().toISOString().slice(0, 10);
        } else if (cleanUpdates.stage !== 'Siap Serah / Selesai' && updates.tgl_selesai === undefined) {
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

      // Jika stage berubah, catat ke stage_logs
      if (cleanUpdates.stage && cleanUpdates.stage !== oldUnit.stage) {
        await supabase.from('stage_logs').insert([{
          unit_id: updatedUnit.id,
          nopol: updatedUnit.nopol,
          pkb: updatedUnit.pkb,
          grup: updatedUnit.grup,
          dari_stage: oldUnit.stage,
          ke_stage: updatedUnit.stage,
          catatan: cleanUpdates.keterangan || ''
        }]);
      }

      return res.status(200).json({
        status: 'success',
        message: `Data unit ${updatedUnit.nopol} diperbarui.`,
        unit: updatedUnit
      });
    }

    // DELETE: Hapus unit
    if (req.method === 'DELETE') {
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
