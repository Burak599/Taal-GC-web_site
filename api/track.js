// Vercel serverless: anonim ziyaretçi kaydı (/api/track)
// Ham IP kaydedilmez; yalnızca anonim teknik veriler Supabase'deki visits tablosuna yazılır.
// İzleme başarısız olsa bile kullanıcı akışını etkilememek için sessiz 204 döner.

try { require('../config.js'); } catch (e) {}

const SUPABASE_URL = process.env.SUPABASE_URL || globalThis.SUPABASE_URL || 'https://fktkeihwtnzhppovohga.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || globalThis.SUPABASE_ANON_KEY || 'sb_publishable_z8tPrZwmeVall_U9qx1IBA_KIdADXoV';

const ALLOWED_SECTIONS = new Set(['anasayfa', 'hakkinda', 'basvuru-form', 'kurallar', 'iletisim']);
const MAX_BODY_BYTES = 1024;
const RATE_WINDOW_MS = 60000;
const RATE_MAX = 120;
const hits = new Map();

function rateLimited(ip) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  if (arr.length >= RATE_MAX) {
    hits.set(ip, arr);
    return true;
  }
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (!times.length || now - times[times.length - 1] > RATE_WINDOW_MS) hits.delete(key);
    }
  }
  return false;
}

const s = (v) => (typeof v === 'string' ? v.trim() : '');
function cut(v, max) {
  const t = s(v);
  return t ? t.slice(0, max) : null;
}

async function readBody(req) {
  if (req.body !== undefined) return req.body;
  return await new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > MAX_BODY_BYTES) reject(new Error('too_large'));
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

module.exports = async function handler(req, res) {
  if (res.setHeader) res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Yalnızca POST desteklenir.' });
  }
  const forwarded = req.headers && req.headers['x-forwarded-for'];
  const ip = String(forwarded || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim() || 'unknown';
  if (rateLimited(ip)) {
    return res.status(429).json({ error: 'Çok fazla istek.' });
  }
  const contentLength = Number((req.headers && req.headers['content-length']) || 0);
  if (contentLength > MAX_BODY_BYTES) {
    return res.status(413).json({ error: 'İstek çok büyük.' });
  }
  let raw;
  try {
    raw = await readBody(req);
  } catch (e) {
    return res.status(413).json({ error: 'İstek çok büyük.' });
  }
  let body = raw;
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') {
    if (body.length > MAX_BODY_BYTES) return res.status(413).json({ error: 'İstek çok büyük.' });
    try { body = JSON.parse(body || '{}'); } catch (e) { return res.status(400).json({ error: 'Geçersiz istek.' }); }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ error: 'Geçersiz istek.' });
  }
  const section = s(body.section);
  if (!ALLOWED_SECTIONS.has(section)) {
    return res.status(400).json({ error: 'Geçersiz bölüm.' });
  }
  const sessionRaw = s(body.session_id);
  if (!sessionRaw || sessionRaw.length > 64 || !/^[A-Za-z0-9_-]+$/.test(sessionRaw)) {
    return res.status(400).json({ error: 'Geçersiz oturum.' });
  }
  const referrer = cut(body.referrer, 500) || cut(req.headers && req.headers.referer, 500);
  const userAgent = cut(req.headers && req.headers['user-agent'], 500);
  let country = cut(req.headers && req.headers['x-vercel-ip-country'], 80);
  let city = cut(req.headers && req.headers['x-vercel-ip-city'], 120);
  if (city) {
    try { city = decodeURIComponent(city); } catch (e) {}
  }
  const path = cut(body.path, 200) || '/';

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.error('Supabase yapılandırması eksik (track).');
    return res.status(204).end();
  }

  try {
    const upstream = await fetch(`${SUPABASE_URL}/rest/v1/visits`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        session_id: sessionRaw,
        section,
        path,
        referrer,
        user_agent: userAgent,
        country,
        city,
      }),
    });
    if (!upstream.ok) {
      let data = null;
      try { data = await upstream.json(); } catch (e) {}
      console.error('Track insert failed:', upstream.status, data && (data.code || data.message));
    }
  } catch (err) {
    console.error('Track request error:', err && err.message);
  }
  return res.status(204).end();
};

module.exports._resetRateLimit = () => hits.clear();
