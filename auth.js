const { DEFAULT_USERS, getSupabaseClient, signUserToken, verifyUserToken } = require('./_supabase');

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'GET') {
    const user = verifyUserToken(req.headers.authorization);
    return res.status(200).json({
      status: 'success',
      authenticated: Boolean(user),
      user: user || null
    });
  }

  if (req.method === 'POST') {
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const username = String(body.username || '').trim().toLowerCase();
      const password = String(body.password || '').trim();

      if (!username || !password) {
        return res.status(400).json({ status: 'error', message: 'Username dan password wajib diisi.' });
      }

      let matchedUser = null;

      try {
        const supabase = getSupabaseClient();
        const { data, error } = await supabase
          .from('app_users')
          .select('username, password, nama_tampil, role, grup')
          .eq('username', username)
          .maybeSingle();

        if (!error && data && data.password === password) {
          matchedUser = {
            username: data.username,
            nama_tampil: data.nama_tampil,
            role: data.role,
            grup: data.grup
          };
        }
      } catch {
        // Fallback jika tabel app_users belum dibuat di Supabase
      }

      if (!matchedUser) {
        const fallback = DEFAULT_USERS.find(u => u.username === username && u.password === password);
        if (fallback) {
          matchedUser = {
            username: fallback.username,
            nama_tampil: fallback.nama_tampil,
            role: fallback.role,
            grup: fallback.grup
          };
        }
      }

      if (!matchedUser) {
        return res.status(401).json({
          status: 'error',
          message: 'Username atau password salah. Periksa kembali akun Anda.'
        });
      }

      const token = signUserToken(matchedUser);
      return res.status(200).json({
        status: 'success',
        message: `Selamat datang, ${matchedUser.nama_tampil}!`,
        user: matchedUser,
        token
      });
    } catch (err) {
      return res.status(500).json({ status: 'error', message: err.message });
    }
  }

  return res.status(405).json({ status: 'error', message: 'Method tidak diizinkan.' });
};
