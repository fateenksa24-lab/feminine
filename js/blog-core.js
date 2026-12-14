/* Feminine Essence — article renderer, shared by /api/blog (server) and the admin preview.
   Article body syntax (one block per line, blank line between paragraphs):
     ## عنوان رئيسي        ### عنوان فرعي        - نقطة في قائمة
     **نص عريض**           [نص الرابط](https://...)  أو  [نص](/#menu)
     ![وصف الصورة](spa-table)   صورة من مكتبة الموقع أو رابط كامل
     {{faq}}               مكان قسم الأسئلة الشائعة (إن لم يوجد يُضاف في النهاية)
*/
(function (root) {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  const IMAGES = ['pedicure-result', 'blowout-waves', 'nails-burgundy', 'hair-waves', 'spa-table', 'brows-defined', 'manicure-red',
    'nails-natural', 'polish-collection', 'brows-closeup', 'hair-curls', 'hero-mat', 'mat-pedicure', 'pedicure-tray',
    'sealed-setup', 'specialist-card', 'specialist-care'];

  const safeUrl = (u) => {
    u = String(u || '').trim();
    return /^(https?:\/\/|\/|#)/i.test(u) && !/^\/\//.test(u) ? u : '';
  };
  const imgSrc = (name, size = 960) => {
    if (IMAGES.includes(name)) return `/assets/img/${name}-${size}.webp`;
    return safeUrl(name);
  };

  // inline: escape first, then **bold** and [text](url)
  function inline(s) {
    let out = esc(s);
    out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
      const href = safeUrl(url.replace(/&amp;/g, '&'));
      if (!href) return text;
      const ext = /^https?:/i.test(href) && !/fehomebeauty\.com/i.test(href);
      return `<a href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${text}</a>`;
    });
    return out;
  }
  const plain = (s) => String(s || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');

  function faqHtml(faqs, title) {
    const list = (faqs || []).filter((f) => f && String(f.q || '').trim() && String(f.a || '').trim());
    if (!list.length) return '';
    return `<section class="post-faq" id="faq"><h2>${esc(title || 'الأسئلة الشائعة')}</h2>${list.map((f) =>
      `<details><summary>${esc(f.q)}</summary><div><p>${inline(f.a)}</p></div></details>`).join('')}</section>`;
  }

  // returns { html, toc: [{id, text}] }
  function render(body, faqs, faqTitle) {
    const lines = String(body || '').replace(/\r/g, '').split('\n');
    const out = [], toc = [];
    let list = null, para = [], faqDone = false, n = 0;
    const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join(' '))}</p>`); para = []; } };
    const flushList = () => { if (list) { out.push(`<ul>${list.map((li) => `<li>${inline(li)}</li>`).join('')}</ul>`); list = null; } };
    const flush = () => { flushPara(); flushList(); };

    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) { flush(); return; }
      let m;
      if (line === '{{faq}}') { flush(); out.push(faqHtml(faqs, faqTitle)); faqDone = true; return; }
      if ((m = line.match(/^(#{2,3})\s+(.+)$/))) {
        flush();
        const tag = m[1].length === 2 ? 'h2' : 'h3';
        const id = 's' + (++n);
        if (tag === 'h2') toc.push({ id, text: plain(m[2]) });
        out.push(`<${tag} id="${id}">${inline(m[2])}</${tag}>`);
        return;
      }
      if ((m = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/))) {
        flush();
        const src = imgSrc(m[2]);
        if (src) out.push(`<figure><img src="${esc(src)}" alt="${esc(m[1])}" loading="lazy" decoding="async">${m[1] ? `<figcaption>${esc(m[1])}</figcaption>` : ''}</figure>`);
        return;
      }
      if ((m = line.match(/^[-•]\s+(.+)$/))) { flushPara(); (list = list || []).push(m[1]); return; }
      flushList();
      para.push(line);
    });
    flush();
    if (!faqDone) out.push(faqHtml(faqs, faqTitle));
    return { html: out.join('\n'), toc };
  }

  function faqSchema(faqs) {
    const list = (faqs || []).filter((f) => f && f.q && f.a);
    if (!list.length) return null;
    return {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: list.map((f) => ({ '@type': 'Question', name: plain(f.q), acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } }))
    };
  }

  const readMinutes = (body) => Math.max(1, Math.round(plain(body).split(/\s+/).filter(Boolean).length / 180));
  const slugOk = (s) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(s || ''));

  root.FEBlog = { esc, render, inline, plain, faqSchema, readMinutes, slugOk, imgSrc, IMAGES };
})(typeof window !== 'undefined' ? window : globalThis);
