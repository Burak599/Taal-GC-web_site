// Vercel serverless: başvuru insert proxy'si
// Sunucu tarafı doğrulama + boyut sınırı + temel rate limit.
// Supabase'e anon (publishable) anahtarla INSERT yapar; RLS insert-only korunur.

try { require('../config.js'); } catch (e) {}

const SUPABASE_URL = process.env.SUPABASE_URL || globalThis.SUPABASE_URL || 'https://fktkeihwtnzhppovohga.supabase.co';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || globalThis.SUPABASE_ANON_KEY || 'sb_publishable_z8tPrZwmeVall_U9qx1IBA_KIdADXoV';

const ALLOWED_TYPES = new Set(['basin', 'komite_baskan_vekil', 'delegasyon_admin', 'gozlemci', 'delege']);
const ALLOWED_COMMITTEES = new Set(['egitim', 'saglik', 'kultur_turizm', 'icisleri', 'ekonomi', 'enerji', 'kriz_tbmm', 'genel_kurul']);
const MAX_BODY_BYTES = 100000;
const RATE_WINDOW_MS = 60000;
const RATE_MAX = 60;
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

function validatePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Geçersiz istek.' };
  const full_name = s(body.full_name);
  if (full_name.length < 3) return { error: 'Lütfen ad ve soyadınızı girin.' };
  if (full_name.length > 120) return { error: 'Ad soyad çok uzun.' };
  const school = s(body.school);
  if (!school) return { error: 'Lütfen okul adınızı girin.' };
  if (school.length > 160) return { error: 'Okul adı çok uzun.' };
  const grade = s(body.grade);
  if (!grade) return { error: 'Lütfen sınıfınızı girin.' };
  if (grade.length > 60) return { error: 'Sınıf bilgisi çok uzun.' };
  const phone = s(body.phone);
  if (phone.replace(/\D/g, '').length < 10) return { error: 'Lütfen geçerli bir telefon numarası girin.' };
  if (phone.length > 25) return { error: 'Telefon numarası çok uzun.' };
  const email = s(body.email).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: 'Lütfen geçerli bir e-posta adresi girin.' };
  if (email.length > 200) return { error: 'E-posta adresi çok uzun.' };
  const application_type = s(body.application_type);
  if (!ALLOWED_TYPES.has(application_type)) return { error: 'Lütfen bir başvuru dalı seçin.' };
  let team_experience = null;
  if (application_type !== 'delege' && application_type !== 'komite_baskan_vekil') {
    team_experience = s(body.team_experience);
    if (!team_experience) return { error: 'Lütfen organizasyon ekip üyesi deneyiminizi belirtin (yoksa "Yok" yazın).' };
    if (team_experience.length > 1000) return { error: 'Deneyim alanı çok uzun.' };
  }
  const food_allergy = s(body.food_allergy);
  if (!food_allergy) return { error: 'Lütfen besin alerjinizi belirtin (yoksa "Yok" yazın).' };
  if (food_allergy.length > 500) return { error: 'Besin alerjisi alanı çok uzun.' };

  let committee_1 = null, committee_2 = null, committee_3 = null;
  if (application_type === 'delege') {
    committee_1 = s(body.committee_1);
    committee_2 = s(body.committee_2);
    committee_3 = s(body.committee_3);
    if (!committee_1 || !committee_2 || !committee_3) return { error: 'Lütfen 3 komite tercihini de seçin.' };
    if (![committee_1, committee_2, committee_3].every(c => ALLOWED_COMMITTEES.has(c))) return { error: 'Geçersiz komite tercihi.' };
    if (new Set([committee_1, committee_2, committee_3]).size !== 3) return { error: 'Komite tercihleri birbirinden farklı olmalı.' };
  }

  let camera_brand = null;
  if (application_type === 'basin') {
    camera_brand = s(body.camera_brand);
    if (!camera_brand) return { error: 'Lütfen kamera markanızı girin.' };
    if (camera_brand.length > 120) return { error: 'Kamera markası çok uzun.' };
  }

  let answer_1 = null, answer_2 = null, answer_3 = null, answer_4 = null, answer_5 = null;
  if (application_type === 'komite_baskan_vekil') {
    const vals = [1, 2, 3, 4, 5].map(i => s(body['answer_' + i]));
    for (let i = 0; i < 4; i++) {
      if (!vals[i]) return { error: 'Lütfen ' + (i + 1) + '. soruyu yanıtlayın.' };
      if (vals[i].length < 20) return { error: 'Lütfen ' + (i + 1) + '. soruyu yanıtlayın (en az 20 karakter).' };
      if (vals[i].length > 3000) return { error: (i + 1) + '. sorunun cevabı çok uzun.' };
    }
    const wordCount = vals[4] ? vals[4].split(/\s+/).filter(Boolean).length : 0;
    if (wordCount < 125) return { error: 'Lütfen 5. soruyu en az 125 kelimeyle yanıtlayın (şu an ' + wordCount + ' kelime).' };
    if (vals[4].length > 10000) return { error: '5. sorunun cevabı çok uzun.' };
    answer_1 = vals[0]; answer_2 = vals[1]; answer_3 = vals[2]; answer_4 = vals[3]; answer_5 = vals[4];
  }

  const motivationRaw = s(body.motivation);
  if (body.parent_consent !== true) return { error: 'Devam etmek için şartname ve veli izni onayını işaretlemelisiniz.' };

  return {
    error: null,
    payload: {
      full_name, school, grade, phone, email,
      application_type,
      committee_1, committee_2, committee_3,
      answer_1, answer_2, answer_3, answer_4, answer_5,
      team_experience, food_allergy, camera_brand,
      motivation: motivationRaw || null,
      parent_consent: true,
    },
  };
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
    return res.status(429).json({ error: 'Çok fazla deneme yapıldı. Lütfen bir dakika sonra tekrar deneyin.' });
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
  if (typeof body === 'string') {
    if (body.length > MAX_BODY_BYTES) return res.status(413).json({ error: 'İstek çok büyük.' });
    try { body = JSON.parse(body); } catch (e) { return res.status(400).json({ error: 'Geçersiz istek.' }); }
  }
  const result = validatePayload(body);
  if (result.error) return res.status(400).json({ error: result.error });

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    console.error('Supabase yapılandırması eksik.');
    return res.status(500).json({ error: 'Başvuru sistemi şu an yapılandırılmamış. Lütfen site yöneticisiyle iletişime geçin.' });
  }

  try {
    const upstream = await fetch(`${SUPABASE_URL}/rest/v1/applications`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(result.payload),
    });
    if (upstream.ok) {
      return res.status(200).json({ ok: true });
    }
    let data = null;
    try { data = await upstream.json(); } catch (e) {}
    const code = data && (data.code || data.error_code);
    if (code === '23505' || upstream.status === 409) {
      return res.status(409).json({ error: 'Bu e-posta adresiyle zaten bir başvuru yapılmış.' });
    }
    console.error('Supabase insert failed:', upstream.status, code, data && data.message);
    if (['PGRST204', '42703', '42P01', 'PGRST205', '42501'].includes(code) || upstream.status === 401 || upstream.status === 403) {
      return res.status(500).json({ error: 'Başvuru sistemi şu an yapılandırma kaynaklı çalışmıyor. Lütfen ekiple iletişime geçin.' });
    }
    return res.status(500).json({ error: 'Başvuru gönderilemedi. Lütfen tekrar deneyin.' });
  } catch (err) {
    console.error('Supabase request error:', err && err.message);
    return res.status(502).json({ error: 'Bağlantı hatası. Lütfen tekrar deneyin.' });
  }
};

module.exports.validatePayload = validatePayload;
module.exports._resetRateLimit = () => hits.clear();
