const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');

const DEFAULT_USERS = [
  { username: 'arif', password: process.env.ADMIN_PASSWORD || 'ptm2026', nama_tampil: 'Arif (PTM)', role: 'admin', grup: 'ALL' },
  { username: 'admin', password: process.env.ADMIN_PASSWORD || 'admin123', nama_tampil: 'Admin BP', role: 'admin', grup: 'ALL' },
  { username: 'muchtar', password: process.env.PASS_MUCHTAR || 'muchtar123', nama_tampil: 'Grup Muchtar', role: 'kepala_grup', grup: 'Muchtar' },
  { username: 'iyus', password: process.env.PASS_IYUS || 'iyus123', nama_tampil: 'Grup Iyus', role: 'kepala_grup', grup: 'Iyus' },
  { username: 'wawan', password: process.env.PASS_WAWAN || 'wawan123', nama_tampil: 'Grup Wawan', role: 'kepala_grup', grup: 'Wawan' },
  { username: 'ponco', password: process.env.PASS_PONCO || 'ponco123', nama_tampil: 'Grup Ponco', role: 'kepala_grup', grup: 'Ponco' },
  { username: 'ruli', password: process.env.PASS_RULI || 'ruli123', nama_tampil: 'Grup Ruli', role: 'kepala_grup', grup: 'Ruli' }
];

function getSupabaseClient() {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error('ENV_MISSING: SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY belum diisi di Vercel Environment Variables.');
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false }
  });
}

function getTokenSecret() {
  return process.env.ADMIN_PASSWORD || 'ponjag2026_secret_key';
}

function signUserToken(user) {
  const secret = getTokenSecret();
  const payload = JSON.stringify({
    username: user.username,
    nama_tampil: user.nama_tampil,
    role: user.role,
    grup: user.grup,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  });
  const encoded = Buffer.from(payload).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyUserToken(authHeader) {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, sig] = parts;
  const secret = getTokenSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!payload.exp || Date.now() > payload.exp) return null;
    if (!payload.role || !payload.username) return null;
    return payload;
  } catch {
    return null;
  }
}

module.exports = {
  DEFAULT_USERS,
  getSupabaseClient,
  getTokenSecret,
  signUserToken,
  verifyUserToken
};
