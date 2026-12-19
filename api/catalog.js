/* Feminine Essence — admin API
   POST { action: 'login' | 'load' | 'save', password, catalog?, sha?, blog?, blogSha? }
   Prices/offers live in data/catalog.json, articles in data/blog.json; a save only commits the files that changed.

   Environment variables (Vercel → Project → Settings → Environment Variables):
     ADMIN_PASSWORD  password the owner types in /admin
     GITHUB_TOKEN    fine-grained token with "Contents: Read and write" on the repo
     GITHUB_REPO     optional, default fateenksa24-lab/feminine
     GITHUB_BRANCH   optional, default main
*/
import { createHash, timingSafeEqual } from 'node:crypto';

const FILE = 'data/catalog.json';
const BLOG_FILE = 'data/blog.json';
const MAX_BYTES = 1500 * 1024;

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
    })).filter((c) => c.code && c.value > 0),
    zones: (cat.zones || []).map((z) => ({
      id: str(z.id, 40), name: str(z.name, 60),
      fee: z.fee === null || z.fee === undefined || z.fee === '' ? null : num(z.fee),
      areas: [...new Set((Array.isArray(z.areas) ? z.areas : []).map((a) => str(a, 60).trim()).filter(Boolean))].slice(0, 300)
    })).filter((z) => z.id && z.name).slice(0, 20),
    policy: cleanPolicy(cat.policy)
  };
}

function cleanPolicy(p) {
  if (!p || typeof p !== 'object') return null;
  const str = (v, max = 600) => String(v == null ? '' : v).slice(0, max).trim();
  return {
    title: str(p.title, 80), tagline: str(p.tagline, 120), intro: str(p.intro, 400),
    sections: (Array.isArray(p.sections) ? p.sections : []).map((x) => ({
      title: str(x && x.title, 100),
      items: (Array.isArray(x && x.items) ? x.items : []).map((i) => str(i, 600)).filter(Boolean).slice(0, 20)
    })).filter((x) => x.title).slice(0, 20),
    agree: str(p.agree, 300), outro: str(p.outro, 400)
  };
}

function cleanBlog(blog) {
  const str = (v, max = 400) => String(v == null ? '' : v).slice(0, max);
  const date = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : '');
  const seen = new Set();
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    articles: (Array.isArray(blog && blog.articles) ? blog.articles : []).map((a) => ({
      id: str(a.id, 40),
      slug: str(a.slug, 100).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, ''),
      title: str(a.title, 160), category: str(a.category, 60), description: str(a.description, 320),
      image: str(a.image, 300), imageAlt: str(a.imageAlt, 200), date: date(a.date), updated: date(a.updated),
      published: a.published !== false, hashtags: str(a.hashtags, 400),
      body: str(a.body, 120000), faqTitle: str(a.faqTitle, 120),
      faqs: (Array.isArray(a.faqs) ? a.faqs : []).map((f) => ({ q: str(f && f.q, 300), a: str(f && f.a, 2000) })).filter((f) => f.q.trim() && f.a.trim()).slice(0, 30)
    })).filter((a) => a.id && a.slug && a.title && !seen.has(a.slug) && seen.add(a.slug)).slice(0, 300)
  };
}

const decode = (b) => JSON.parse(Buffer.from(b.content, 'base64').toString('utf8'));
// compare without the timestamp so an untouched file is not re-committed
const same = (a, b) => JSON.stringify({ ...a, updatedAt: 0 }) === JSON.stringify({ ...b, updatedAt: 0 });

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
      const [r, b] = await Promise.all([gh(`contents/${FILE}?ref=${branch}`), gh(`contents/${BLOG_FILE}?ref=${branch}`)]);
      if (r.status !== 200) return json({ error: 'تعذّر قراءة البيانات من GitHub', detail: r.body.message }, 502);
      if (b.status !== 200 && b.status !== 404) return json({ error: 'تعذّر قراءة المقالات من GitHub', detail: b.body.message }, 502);
      return json({
        catalog: decode(r.body), sha: r.body.sha,
        blog: b.status === 200 ? decode(b.body) : { articles: [] }, blogSha: b.status === 200 ? b.body.sha : null
      });
    }

    if (body.action === 'save') {
      if (!body.catalog || typeof body.catalog !== 'object') return json({ error: 'لا توجد بيانات للحفظ' }, 400);
      const files = [{ path: FILE, data: clean(body.catalog), sha: body.sha, msg: 'Update prices & offers from admin dashboard' }];
      if (body.blog && typeof body.blog === 'object') files.push({ path: BLOG_FILE, data: cleanBlog(body.blog), sha: body.blogSha, msg: 'Update blog articles from admin dashboard' });

      // read the latest version of each file; the dashboard sends the sha it loaded to detect clashes
      const cur = await Promise.all(files.map((f) => gh(`contents/${f.path}?ref=${branch}`)));
      for (let i = 0; i < files.length; i++) {
        const c = cur[i];
        if (c.status === 404 && files[i].path === BLOG_FILE) { files[i].cur = null; continue; }
        if (c.status !== 200) return json({ error: 'تعذّر قراءة البيانات من GitHub', detail: c.body.message }, 502);
        files[i].cur = c.body;
        if (files[i].sha && files[i].sha !== c.body.sha && !body.force) {
          return json({ error: 'conflict', message: 'تم تعديل البيانات من جهاز آخر بعد فتحكِ للوحة.' }, 409);
        }
      }

      const out = { ok: true };
      for (const f of files) {
        const isBlog = f.path === BLOG_FILE;
        let sha = f.cur ? f.cur.sha : null;
        let data = f.data;
        if (f.cur && same(decode(f.cur), f.data)) data = decode(f.cur);
        else {
          const content = Buffer.from(JSON.stringify(f.data, null, 2) + '\n', 'utf8').toString('base64');
          const r = await gh(`contents/${f.path}`, {
            method: 'PUT',
            body: JSON.stringify({ message: f.msg, content, branch, ...(sha ? { sha } : {}) })
          });
          if (r.status !== 200 && r.status !== 201) {
            const why = r.status === 401 ? 'مفتاح GITHUB_TOKEN منتهي أو غير صحيح'
              : r.status === 403 || r.status === 404 ? 'مفتاح GITHUB_TOKEN ما عنده صلاحية الكتابة على المستودع (Contents: Read and write)'
              : r.status === 409 || r.status === 422 ? 'تغيّر الملف أثناء الحفظ، حاولي النشر مرة ثانية'
              : r.body.message || `رمز ${r.status}`;
            console.error('github save failed', r.status, r.body.message);
            return json({ error: `تعذّر الحفظ على GitHub: ${why}`, detail: r.body.message }, 502);
          }
          sha = r.body.content && r.body.content.sha;
        }
        if (isBlog) { out.blog = data; out.blogSha = sha; } else { out.catalog = data; out.sha = sha; }
      }
      return json(out);
    }

    return json({ error: 'إجراء غير معروف' }, 400);
  }
};
