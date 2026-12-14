/* Feminine Essence — admin dashboard */
(() => {
  'use strict';

  const C = window.FECore;
  const FB = window.FEBlog;
  const esc = C.esc;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const API = '/api/catalog';
  const DRAFT_KEY = 'fe_admin_draft';
  const PW_KEY = 'fe_admin_pw';

  const IMAGES = ['pedicure-result', 'blowout-waves', 'nails-burgundy', 'hair-waves', 'spa-table', 'brows-defined', 'manicure-red',
    'nails-natural', 'polish-collection', 'brows-closeup', 'hair-curls', 'hero-mat', 'mat-pedicure', 'pedicure-tray',
    'sealed-setup', 'specialist-card', 'specialist-care'];
  const img = (name, size = 560) => `/assets/img/${name || 'hero-mat'}-${size}.webp`;

  const state = {
    mode: 'remote',      // 'remote' (saves through /api) or 'local' (download only)
    password: '',
    sha: null,
    blogSha: null,
    original: null,      // last published catalog
    draft: null,         // what the owner is editing
    view: 'products',
    cat: 'all',
    q: ''
  };

  /* ================= helpers ================= */
  const uid = (prefix) => prefix + Math.random().toString(36).slice(2, 7);
  const P = (id) => state.draft.products.find((p) => p.id === id);
  const catName = (id) => (state.draft.categories.find((c) => c.id === id) || {}).name || 'بدون قسم';
  const fmtDate = (d) => {
    if (!d) return '';
    try { return new Intl.DateTimeFormat('ar-SA-u-nu-latn-ca-gregory', { day: 'numeric', month: 'long' }).format(new Date(d + 'T12:00:00')); }
    catch (e) { return d; }
  };
  const price = (n) => `${C.num(n)} ريال`;

  let toastTimer;
  function toast(msg, action) {
    const t = $('#toast'), b = $('#toastAction');
    $('#toastMsg').textContent = msg;
    b.hidden = !action;
    if (action) { b.textContent = action.label; b.onclick = () => { action.run(); t.classList.remove('is-on'); }; }
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), action ? 6000 : 2600);
  }

  async function api(action, extra = {}) {
    const r = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, password: state.password, ...extra })
    });
    let data = {};
    try { data = await r.json(); } catch (e) {}
    return { status: r.status, data };
  }

  /* ================= change tracking ================= */
  function changeCount() {
    if (!state.original) return 0;
    const a = state.original, b = state.draft;
    let n = 0;
    const diffList = (x = [], y = [], key) => {
      const mx = new Map(x.map((i) => [i[key], JSON.stringify(i)]));
      const my = new Map(y.map((i) => [i[key], JSON.stringify(i)]));
      let m = 0;
      my.forEach((v, k) => { if (mx.get(k) !== v) m++; });
      mx.forEach((v, k) => { if (!my.has(k)) m++; });
      if (!m && x.map((i) => i[key]).join() !== y.map((i) => i[key]).join()) m++; // order only
      n += m;
    };
    diffList(a.products, b.products, 'id');
    diffList(a.coupons, b.coupons, 'code');
    diffList(a.categories, b.categories, 'id');
    diffList(a.featured, b.featured, 'id');
    diffList(a.zones, b.zones, 'id');
    if (JSON.stringify(a.policy) !== JSON.stringify(b.policy)) n++;
    diffList(a.articles, b.articles, 'id');
    Object.keys({ ...a.settings, ...b.settings }).forEach((k) => {
      if (JSON.stringify(a.settings[k]) !== JSON.stringify(b.settings[k])) n++;
    });
    return n;
  }

  let draftTimer;
  function changed({ rerender = false } = {}) {
    const n = changeCount();
    $('#publish').hidden = n === 0;
    $('#publishTitle').textContent = n === 1 ? 'تغيير واحد غير منشور' : n === 2 ? 'تغييران غير منشوران' : `${n} تغييرات غير منشورة`;
    $('#publishSub').textContent = 'العميلات يشوفون النسخة القديمة لين تضغطين «نشر».';
    updateCounts();
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      try {
        if (n) localStorage.setItem(DRAFT_KEY, JSON.stringify({ sha: state.sha, draft: state.draft, at: Date.now() }));
        else localStorage.removeItem(DRAFT_KEY);
      } catch (e) {}
    }, 300);
    if (rerender) renderView();
  }

  function updateCounts() {
    const cc = $('#couponCount');
    const live = state.draft.coupons.filter((c) => couponStatus(c).key === 'live').length;
    cc.hidden = !live; cc.textContent = live;
  }

  /* ================= login ================= */
  async function tryLogin(pw, silent) {
    state.password = pw;
    const err = $('#loginErr');
    const btn = $('#loginBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span>';
    err.textContent = '';
    try {
      const r = await api('load');
      if (r.status === 200) {
        if ($('#remember').checked) localStorage.setItem(PW_KEY, pw); else sessionStorage.setItem(PW_KEY, pw);
        start(r.data.catalog, r.data.sha, 'remote', r.data.blog, r.data.blogSha);
        return;
      }
      if (r.status === 401) { err.textContent = silent ? '' : 'كلمة المرور غير صحيحة، جرّبي مرة ثانية.'; forgetPw(); }
      else if (r.status === 404 || r.status === 405) { err.textContent = 'خدمة الحفظ غير متوفرة على هذا الرابط.'; $('#localBtn').hidden = false; }
      else err.textContent = r.data.error || 'صار خطأ غير متوقع، حاولي بعد شوي.';
    } catch (e) {
      err.textContent = 'تعذّر الاتصال. تأكدي من الإنترنت وحاولي مرة ثانية.';
      $('#localBtn').hidden = false;
    } finally {
      btn.disabled = false; btn.textContent = 'دخول';
    }
  }
  const forgetPw = () => { localStorage.removeItem(PW_KEY); sessionStorage.removeItem(PW_KEY); };

  $('#loginForm').addEventListener('submit', (e) => { e.preventDefault(); tryLogin($('#pw').value); });
  $('#localBtn').addEventListener('click', async () => {
    try {
      const r = await fetch('/data/catalog.json', { cache: 'no-cache' });
      const b = await fetch('/data/blog.json', { cache: 'no-cache' }).then((x) => (x.ok ? x.json() : { articles: [] })).catch(() => ({ articles: [] }));
      start(await r.json(), null, 'local', b, null);
    } catch (e) { $('#loginErr').textContent = 'تعذّر تحميل ملف البيانات.'; }
  });

  function start(catalog, sha, mode, blog, blogSha) {
    state.mode = mode; state.sha = sha; state.blogSha = blogSha || null;
    state.original = normalize({ ...catalog, articles: (blog && blog.articles) || [] });
    state.draft = clone(state.original);
    $('#login').hidden = true; $('#app').hidden = false;
    if (mode === 'local') {
      $('#publishBtn').innerHTML = '<svg class="ico"><use href="#i-download"/></svg><span>تنزيل الملف</span>';
      banner('<p><b>نسخة تجريبية:</b> التعديلات هنا لا تُنشر تلقائياً. استخدمي «تنزيل الملف» ثم ارفعي الملفين مكان data/catalog.json و data/blog.json.</p>', 'warn');
    }
    // restore unpublished draft from last visit
    try {
      const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
      if (saved && saved.draft && JSON.stringify(normalize(saved.draft)) !== JSON.stringify(state.original)) {
        banner(`<p>عندكِ تعديلات من زيارة سابقة لم تُنشر بعد.</p>
          <button class="btn btn--primary btn--sm" data-action="restore">استرجاعها</button>
          <button class="btn btn--ghost btn--sm" data-action="dismiss-draft">تجاهلها</button>`);
        state._saved = saved;
      }
    } catch (e) {}
    renderView();
    changed();
  }

  function normalize(cat) {
    const c = clone(cat || {});
    c.settings = { whatsapp: '', minOrder: 150, saleLabel: 'عرض لفترة محدودة', heroProduct: '', announcements: [], ...(c.settings || {}) };
    ['categories', 'products', 'featured', 'coupons', 'articles', 'zones'].forEach((k) => { if (!Array.isArray(c[k])) c[k] = []; });
    c.zones.forEach((z) => { z.areas = Array.isArray(z.areas) ? z.areas : []; z.fee = z.fee === undefined || z.fee === '' ? null : z.fee; });
    c.policy = { title: 'سياسة الحجز والإلغاء', tagline: '', intro: '', sections: [], agree: '', outro: '', ...(c.policy || {}) };
    c.policy.sections = (c.policy.sections || []).map((x) => ({ title: x.title || '', items: x.items || [] }));
    c.articles = c.articles.map((a) => ({ id: '', slug: '', title: '', category: '', description: '', image: 'hero-mat', imageAlt: '', date: '', updated: '',
      published: true, hashtags: '', body: '', faqTitle: 'الأسئلة الشائعة', faqs: [], ...a, published: a.published !== false, faqs: Array.isArray(a.faqs) ? a.faqs : [] }));
    c.products.forEach((p) => {
      p.requires = p.requires || []; p.sale = p.sale || null; p.saleEnds = p.saleEnds || '';
      p.group = p.group || ''; p.meta = p.meta || ''; p.desc = p.desc || ''; p.hint = p.hint || ''; p.active = p.active !== false;
    });
    c.coupons.forEach((x) => {
      x.categories = x.categories || []; x.note = x.note || ''; x.starts = x.starts || ''; x.expires = x.expires || '';
      x.minOrder = C.num(x.minOrder); x.active = x.active !== false; x.type = x.type === 'fixed' ? 'fixed' : 'percent';
    });
    c.featured.forEach((f) => { f.products = f.products || []; });
    c.settings.announcements = c.settings.announcements || [];
    delete c.updatedAt;
    return c;
  }

  function banner(html, kind) {
    const b = $('#banner');
    b.innerHTML = `<div class="banner__box ${kind === 'warn' ? 'is-warn' : ''}">${html}</div>`;
    b.hidden = false;
  }

  /* ================= nav ================= */
  $$('.nav__tab').forEach((t) => t.addEventListener('click', () => {
    state.view = t.dataset.view;
    $$('.nav__tab').forEach((x) => x.setAttribute('aria-selected', x === t));
    renderView();
    window.scrollTo({ top: 0 });
  }));

  function renderView() {
    const main = $('#main');
    if (state.view === 'zones') main.innerHTML = viewZones();
    if (state.view === 'policy') main.innerHTML = viewPolicy();
    if (state.view === 'products') main.innerHTML = viewProducts();
    if (state.view === 'coupons') main.innerHTML = viewCoupons();
    if (state.view === 'storefront') main.innerHTML = viewStorefront();
    if (state.view === 'settings') main.innerHTML = viewSettings();
    if (state.view === 'blog') main.innerHTML = viewBlog();
  }

  /* ================= PRODUCTS ================= */
  function saleState(p) {
    const s = C.num(p.sale);
    if (!s) return null;
    if (s >= C.num(p.price)) return { key: 'bad' };
    if (p.saleEnds && C.today() > p.saleEnds) return { key: 'ended' };
    return { key: 'on', pct: C.pctOff(p) };
  }

  function productTags(p) {
    const t = [];
    const s = saleState(p);
    if (s && s.key === 'on') t.push(`<span class="tag tag--mauve only-sm">خصم ${s.pct}%</span>`);
    if (s && s.key === 'on' && p.saleEnds) t.push(`<span class="tag tag--mauve">العرض لين ${fmtDate(p.saleEnds)}</span>`);
    if (s && s.key === 'ended') t.push('<span class="tag tag--muted">انتهى العرض</span>');
    if (s && s.key === 'bad') t.push('<span class="tag tag--warn">سعر العرض أعلى من السعر</span>');
    if (p.requires.length) t.push('<span class="tag">إضافة</span>');
    if (!p.active) t.push('<span class="tag tag--muted">مخفية من الموقع</span>');
    if (state.draft.settings.heroProduct === p.id) t.push('<span class="tag tag--ok">في الصفحة الرئيسية</span>');
    return t.join('');
  }

  function offSlot(p) {
    const s = saleState(p);
    if (!s) return '';
    if (s.key === 'on') return `<span class="off" dir="ltr">−${s.pct}%</span>`;
    return '<span class="off is-muted">—</span>';
  }

  function productRow(p) {
    return `<div class="prow ${p.active ? '' : 'is-off'}" data-id="${esc(p.id)}">
      <label class="switch" title="${p.active ? 'ظاهرة في الموقع' : 'مخفية'}"><input type="checkbox" data-f="active" ${p.active ? 'checked' : ''} aria-label="إظهار ${esc(p.name)} في الموقع"><span class="switch__ui"></span></label>
      <button class="prow__main" type="button" data-edit>
        <span class="prow__name">${esc(p.name)}${p.meta ? `<small>${esc(p.meta)}</small>` : ''}</span>
        <span class="prow__desc ${p.desc ? '' : 'is-empty'}">${p.desc ? esc(p.desc) : 'أضيفي وصف قصير للخدمة…'}</span>
        <span class="prow__tags">${productTags(p)}</span>
      </button>
      <label class="pfield"><span>السعر</span><input type="text" dir="ltr" inputmode="decimal" min="0" data-f="price" value="${C.num(p.price)}"></label>
      <label class="pfield pfield--sale"><span>سعر العرض</span><input type="text" dir="ltr" inputmode="decimal" min="0" data-f="sale" value="${p.sale ? C.num(p.sale) : ''}" placeholder="بدون" class="${p.sale ? 'has-val' : ''}"></label>
      <span class="off-slot">${offSlot(p)}</span>
      <button class="iconbtn" type="button" data-edit aria-label="تعديل ${esc(p.name)}"><svg class="ico"><use href="#i-edit"/></svg></button>
    </div>`;
  }

  function viewProducts() {
    const d = state.draft;
    const all = d.products;
    const onSaleN = all.filter((p) => (saleState(p) || {}).key === 'on').length;
    const hiddenN = all.filter((p) => !p.active).length;
    const noDesc = all.filter((p) => !p.desc.trim()).length;
    const q = state.q.trim();
    const match = (p) => !q || (p.name + ' ' + p.desc + ' ' + p.group + ' ' + p.meta).includes(q);
    const cats = d.categories.filter((c) => state.cat === 'all' || c.id === state.cat);
    const orphan = all.filter((p) => !d.categories.some((c) => c.id === p.category));

    const blocks = cats.map((c) => {
      const list = all.filter((p) => p.category === c.id && match(p));
      if (!list.length && q) return '';
      let html = '', lastGroup = null;
      list.forEach((p) => {
        if (p.group !== lastGroup && p.group) html += `<div class="group-label">${esc(p.group)}</div>`;
        lastGroup = p.group;
        html += productRow(p);
      });
      return `<section class="cat-block">
        <div class="cat-block__head"><h2>${esc(c.name)}</h2><span>${list.length} ${list.length === 1 ? 'خدمة' : 'خدمات'}${c.visible === false ? ' · القسم مخفي' : ''}</span>
          <button class="btn btn--ghost btn--sm" type="button" data-action="new-product" data-cat="${esc(c.id)}"><svg class="ico"><use href="#i-plus"/></svg>إضافة هنا</button></div>
        <div class="card plist">${html || '<div class="empty"><p>ما فيه خدمات في هذا القسم.</p></div>'}</div>
      </section>`;
    }).join('');

    const orphanBlock = orphan.length && state.cat === 'all' ? `<section class="cat-block"><div class="cat-block__head"><h2>بدون قسم</h2><span>لن تظهر في الموقع لين تختارين لها قسم</span></div>
      <div class="card plist">${orphan.filter(match).map(productRow).join('')}</div></section>` : '';

    return `
      <div class="view-head">
        <div><h1>الخدمات والأسعار</h1><p>عدّلي السعر مباشرة من القائمة، أو اضغطي على الخدمة لتعديل الوصف والتفاصيل.</p></div>
        <div class="view-head__btns">
          <button class="btn btn--ghost" type="button" data-action="bulk-sale"><svg class="ico"><use href="#i-spark"/></svg>خصم على قسم كامل</button>
          <button class="btn btn--primary" type="button" data-action="new-product"><svg class="ico"><use href="#i-plus"/></svg>خدمة جديدة</button>
        </div>
      </div>
      <div class="stats">
        <div class="stat"><b>${all.length}</b><span>خدمة</span></div>
        <div class="stat"><b>${onSaleN}</b><span>عليها عرض الآن</span></div>
        <div class="stat"><b>${hiddenN}</b><span>مخفية من الموقع</span></div>
        <div class="stat"><b>${noDesc}</b><span>بدون وصف</span></div>
      </div>
      <div class="toolbar">
        <label class="search"><svg class="ico"><use href="#i-search"/></svg><input type="search" placeholder="ابحثي عن خدمة…" value="${esc(state.q)}" data-role="search" aria-label="بحث"></label>
        <div class="chips">
          <button class="chip" type="button" data-cat-filter="all" aria-pressed="${state.cat === 'all'}">الكل <small>${all.length}</small></button>
          ${d.categories.map((c) => `<button class="chip" type="button" data-cat-filter="${esc(c.id)}" aria-pressed="${state.cat === c.id}">${esc(c.name)} <small>${all.filter((p) => p.category === c.id).length}</small></button>`).join('')}
        </div>
      </div>
      ${blocks || '<div class="card empty"><svg class="ico"><use href="#i-search"/></svg><h3>ما لقينا نتائج</h3><p>جرّبي كلمة ثانية.</p></div>'}
      ${orphanBlock}`;
  }

  // inline edits in the list (price, sale, visibility)
  document.addEventListener('input', (e) => {
    const inp = e.target;
    if (inp.dataset.role === 'search') {
      state.q = inp.value;
      const pos = inp.selectionStart;
      renderView();
      const s = $('[data-role="search"]'); s.focus(); try { s.setSelectionRange(pos, pos); } catch (er) {}
      return;
    }
    const row = inp.closest('.prow');
    if (!row || !inp.dataset.f || inp.type === 'checkbox') return;
    const p = P(row.dataset.id);
    if (inp.dataset.f === 'price') p.price = C.num(inp.value);
    if (inp.dataset.f === 'sale') { p.sale = inp.value === '' || !C.num(inp.value) ? null : C.num(inp.value); inp.classList.toggle('has-val', !!p.sale); }
    const s = saleState(p);
    $('.pfield--sale input', row).classList.toggle('is-invalid', !!s && s.key === 'bad');
    $('.off-slot', row).innerHTML = offSlot(p);
    $('.prow__tags', row).innerHTML = productTags(p);
    changed();
  });

  document.addEventListener('change', (e) => {
    const inp = e.target;
    const row = inp.closest('.prow');
    if (row && inp.dataset.f === 'active') {
      const p = P(row.dataset.id);
      p.active = inp.checked;
      row.classList.toggle('is-off', !p.active);
      $('.prow__tags', row).innerHTML = productTags(p);
      toast(p.active ? `«${p.name}» صارت ظاهرة في الموقع` : `«${p.name}» صارت مخفية من الموقع`);
      changed();
    }
  });

  /* ---------- product drawer ---------- */
  function previewHtml(p) {
    const s = saleState(p);
    const on = s && s.key === 'on';
    const now = on ? C.num(p.sale) : C.num(p.price);
    const left = on && p.saleEnds ? C.daysLeft(p.saleEnds) : null;
    return `<div class="pv">
      <span class="pv__check"></span>
      <span>
        <div class="pv__name">${esc(p.name) || '<span style="color:var(--muted)">اسم الخدمة</span>'}</div>
        ${p.desc ? `<div class="pv__desc">${esc(p.desc)}</div>` : ''}
        <div class="pv__meta">${p.meta ? `<span>${esc(p.meta)}</span>` : ''}${on ? `<span class="pv__badge">${esc(state.draft.settings.saleLabel || 'عرض')}</span>` : ''}${left !== null && left <= 7 ? `<span style="color:var(--mauve-ink)">ينتهي العرض خلال ${left} أيام</span>` : ''}${p.requires.length ? `<span>${esc(p.hint || 'تُضاف مع خدمة أساسية')}</span>` : ''}</div>
      </span>
      <span class="pv__price">${on ? `<span class="pv__off" dir="ltr">−${s.pct}%</span><s>${C.num(p.price)} ريال</s>` : ''}<b>${now}</b><small>ريال</small></span>
    </div>`;
  }

  function openProduct(id, isNew) {
    const p = P(id);
    const d = state.draft;
    const groups = [...new Set(d.products.filter((x) => x.category === p.category && x.group).map((x) => x.group))];
    const siblings = d.products.filter((x) => x.category === p.category && x.id !== p.id && !x.requires.length);
    const body = `
      <div class="preview"><div class="preview__label"><svg class="ico"><use href="#i-eye"/></svg>هكذا تظهر للعميلات</div><div id="pvBox">${previewHtml(p)}</div></div>

      <label class="fld"><span class="fld__label">اسم الخدمة</span><input data-pf="name" value="${esc(p.name)}" placeholder="مثال: بدكير كلاسيك" maxlength="80"></label>
      <label class="fld"><span class="fld__label">وصف قصير <small id="descCount">${p.desc.length}/160</small></span>
        <textarea data-pf="desc" rows="3" maxlength="300" placeholder="جملة أو جملتين تشرح الخدمة للعميلة">${esc(p.desc)}</textarea>
        <span class="fld__hint">جملة أو جملتين بس: وش تشمل الخدمة ووش تستفيد منها العميلة.</span></label>

      <div class="sect"><div class="sect__title">السعر والعرض</div>
        <div class="fld-row">
          <label class="fld"><span class="fld__label">السعر الأساسي</span><span class="suffix" data-suffix="ريال"><input type="text" dir="ltr" inputmode="decimal" min="0" data-pf="price" value="${C.num(p.price)}"></span></label>
          <label class="fld"><span class="fld__label">سعر العرض <small>اختياري</small></span><span class="suffix" data-suffix="ريال"><input type="text" dir="ltr" inputmode="decimal" min="0" data-pf="sale" value="${p.sale ? C.num(p.sale) : ''}" placeholder="بدون عرض"></span></label>
        </div>
        <div class="fld"><span class="fld__label">أو اختاري نسبة خصم سريعة</span>
          <div class="chips">${[10, 15, 20, 25, 30].map((n) => `<button class="chip" type="button" data-pct="${n}">${n}%</button>`).join('')}<button class="chip" type="button" data-pct="0">بدون عرض</button></div></div>
        <p class="fld__hint" id="saleHint"></p>
        <label class="fld"><span class="fld__label">ينتهي العرض في <small>اختياري، بعده يرجع السعر الأساسي تلقائياً</small></span>
          <span class="with-clear"><input type="date" data-pf="saleEnds" value="${esc(p.saleEnds)}"><button class="iconbtn" type="button" data-clear="saleEnds" aria-label="مسح التاريخ"><svg class="ico"><use href="#i-close"/></svg></button></span></label>
      </div>

      <div class="sect"><div class="sect__title">التصنيف</div>
        <div class="fld-row">
          <label class="fld"><span class="fld__label">القسم</span><select data-pf="category">${d.categories.map((c) => `<option value="${esc(c.id)}" ${c.id === p.category ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
          <label class="fld"><span class="fld__label">المجموعة <small>اختياري</small></span><input data-pf="group" list="groupList" value="${esc(p.group)}" placeholder="مثال: استشوار ويفي"><datalist id="groupList">${groups.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></label>
        </div>
        <label class="fld"><span class="fld__label">تفاصيل صغيرة <small>اختياري</small></span><input data-pf="meta" value="${esc(p.meta)}" placeholder="مثال: 60 دقيقة"></label>
      </div>

      <div class="sect"><div class="sect__title">خيارات</div>
        <label class="switch"><input type="checkbox" data-pf="active" ${p.active ? 'checked' : ''}><span class="switch__ui"></span><span class="switch__txt">ظاهرة في الموقع</span></label>
        <label class="switch"><input type="checkbox" data-pf="isAddon" ${p.requires.length ? 'checked' : ''}><span class="switch__ui"></span><span class="switch__txt">إضافة — ما تنطلب إلا مع خدمة ثانية</span></label>
        <div id="addonBox" ${p.requires.length ? '' : 'hidden'} class="fld">
          <span class="fld__label">تُطلب مع أي خدمة من هذي:</span>
          <div class="picklist">${siblings.map((x) => `<label><input type="checkbox" data-req="${esc(x.id)}" ${p.requires.includes(x.id) ? 'checked' : ''}>${esc(x.name)}${x.meta ? ` <small>(${esc(x.meta)})</small>` : ''}</label>`).join('') || '<p class="fld__hint">ما فيه خدمات أساسية في هذا القسم.</p>'}</div>
          <label class="fld"><span class="fld__label">الرسالة اللي تظهر للعميلة</span><input data-pf="hint" value="${esc(p.hint)}" placeholder="مثال: تُضاف مع بدكير أو منكير"></label>
        </div>
      </div>`;

    const foot = `
      <button class="iconbtn iconbtn--danger" type="button" data-pa="delete" title="حذف الخدمة" aria-label="حذف الخدمة"><svg class="ico"><use href="#i-trash"/></svg></button>
      <button class="iconbtn" type="button" data-pa="duplicate" title="نسخ الخدمة" aria-label="نسخ الخدمة"><svg class="ico"><use href="#i-copy"/></svg></button>
      <button class="iconbtn" type="button" data-pa="up" title="تحريك لأعلى" aria-label="تحريك لأعلى"><svg class="ico"><use href="#i-up"/></svg></button>
      <button class="iconbtn" type="button" data-pa="down" title="تحريك لأسفل" aria-label="تحريك لأسفل"><svg class="ico"><use href="#i-down"/></svg></button>
      <span class="spacer"></span>
      <button class="btn btn--primary" type="button" data-close>تم</button>`;

    openDrawer(isNew ? 'خدمة جديدة' : 'تعديل الخدمة', body, foot, () => {
      if (!p.name.trim()) { // abandoned new product
        state.draft.products = state.draft.products.filter((x) => x !== p);
      }
      changed({ rerender: true });
      const row = $(`.prow[data-id="${CSS.escape(p.id)}"]`);
      if (row) { row.classList.add('is-flash'); }
    });

    const box = $('#drawerBody');
    const refresh = () => {
      $('#pvBox').innerHTML = previewHtml(p);
      $('#descCount').textContent = `${p.desc.length}/160`;
      const s = saleState(p);
      const hint = $('#saleHint');
      hint.classList.toggle('is-warn', !!s && s.key === 'bad');
      hint.textContent = !s ? '' : s.key === 'bad' ? 'سعر العرض لازم يكون أقل من السعر الأساسي.'
        : s.key === 'ended' ? 'تاريخ العرض انتهى، فالموقع يعرض السعر الأساسي.'
        : `العميلة تشوف ${C.num(p.sale)} ريال بدل ${C.num(p.price)} — توفّر ${C.num(p.price) - C.num(p.sale)} ريال (${s.pct}%).`;
      $('[data-pf="sale"]', box).classList.toggle('is-invalid', !!s && s.key === 'bad');
      $$('[data-pct]', box).forEach((b) => b.setAttribute('aria-pressed', String(s && s.key === 'on' ? Number(b.dataset.pct) === s.pct : (!p.sale && b.dataset.pct === '0'))));
      changed();
    };
    refresh();
    if (isNew) setTimeout(() => $('[data-pf="name"]', box).focus(), 350);

    box.addEventListener('input', (e) => {
      const f = e.target.dataset.pf;
      if (!f || e.target.type === 'checkbox') return;
      const v = e.target.value;
      if (f === 'price') p.price = C.num(v);
      else if (f === 'sale') p.sale = v === '' || !C.num(v) ? null : C.num(v);
      else p[f] = v;
      refresh();
    });
    box.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.pf === 'active') { p.active = t.checked; refresh(); }
      if (t.dataset.pf === 'isAddon') {
        $('#addonBox').hidden = !t.checked;
        if (!t.checked) { p.requires = []; $$('[data-req]', box).forEach((c) => { c.checked = false; }); }
        refresh();
      }
      if (t.dataset.req) {
        p.requires = $$('[data-req]:checked', box).map((c) => c.dataset.req);
        refresh();
      }
      if (t.dataset.pf === 'category') { p.requires = []; changed(); openProduct(p.id); }
    });
    box.addEventListener('click', (e) => {
      const pct = e.target.closest('[data-pct]');
      if (pct) {
        const n = Number(pct.dataset.pct);
        p.sale = n ? Math.round(C.num(p.price) * (1 - n / 100)) : null;
        if (!n) p.saleEnds = '';
        $('[data-pf="sale"]', box).value = p.sale || '';
        $('[data-pf="saleEnds"]', box).value = p.saleEnds;
        refresh();
      }
      const clr = e.target.closest('[data-clear]');
      if (clr) { p[clr.dataset.clear] = ''; $(`[data-pf="${clr.dataset.clear}"]`, box).value = ''; refresh(); }
    });
    $('#drawerFoot').onclick = (e) => {
      const a = e.target.closest('[data-pa]');
      if (!a) return;
      const list = state.draft.products;
      const i = list.indexOf(p);
      if (a.dataset.pa === 'delete') {
        const snapshot = clone(state.draft);
        if (!p.name.trim()) { closeDrawer(); return; }
        state.draft.products = list.filter((x) => x !== p);
        state.draft.products.forEach((x) => { x.requires = x.requires.filter((r) => r !== p.id); });
        state.draft.featured.forEach((f) => { f.products = f.products.filter((r) => r !== p.id); });
        if (state.draft.settings.heroProduct === p.id) state.draft.settings.heroProduct = '';
        p.name = 'x'; // keep onClose from treating it as abandoned
        closeDrawer();
        toast(`تم حذف «${snapshot.products[i].name}»`, { label: 'تراجع', run: () => { state.draft = snapshot; changed({ rerender: true }); } });
      }
      if (a.dataset.pa === 'duplicate') {
        const copy = { ...clone(p), id: uid(p.category.slice(0, 2)), name: p.name + ' (نسخة)' };
        list.splice(i + 1, 0, copy);
        changed();
        openProduct(copy.id);
        toast('تم نسخ الخدمة، عدّلي اسمها وسعرها');
      }
      if (a.dataset.pa === 'up' || a.dataset.pa === 'down') {
        const same = list.filter((x) => x.category === p.category);
        const j = same.indexOf(p) + (a.dataset.pa === 'up' ? -1 : 1);
        if (j < 0 || j >= same.length) return;
        const k = list.indexOf(same[j]);
        [list[i], list[k]] = [list[k], list[i]];
        if (same[j].group !== p.group && same[j].group) p.group = same[j].group;
        changed({ rerender: true });
        toast(a.dataset.pa === 'up' ? 'تم التحريك لأعلى' : 'تم التحريك لأسفل');
      }
    };
  }

  function newProduct(cat) {
    const category = cat || (state.cat !== 'all' ? state.cat : (state.draft.categories[0] || {}).id || '');
    const p = { id: uid((category || 'p').slice(0, 2)), category, group: '', name: '', meta: '', desc: '', price: 0, sale: null, saleEnds: '', active: true, requires: [], hint: '' };
    // place after the last product of the same category
    const list = state.draft.products;
    let at = list.length;
    for (let i = list.length - 1; i >= 0; i--) if (list[i].category === category) { at = i + 1; break; }
    list.splice(at, 0, p);
    openProduct(p.id, true);
  }

  function bulkSale() {
    const d = state.draft;
    let pct = 15;
    const body = `
      <p class="fld__hint" style="font-size:.9rem">طبّقي نسبة خصم على كل خدمات قسم بضغطة وحدة. تقدرين تعدّلين أي سعر بعدها.</p>
      <label class="fld"><span class="fld__label">القسم</span><select id="bkCat"><option value="all">كل الأقسام</option>${d.categories.map((c) => `<option value="${esc(c.id)}" ${state.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
      <div class="fld"><span class="fld__label">نسبة الخصم</span>
        <div class="chips" id="bkChips">${[10, 15, 20, 25, 30, 40].map((n) => `<button class="chip" type="button" data-bk="${n}" aria-pressed="${n === pct}">${n}%</button>`).join('')}</div>
        <span class="suffix" data-suffix="%" style="max-width:160px"><input type="text" dir="ltr" id="bkPct" min="1" max="90" value="${pct}" class="input"></span></div>
      <label class="fld"><span class="fld__label">ينتهي العرض في <small>اختياري</small></span><input type="date" id="bkEnds"></label>
      <label class="check"><input type="checkbox" id="bkAddons"><span>تشمل الإضافات (مثل لون الأظافر مع البدكير)</span></label>
      <div class="calc" id="bkCalc"></div>`;
    const foot = `<button class="btn btn--danger btn--sm" type="button" id="bkClear">إلغاء العروض في هذا القسم</button><span class="spacer"></span><button class="btn btn--primary" type="button" id="bkApply">تطبيق الخصم</button>`;
    openDrawer('خصم على قسم كامل', body, foot);
    const targets = () => d.products.filter((p) => ($('#bkCat').value === 'all' || p.category === $('#bkCat').value) && ($('#bkAddons').checked || !p.requires.length));
    const calc = () => {
      pct = Math.min(90, Math.max(0, C.num($('#bkPct').value)));
      $$('[data-bk]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.bk) === pct)));
      const t = targets();
      const ex = t[0];
      $('#bkCalc').innerHTML = t.length
        ? `سيتم تطبيق خصم <b>${pct}%</b> على <b>${t.length}</b> ${t.length === 1 ? 'خدمة' : 'خدمات'}.${ex ? `<br>مثال: ${esc(ex.name)} من <b>${C.num(ex.price)}</b> إلى <b>${Math.round(C.num(ex.price) * (1 - pct / 100))}</b> ريال.` : ''}`
        : 'ما فيه خدمات في هذا الاختيار.';
    };
    calc();
    const body_ = $('#drawerBody');
    body_.addEventListener('input', calc);
    body_.addEventListener('change', calc);
    $('#bkChips').addEventListener('click', (e) => { const b = e.target.closest('[data-bk]'); if (b) { $('#bkPct').value = b.dataset.bk; calc(); } });
    $('#bkApply').onclick = () => {
      if (!pct) return;
      const snapshot = clone(state.draft);
      const t = targets();
      t.forEach((p) => { p.sale = Math.round(C.num(p.price) * (1 - pct / 100)); p.saleEnds = $('#bkEnds').value || ''; });
      closeDrawer();
      changed({ rerender: true });
      toast(`تم تطبيق خصم ${pct}% على ${t.length} خدمات`, { label: 'تراجع', run: () => { state.draft = snapshot; changed({ rerender: true }); } });
    };
    $('#bkClear').onclick = () => {
      const snapshot = clone(state.draft);
      const t = d.products.filter((p) => $('#bkCat').value === 'all' || p.category === $('#bkCat').value);
      t.forEach((p) => { p.sale = null; p.saleEnds = ''; });
      closeDrawer();
      changed({ rerender: true });
      toast('تم إلغاء العروض، رجعت الأسعار الأساسية', { label: 'تراجع', run: () => { state.draft = snapshot; changed({ rerender: true }); } });
    };
  }

  /* ================= COUPONS ================= */
  function couponStatus(c) {
    const d = C.today();
    if (!c.active) return { key: 'off', label: 'موقوف', cls: 'tag--muted' };
    if (c.expires && d > c.expires) return { key: 'ended', label: 'منتهي', cls: 'tag--muted' };
    if (c.starts && d < c.starts) return { key: 'soon', label: `يبدأ ${fmtDate(c.starts)}`, cls: 'tag' };
    return { key: 'live', label: 'فعّال', cls: 'tag--ok' };
  }
  const couponUrl = (c) => `${location.origin}/?coupon=${encodeURIComponent(c.code)}`;

  function viewCoupons() {
    const list = state.draft.coupons;
    const cards = list.map((c, i) => {
      const st = couponStatus(c);
      const conds = [];
      conds.push(C.num(c.minOrder) ? `أقل طلب ${C.num(c.minOrder)} ريال` : 'بدون حد أدنى');
      if (c.expires) conds.push(`ينتهي ${fmtDate(c.expires)}`);
      conds.push(c.categories && c.categories.length ? 'يشمل: ' + c.categories.map(catName).join('، ') : 'يشمل كل الخدمات');
      return `<article class="ticket ${c.active ? '' : 'is-off'}" data-i="${i}">
        <div class="ticket__top">
          <span class="ticket__code">${esc(c.code)}</span>
          <span class="ticket__val">${c.type === 'fixed' ? `${C.num(c.value)} <small>ريال</small>` : `${C.num(c.value)}%`}</span>
        </div>
        <div class="ticket__body">
          <div class="row"><span class="tag ${st.cls}">${st.label}</span>${c.note ? `<span class="ticket__note">${esc(c.note)}</span>` : ''}</div>
          <div>${conds.map(esc).join(' · ')}</div>
        </div>
        <div class="ticket__foot">
          <label class="switch"><input type="checkbox" data-cf="active" ${c.active ? 'checked' : ''} aria-label="تفعيل الكوبون"><span class="switch__ui"></span><span class="switch__txt">${c.active ? 'مفعّل' : 'موقوف'}</span></label>
          <button class="iconbtn" type="button" data-ca="link" title="نسخ رابط الخصم" aria-label="نسخ رابط الخصم"><svg class="ico"><use href="#i-link"/></svg></button>
          <button class="iconbtn" type="button" data-ca="edit" title="تعديل" aria-label="تعديل"><svg class="ico"><use href="#i-edit"/></svg></button>
          <button class="iconbtn iconbtn--danger" type="button" data-ca="delete" title="حذف" aria-label="حذف"><svg class="ico"><use href="#i-trash"/></svg></button>
        </div>
      </article>`;
    }).join('');
    return `
      <div class="view-head">
        <div><h1>كوبونات الخصم</h1><p>العميلة تكتب الكود في سلة الطلب، أو تفتح رابط الخصم ويتطبّق تلقائياً.</p></div>
        <div class="view-head__btns"><button class="btn btn--primary" type="button" data-action="new-coupon"><svg class="ico"><use href="#i-plus"/></svg>كوبون جديد</button></div>
      </div>
      ${list.length ? `<div class="coupons">${cards}</div>` : `<div class="card empty"><svg class="ico"><use href="#i-ticket"/></svg><h3>ما فيه كوبونات للحين</h3><p>أنشئي كود خصم وشاركيه مع عميلاتكِ في تيك توك أو واتساب.</p><button class="btn btn--primary" type="button" data-action="new-coupon"><svg class="ico"><use href="#i-plus"/></svg>إنشاء أول كوبون</button></div>`}`;
  }

  function randomCode() {
    const words = ['FE', 'GLOW', 'SPA', 'BEAUTY', 'RELAX'];
    return words[Math.floor(Math.random() * words.length)] + (Math.floor(Math.random() * 80) + 10);
  }

  function openCoupon(i) {
    const isNew = i === undefined;
    const c = isNew ? { code: randomCode(), type: 'percent', value: 10, minOrder: 0, starts: '', expires: '', categories: [], active: true, note: '' } : state.draft.coupons[i];
    const work = clone(c);
    const d = state.draft;
    const body = `
      <div class="ticket" style="box-shadow:none"><div class="ticket__top"><span class="ticket__code" id="cpCode"></span><span class="ticket__val" id="cpVal"></span></div><div class="ticket__body" id="cpSum"></div></div>
      <label class="fld"><span class="fld__label">الكود <small>حروف إنجليزية وأرقام</small></span>
        <span class="with-clear"><input data-cf="code" value="${esc(work.code)}" dir="ltr" style="text-transform:uppercase;letter-spacing:.08em;font-weight:600" maxlength="30" autocapitalize="characters" spellcheck="false"><button class="btn btn--soft btn--sm" type="button" id="cpGen">توليد</button></span>
        <span class="fld__hint" id="cpCodeHint"></span></label>
      <div class="fld"><span class="fld__label">نوع الخصم</span>
        <div class="seg" id="cpType"><button type="button" data-t="percent" aria-pressed="${work.type !== 'fixed'}">نسبة %</button><button type="button" data-t="fixed" aria-pressed="${work.type === 'fixed'}">مبلغ ثابت</button></div></div>
      <div class="fld-row">
        <label class="fld"><span class="fld__label">قيمة الخصم</span><span class="suffix" id="cpSuffix" data-suffix="${work.type === 'fixed' ? 'ريال' : '%'}"><input type="text" dir="ltr" inputmode="decimal" min="1" data-cf="value" value="${C.num(work.value)}"></span></label>
        <label class="fld"><span class="fld__label">أقل قيمة للطلب <small>اختياري</small></span><span class="suffix" data-suffix="ريال"><input type="text" dir="ltr" inputmode="decimal" min="0" data-cf="minOrder" value="${C.num(work.minOrder) || ''}" placeholder="بدون"></span></label>
      </div>
      <div class="fld-row">
        <label class="fld"><span class="fld__label">يبدأ من <small>اختياري</small></span><input type="date" data-cf="starts" value="${esc(work.starts)}"></label>
        <label class="fld"><span class="fld__label">ينتهي في <small>اختياري</small></span><input type="date" data-cf="expires" value="${esc(work.expires)}"></label>
      </div>
      <div class="fld"><span class="fld__label">يشمل</span>
        <div class="chips" id="cpCats"><button class="chip" type="button" data-cc="" aria-pressed="${!work.categories.length}">كل الخدمات</button>${d.categories.map((x) => `<button class="chip" type="button" data-cc="${esc(x.id)}" aria-pressed="${work.categories.includes(x.id)}">${esc(x.name)}</button>`).join('')}</div></div>
      <label class="fld"><span class="fld__label">ملاحظة لكِ <small>ما تظهر للعميلات</small></span><input data-cf="note" value="${esc(work.note)}" placeholder="مثال: حملة تيك توك ديسمبر"></label>
      <label class="switch"><input type="checkbox" data-cf="active" ${work.active ? 'checked' : ''}><span class="switch__ui"></span><span class="switch__txt">الكوبون مفعّل</span></label>`;
    const foot = `${isNew ? '' : '<button class="iconbtn iconbtn--danger" type="button" id="cpDel" aria-label="حذف"><svg class="ico"><use href="#i-trash"/></svg></button>'}<span class="spacer"></span><button class="btn btn--ghost" type="button" data-close>إلغاء</button><button class="btn btn--primary" type="button" id="cpSave">${isNew ? 'إنشاء الكوبون' : 'حفظ'}</button>`;
    openDrawer(isNew ? 'كوبون جديد' : 'تعديل الكوبون', body, foot);
    const box = $('#drawerBody');

    const validate = () => {
      const dup = state.draft.coupons.some((x, j) => j !== i && x.code.toUpperCase() === work.code);
      const codeBad = !/^[A-Z0-9_-]{3,30}$/.test(work.code);
      const valBad = !(C.num(work.value) > 0) || (work.type === 'percent' && C.num(work.value) > 100);
      const dateBad = work.starts && work.expires && work.starts > work.expires;
      $('[data-cf="code"]', box).classList.toggle('is-invalid', dup || codeBad);
      $('[data-cf="value"]', box).classList.toggle('is-invalid', valBad);
      $('[data-cf="expires"]', box).classList.toggle('is-invalid', !!dateBad);
      const hint = $('#cpCodeHint');
      hint.classList.toggle('is-warn', dup || codeBad);
      hint.textContent = dup ? 'هذا الكود مستخدم في كوبون ثاني.' : codeBad ? 'من 3 إلى 30 حرف إنجليزي أو رقم، بدون مسافات.' : `رابط الخصم: ${couponUrl(work)}`;
      return !(dup || codeBad || valBad || dateBad);
    };
    const refresh = () => {
      $('#cpCode').textContent = work.code || 'CODE';
      $('#cpVal').innerHTML = work.type === 'fixed' ? `${C.num(work.value)} <small>ريال</small>` : `${C.num(work.value)}%`;
      const conds = [C.num(work.minOrder) ? `أقل طلب ${C.num(work.minOrder)} ريال` : 'بدون حد أدنى'];
      if (work.expires) conds.push(`ينتهي ${fmtDate(work.expires)}`);
      conds.push(work.categories.length ? 'يشمل: ' + work.categories.map(catName).join('، ') : 'يشمل كل الخدمات');
      const ex = 300;
      const disc = work.type === 'fixed' ? Math.min(ex, C.num(work.value)) : Math.round(ex * C.num(work.value) / 100);
      $('#cpSum').innerHTML = `<div>${conds.map(esc).join(' · ')}</div><div>مثال: طلب بـ ${ex} ريال يصير <b style="color:var(--ink)">${ex - disc} ريال</b></div>`;
      validate();
    };
    refresh();

    box.addEventListener('input', (e) => {
      const f = e.target.dataset.cf;
      if (!f || e.target.type === 'checkbox') return;
      if (f === 'code') { work.code = e.target.value.toUpperCase().replace(/\s+/g, ''); }
      else if (f === 'value' || f === 'minOrder') work[f] = C.num(e.target.value);
      else work[f] = e.target.value;
      refresh();
    });
    box.addEventListener('change', (e) => { if (e.target.dataset.cf === 'active') work.active = e.target.checked; });
    $('#cpGen').onclick = () => { work.code = randomCode(); $('[data-cf="code"]', box).value = work.code; refresh(); };
    $('#cpType').onclick = (e) => {
      const b = e.target.closest('[data-t]'); if (!b) return;
      work.type = b.dataset.t;
      $$('[data-t]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      $('#cpSuffix').dataset.suffix = work.type === 'fixed' ? 'ريال' : '%';
      refresh();
    };
    $('#cpCats').onclick = (e) => {
      const b = e.target.closest('[data-cc]'); if (!b) return;
      const id = b.dataset.cc;
      if (!id) work.categories = [];
      else work.categories = work.categories.includes(id) ? work.categories.filter((x) => x !== id) : [...work.categories, id];
      $$('[data-cc]', box).forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.cc ? work.categories.includes(x.dataset.cc) : !work.categories.length)));
      refresh();
    };
    $('#cpSave').onclick = () => {
      if (!validate()) { toast('راجعي الحقول المحددة بالأحمر'); return; }
      if (isNew) state.draft.coupons.unshift(work); else state.draft.coupons[i] = work;
      closeDrawer();
      changed({ rerender: true });
      toast(isNew ? `تم إنشاء الكوبون ${work.code} — اضغطي «نشر» لتفعيله على الموقع` : 'تم تحديث الكوبون');
    };
    if (!isNew) $('#cpDel').onclick = () => deleteCoupon(i);
  }

  function deleteCoupon(i) {
    const snapshot = clone(state.draft);
    const code = state.draft.coupons[i].code;
    state.draft.coupons.splice(i, 1);
    closeDrawer();
    changed({ rerender: true });
    toast(`تم حذف الكوبون ${code}`, { label: 'تراجع', run: () => { state.draft = snapshot; changed({ rerender: true }); } });
  }

  document.addEventListener('click', (e) => {
    const t = e.target.closest('.ticket[data-i]');
    if (!t) return;
    const i = Number(t.dataset.i);
    const c = state.draft.coupons[i];
    const a = e.target.closest('[data-ca]');
    if (!a) return;
    if (a.dataset.ca === 'edit') openCoupon(i);
    if (a.dataset.ca === 'delete') deleteCoupon(i);
    if (a.dataset.ca === 'link') {
      const url = couponUrl(c);
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(
        () => toast('تم نسخ رابط الخصم ✓ شاركيه مع العميلات'),
        () => prompt('انسخي الرابط:', url)
      );
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target.closest('.ticket[data-i]');
    if (!t || e.target.dataset.cf !== 'active') return;
    const c = state.draft.coupons[Number(t.dataset.i)];
    c.active = e.target.checked;
    changed({ rerender: true });
    toast(c.active ? `تم تفعيل ${c.code}` : `تم إيقاف ${c.code}`);
  });

  /* ================= STOREFRONT ================= */
  function viewStorefront() {
    const d = state.draft, s = d.settings;
    const hero = P(s.heroProduct);
    return `
      <div class="view-head"><div><h1>واجهة الموقع</h1><p>العروض اللي تظهر أول ما تفتح العميلة الموقع.</p></div></div>

      <div class="card">
        <div class="card__head"><div><h2>الشريط العلوي</h2><p>الجمل اللي تتحرك أعلى الموقع.</p></div></div>
        <div class="card__body">
          <div class="lines" id="annLines">${s.announcements.map((a, i) => `<div class="line"><input class="input" data-ann="${i}" value="${esc(a)}" maxlength="120"><button class="iconbtn iconbtn--danger" type="button" data-ann-del="${i}" aria-label="حذف"><svg class="ico"><use href="#i-trash"/></svg></button></div>`).join('')}</div>
          <div><button class="btn btn--ghost btn--sm" type="button" data-action="ann-add"><svg class="ico"><use href="#i-plus"/></svg>إضافة جملة</button></div>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><div><h2>بطاقة العرض في أعلى الصفحة</h2><p>البطاقة الصغيرة اللي تطفو فوق صورة الصفحة الرئيسية.</p></div></div>
        <div class="card__body">
          <label class="fld"><span class="fld__label">الخدمة المعروضة</span>
            <select data-set="heroProduct"><option value="">بدون بطاقة</option>${d.categories.map((c) => `<optgroup label="${esc(c.name)}">${d.products.filter((p) => p.category === c.id && p.active).map((p) => `<option value="${esc(p.id)}" ${p.id === s.heroProduct ? 'selected' : ''}>${esc(p.name)}${p.meta ? ` (${esc(p.meta)})` : ''} — ${C.priceOf(p)} ريال</option>`).join('')}</optgroup>`).join('')}</select>
            <span class="fld__hint">${hero ? (C.onSale(hero) ? `تظهر بسعر العرض ${C.num(hero.sale)} ريال بدل ${C.num(hero.price)}.` : 'هذه الخدمة بدون عرض حالياً، فتظهر بعنوان «الأكثر طلباً».') : ''}</span></label>
        </div>
      </div>

      <div class="card">
        <div class="card__head"><div><h2>البطاقات المميزة</h2><p>قسم «الأكثر طلباً» تحت الصفحة الرئيسية. أسعارها تتحدث تلقائياً من قائمة الخدمات.</p></div>
          <button class="btn btn--ghost btn--sm" type="button" data-action="new-featured"><svg class="ico"><use href="#i-plus"/></svg>بطاقة</button></div>
        <div class="card__body"><div class="fcards">${d.featured.map((f, i) => {
          const list = f.products.map(P).filter((p) => p && p.active);
          const min = list.length ? Math.min(...list.map((p) => C.priceOf(p))) : null;
          return `<div class="fc"><img src="${img(f.image)}" alt=""><div><h3>${esc(f.title)}</h3><p>${list.length ? `${list.length > 1 ? 'يبدأ من ' : ''}${min} ريال · ${list.length} ${list.length === 1 ? 'خدمة' : 'خدمات'}` : '<span style="color:var(--warn)">ما فيها خدمات ظاهرة، فلن تظهر</span>'}</p></div>
            <div class="fc__btns"><button class="iconbtn" type="button" data-fe="up" data-i="${i}" aria-label="لأعلى"><svg class="ico"><use href="#i-up"/></svg></button><button class="iconbtn" type="button" data-fe="edit" data-i="${i}" aria-label="تعديل"><svg class="ico"><use href="#i-edit"/></svg></button></div></div>`;
        }).join('') || '<p class="fld__hint">ما فيه بطاقات، القسم مخفي من الموقع.</p>'}</div></div>
      </div>`;
  }

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.ann !== undefined) { state.draft.settings.announcements[Number(t.dataset.ann)] = t.value; changed(); }
  });
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.set) {
      const k = t.dataset.set;
      state.draft.settings[k] = k === 'minOrder' ? C.num(t.value) : t.value;
      changed({ rerender: k === 'heroProduct' });
    }
  });
  document.addEventListener('click', (e) => {
    const del = e.target.closest('[data-ann-del]');
    if (del) { state.draft.settings.announcements.splice(Number(del.dataset.annDel), 1); changed({ rerender: true }); }
    const fe = e.target.closest('[data-fe]');
    if (fe) {
      const i = Number(fe.dataset.i);
      if (fe.dataset.fe === 'edit') openFeatured(i);
      if (fe.dataset.fe === 'up' && i > 0) { const f = state.draft.featured; [f[i - 1], f[i]] = [f[i], f[i - 1]]; changed({ rerender: true }); }
    }
  });

  function openFeatured(i) {
    const isNew = i === undefined;
    const f = isNew ? { id: uid('f'), title: '', subtitle: '', desc: '', badge: '', image: 'hero-mat', products: [], note: '' } : clone(state.draft.featured[i]);
    const d = state.draft;
    const body = `
      <label class="fld"><span class="fld__label">العنوان</span><input data-ff="title" value="${esc(f.title)}" placeholder="مثال: باقات الاستشوار المنزلي"></label>
      <div class="fld-row">
        <label class="fld"><span class="fld__label">عنوان فرعي <small>اختياري</small></span><input data-ff="subtitle" value="${esc(f.subtitle)}" placeholder="مثال: ستريت أو ويفي"></label>
        <label class="fld"><span class="fld__label">شارة على الصورة <small>اختياري</small></span><input data-ff="badge" value="${esc(f.badge)}" placeholder="مثال: الأكثر طلباً"></label>
      </div>
      <label class="fld"><span class="fld__label">الوصف</span><textarea data-ff="desc" rows="3">${esc(f.desc)}</textarea></label>
      <div class="fld"><span class="fld__label">الخدمات في البطاقة <small>السعر يُحسب من أرخص خدمة</small></span>
        <div class="picklist">${d.categories.map((c) => `<div class="picklist__cat">${esc(c.name)}</div>${d.products.filter((p) => p.category === c.id).map((p) => `<label><input type="checkbox" data-fp="${esc(p.id)}" ${f.products.includes(p.id) ? 'checked' : ''}>${esc(p.name)}${p.meta ? ` <small>(${esc(p.meta)})</small>` : ''}<span class="pl-price">${C.priceOf(p)} ريال</span></label>`).join('')}`).join('')}</div>
        <span class="fld__hint">خدمة وحدة: يظهر زر «أضيفيها لباقتكِ». أكثر من خدمة: يظهر «يبدأ من» وزر يفتح القسم.</span></div>
      <div class="fld"><span class="fld__label">الصورة</span><div class="imgpick">${IMAGES.map((n) => `<button type="button" data-img="${n}" aria-pressed="${n === f.image}"><img src="${img(n)}" alt="" loading="lazy"></button>`).join('')}</div></div>
      <label class="fld"><span class="fld__label">ملاحظة أسفل البطاقة <small>اختياري</small></span><input data-ff="note" value="${esc(f.note)}"></label>`;
    const foot = `${isNew ? '' : '<button class="iconbtn iconbtn--danger" type="button" id="feDel" aria-label="حذف البطاقة"><svg class="ico"><use href="#i-trash"/></svg></button>'}<span class="spacer"></span><button class="btn btn--ghost" type="button" data-close>إلغاء</button><button class="btn btn--primary" type="button" id="feSave">${isNew ? 'إضافة' : 'حفظ'}</button>`;
    openDrawer(isNew ? 'بطاقة مميزة جديدة' : 'تعديل البطاقة', body, foot);
    const box = $('#drawerBody');
    box.addEventListener('input', (e) => { if (e.target.dataset.ff) f[e.target.dataset.ff] = e.target.value; });
    box.addEventListener('change', (e) => { if (e.target.dataset.fp) f.products = $$('[data-fp]:checked', box).map((x) => x.dataset.fp); });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-img]'); if (!b) return;
      f.image = b.dataset.img;
      $$('[data-img]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
    $('#feSave').onclick = () => {
      if (!f.title.trim()) { $('[data-ff="title"]', box).classList.add('is-invalid'); toast('اكتبي عنوان للبطاقة'); return; }
      if (!f.products.length) { toast('اختاري خدمة وحدة على الأقل'); return; }
      if (isNew) state.draft.featured.push(f); else state.draft.featured[i] = f;
      closeDrawer(); changed({ rerender: true });
    };
    if (!isNew) $('#feDel').onclick = () => {
      const snapshot = clone(state.draft);
      state.draft.featured.splice(i, 1);
      closeDrawer(); changed({ rerender: true });
      toast('تم حذف البطاقة', { label: 'تراجع', run: () => { state.draft = snapshot; changed({ rerender: true }); } });
    };
  }

  /* ================= BLOG ================= */
  const articleUrl = (a) => `${location.origin}/blog/${a.slug}`;

  function viewBlog() {
    const list = state.draft.articles.slice().sort((x, y) => String(y.date).localeCompare(String(x.date)));
    const rows = list.map((a) => {
      const i = state.draft.articles.indexOf(a);
      const live = state.original.articles.some((o) => o.id === a.id && o.published);
      return `<div class="crow arow" data-ai="${i}">
        <img src="${esc(FB.imgSrc(a.image, 560) || img())}" alt="">
        <div><h3>${esc(a.title || 'بدون عنوان')}</h3>
          <p>${a.published ? '<span class="tag tag--ok">منشور</span>' : '<span class="tag tag--muted">مسودة</span>'} ${a.category ? esc(a.category) + ' · ' : ''}${a.date ? fmtDate(a.date) + ' · ' : ''}${FB.readMinutes(a.body)} د قراءة · ${a.faqs.length} أسئلة</p></div>
        <div class="crow__btns">
          ${live ? `<a class="iconbtn" href="/blog/${esc(a.slug)}" target="_blank" rel="noopener" title="فتح في الموقع" aria-label="فتح في الموقع"><svg class="ico"><use href="#i-ext"/></svg></a>` : ''}
          <button class="iconbtn" type="button" data-aa="edit" title="تعديل" aria-label="تعديل"><svg class="ico"><use href="#i-edit"/></svg></button>
        </div>
      </div>`;
    }).join('');
    return `
      <div class="view-head">
        <div><h1>المدونة</h1><p>مقالات تظهر على <a href="/blog" target="_blank" rel="noopener" style="text-decoration:underline">${esc(location.host)}/blog</a> وتجيب زيارات من قوقل.</p></div>
        <div class="view-head__btns"><button class="btn btn--primary" type="button" data-action="new-article"><svg class="ico"><use href="#i-plus"/></svg>مقال جديد</button></div>
      </div>
      ${list.length ? `<div class="card"><div class="card__body" style="gap:0;padding-block:6px">${rows}</div></div>`
        : `<div class="card empty"><svg class="ico"><use href="#i-doc"/></svg><h3>ما فيه مقالات للحين</h3><p>اكتبي أول مقال، ويظهر في المدونة بعد النشر.</p><button class="btn btn--primary" type="button" data-action="new-article"><svg class="ico"><use href="#i-plus"/></svg>مقال جديد</button></div>`}`;
  }

  document.addEventListener('click', (e) => {
    const row = e.target.closest('.arow[data-ai]');
    if (!row || e.target.closest('a')) return;
    openArticle(Number(row.dataset.ai));
  });

  function openArticle(i) {
    const isNew = i === undefined;
    const a = isNew
      ? { id: uid('a'), slug: '', title: '', category: '', description: '', image: 'hero-mat', imageAlt: '', date: C.today(), updated: '', published: false,
        hashtags: '', body: 'مقدمة المقال هنا.\n\n## أول عنوان رئيسي\n\nفقرة…\n\n- نقطة أولى\n- نقطة ثانية\n\n{{faq}}\n', faqTitle: 'الأسئلة الشائعة', faqs: [] }
      : clone(state.draft.articles[i]);
    const origSlug = isNew ? '' : a.slug;

    const faqRow = (f, j) => `<div class="faqrow" data-fq="${j}">
        <div class="faqrow__head"><b>سؤال ${j + 1}</b><span class="spacer"></span>
          <button class="iconbtn" type="button" data-fqa="up" aria-label="لأعلى"><svg class="ico"><use href="#i-up"/></svg></button>
          <button class="iconbtn iconbtn--danger" type="button" data-fqa="del" aria-label="حذف السؤال"><svg class="ico"><use href="#i-trash"/></svg></button></div>
        <input data-fqf="q" value="${esc(f.q)}" placeholder="السؤال">
        <textarea data-fqf="a" rows="3" placeholder="الإجابة">${esc(f.a)}</textarea>
      </div>`;

    const body = `
      <label class="fld"><span class="fld__label">عنوان المقال <small>يظهر كعنوان رئيسي وفي نتائج قوقل</small></span><input data-af="title" value="${esc(a.title)}" maxlength="160" placeholder="مثال: طريقة تجهيز الشعر قبل الاستشوار"></label>
      <label class="fld"><span class="fld__label">رابط المقال <small>حروف إنجليزية صغيرة وشرطات</small></span>
        <input data-af="slug" value="${esc(a.slug)}" dir="ltr" maxlength="100" placeholder="hair-prep-before-blow-dry" spellcheck="false" autocapitalize="off">
        <span class="fld__hint" id="arSlugHint"></span></label>
      <div class="fld-row">
        <label class="fld"><span class="fld__label">التصنيف <small>اختياري</small></span><input data-af="category" value="${esc(a.category)}" maxlength="60" placeholder="العناية بالشعر"></label>
        <label class="fld"><span class="fld__label">تاريخ النشر</span><input type="date" data-af="date" value="${esc(a.date)}"></label>
      </div>
      <label class="fld"><span class="fld__label">وصف الميتا <small id="arDescCount"></small></span><textarea data-af="description" rows="3" maxlength="320" placeholder="جملة أو جملتين تظهر تحت العنوان في قوقل وفي بطاقة المقال">${esc(a.description)}</textarea></label>

      <div class="fld"><span class="fld__label">صورة الغلاف</span><div class="imgpick" id="arCover">${FB.IMAGES.map((n) => `<button type="button" data-img="${n}" aria-pressed="${n === a.image}"><img src="${img(n)}" alt="" loading="lazy"></button>`).join('')}</div></div>
      <label class="fld"><span class="fld__label">وصف صورة الغلاف <small>لقوقل وقارئات الشاشة</small></span><input data-af="imageAlt" value="${esc(a.imageAlt)}" maxlength="200"></label>

      <div class="fld">
        <div class="fld__label"><span>نص المقال</span>
          <div class="seg seg--sm" id="arMode"><button type="button" data-m="write" aria-pressed="true">كتابة</button><button type="button" data-m="preview" aria-pressed="false">معاينة</button></div></div>
        <div id="arWrite">
          <div class="mdbar" id="arBar">
            <button type="button" data-md="h2" title="عنوان رئيسي">عنوان</button>
            <button type="button" data-md="h3" title="عنوان فرعي">عنوان فرعي</button>
            <button type="button" data-md="li" title="نقطة في قائمة">• نقطة</button>
            <button type="button" data-md="b" title="نص عريض"><b>عريض</b></button>
            <button type="button" data-md="link" title="رابط">رابط</button>
            <button type="button" data-md="img" title="صورة">صورة</button>
            <button type="button" data-md="faq" title="مكان الأسئلة الشائعة">مكان الأسئلة</button>
          </div>
          <div class="imgpick mdimgs" id="arImgs" hidden>${FB.IMAGES.map((n) => `<button type="button" data-ins="${n}"><img src="${img(n)}" alt="" loading="lazy"></button>`).join('')}</div>
          <textarea class="mdtext" data-af="body" id="arBody" dir="rtl" spellcheck="false">${esc(a.body)}</textarea>
          <details class="mdhelp"><summary>طريقة الكتابة</summary>
            <ul>
              <li>اتركي سطر فاضي بين كل فقرة والثانية.</li>
              <li><code>## </code> في بداية السطر = عنوان رئيسي، و <code>### </code> = عنوان فرعي.</li>
              <li><code>- </code> في بداية السطر = نقطة في قائمة.</li>
              <li><code>**نص**</code> = نص عريض. <code>[نص](https://…)</code> = رابط. لروابط أقسام الموقع: <code>/#menu</code> الأسعار، <code>/#featured</code> الأكثر طلباً، <code>/#why</code> لماذا نحن، <code>/#faq</code> الأسئلة.</li>
              <li><code>{{faq}}</code> = مكان قسم الأسئلة الشائعة (لو ما حطيتيه، يظهر في آخر المقال).</li>
            </ul></details>
        </div>
        <div class="prose-preview" id="arPreview" hidden></div>
      </div>

      <div class="fld"><span class="fld__label">الأسئلة الشائعة <small>تظهر في المقال وتنضاف لقوقل كـ FAQ</small></span>
        <input data-af="faqTitle" value="${esc(a.faqTitle)}" placeholder="عنوان القسم">
        <div class="faqs" id="arFaqs">${a.faqs.map(faqRow).join('')}</div>
        <div><button class="btn btn--ghost btn--sm" type="button" id="arFaqAdd"><svg class="ico"><use href="#i-plus"/></svg>إضافة سؤال</button></div></div>

      <label class="fld"><span class="fld__label">الهاشتاجات <small>اختياري، تظهر أسفل المقال</small></span><input data-af="hashtags" value="${esc(a.hashtags)}" placeholder="#صالون_منزلي_الرياض #بدكير_منزلي"></label>
      <label class="switch"><input type="checkbox" data-af="published" ${a.published ? 'checked' : ''}><span class="switch__ui"></span><span class="switch__txt">منشور في المدونة <small style="color:var(--muted)">(أطفيه لحفظه كمسودة)</small></span></label>`;
    const foot = `${isNew ? '' : '<button class="iconbtn iconbtn--danger" type="button" id="arDel" aria-label="حذف المقال"><svg class="ico"><use href="#i-trash"/></svg></button>'}<span class="spacer"></span><button class="btn btn--ghost" type="button" data-close>إلغاء</button><button class="btn btn--primary" type="button" id="arSave">${isNew ? 'إضافة المقال' : 'حفظ'}</button>`;
    openDrawer(isNew ? 'مقال جديد' : 'تعديل المقال', body, foot, null, true);
    const box = $('#drawerBody');
    const ta = $('#arBody');
    const startJson = JSON.stringify(a);
    drawerGuard = () => { syncFaqs(); return JSON.stringify(a) !== startJson; };

    const validate = () => {
      const dup = state.draft.articles.some((x, j) => j !== i && x.slug === a.slug);
      const bad = !FB.slugOk(a.slug);
      const h = $('#arSlugHint');
      h.classList.toggle('is-warn', dup || bad);
      h.textContent = dup ? 'هذا الرابط مستخدم في مقال ثاني.' : bad ? 'استخدمي حروف إنجليزية صغيرة وأرقام وشرطة (-) بين الكلمات.' : articleUrl(a) + (origSlug && origSlug !== a.slug ? ' — تنبيه: تغيير الرابط يكسر الروابط القديمة للمقال.' : '');
      $('[data-af="slug"]', box).classList.toggle('is-invalid', dup || bad);
      const n = a.description.length;
      const dc = $('#arDescCount');
      dc.textContent = `${n} حرف${n > 160 ? ' — يُفضّل أقل من 160' : ''}`;
      dc.style.color = n > 160 ? 'var(--warn)' : '';
      return !(dup || bad);
    };
    validate();

    const syncFaqs = () => {
      a.faqs = $$('.faqrow', box).map((r) => ({ q: $('[data-fqf="q"]', r).value, a: $('[data-fqf="a"]', r).value }));
    };
    const drawFaqs = () => { $('#arFaqs').innerHTML = a.faqs.map(faqRow).join(''); };

    box.addEventListener('input', (e) => {
      const t = e.target;
      if (t.dataset.fqf) { syncFaqs(); return; }
      const f = t.dataset.af;
      if (!f || t.type === 'checkbox') return;
      a[f] = f === 'slug' ? t.value.toLowerCase().replace(/\s+/g, '-') : t.value;
      if (f === 'slug' && t.value !== a.slug) t.value = a.slug;
      validate();
    });
    box.addEventListener('change', (e) => { if (e.target.dataset.af === 'published') a.published = e.target.checked; });

    box.addEventListener('click', (e) => {
      const cov = e.target.closest('#arCover [data-img]');
      if (cov) { a.image = cov.dataset.img; $$('#arCover [data-img]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === cov))); return; }

      const m = e.target.closest('#arMode [data-m]');
      if (m) {
        const prev = m.dataset.m === 'preview';
        $$('#arMode [data-m]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === m)));
        $('#arWrite').hidden = prev; $('#arPreview').hidden = !prev;
        if (prev) {
          syncFaqs();
          $('#arPreview').innerHTML = `<h1>${esc(a.title)}</h1>${FB.render(a.body, a.faqs, a.faqTitle).html}`;
          $$('#arPreview a').forEach((x) => { x.target = '_blank'; x.rel = 'noopener'; });
        }
        return;
      }

      const ins = e.target.closest('[data-ins]');
      if (ins) { insertBlock(`![${a.imageAlt || 'وصف الصورة'}](${ins.dataset.ins})`); $('#arImgs').hidden = true; return; }

      const md = e.target.closest('[data-md]');
      if (md) {
        const k = md.dataset.md;
        if (k === 'h2') prefixLine('## ');
        if (k === 'h3') prefixLine('### ');
        if (k === 'li') prefixLine('- ');
        if (k === 'b') wrap('**', '**', 'نص عريض');
        if (k === 'link') {
          const s0 = ta.selectionStart, sel = ta.value.slice(s0, ta.selectionEnd) || 'نص الرابط';
          replaceSel(`[${sel}](https://)`);
          const u = s0 + sel.length + 3; ta.setSelectionRange(u, u + 8);
        }
        if (k === 'img') { $('#arImgs').hidden = !$('#arImgs').hidden; return; }
        if (k === 'faq') {
          if (ta.value.includes('{{faq}}')) { toast('مكان الأسئلة موجود في المقال'); return; }
          insertBlock('{{faq}}');
        }
        return;
      }

      const fqa = e.target.closest('[data-fqa]');
      if (fqa) {
        syncFaqs();
        const j = Number(fqa.closest('[data-fq]').dataset.fq);
        if (fqa.dataset.fqa === 'del') a.faqs.splice(j, 1);
        if (fqa.dataset.fqa === 'up' && j > 0) [a.faqs[j - 1], a.faqs[j]] = [a.faqs[j], a.faqs[j - 1]];
        drawFaqs();
      }
    });
    $('#arFaqAdd').onclick = () => {
      syncFaqs(); a.faqs.push({ q: '', a: '' }); drawFaqs();
      const rows = $$('.faqrow', box); $('[data-fqf="q"]', rows[rows.length - 1]).focus();
    };

    // textarea helpers — keep the browser's undo history where possible
    function replaceSel(text) {
      ta.focus();
      if (!document.execCommand || !document.execCommand('insertText', false, text)) ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, 'end');
      a.body = ta.value;
    }
    function wrap(before, after, ph) {
      const s0 = ta.selectionStart, sel = ta.value.slice(s0, ta.selectionEnd) || ph;
      replaceSel(before + sel + after);
      ta.setSelectionRange(s0 + before.length, s0 + before.length + sel.length);
    }
    function prefixLine(prefix) {
      const v = ta.value, st = v.lastIndexOf('\n', ta.selectionStart - 1) + 1;
      let en = v.indexOf('\n', ta.selectionEnd); if (en === -1) en = v.length;
      const lines = v.slice(st, en).split('\n').map((l) => l.replace(/^(#{2,3}\s+|[-•]\s+)/, '')).map((l) => (l.trim() ? prefix + l : l));
      ta.setSelectionRange(st, en);
      replaceSel(lines.join('\n'));
    }
    function insertBlock(text) {
      const v = ta.value, pos = ta.selectionEnd;
      const before = pos && v[pos - 1] !== '\n' ? '\n\n' : (pos > 1 && v[pos - 2] !== '\n' ? '\n' : '');
      ta.setSelectionRange(pos, pos);
      replaceSel(before + text + '\n\n');
    }

    $('#arSave').onclick = () => {
      syncFaqs();
      if (!a.title.trim()) { $('[data-af="title"]', box).classList.add('is-invalid'); toast('اكتبي عنوان للمقال'); return; }
      if (!validate()) { toast('صحّحي رابط المقال'); return; }
      a.faqs = a.faqs.filter((f) => f.q.trim() && f.a.trim());
      if (!isNew && JSON.stringify(a) !== JSON.stringify(state.draft.articles[i])) a.updated = C.today();
      if (isNew) state.draft.articles.unshift(a); else state.draft.articles[i] = a;
      closeDrawer();
      changed({ rerender: true });
      toast(isNew ? 'تمت إضافة المقال — اضغطي «نشر» ليظهر في الموقع' : 'تم حفظ المقال — اضغطي «نشر» لتحديث الموقع');
    };
    if (!isNew) $('#arDel').onclick = () => {
      if (!confirm(`تحذفين مقال «${a.title}»؟`)) return;
      const snapshot = clone(state.draft);
      state.draft.articles.splice(i, 1);
      closeDrawer(); changed({ rerender: true });
      toast('تم حذف المقال', { label: 'تراجع', run: () => { state.draft = snapshot; changed({ rerender: true }); } });
    };
  }

  /* ================= SETTINGS ================= */
  function viewSettings() {
    const d = state.draft, s = d.settings;
    return `
      <div class="view-head"><div><h1>الإعدادات</h1><p>معلومات عامة تظهر في كل الموقع.</p></div></div>
      <div class="card">
        <div class="card__head"><h2>عام</h2></div>
        <div class="card__body">
          <div class="fld-row">
            <label class="fld"><span class="fld__label">رقم واتساب للطلبات</span><input data-set="whatsapp" value="${esc(s.whatsapp)}" dir="ltr" inputmode="tel" placeholder="9665XXXXXXXX"><span class="fld__hint">بالصيغة الدولية بدون + أو أصفار، مثل 966533790234</span></label>
            <label class="fld"><span class="fld__label">أقل قيمة للطلب</span><span class="suffix" data-suffix="ريال"><input type="text" dir="ltr" inputmode="decimal" data-set="minOrder" value="${C.num(s.minOrder)}"></span><span class="fld__hint">يتحدث تلقائياً في السلة والأسئلة الشائعة. حدّثي جملة الشريط العلوي يدوياً.</span></label>
          </div>
          <label class="fld"><span class="fld__label">نص شارة العرض</span><input data-set="saleLabel" value="${esc(s.saleLabel)}" placeholder="عرض لفترة محدودة"><span class="fld__hint">يظهر بجانب كل خدمة عليها سعر عرض.</span></label>
        </div>
      </div>
      <div class="card">
        <div class="card__head"><div><h2>أقسام الخدمات</h2><p>التبويبات في قائمة الأسعار.</p></div><button class="btn btn--ghost btn--sm" type="button" data-action="new-category"><svg class="ico"><use href="#i-plus"/></svg>قسم</button></div>
        <div class="card__body" style="gap:0;padding-block:6px">${d.categories.map((c, i) => `<div class="crow">
            <img src="${img(c.image)}" alt="">
            <div><h3>${esc(c.name)} ${c.visible === false ? '<span class="tag tag--muted">مخفي</span>' : ''}</h3><p>${d.products.filter((p) => p.category === c.id).length} خدمات · ${esc(c.caption)}</p></div>
            <div class="crow__btns"><button class="iconbtn" type="button" data-ce="up" data-i="${i}" aria-label="لأعلى"><svg class="ico"><use href="#i-up"/></svg></button><button class="iconbtn" type="button" data-ce="edit" data-i="${i}" aria-label="تعديل"><svg class="ico"><use href="#i-edit"/></svg></button></div>
          </div>`).join('')}</div>
      </div>
      <div class="card">
        <div class="card__head"><h2>طريقة العمل</h2></div>
        <div class="card__body"><ol class="help">
          <li><b>عدّلي</b> الأسعار أو العروض أو الكوبونات. التعديلات تنحفظ في جهازكِ أول بأول.</li>
          <li><b>عايني</b> شكلها بزر «معاينة» قبل ما تنشرين.</li>
          <li><b>اضغطي «نشر على الموقع»</b>، وتظهر التحديثات للعميلات خلال دقيقة تقريباً.</li>
        </ol></div>
      </div>`;
  }

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.set && t.tagName === 'INPUT') {
      const k = t.dataset.set;
      state.draft.settings[k] = k === 'minOrder' ? C.num(t.value) : t.value;
      changed();
    }
  });
  document.addEventListener('click', (e) => {
    const ce = e.target.closest('[data-ce]');
    if (!ce) return;
    const i = Number(ce.dataset.i);
    if (ce.dataset.ce === 'edit') openCategory(i);
    if (ce.dataset.ce === 'up' && i > 0) { const c = state.draft.categories; [c[i - 1], c[i]] = [c[i], c[i - 1]]; changed({ rerender: true }); }
  });

  function openCategory(i) {
    const isNew = i === undefined;
    const c = isNew ? { id: uid('c'), name: '', caption: '', image: 'hero-mat', visible: true } : clone(state.draft.categories[i]);
    const count = state.draft.products.filter((p) => p.category === c.id).length;
    const body = `
      <label class="fld"><span class="fld__label">اسم القسم</span><input data-kf="name" value="${esc(c.name)}" placeholder="مثال: العناية بالبشرة"></label>
      <label class="fld"><span class="fld__label">جملة تحت الصورة <small>اختياري</small></span><input data-kf="caption" value="${esc(c.caption)}"></label>
      <label class="switch"><input type="checkbox" data-kf="visible" ${c.visible !== false ? 'checked' : ''}><span class="switch__ui"></span><span class="switch__txt">القسم ظاهر في الموقع</span></label>
      <div class="fld"><span class="fld__label">الصورة</span><div class="imgpick">${IMAGES.map((n) => `<button type="button" data-img="${n}" aria-pressed="${n === c.image}"><img src="${img(n)}" alt="" loading="lazy"></button>`).join('')}</div></div>`;
    const foot = `${isNew ? '' : '<button class="iconbtn iconbtn--danger" type="button" id="kDel" aria-label="حذف القسم"><svg class="ico"><use href="#i-trash"/></svg></button>'}<span class="spacer"></span><button class="btn btn--ghost" type="button" data-close>إلغاء</button><button class="btn btn--primary" type="button" id="kSave">${isNew ? 'إضافة' : 'حفظ'}</button>`;
    openDrawer(isNew ? 'قسم جديد' : 'تعديل القسم', body, foot);
    const box = $('#drawerBody');
    box.addEventListener('input', (e) => { if (e.target.dataset.kf && e.target.type !== 'checkbox') c[e.target.dataset.kf] = e.target.value; });
    box.addEventListener('change', (e) => { if (e.target.dataset.kf === 'visible') c.visible = e.target.checked; });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-img]'); if (!b) return;
      c.image = b.dataset.img;
      $$('[data-img]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    });
    $('#kSave').onclick = () => {
      if (!c.name.trim()) { $('[data-kf="name"]', box).classList.add('is-invalid'); return; }
      if (isNew) state.draft.categories.push(c); else state.draft.categories[i] = c;
      closeDrawer(); changed({ rerender: true });
    };
    if (!isNew) $('#kDel').onclick = () => {
      if (count) { toast(`انقلي أو احذفي الخدمات الـ${count} أولاً، أو أخفي القسم بدل حذفه`); return; }
      state.draft.categories.splice(i, 1);
      closeDrawer(); changed({ rerender: true });
    };
  }

  /* ================= DELIVERY ZONES ================= */
  const feeMode = (z) => (z.fee === null ? 'ask' : C.num(z.fee) === 0 ? 'free' : 'fixed');
  function viewZones() {
    const zones = state.draft.zones;
    const total = zones.reduce((s, z) => s + z.areas.length, 0);
    return `
      <div class="view-head">
        <div><h1>مناطق التوصيل</h1><p>حدّدي رسوم كل منطقة وأحياءها. تظهر للعميلة في سلة الطلب وتنضاف للإجمالي، وتتحدث في الأسئلة الشائعة بعد «نشر».</p></div>
        <div class="view-head__btns"><button class="btn btn--primary" type="button" data-za="new"><svg class="ico"><use href="#i-plus"/></svg>منطقة جديدة</button></div>
      </div>
      <div class="toolbar"><label class="search"><svg class="ico"><use href="#i-search"/></svg><input type="search" placeholder="ابحثي عن حي…" data-role="zsearch" aria-label="بحث عن حي"></label><span class="fld__hint">${total} حي في ${zones.length} مناطق</span></div>
      ${zones.map((z, i) => `<div class="card zone" data-zi="${i}">
        <div class="card__head">
          <input class="zone__name" data-zf="name" value="${esc(z.name)}" aria-label="اسم المنطقة" placeholder="اسم المنطقة">
          <div class="crow__btns">
            <button class="iconbtn" type="button" data-za="up" aria-label="لأعلى" ${i ? '' : 'disabled'}><svg class="ico"><use href="#i-up"/></svg></button>
            <button class="iconbtn iconbtn--danger" type="button" data-za="del" aria-label="حذف المنطقة"><svg class="ico"><use href="#i-trash"/></svg></button>
          </div>
        </div>
        <div class="card__body">
          <div class="zone__fee">
            <div class="seg">${[['free', 'توصيل مجاني'], ['fixed', 'رسوم ثابتة'], ['ask', 'حسب الموقع']].map(([k, l]) => `<button type="button" data-zmode="${k}" aria-pressed="${feeMode(z) === k}">${l}</button>`).join('')}</div>
            ${feeMode(z) === 'fixed' ? `<span class="suffix" data-suffix="ريال"><input class="input" type="text" dir="ltr" inputmode="decimal" data-zf="fee" value="${C.num(z.fee)}" style="width:130px"></span>` : ''}
            <span class="fld__hint">${feeMode(z) === 'free' ? 'العميلة تشوف «التوصيل مجاني».' : feeMode(z) === 'ask' ? 'العميلة تشوف «نبلغكِ بالرسوم قبل التأكيد».' : 'تنضاف تلقائياً لإجمالي الطلب.'}</span>
          </div>
          <div class="areas">${z.areas.map((a, k) => `<span class="area" data-area="${esc(a)}">${esc(a)}<button type="button" data-zdel="${k}" aria-label="حذف ${esc(a)}"><svg class="ico"><use href="#i-close"/></svg></button></span>`).join('') || '<span class="fld__hint">ما فيه أحياء، أضيفي تحت.</span>'}</div>
          <form class="line" data-zadd><input class="input" placeholder="أضيفي حي (أو عدة أحياء بينها فاصلة)" aria-label="إضافة حي"><button class="btn btn--soft" type="submit"><svg class="ico"><use href="#i-plus"/></svg>إضافة</button></form>
        </div>
      </div>`).join('')}`;
  }

  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-zadd]');
    if (!f) return;
    e.preventDefault();
    const z = state.draft.zones[Number(f.closest('[data-zi]').dataset.zi)];
    const names = f.querySelector('input').value.split(/[،,\n]/).map((x) => x.trim()).filter(Boolean);
    if (!names.length) return;
    const moved = [];
    names.forEach((n) => {
      state.draft.zones.forEach((o) => { if (o !== z && o.areas.includes(n)) { o.areas = o.areas.filter((a) => a !== n); moved.push(`${n} من «${o.name}»`); } });
      if (!z.areas.includes(n)) z.areas.push(n);
    });
    changed({ rerender: true });
    toast(moved.length ? `تم النقل: ${moved.join('، ')}` : names.length === 1 ? `تمت إضافة ${names[0]}` : `تمت إضافة ${names.length} أحياء`);
    const inp = $(`[data-zi="${state.draft.zones.indexOf(z)}"] [data-zadd] input`); if (inp) inp.focus();
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.role === 'zsearch') {
      const q = t.value.trim();
      $$('.area').forEach((a) => a.classList.toggle('is-hit', !!q && a.dataset.area.includes(q)));
      const hit = q && $('.area.is-hit'); if (hit) hit.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    const zf = t.dataset.zf;
    if (!zf) return;
    const z = state.draft.zones[Number(t.closest('[data-zi]').dataset.zi)];
    z[zf] = zf === 'fee' ? C.num(t.value) : t.value;
    changed();
  });
  document.addEventListener('click', (e) => {
    const card = e.target.closest('[data-zi]');
    const del = e.target.closest('[data-zdel]');
    const mode = e.target.closest('[data-zmode]');
    const za = e.target.closest('[data-za]');
    if (!del && !mode && !za) return;
    const zones = state.draft.zones;
    if (za && za.dataset.za === 'new') {
      zones.push({ id: uid('z'), name: 'منطقة جديدة', fee: null, areas: [] });
      changed({ rerender: true });
      const n = $$('.zone__name'); n[n.length - 1].select();
      return;
    }
    if (!card) return;
    const i = Number(card.dataset.zi), z = zones[i];
    if (del) { const name = z.areas[Number(del.dataset.zdel)]; const snap = clone(state.draft); z.areas.splice(Number(del.dataset.zdel), 1); changed({ rerender: true }); toast(`تم حذف ${name}`, { label: 'تراجع', run: () => { state.draft = snap; changed({ rerender: true }); } }); }
    if (mode) {
      const m = mode.dataset.zmode;
      z.fee = m === 'free' ? 0 : m === 'ask' ? null : (C.num(z.fee) || 25);
      changed({ rerender: true });
      if (m === 'fixed') { const f = $(`[data-zi="${i}"] [data-zf="fee"]`); if (f) { f.focus(); f.select(); } }
    }
    if (za && za.dataset.za === 'up' && i > 0) { [zones[i - 1], zones[i]] = [zones[i], zones[i - 1]]; changed({ rerender: true }); }
    if (za && za.dataset.za === 'del') {
      const snap = clone(state.draft);
      zones.splice(i, 1); changed({ rerender: true });
      toast(`تم حذف «${z.name}»`, { label: 'تراجع', run: () => { state.draft = snap; changed({ rerender: true }); } });
    }
  });

  /* ================= POLICY ================= */
  function viewPolicy() {
    const p = state.draft.policy;
    return `
      <div class="view-head">
        <div><h1>السياسات</h1><p>سياسة الحجز والإلغاء اللي تظهر في الموقع. كل سطر في البند = نقطة. اضغطي «معاينة» تشوفين الشكل قبل النشر.</p></div>
        <div class="view-head__btns"><button class="btn btn--primary" type="button" data-pa2="add"><svg class="ico"><use href="#i-plus"/></svg>بند جديد</button></div>
      </div>
      <div class="card"><div class="card__head"><h2>المقدمة</h2></div><div class="card__body">
        <div class="fld-row">
          <label class="fld"><span class="fld__label">العنوان</span><input data-pol="title" value="${esc(p.title)}"></label>
          <label class="fld"><span class="fld__label">جملة قصيرة تحت العنوان</span><input data-pol="tagline" value="${esc(p.tagline)}"></label>
        </div>
        <label class="fld"><span class="fld__label">مقدمة</span><textarea data-pol="intro" rows="2">${esc(p.intro)}</textarea></label>
      </div></div>
      ${p.sections.map((x, i) => `<div class="card" data-psi="${i}">
        <div class="card__head"><span class="policy-num">${i + 1}</span><input class="zone__name" data-ps="title" value="${esc(x.title)}" placeholder="عنوان البند" aria-label="عنوان البند">
          <div class="crow__btns">
            <button class="iconbtn" type="button" data-pa2="up" aria-label="لأعلى" ${i ? '' : 'disabled'}><svg class="ico"><use href="#i-up"/></svg></button>
            <button class="iconbtn iconbtn--danger" type="button" data-pa2="del" aria-label="حذف البند"><svg class="ico"><use href="#i-trash"/></svg></button>
          </div></div>
        <div class="card__body"><label class="fld"><span class="fld__label">النقاط <small>كل سطر نقطة</small></span><textarea data-ps="items" rows="${Math.max(3, x.items.length + 1)}">${esc(x.items.join('\n'))}</textarea></label></div>
      </div>`).join('')}
      <div class="card"><div class="card__head"><h2>الخاتمة</h2></div><div class="card__body">
        <label class="fld"><span class="fld__label">جملة الموافقة</span><textarea data-pol="agree" rows="2">${esc(p.agree)}</textarea></label>
        <label class="fld"><span class="fld__label">كلمة أخيرة</span><textarea data-pol="outro" rows="2">${esc(p.outro)}</textarea></label>
      </div></div>`;
  }

  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.pol) { state.draft.policy[t.dataset.pol] = t.value; changed(); return; }
    if (t.dataset.ps) {
      const x = state.draft.policy.sections[Number(t.closest('[data-psi]').dataset.psi)];
      if (t.dataset.ps === 'items') x.items = t.value.split('\n').map((l) => l.trim()).filter(Boolean);
      else x.title = t.value;
      changed();
    }
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-pa2]');
    if (!b) return;
    const list = state.draft.policy.sections;
    if (b.dataset.pa2 === 'add') {
      list.push({ title: '', items: [] }); changed({ rerender: true });
      const t = $$('[data-ps="title"]'); t[t.length - 1].focus();
      return;
    }
    const i = Number(b.closest('[data-psi]').dataset.psi);
    if (b.dataset.pa2 === 'up' && i > 0) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; changed({ rerender: true }); }
    if (b.dataset.pa2 === 'del') {
      const snap = clone(state.draft);
      const name = list[i].title || 'البند';
      list.splice(i, 1); changed({ rerender: true });
      toast(`تم حذف «${name}»`, { label: 'تراجع', run: () => { state.draft = snap; changed({ rerender: true }); } });
    }
  });

  /* ================= drawer ================= */
  let drawerOnClose = null, lastFocus = null, drawerGuard = null;
  function openDrawer(title, body, foot, onClose, wide) {
    const dr = $('#drawer');
    dr.classList.toggle('drawer--wide', !!wide);
    drawerGuard = null;
    const wasOpen = !dr.hidden;
    if (!wasOpen) lastFocus = document.activeElement;
    // replace body node so old listeners are dropped
    const old = $('#drawerBody');
    const fresh = old.cloneNode(false);
    old.replaceWith(fresh);
    $('#drawerTitle').textContent = title;
    fresh.innerHTML = body;
    $('#drawerFoot').innerHTML = foot || '';
    $('#drawerFoot').onclick = null;
    drawerOnClose = onClose || null;
    dr.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    if (!wasOpen) setTimeout(() => { const f = $('input, textarea, select', fresh); if (f && window.innerWidth > 640) f.focus(); }, 60);
  }
  function closeDrawer(ask) {
    const dr = $('#drawer');
    if (dr.hidden) return;
    if (ask && drawerGuard && drawerGuard() && !confirm('عندكِ تعديلات على المقال ما انحفظت. تطلعين بدونها؟')) return;
    drawerGuard = null;
    dr.hidden = true;
    document.documentElement.style.overflow = '';
    const cb = drawerOnClose; drawerOnClose = null;
    if (cb) cb();
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  $('#drawer').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeDrawer(true); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#drawer').hidden) closeDrawer(true); });

  /* ================= global actions ================= */
  document.addEventListener('click', async (e) => {
    const f = e.target.closest('[data-cat-filter]');
    if (f) { state.cat = f.dataset.catFilter; renderView(); return; }
    const edit = e.target.closest('[data-edit]');
    if (edit) { openProduct(edit.closest('.prow').dataset.id); return; }
    const a = e.target.closest('[data-action]');
    if (!a) return;
    const act = a.dataset.action;
    if (act === 'new-product') newProduct(a.dataset.cat);
    if (act === 'bulk-sale') bulkSale();
    if (act === 'new-coupon') openCoupon();
    if (act === 'new-featured') openFeatured();
    if (act === 'new-category') openCategory();
    if (act === 'new-article') openArticle();
    if (act === 'ann-add') { state.draft.settings.announcements.push(''); changed({ rerender: true }); const ins = $$('[data-ann]'); ins[ins.length - 1].focus(); }
    if (act === 'preview') preview();
    if (act === 'publish') publish();
    if (act === 'discard') {
      if (!confirm('ترجعين كل التعديلات غير المنشورة؟')) return;
      state.draft = clone(state.original); changed({ rerender: true }); toast('رجعنا للنسخة المنشورة');
    }
    if (act === 'logout') {
      if (changeCount() && !confirm('عندكِ تعديلات غير منشورة. تبين تطلعين؟ (تنحفظ في هذا الجهاز وتقدرين ترجعين لها)')) return;
      forgetPw(); location.reload();
    }
    if (act === 'restore') { state.draft = normalize(state._saved.draft); $('#banner').hidden = true; changed({ rerender: true }); toast('تم استرجاع تعديلاتكِ'); }
    if (act === 'dismiss-draft') { localStorage.removeItem(DRAFT_KEY); $('#banner').hidden = true; }
  });

  function preview() {
    try { localStorage.setItem('fe_catalog_preview', JSON.stringify(state.draft)); } catch (e) {}
    window.open('/?preview=1#menu', '_blank');
  }

  // the draft holds articles alongside the catalog; they are saved to separate files
  function splitDraft() {
    const { articles, ...catalog } = state.draft;
    return { catalog, blog: { articles: articles || [] } };
  }

  function problems() {
    const out = [];
    state.draft.zones.forEach((z) => { if (!z.name.trim()) out.push('منطقة توصيل بدون اسم'); });
    state.draft.policy.sections.forEach((x, i) => { if (!x.title.trim()) out.push(`البند ${i + 1} في السياسات بدون عنوان`); });
    const slugs = new Set();
    state.draft.articles.forEach((a) => {
      if (!a.title.trim()) out.push('مقال بدون عنوان');
      if (!FB.slugOk(a.slug)) out.push(`رابط المقال «${a.title}» غير صالح`);
      if (slugs.has(a.slug)) out.push(`الرابط ${a.slug} مستخدم في أكثر من مقال`);
      slugs.add(a.slug);
    });
    state.draft.products.forEach((p) => {
      if (!p.name.trim()) out.push('خدمة بدون اسم');
      if (!(C.num(p.price) > 0)) out.push(`«${p.name}» بدون سعر`);
      const s = saleState(p);
      if (s && s.key === 'bad') out.push(`سعر العرض في «${p.name}» أعلى من السعر الأساسي`);
    });
    return out;
  }

  async function publish() {
    const issues = problems();
    if (issues.length) { toast('صحّحي أولاً: ' + issues[0]); return; }
    const { catalog, blog } = splitDraft();
    if (state.mode === 'local') {
      const dl = (data, name) => {
        const blob = new Blob([JSON.stringify({ version: 1, updatedAt: new Date().toISOString(), ...data }, null, 2)], { type: 'application/json' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      };
      dl(catalog, 'catalog.json');
      setTimeout(() => dl(blog, 'blog.json'), 400);
      return;
    }
    const btn = $('#publishBtn');
    btn.disabled = true; btn.innerHTML = '<span class="spin"></span><span>جاري النشر…</span>';
    try {
      const payload = { catalog, sha: state.sha, blog, blogSha: state.blogSha };
      let r = await api('save', payload);
      if (r.status === 409) {
        if (!confirm('أحد عدّل البيانات من جهاز ثاني بعد ما فتحتي اللوحة. تبين تنشرين نسختكِ فوقها؟')) return;
        r = await api('save', { ...payload, force: true });
      }
      if (r.status === 401) { toast('انتهت الجلسة، سجّلي دخول مرة ثانية'); forgetPw(); setTimeout(() => location.reload(), 1500); return; }
      if (r.status !== 200) { toast(r.data.error || 'تعذّر النشر، حاولي مرة ثانية'); return; }
      state.sha = r.data.sha;
      if (r.data.blogSha) state.blogSha = r.data.blogSha;
      state.original = normalize({ ...r.data.catalog, articles: (r.data.blog || blog).articles });
      state.draft = clone(state.original);
      localStorage.removeItem(DRAFT_KEY);
      changed({ rerender: true });
      toast('تم النشر ✓ تظهر التحديثات على الموقع خلال دقيقة تقريباً');
    } catch (e) {
      toast('تعذّر الاتصال، تأكدي من الإنترنت وحاولي مرة ثانية');
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<svg class="ico"><use href="#i-cloud"/></svg><span>نشر على الموقع</span>';
    }
  }

  window.addEventListener('beforeunload', (e) => {
    if (state.draft && changeCount()) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ================= boot ================= */
  const savedPw = localStorage.getItem(PW_KEY) || sessionStorage.getItem(PW_KEY);
  if (savedPw) { $('#remember').checked = !!localStorage.getItem(PW_KEY); $('#pw').value = savedPw; tryLogin(savedPw, true); }
})();
