/* Feminine Essence — blog pages, rendered on the server for search engines.
   /blog            → /api/blog
   /blog/<slug>     → /api/blog?slug=<slug>
   /sitemap.xml     → /api/blog?sitemap=1
   Articles come from data/blog.json (edited from /admin → المدونة). */
import '../js/blog-core.js';

const B = globalThis.FEBlog;
const esc = B.esc;
const SITE = 'https://www.fehomebeauty.com';
const BRAND = 'فيمينين إيسنس';

const html = (body, status = 200) => new Response(body, {
  status,
  headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400' }
});

async function loadJson(origin, path, fallback) {
  try {
    const r = await fetch(new URL(path, origin), { cache: 'no-store' });
    if (r.ok) return await r.json();
  } catch (e) {}
  return fallback;
}

const fmtDate = (d) => {
  try { return new Intl.DateTimeFormat('ar-SA-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(d + 'T12:00:00Z')); }
  catch (e) { return d; }
};
const absImg = (a, size = 960) => { const s = B.imgSrc(a.image, size) || '/assets/img/hero-mat-960.webp'; return s.startsWith('/') ? SITE + s : s; };
const ld = (o) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

function shell({ title, desc, canonical, image, type = 'website', head = '', body, wa }) {
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <link rel="canonical" href="${esc(canonical)}">
  <meta name="theme-color" content="#6e694e">
  <link rel="icon" href="/assets/brand/favicon.svg" type="image/svg+xml">
  <meta property="og:type" content="${type}">
  <meta property="og:locale" content="ar_SA">
  <meta property="og:site_name" content="فيمينين إيسنس Feminine Essence">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${esc(image)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${esc(image)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap">
  <link rel="stylesheet" href="/css/styles.css">
  <link rel="stylesheet" href="/css/blog.css">
  ${head}
  <script src="/js/tiktok-pixel.js" async></script>
</head>
<body class="blog-page">
<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="i-wa" viewBox="0 0 24 24"><path fill="currentColor" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.15h-.01a8.23 8.23 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.23 8.25-8.23 2.2 0 4.27.86 5.83 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.22-8.24 8.22Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.16.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.23.25-.87.85-.87 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.24 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z"/></symbol>
</svg>
<header class="bhead">
  <div class="container bhead__inner">
    <a href="/" class="bhead__logo" aria-label="فيمينين إيسنس — الرئيسية"><img src="/assets/brand/logo-olive.svg" alt="Feminine Essence" width="160" height="18"></a>
    <nav class="bhead__nav" aria-label="التنقل">
      <a href="/#menu">الخدمات والأسعار</a>
      <a href="/blog">المدونة</a>
    </nav>
    <a class="btn btn--primary btn--sm" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener"><svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg><span>احجزي الآن</span></a>
  </div>
</header>
<main id="main">${body}</main>
<footer class="bfoot">
  <div class="container">
    <img src="/assets/brand/logo-olive.svg" alt="Feminine Essence" width="140" height="16" loading="lazy">
    <p>صالون وسبا منزلي للسيدات · الرياض</p>
    <p><a href="/">الرئيسية</a> · <a href="/#menu">الخدمات والأسعار</a> · <a href="/#faq">الأسئلة الشائعة</a> · <a href="/blog">المدونة</a></p>
    <p class="bfoot__copy">© ${new Date().getFullYear()} Feminine Essence — فيمينين إيسنس</p>
  </div>
</footer>
</body>
</html>`;
}

function card(a) {
  return `<a class="bcard" href="/blog/${esc(a.slug)}">
    <img src="${esc(B.imgSrc(a.image, 560) || '/assets/img/hero-mat-560.webp')}" alt="${esc(a.imageAlt || a.title)}" loading="lazy" width="560" height="400">
    <div class="bcard__body">
      ${a.category ? `<span class="bcard__cat">${esc(a.category)}</span>` : ''}
      <h3>${esc(a.title)}</h3>
      <p>${esc(a.description)}</p>
      <span class="bcard__meta">${a.date ? fmtDate(a.date) + ' · ' : ''}${B.readMinutes(a.body)} دقائق قراءة</span>
    </div>
  </a>`;
}

function listPage(articles, wa) {
  const body = `
  <section class="bhero"><div class="container">
    <p class="bhero__eyebrow">مدونة فيمينين إيسنس</p>
    <h1>نصائح العناية والجمال في البيت</h1>
    <p>خطوات عملية للعناية بالأظافر والشعر والبشرة، من أخصائيات فيمينين إيسنس بالرياض.</p>
  </div></section>
  <section class="container bgrid">${articles.length ? articles.map(card).join('') : '<p class="bempty">ما فيه مقالات منشورة للحين.</p>'}</section>`;
  const desc = 'مقالات ونصائح عملية للعناية بالأظافر والشعر والقدمين في البيت، وكل ما تحتاجين معرفته عن الصالون المنزلي بالرياض من فيمينين إيسنس.';
  return shell({
    title: `المدونة | نصائح العناية والجمال — ${BRAND}`, desc, canonical: `${SITE}/blog`, image: `${SITE}/assets/img/hero-mat-960.webp`, wa, body,
    head: ld({ '@context': 'https://schema.org', '@type': 'Blog', name: `مدونة ${BRAND}`, url: `${SITE}/blog`, inLanguage: 'ar',
      blogPost: articles.map((a) => ({ '@type': 'BlogPosting', headline: a.title, url: `${SITE}/blog/${a.slug}`, datePublished: a.date || undefined })) })
  });
}

function articlePage(a, others, wa) {
  const { html: content, toc } = B.render(a.body, a.faqs, a.faqTitle);
  const url = `${SITE}/blog/${a.slug}`;
  const tags = String(a.hashtags || '').split(/\s+/).filter((t) => t.startsWith('#'));
  const schema = [
    { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: a.title, description: a.description, image: [absImg(a)],
      datePublished: a.date || undefined, dateModified: a.updated || a.date || undefined, inLanguage: 'ar', mainEntityOfPage: url,
      author: { '@type': 'Organization', name: BRAND, url: SITE }, publisher: { '@type': 'Organization', name: BRAND, logo: { '@type': 'ImageObject', url: `${SITE}/assets/brand/logo-olive.svg` } } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'الرئيسية', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'المدونة', item: `${SITE}/blog` },
      { '@type': 'ListItem', position: 3, name: a.title, item: url }] }
  ];
  const faq = B.faqSchema(a.faqs);
  if (faq) schema.push(faq);

  const body = `
  <article class="post">
    <header class="post__head container">
      <nav class="crumbs" aria-label="مسار الصفحة"><a href="/">الرئيسية</a><span>›</span><a href="/blog">المدونة</a></nav>
      ${a.category ? `<span class="bcard__cat">${esc(a.category)}</span>` : ''}
      <h1>${esc(a.title)}</h1>
      <p class="post__meta">${a.date ? `<time datetime="${esc(a.date)}">${fmtDate(a.date)}</time> · ` : ''}${B.readMinutes(a.body)} دقائق قراءة</p>
    </header>
    <figure class="post__cover container"><img src="${esc(B.imgSrc(a.image, 960) || '/assets/img/hero-mat-960.webp')}" alt="${esc(a.imageAlt || a.title)}" width="960" height="640" fetchpriority="high"></figure>
    <div class="post__wrap container">
      ${toc.length > 2 ? `<details class="toc" open><summary>محتويات المقال</summary><ol>${toc.map((t) => `<li><a href="#${t.id}">${esc(t.text)}</a></li>`).join('')}</ol></details>` : ''}
      <div class="prose">${content}</div>
      ${tags.length ? `<p class="post__tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</p>` : ''}
      <aside class="post__cta">
        <h2>جاهزة لجلسة دلع في بيتكِ؟</h2>
        <p>أخصائياتنا يوصلونكِ بكامل التجهيزات وأدوات معقمة تُفتح أمامكِ. أقل طلب 150 ريال، والتوصيل مجاني للأحياء المشمولة.</p>
        <div class="post__cta-btns">
          <a class="btn btn--primary" href="/#menu">اختاري خدماتكِ</a>
          <a class="btn btn--ghost" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener"><svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg><span>اسألينا على واتساب</span></a>
        </div>
      </aside>
    </div>
  </article>
  ${others.length ? `<section class="container brelated"><h2>مقالات ثانية تهمّكِ</h2><div class="bgrid">${others.slice(0, 3).map(card).join('')}</div></section>` : ''}`;

  return shell({
    title: `${a.title} | ${BRAND}`, desc: a.description || B.plain(a.body).slice(0, 160), canonical: url, image: absImg(a), type: 'article', wa, body,
    head: `<meta property="article:published_time" content="${esc(a.date)}">\n  ${schema.map(ld).join('\n  ')}`
  });
}

function sitemap(articles) {
  const urls = [{ loc: `${SITE}/`, pri: '1.0' }, { loc: `${SITE}/blog`, pri: '0.7' }]
    .concat(articles.map((a) => ({ loc: `${SITE}/blog/${a.slug}`, mod: a.updated || a.date, pri: '0.6' })));
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ''}<priority>${u.pri}</priority></url>`).join('\n')}
</urlset>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600' } });
}

export default {
  async fetch(request) {
    const u = new URL(request.url);
    const [blog, cat] = await Promise.all([
      loadJson(u.origin, '/data/blog.json', { articles: [] }),
      loadJson(u.origin, '/data/catalog.json', { settings: {} })
    ]);
    const wa = (cat.settings && cat.settings.whatsapp) || '966533790234';
    const live = (blog.articles || []).filter((a) => a.published !== false && a.slug)
      .sort((x, y) => String(y.date).localeCompare(String(x.date)));

    if (u.searchParams.has('sitemap')) return sitemap(live);

    const slug = (u.searchParams.get('slug') || '').toLowerCase().replace(/\/+$/, '');
    if (!slug) return html(listPage(live, wa));

    const a = live.find((x) => x.slug === slug);
    if (!a) {
      return html(shell({ title: `الصفحة غير موجودة | ${BRAND}`, desc: '', canonical: `${SITE}/blog`, image: `${SITE}/assets/img/hero-mat-960.webp`, wa,
        body: `<section class="bhero"><div class="container"><h1>المقال غير موجود</h1><p>ممكن انحذف أو تغيّر رابطه.</p><p><a class="btn btn--primary" href="/blog">كل المقالات</a></p></div></section>` }), 404);
    }
    return html(articlePage(a, live.filter((x) => x !== a), wa));
  }
};
