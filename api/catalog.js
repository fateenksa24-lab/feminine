/* Feminine Essence — admin API
   POST { action: 'login' | 'load' | 'save', password, catalog?, sha? }

   Environment variables (Vercel → Project → Settings → Environment Variables):
     ADMIN_PASSWORD  password the owner types in /admin
     GITHUB_TOKEN    fine-grained token with "Contents: Read and write" on the repo
     GITHUB_REPO     optional, default fateenksa24-lab/feminine
     GITHUB_BRANCH   optional, default main
*/
import { createHash, timingSafeEqual } from 'node:crypto';

const FILE = 'data/catalog.json';
const MAX_BYTES = 300 * 1024;

const json = (data, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha256 = (s) => createHash('sha256').update(String(s)).digest();

function passwordOk(given) {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || typeof given !== 'string') return false;
  return timingSafeEqual(sha256(given), sha256(real));
}

async function gh(path, init = {}) {
  const repo = process.env.GITHUB_REPO || 'fateenksa24-lab/feminine';
  const r = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'fe-admin',
      ...(init.body ? { 'Content-Type': 'application/json' } : {})
    }
  });
  const body = await r.json().catch(() => ({}));
  return { status: r.status, body };
}

// Keep only known fields with the right types, so a bad save can't break the site.
function clean(cat) {
  const str = (v, max = 400) => String(v == null ? '' : v).slice(0, max);
  const num = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : 0; };
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
  const ids = (a) => (Array.isArray(a) ? a.map((x) => str(x, 40)).filter(Boolean) : []);
  const s = cat.settings || {};
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    settings: {
      whatsapp: str(s.whatsapp, 20).replace(/\D/g, ''),
      minOrder: num(s.minOrder),
      saleLabel: str(s.saleLabel, 60),
      heroProduct: str(s.heroProduct, 40),
      announcements: (Array.isArray(s.announcements) ? s.announcements : []).map((a) => str(a, 120)).filter((a) => a.trim()).slice(0, 8)
    },
    categories: (cat.categories || []).map((c) => ({
      id: str(c.id, 40), name: str(c.name, 60), caption: str(c.caption, 140), image: str(c.image, 60), visible: c.visible !== false
    })).filter((c) => c.id),
    products: (cat.products || []).map((p) => ({
      id: str(p.id, 40), category: str(p.category, 40), group: str(p.group, 60), name: str(p.name, 80), meta: str(p.meta, 60),
      desc: str(p.desc, 300), price: num(p.price), sale: p.sale === null || p.sale === '' || !Number(p.sale) ? null : num(p.sale),
      saleEnds: date(p.saleEnds), active: p.active !== false, requires: ids(p.requires), hint: str(p.hint, 80)
    })).filter((p) => p.id && p.name),
    featured: (cat.featured || []).map((f) => ({
      id: str(f.id, 40), title: str(f.title, 80), subtitle: str(f.subtitle, 80), desc: str(f.desc, 300), badge: str(f.badge, 60),
      image: str(f.image, 60), products: ids(f.products), note: str(f.note, 200)
    })).slice(0, 6),
    coupons: (cat.coupons || []).map((c) => ({
      code: str(c.code, 30).toUpperCase().replace(/\s+/g, ''), type: c.type === 'fixed' ? 'fixed' : 'percent',
      value: c.type === 'fixed' ? num(c.value) : Math.min(100, num(c.value)), minOrder: num(c.minOrder),
      starts: date(c.starts), expires: date(c.expires), categories: ids(c.categories), active: c.active !== false, note: str(c.note, 120)
    })).filter((c) => c.code && c.value > 0)
  };
}

export default {
  async fetch(request) {
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    if (!process.env.ADMIN_PASSWORD) return json({ error: 'لم يتم ضبط كلمة المرور (ADMIN_PASSWORD) في إعدادات Vercel.' }, 500);

    let body;
    try {
      const raw = await request.text();
      if (raw.length > MAX_BYTES) return json({ error: 'الملف كبير جداً' }, 413);
      body = JSON.parse(raw);
    } catch (e) { return json({ error: 'طلب غير صالح' }, 400); }

    if (!passwordOk(body.password)) {
      await sleep(800);
      return json({ error: 'كلمة المرور غير صحيحة' }, 401);
    }
    if (body.action === 'login') return json({ ok: true });

    if (!process.env.GITHUB_TOKEN) return json({ error: 'لم يتم ضبط GITHUB_TOKEN في إعدادات Vercel، لذلك لا يمكن الحفظ.' }, 500);
    const branch = process.env.GITHUB_BRANCH || 'main';

    if (body.action === 'load') {
      const r = await gh(`contents/${FILE}?ref=${branch}`);
      if (r.status !== 200) return json({ error: 'تعذّر قراءة البيانات من GitHub', detail: r.body.message }, 502);
      const catalog = JSON.parse(Buffer.from(r.body.content, 'base64').toString('utf8'));
      return json({ catalog, sha: r.body.sha });
    }

    if (body.action === 'save') {
      if (!body.catalog || typeof body.catalog !== 'object') return json({ error: 'لا توجد بيانات للحفظ' }, 400);
      const data = clean(body.catalog);
      // always write on top of the latest version; the dashboard sends the sha it loaded to detect clashes
      const cur = await gh(`contents/${FILE}?ref=${branch}`);
      if (cur.status !== 200) return json({ error: 'تعذّر قراءة البيانات من GitHub', detail: cur.body.message }, 502);
      if (body.sha && body.sha !== cur.body.sha && !body.force) {
        return json({ error: 'conflict', message: 'تم تعديل البيانات من جهاز آخر بعد فتحكِ للوحة.' }, 409);
      }
      const content = Buffer.from(JSON.stringify(data, null, 2) + '\n', 'utf8').toString('base64');
      const r = await gh(`contents/${FILE}`, {
        method: 'PUT',
        body: JSON.stringify({ message: 'Update prices & offers from admin dashboard', content, sha: cur.body.sha, branch })
      });
      if (r.status !== 200 && r.status !== 201) return json({ error: 'تعذّر الحفظ على GitHub', detail: r.body.message }, 502);
      return json({ ok: true, sha: r.body.content && r.body.content.sha, catalog: data });
    }

    return json({ error: 'إجراء غير معروف' }, 400);
  }
};
