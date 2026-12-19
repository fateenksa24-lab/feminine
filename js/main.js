/* Feminine Essence — landing page interactions */
(async () => {
  'use strict';

  const C = window.FECore;
  let WA_NUMBER = '966533790234';
  let MIN_ORDER = 150;
  const GREETING = 'مرحباً فيمينين إيسنس 🌸';
  const STORE_KEY = 'fe_cart_v1';
  const COUPON_KEY = 'fe_coupon';
  const QTY_KEY = 'fe_qty_v1';
  const MAX_PERSONS = 10;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = C ? C.esc : (s) => String(s);

  /* ---------- Catalog (data/catalog.json, edited from /admin) ---------- */
  const params = new URLSearchParams(location.search);
  const isPreview = params.has('preview');

  async function loadCatalog() {
    if (isPreview) {
      try { const d = JSON.parse(localStorage.getItem('fe_catalog_preview') || 'null'); if (d) return d; } catch (e) {}
    }
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3500);
      const r = await fetch('data/catalog.json', { cache: 'no-cache', signal: ctrl.signal });
      clearTimeout(t);
      return r.ok ? await r.json() : null;
    } catch (e) { return null; }
  }

  const catalog = C ? await loadCatalog() : null;
  if (catalog) {
    try { renderCatalog(catalog); } catch (e) { console.error('catalog render failed', e); }
  }
  document.documentElement.classList.add('cat-ready');

  function renderCatalog(cat) {
    const st = cat.settings || {};
    if (st.whatsapp) WA_NUMBER = String(st.whatsapp).replace(/\D/g, '');
    if (C.num(st.minOrder) > 0) MIN_ORDER = C.num(st.minOrder);
    const saleLabel = st.saleLabel || 'عرض لفترة محدودة';
    const minTxt = (s) => esc(String(s || '').replace(/\{min\}/g, MIN_ORDER));
    $$('[data-min]').forEach((el) => { el.textContent = MIN_ORDER; });

    const prods = (cat.products || []).filter((p) => p.active !== false);
    const pById = Object.fromEntries(prods.map((p) => [p.id, p]));
    const cats = (cat.categories || []).filter((c) => c.visible !== false && prods.some((p) => p.category === c.id));

    // top bar
    const tb = $('.topbar__track');
    const ann = (st.announcements || []).filter((a) => String(a).trim());
    if (tb && ann.length) tb.innerHTML = ann.map((a) => `<span>${minTxt(a)}</span>`).join('<i aria-hidden="true"></i>');

    // hero offer chip
    const chip = $('.offer-chip');
    const hp = pById[st.heroProduct];
    if (chip) {
      if (!hp) chip.hidden = true;
      else {
        const sale = C.onSale(hp);
        chip.innerHTML = `<span class="offer-chip__tag">${esc(sale ? saleLabel : 'الأكثر طلباً')}</span>
          <strong>${esc(hp.name)}</strong>
          <span class="offer-chip__price"><b>${C.priceOf(hp)}</b> ريال ${sale ? `<s>${C.num(hp.price)}</s>` : ''}</span>`;
      }
    }

    // featured cards
    const fg = $('.featured__grid');
    if (fg && Array.isArray(cat.featured)) {
      const cards = cat.featured.map((f) => {
        const list = (f.products || []).map((id) => pById[id]).filter(Boolean);
        if (!list.length) return '';
        const single = list.length === 1 ? list[0] : null;
        const cheapest = list.reduce((a, b) => (C.priceOf(b) < C.priceOf(a) ? b : a));
        const now = C.priceOf(cheapest);
        const sale = C.onSale(cheapest);
        const anySale = list.some((p) => C.onSale(p));
        const img = esc(f.image || 'hero-mat');
        const waText = single
          ? (sale ? `${single.name} (عرض ${now} ريال بدل ${C.num(single.price)})` : `${single.name} — ${now} ريال`)
          : `${f.title}${f.subtitle ? ` (${f.subtitle})` : ''} — يبدأ من ${now} ريال`;
        return `<article class="fcard reveal">
          <div class="fcard__media">
            <img src="assets/img/${img}-960.webp" srcset="assets/img/${img}-560.webp 560w, assets/img/${img}-960.webp 960w" sizes="(min-width: 900px) 280px, 45vw" alt="${esc(f.title)}" width="960" height="1273" loading="lazy">
            ${f.badge ? `<span class="badge badge--solid">${esc(f.badge)}</span>` : ''}
          </div>
          <div class="fcard__body">
            ${anySale ? `<span class="badge badge--offer">${esc(saleLabel)}</span>` : ''}
            <h3 class="fcard__title">${esc(f.title)}</h3>
            ${f.subtitle ? `<p class="fcard__sub">${esc(f.subtitle)}</p>` : ''}
            ${f.desc ? `<p class="fcard__desc">${esc(f.desc)}</p>` : ''}
            <p class="price">${single ? '' : '<span class="price__from">يبدأ من</span>'}<span class="price__now">${now}</span><span class="price__cur">ريال</span>${sale ? `<span class="price__old">بدل <s>${C.num(cheapest.price)}</s> ريال</span><span class="price__off" dir="ltr">وفّري ${C.pctOff(cheapest)}%</span>` : ''}</p>
            <div class="fcard__actions">
              <a class="btn btn--primary btn--block" href="https://wa.me/${WA_NUMBER}" target="_blank" rel="noopener" data-wa-service="${esc(waText)}" data-price="${now}">
                <svg class="ico" aria-hidden="true"><use href="#i-wa"/></svg><span>اطلبي الخدمة عبر واتساب</span>
              </a>
              ${single
                ? `<button class="btn btn--soft btn--block" type="button" data-add="${esc(single.id)}"><svg class="ico" aria-hidden="true"><use href="#i-plus"/></svg><span>أضيفيها لباقتكِ</span></button>`
                : `<button class="btn btn--soft btn--block" type="button" data-goto-tab="${esc(list[0].category)}"><span>اختاري من الخيارات</span><svg class="ico" aria-hidden="true"><use href="#i-arrow"/></svg></button>`}
            </div>
            ${f.note ? `<p class="fcard__note">${minTxt(f.note)}</p>` : ''}
          </div>
        </article>`;
      }).join('');
      if (cards.trim()) fg.innerHTML = cards; else $('#featured').hidden = true;
    }

    // menu tabs + panels
    const tabsEl = $('.tabs');
    const panelsEl = $('.panels');
    if (tabsEl && panelsEl && cats.length) {
      tabsEl.innerHTML = cats.map((c, i) => `<button class="tab" role="tab" id="tab-${esc(c.id)}" aria-controls="panel-${esc(c.id)}" aria-selected="${i === 0}" ${i ? 'tabindex="-1"' : ''} data-tab="${esc(c.id)}">${esc(c.name)}<span class="tab__count" hidden></span></button>`).join('');
      panelsEl.innerHTML = cats.map((c, i) => {
        const groups = [];
        prods.filter((p) => p.category === c.id).forEach((p) => {
          const g = p.group || '';
          let grp = groups.find((x) => x.name === g);
          if (!grp) groups.push(grp = { name: g, items: [] });
          grp.items.push(p);
        });
        const img = esc(c.image || 'hero-mat');
        const itemHtml = (p) => {
          const sale = C.onSale(p);
          const left = sale && p.saleEnds ? C.daysLeft(p.saleEnds) : null;
          const req = (p.requires || []).filter((id) => pById[id]);
          return `<li><button class="item" type="button" aria-pressed="false" data-id="${esc(p.id)}" data-name="${esc(p.name)}" data-price="${C.priceOf(p)}"`
            + (sale ? ` data-old="${C.num(p.price)}" data-off="${C.pctOff(p)}"` : '')
            + (left !== null && left <= 7 ? ` data-ends="${left}"` : '')
            + (p.meta ? ` data-meta="${esc(p.meta)}"` : '')
            + (p.desc ? ` data-desc="${esc(p.desc)}"` : '')
            + (req.length ? ` data-requires="${esc(req.join(','))}" data-hint="${esc(p.hint || 'تُضاف مع خدمة أساسية')}"` : '')
            + '></button></li>';
        };
        return `<div class="panel" role="tabpanel" id="panel-${esc(c.id)}" aria-labelledby="tab-${esc(c.id)}" data-panel="${esc(c.id)}"${i ? ' hidden' : ''}>
          <figure class="panel__media">
            <img src="assets/img/${img}-560.webp" srcset="assets/img/${img}-560.webp 560w, assets/img/${img}-960.webp 960w" sizes="(min-width: 900px) 320px, 64px" alt="${esc(c.caption || c.name)}" width="560" height="747" loading="lazy">
            ${c.caption ? `<figcaption>${esc(c.caption)}</figcaption>` : ''}
          </figure>
          <div class="items-wrap">
            ${groups.map((g) => `${g.name ? `<p class="items__group">${esc(g.name)}</p>` : ''}<ul class="items">${g.items.map(itemHtml).join('')}</ul>`).join('')}
          </div>
        </div>`;
      }).join('');
    }
    window.__saleLabel = saleLabel;
    renderZones(cat);
    renderPolicy(cat);

    if (isPreview) {
      const bar = document.createElement('div');
      bar.className = 'preview-bar';
      bar.textContent = 'وضع المعاينة — هذه التغييرات لم تُنشر بعد';
      document.body.prepend(bar);
    }
  }

  /* Delivery zones: district picker + FAQ lists (edited from /admin) */
  function renderZones(cat) {
    const zones = (cat.zones || []).filter((z) => (z.areas || []).length);
    if (!zones.length) return;
    const feeTxt = (z) => { const f = C.zoneFee(z); return f === 0 ? 'توصيل مجاني' : f === null ? 'برسوم توصيل' : `رسوم التوصيل ${f} ريال`; };
    const label = (z) => (C.zoneFee(z) === 0 && z.name.includes('مجاني') ? z.name : `${z.name} — ${feeTxt(z)}`);
    const sel = $('#fDistrict');
    if (sel) {
      sel.innerHTML = '<option value="" selected>اختاري حيّكِ</option>'
        + zones.map((z) => `<optgroup label="${esc(label(z))}">${z.areas.map((a) => `<option>${esc(a)}</option>`).join('')}</optgroup>`).join('')
        + '<option value="other">حيّي غير موجود بالقائمة</option>';
    }
    const note = `<p class="qa__note">ما لقيتي حيّك ضمن القائمة؟ <a href="https://wa.me/${WA_NUMBER}" data-wa="coverage" target="_blank" rel="noopener">تواصلي معنا</a>، ويسعدنا التحقق من إمكانية تغطية موقعك وتحديد رسوم التوصيل 🤍</p>`;
    const list = (areas, fee) => `<ul class="districts${fee ? ' districts--fee' : ''}">${areas.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>`;
    const free = zones.filter((z) => C.zoneFee(z) === 0);
    const paid = zones.filter((z) => C.zoneFee(z) !== 0);
    const qf = $('#qaFree'), qp = $('#qaFee');
    if (qf) {
      const areas = free.flatMap((z) => z.areas);
      if (areas.length) qf.innerHTML = `<p>ننطلق من حي البديعة، والتوصيل مجاني لـ ${areas.length} ${areas.length > 10 ? 'حياً' : 'أحياء'} بالرياض:</p>${list(areas)}${note}`;
      else qf.closest('details').hidden = true;
    }
    if (qp) {
      if (paid.length) qp.innerHTML = '<p>أكيد، نخدم أحياء ثانية بالرياض برسوم توصيل، ونبلغكِ بها قبل تأكيد الحجز:</p>'
        + paid.map((z) => { const f = C.zoneFee(z); return `<p class="districts__region">${esc(z.name)} · ${f === null ? 'الرسوم حسب الموقع' : `رسوم التوصيل ${f} ريال`}</p>${list(z.areas, true)}`; }).join('') + note;
      else qp.closest('details').hidden = true;
    }
  }

  /* Booking policy (edited from /admin) */
  function renderPolicy(cat) {
    const p = cat.policy;
    const box = $('#policy');
    if (!p || !box || !(p.sections || []).length) return;
    const set = (sel, v) => { const el = $(sel, box); if (el && v) el.textContent = v; };
    set('.section__title', p.title); set('.policy__tagline', p.tagline); set('.section__lead', p.intro);
    set('.policy__agree', p.agree);
    const outro = $('.policy__agree + p', box); if (outro && p.outro) outro.textContent = p.outro;
    const acc = $('.accordion', box);
    if (acc) acc.innerHTML = p.sections.map((x, i) => `<details class="qa policy__item">
        <summary><span class="policy__num">${i + 1}</span><span class="policy__title">${esc(x.title)}</span><span class="qa__icon" aria-hidden="true"></span></summary>
        <div class="qa__body"><ul class="policy__list">${(x.items || []).map((it) => `<li>${esc(it)}</li>`).join('')}</ul></div>
      </details>`).join('');
  }

  /* ---------- Campaign attribution (utm_source / utm_campaign) ---------- */
  if (params.get('utm_source')) {
    try { sessionStorage.setItem('fe_src', [params.get('utm_source'), params.get('utm_campaign')].filter(Boolean).join(' / ')); } catch (e) {}
  }
  const source = (() => { try { return sessionStorage.getItem('fe_src'); } catch (e) { return null; } })();

  /* ---------- Tracking (TikTok Pixel + dataLayer) ---------- */
  function track(event, data = {}) {
    try { if (window.ttq && typeof window.ttq.track === 'function') window.ttq.track(event, data); } catch (e) {}
    (window.dataLayer = window.dataLayer || []).push({ event: 'fe_' + event, ...data });
  }

  /* ---------- WhatsApp ---------- */
  const waUrl = (text) => `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(text)}`;
  const withSource = (lines) => (source ? [...lines, '', `(${source})`] : lines);

  const generalMsg = () => withSource([GREETING, 'حابة أحجز موعد زيارة منزلية.', '', 'الحي: ', 'الوقت المناسب لي: ']).join('\n');
  const serviceMsg = (service) => withSource([GREETING, `حابة أطلب خدمة: ${service}`, '', 'الحي: ', 'الوقت المناسب لي: ']).join('\n');

  $$('[data-wa]').forEach((a) => {
    a.href = waUrl(generalMsg());
    a.addEventListener('click', () => track('Contact', { content_name: 'whatsapp_' + a.dataset.wa }));
  });

  $$('[data-wa-service]').forEach((a) => {
    a.href = waUrl(serviceMsg(a.dataset.waService));
    a.addEventListener('click', () => track('Contact', {
      content_name: a.dataset.waService, value: Number(a.dataset.price) || 0, currency: 'SAR'
    }));
  });

  $$('[data-track]').forEach((a) => a.addEventListener('click', () => track('ClickButton', { content_name: a.dataset.track })));

  /* ---------- Masthead ---------- */
  const masthead = $('#masthead');
  const setMastH = () => document.documentElement.style.setProperty('--mast-h', masthead.offsetHeight + 'px');
  setMastH();
  window.addEventListener('resize', setMastH, { passive: true });
  const onScroll = () => masthead.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // seamless marquee on small screens: duplicate the track once
  const track_ = $('.topbar__track');
  if (track_) {
    const sep = document.createElement('i'); sep.setAttribute('aria-hidden', 'true'); sep.className = 'topbar__dupsep';
    const clone = Array.from(track_.childNodes).map((n) => n.cloneNode(true));
    track_.appendChild(sep);
    const frag = document.createDocumentFragment();
    clone.forEach((n) => { if (n.nodeType === 1) n.setAttribute('aria-hidden', 'true'); frag.appendChild(n); });
    const sep2 = sep.cloneNode(); frag.appendChild(sep2);
    const wrap = document.createElement('span');
    wrap.className = 'topbar__dup'; wrap.setAttribute('aria-hidden', 'true');
    wrap.appendChild(frag);
    track_.appendChild(wrap);
  }

  /* ---------- Smooth scroll ---------- */
  $$('[data-scroll]').forEach((a) => a.addEventListener('click', (e) => {
    const target = $(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }));

  /* ---------- Tabs ---------- */
  const tabs = $$('.tab');
  function selectTab(name, focus = false) {
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      if (on) {
        if (focus) t.focus();
        t.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
      }
    });
    $$('.panel').forEach((p) => { p.hidden = p.dataset.panel !== name; });
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t.dataset.tab));
    t.addEventListener('keydown', (e) => {
      // RTL: ArrowLeft moves forward
      const dir = { ArrowLeft: 1, ArrowRight: -1, Home: -Infinity, End: Infinity }[e.key];
      if (dir === undefined) return;
      e.preventDefault();
      const n = Math.max(0, Math.min(tabs.length - 1, Number.isFinite(dir) ? (i + dir + tabs.length) % tabs.length : (dir < 0 ? 0 : tabs.length - 1)));
      selectTab(tabs[n].dataset.tab, true);
    });
  });

  $$('[data-goto-tab]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    selectTab(b.dataset.gotoTab);
    $('#menu').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }));

  /* Deep links from articles: /#menu-hair opens that tab */
  const openHashTab = () => {
    const m = location.hash.match(/^#menu-(\w+)$/);
    if (!m || !tabs.some((t) => t.dataset.tab === m[1])) return;
    selectTab(m[1]);
    $('#menu').scrollIntoView({ block: 'start' });
  };
  openHashTab();
  window.addEventListener('hashchange', openHashTab);

  /* ---------- Menu items ---------- */
  const items = $$('.item');
  const byId = Object.fromEntries(items.map((el) => [el.dataset.id, el]));
  const fmt = (n) => n.toLocaleString('en-US');
  const saleLabel = window.__saleLabel || 'عرض لفترة محدودة';

  items.forEach((el) => {
    const d = el.dataset;
    const meta = [];
    if (d.meta) meta.push(`<span>${esc(d.meta)}</span>`);
    if (d.old) meta.push(`<span class="badge badge--offer">${esc(saleLabel)}</span>`);
    if (d.ends !== undefined) meta.push(`<span class="item__ends">${Number(d.ends) <= 0 ? 'ينتهي العرض اليوم' : Number(d.ends) === 1 ? 'ينتهي العرض بكرة' : `ينتهي العرض خلال ${d.ends} أيام`}</span>`);
    if (d.hint) meta.push(`<span>${esc(d.hint)}</span>`);
    el.innerHTML = `
      <span class="item__check" aria-hidden="true"><svg><use href="#i-check"/></svg></span>
      <span class="item__main">
        <span class="item__name">${esc(d.name)}</span>
        ${d.desc ? `<span class="item__desc">${esc(d.desc)}</span>` : ''}
        ${meta.length ? `<span class="item__meta">${meta.join('')}</span>` : ''}
      </span>
      <span class="item__price">
        ${d.off ? `<em class="item__off" dir="ltr">−${d.off}%</em>` : ''}
        ${d.old ? `<s>${d.old} ريال</s>` : ''}
        <b>${d.price}</b><small>ريال</small>
      </span>`;
    el.setAttribute('aria-label', `${d.name}${d.meta ? ' ' + d.meta : ''}، ${d.price} ريال${d.old ? ' بدل ' + d.old : ''}`);
  });

  // cart state: ordered list of ids
  let cart = [];
  try { cart = JSON.parse(sessionStorage.getItem(STORE_KEY) || '[]').filter((id) => byId[id]); } catch (e) { cart = []; }

  // persons per service: { id: n }, missing = 1
  let persons = {};
  try { persons = JSON.parse(sessionStorage.getItem(QTY_KEY) || '{}') || {}; } catch (e) { persons = {}; }
  const rawQty = (id) => Math.min(MAX_PERSONS, Math.max(1, Math.floor(Number(persons[id])) || 1));
  // an add-on can't be for more people than its base services in the cart
  const cap = (id) => {
    const r = byId[id].dataset.requires;
    if (!r) return MAX_PERSONS;
    const base = r.split(',').filter((x) => cart.includes(x)).reduce((s, x) => s + rawQty(x), 0);
    return Math.max(1, Math.min(MAX_PERSONS, base));
  };
  const qty = (id) => Math.min(rawQty(id), cap(id));
  const lineTotal = (id) => Number(byId[id].dataset.price) * qty(id);
  const personsLabel = (n) => (n === 1 ? 'شخص واحد' : n === 2 ? 'شخصين' : `${n} أشخاص`);
  const personsMsg = (id) => {
    const n = qty(id);
    if (n === 1) return 'لشخص واحد';
    return `${n === 2 ? 'لشخصين' : `لعدد ${personsLabel(n)}`} (${byId[id].dataset.price} ريال للشخص)`;
  };
  const stepperHtml = (id) => {
    const n = qty(id);
    return `<button type="button" data-step="1" data-id="${esc(id)}" aria-label="زيادة عدد الأشخاص"${n >= MAX_PERSONS ? ' disabled' : n >= cap(id) ? ' data-capped aria-disabled="true"' : ''}>+</button>
      <span aria-live="polite">${personsLabel(n)}</span>
      <button type="button" data-step="-1" data-id="${esc(id)}" aria-label="تقليل عدد الأشخاص"${n <= 1 ? ' disabled' : ''}>−</button>`;
  };
  items.forEach((el) => {
    const row = document.createElement('div');
    row.className = 'item__persons';
    row.hidden = true;
    row.innerHTML = `<span class="item__persons-label">لكم شخص؟</span><div class="stepper" role="group" aria-label="عدد الأشخاص لخدمة ${esc(el.dataset.name)}"></div><span class="item__persons-total"></span>`;
    el.after(row);
  });

  const reqs = (el) => (el.dataset.requires ? el.dataset.requires.split(',') : []);
  const reqMet = (el) => { const r = reqs(el); return !r.length || r.some((id) => cart.includes(id)); };
  const itemLabel = (el) => el.dataset.name + (el.dataset.meta ? ` (${el.dataset.meta})` : '');
  const subtotal = () => cart.reduce((s, id) => s + lineTotal(id), 0);

  // fee: 0 free, a number, or null (told on WhatsApp)
  function delivery() {
    const sel = $('#fDistrict');
    const v = sel ? sel.value : '';
    if (!v) return { known: false, fee: 0 };
    if (v === 'other') return { known: true, fee: null, other: true };
    const z = catalog ? C.zoneOf(catalog, v) : null;
    if (z) return { known: true, fee: C.zoneFee(z) };
    const opt = sel.selectedOptions[0];
    return { known: true, fee: opt && opt.dataset.fee ? null : 0 };
  }
  const feeLabel = (dl) => (dl.fee === 0 ? 'مجاني' : dl.fee === null ? 'نبلغكِ بها قبل التأكيد' : fmt(dl.fee) + ' ريال');

  /* ---------- Coupon ---------- */
  let couponCode = '';
  try { couponCode = sessionStorage.getItem(COUPON_KEY) || ''; } catch (e) {}
  const urlCoupon = params.get('coupon');
  if (urlCoupon && catalog) couponCode = urlCoupon.trim().toUpperCase();
  const couponOn = !!(catalog && (catalog.coupons || []).length);

  function couponResult() {
    if (!couponOn || !couponCode) return { ok: false, discount: 0, error: '' };
    const lines = cart.map((id) => ({ id, category: byId[id].closest('.panel').dataset.panel, price: lineTotal(id) }));
    return C.applyCoupon(catalog, couponCode, lines);
  }

  function countLabel(n) {
    if (n === 1) return 'خدمة واحدة';
    if (n === 2) return 'خدمتين';
    if (n <= 10) return `${n} خدمات`;
    return `${n} خدمة`;
  }

  let toastTimer;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg;
    t.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('is-on'), 2400);
  }

  function add(id) {
    const el = byId[id];
    if (!el || cart.includes(id)) return false;
    if (!reqMet(el)) {
      el.classList.remove('is-nudge'); void el.offsetWidth; el.classList.add('is-nudge');
      toast(el.dataset.hint);
      return false;
    }
    cart.push(id);
    track('AddToCart', { content_id: id, content_name: itemLabel(el), value: Number(el.dataset.price), currency: 'SAR' });
    return true;
  }

  function remove(id) {
    cart = cart.filter((x) => x !== id);
    // drop add-ons whose base is gone
    const orphans = cart.filter((x) => !reqMet(byId[x]));
    if (orphans.length) {
      cart = cart.filter((x) => !orphans.includes(x));
      toast('تمت إزالة الإضافة لأنها تُطلب مع الخدمة الأساسية');
    }
  }

  items.forEach((el) => el.addEventListener('click', () => {
    if (cart.includes(el.dataset.id)) remove(el.dataset.id); else add(el.dataset.id);
    render();
  }));

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-step]');
    if (!b) return;
    const { id, step } = b.dataset;
    const box = b.closest('#sheetList') || b.closest('.stepper');
    if (b.hasAttribute('data-capped')) {
      toast(`${byId[id].dataset.name} تُطلب لنفس عدد أشخاص الخدمة الأساسية (${personsLabel(cap(id))})، زيدي العدد فيها أولاً`);
      return;
    }
    persons[id] = qty(id) + Number(step);
    const trimmed = cart.filter((x) => rawQty(x) > qty(x));
    if (trimmed.length) toast(`تم تعديل عدد أشخاص ${trimmed.map((x) => byId[x].dataset.name).join(' و')} ليطابق الخدمة الأساسية`);
    render();
    // the stepper was re-rendered: keep keyboard focus on it
    const same = $$('[data-step]', box).filter((x) => x.dataset.id === id && !x.disabled);
    const next = same.find((x) => x.dataset.step === step) || same[0];
    if (next) next.focus({ preventScroll: true });
  });

  $$('[data-add]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.add;
    if (cart.includes(id)) { openSheet(); return; }
    add(id); render();
    toast('تمت الإضافة لباقتكِ ✓');
  }));

  /* ---------- Cart bar + sheet ---------- */
  const cartbar = $('#cartbar');
  const fab = $('#fab');
  const sheet = $('#sheet');
  const sendBtn = $('#sendOrder');
  const couponBox = $('#coupon');
  if (couponBox) couponBox.hidden = !couponOn;

  function render() {
    const sum = subtotal();
    const n = cart.length;
    persons = Object.fromEntries(cart.map((id) => [id, qty(id)]));
    const units = cart.reduce((s, id) => s + qty(id), 0);
    const remaining = Math.max(0, MIN_ORDER - sum);
    const ok = n > 0 && remaining === 0;
    const cr = couponResult();
    const disc = cr.ok ? cr.discount : 0;
    const dl = delivery();
    const final = sum - disc + (dl.fee || 0);

    // items state
    items.forEach((el) => {
      const on = cart.includes(el.dataset.id);
      el.setAttribute('aria-pressed', on);
      el.setAttribute('aria-disabled', !reqMet(el) && !on);
      const row = el.nextElementSibling;
      row.hidden = !on;
      if (on) {
        $('.stepper', row).innerHTML = stepperHtml(el.dataset.id);
        $('.item__persons-total', row).textContent = fmt(lineTotal(el.dataset.id)) + ' ريال';
      }
    });

    // tab counts
    tabs.forEach((t) => {
      const c = cart.filter((id) => byId[id].closest('.panel').dataset.panel === t.dataset.tab).length;
      const badge = $('.tab__count', t);
      badge.hidden = c === 0;
      badge.textContent = c;
    });

    // featured add buttons
    $$('[data-add]').forEach((b) => {
      const on = cart.includes(b.dataset.add);
      b.classList.toggle('is-added', on);
      $('span', b).textContent = on ? 'في باقتكِ — مراجعة الطلب' : 'أضيفيها لباقتكِ';
    });

    // bar
    cartbar.hidden = n === 0;
    updateFab();
    if (n) {
      $('#cartCount').textContent = countLabel(units) + (disc ? ' · بعد الخصم' : '');
      $('#cartTotal').textContent = fmt(final);
      $('#meterFill').style.width = Math.min(100, (sum / MIN_ORDER) * 100) + '%';
      const msg = $('#cartMsg');
      msg.classList.toggle('is-ok', ok);
      msg.textContent = ok ? '✓ اكتمل الحد الأدنى — طلبكِ جاهز للإرسال' : `باقي ${fmt(remaining)} ريال لإكمال الحد الأدنى للطلب`;
    }

    // sheet
    $('#sheetList').innerHTML = cart.map((id) => {
      const el = byId[id];
      return `<li>
        <span class="sl-name">${esc(el.dataset.name)}${el.dataset.meta ? `<small>${esc(el.dataset.meta)}</small>` : ''}
          <span class="sl-persons"><span class="stepper" role="group" aria-label="عدد الأشخاص لخدمة ${esc(el.dataset.name)}">${stepperHtml(id)}</span>${qty(id) > 1 ? `<small>${el.dataset.price} ريال للشخص</small>` : ''}</span>
        </span>
        <span class="sl-price">${el.dataset.old ? `<s>${fmt(Number(el.dataset.old) * qty(id))}</s>` : ''}${fmt(lineTotal(id))}</span>
        <button type="button" class="sl-del" data-del="${esc(id)}" aria-label="إزالة ${esc(itemLabel(el))}"><svg aria-hidden="true"><use href="#i-close"/></svg></button>
      </li>`;
    }).join('');
    $('#sheetSums').hidden = !disc && !dl.known;
    $('#sheetDiscRow').hidden = !disc;
    $('#sheetFeeRow').hidden = !dl.known;
    $('#sheetSub').textContent = fmt(sum) + ' ريال';
    $('#sheetDisc').textContent = '−' + fmt(disc) + ' ريال';
    $('#sheetFee').textContent = feeLabel(dl);
    $('#sheetTotal').textContent = fmt(final);
    renderCoupon(cr);

    const alert = $('#sheetAlert');
    alert.classList.toggle('is-ok', ok);
    alert.innerHTML = ok
      ? (dl.known ? 'طلبكِ جاهز، أرسليه وبنأكد موعدكِ على واتساب.' : 'اختاري حيّكِ تحت عشان نحسب لكِ التوصيل.')
      : `أقل طلب للزيارة المنزلية ${MIN_ORDER} ريال — باقي <b>${fmt(remaining)} ريال</b>. <a href="#menu" data-close>أضيفي خدمة</a>`;
    sendBtn.setAttribute('aria-disabled', !ok);

    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(cart)); sessionStorage.setItem(QTY_KEY, JSON.stringify(persons)); } catch (e) {}
    if (!n && !sheet.hidden) closeSheet();
  }

  function renderCoupon(cr) {
    if (!couponBox || !couponOn) return;
    const applied = $('#couponApplied');
    const form = $('#couponForm');
    const err = $('#couponErr');
    if (couponCode && cr.coupon && cr.ok) {
      applied.hidden = false; form.hidden = true; $('#couponToggle').hidden = true;
      $('#couponTag').textContent = couponCode;
      $('#couponDesc').textContent = `${C.couponLabel(cr.coupon)} — وفّرتِ ${fmt(cr.discount)} ريال`;
      err.textContent = '';
    } else if (couponCode && cr.coupon && !cr.ok) {
      // valid code that doesn't apply to this cart (yet)
      applied.hidden = false; form.hidden = true; $('#couponToggle').hidden = true;
      $('#couponTag').textContent = couponCode;
      $('#couponDesc').textContent = cr.error;
      applied.classList.add('is-pending');
      err.textContent = '';
      return;
    } else {
      applied.hidden = true;
    }
    applied.classList.remove('is-pending');
  }

  if (couponBox && couponOn) {
    $('#couponToggle').addEventListener('click', () => {
      $('#couponToggle').hidden = true;
      $('#couponForm').hidden = false;
      $('#couponInput').focus();
    });
    $('#couponForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const code = $('#couponInput').value.trim().toUpperCase();
      if (!code) return;
      const lines = cart.map((id) => ({ id, category: byId[id].closest('.panel').dataset.panel, price: lineTotal(id) }));
      const r = C.applyCoupon(catalog, code, lines);
      if (!r.coupon) {
        $('#couponErr').textContent = r.error || 'الكود غير صحيح';
        $('#couponInput').classList.remove('is-nudge'); void $('#couponInput').offsetWidth; $('#couponInput').classList.add('is-nudge');
        return;
      }
      couponCode = code;
      try { sessionStorage.setItem(COUPON_KEY, code); } catch (e2) {}
      $('#couponInput').value = '';
      track('ClickButton', { content_name: 'coupon_' + code });
      render();
      if (r.ok) toast('تم تطبيق كود الخصم ✓');
    });
    $('#couponRemove').addEventListener('click', () => {
      couponCode = '';
      try { sessionStorage.removeItem(COUPON_KEY); } catch (e) {}
      $('#couponToggle').hidden = false;
      $('#couponErr').textContent = '';
      render();
    });
    if (urlCoupon) {
      try { sessionStorage.setItem(COUPON_KEY, couponCode); } catch (e) {}
      const found = (catalog.coupons || []).some((c) => String(c.code).toUpperCase() === couponCode && c.active !== false);
      if (found) setTimeout(() => toast(`كود الخصم ${couponCode} جاهز — يُطبّق على طلبكِ تلقائياً`), 900);
    }
  }

  $('#sheetList').addEventListener('click', (e) => {
    const b = e.target.closest('[data-del]');
    if (!b) return;
    remove(b.dataset.del); render();
  });

  // chips (single choice per group)
  $$('.chips').forEach((g) => g.addEventListener('click', (e) => {
    const c = e.target.closest('.chip');
    if (!c) return;
    const was = c.getAttribute('aria-pressed') === 'true';
    $$('.chip', g).forEach((x) => x.setAttribute('aria-pressed', 'false'));
    c.setAttribute('aria-pressed', String(!was));
  }));
  const chipVal = (group) => { const c = $(`.chips[data-group="${group}"] .chip[aria-pressed="true"]`); return c ? c.textContent.trim() : ''; };

  let lastFocus = null;
  function openSheet() {
    if (!cart.length) return;
    lastFocus = document.activeElement;
    sheet.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    setTimeout(() => $('.iconbtn', sheet).focus(), 30);
    track('InitiateCheckout', { value: subtotal(), currency: 'SAR' });
  }
  function closeSheet() {
    sheet.hidden = true;
    document.documentElement.style.overflow = '';
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }
  $('#openSheet').addEventListener('click', openSheet);
  sheet.addEventListener('click', (e) => {
    if (!e.target.closest('[data-close]')) return;
    const link = e.target.closest('a[data-close][href^="#"]');
    if (link) e.preventDefault();
    closeSheet();
    if (link) $(link.getAttribute('href')).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  });
  document.addEventListener('keydown', (e) => {
    if (sheet.hidden) return;
    if (e.key === 'Escape') closeSheet();
    if (e.key === 'Tab') { // simple focus trap
      const f = $$('button, input, select, a[href]', sheet).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  sendBtn.addEventListener('click', () => {
    const sum = subtotal();
    if (sum < MIN_ORDER) {
      const a = $('#sheetAlert');
      a.animate && a.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 300 });
      return;
    }
    const cr = couponResult();
    const disc = cr.ok ? cr.discount : 0;
    const dl = delivery();
    const dv = $('#fDistrict').value;
    const district = dv === 'other' ? 'حي آخر (حابة أتأكد من التغطية ورسوم التوصيل)' : dv;
    const when = [chipVal('day'), chipVal('time')].filter(Boolean).join(' · ');
    const total = sum - disc + (dl.fee || 0);
    const lines = [
      GREETING,
      'حابة أحجز الخدمات التالية:',
      ...cart.map((id) => `• ${itemLabel(byId[id])} — ${personsMsg(id)} — ${fmt(lineTotal(id))} ريال`),
      '',
      ...(disc || dl.known ? [`المجموع: ${fmt(sum)} ريال`] : []),
      ...(disc ? [`كود الخصم: ${couponCode} (−${fmt(disc)} ريال)`] : []),
      ...(dl.known ? [`التوصيل: ${dl.fee === 0 ? 'مجاني' : dl.fee === null ? 'يُحدد حسب الموقع' : fmt(dl.fee) + ' ريال'}`] : []),
      `الإجمالي: ${fmt(total)} ريال${dl.fee === null && dl.known ? ' + التوصيل' : ''}`,
      `الحي: ${district}`,
      `الموعد المناسب: ${when}`
    ];
    track('PlaceAnOrder', {
      value: total, currency: 'SAR',
      contents: cart.map((id) => ({ content_id: id, content_name: itemLabel(byId[id]), price: Number(byId[id].dataset.price), quantity: qty(id) }))
    });
    track('Contact', { content_name: 'whatsapp_order', value: total, currency: 'SAR' });
    window.open(waUrl(withSource(lines).join('\n')), '_blank', 'noopener');
  });

  $('#fDistrict').addEventListener('change', (e) => {
    const opt = e.target.selectedOptions[0];
    const note = $('#districtNote');
    if (e.target.value === 'other') note.textContent = 'ما لقيتي حيّك ضمن القائمة؟ أرسلي الطلب، ويسعدنا التحقق من إمكانية تغطية موقعك وتحديد رسوم التوصيل 🤍';
    else if (e.target.value) {
      const dl = delivery();
      note.textContent = dl.fee === 0 ? 'حيّكِ ضمن التوصيل المجاني ✓ نأكد موعدكِ فوراً على واتساب.'
        : dl.fee === null ? 'التوصيل لحيّكِ برسوم توصيل نبلغكِ بها قبل تأكيد الحجز.'
        : `رسوم التوصيل لحيّكِ ${fmt(dl.fee)} ريال، ومضافة للإجمالي.`;
    } else note.textContent = 'نأكد موعدكِ فوراً على واتساب.';
    render();
  });

  /* ---------- Floating WA visibility ---------- */
  let heroCtaVisible = true;
  let closingVisible = false;
  function updateFab() {
    const hide = !cartbar.hidden || heroCtaVisible || closingVisible;
    fab.classList.toggle('is-hidden', hide);
  }
  if ('IntersectionObserver' in window) {
    const heroCtas = $('.hero__ctas');
    new IntersectionObserver(([e]) => { heroCtaVisible = e.isIntersecting; updateFab(); }).observe(heroCtas);
    new IntersectionObserver(([e]) => { closingVisible = e.isIntersecting; updateFab(); }, { threshold: .25 }).observe($('#book'));
  } else {
    heroCtaVisible = false;
  }

  /* ---------- Reveal on scroll ---------- */
  const revealEls = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    // stagger siblings
    revealEls.forEach((el) => {
      const sibs = Array.from(el.parentElement.children).filter((c) => c.classList.contains('reveal'));
      const i = sibs.indexOf(el);
      if (i > 0) el.style.setProperty('--d', Math.min(i * 0.09, 0.45) + 's');
    });
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    revealEls.forEach((el) => io.observe(el));
    const steps = $('.steps__list');
    new IntersectionObserver(([e], o) => { if (e.isIntersecting) { steps.classList.add('is-in'); o.disconnect(); } }, { threshold: .35 }).observe(steps);
  } else {
    revealEls.forEach((el) => el.classList.add('is-in'));
    $('.steps__list').classList.add('is-in');
  }

  /* ---------- Videos: play only while visible ---------- */
  const vids = $$('video.js-autoplay');
  if ('IntersectionObserver' in window) {
    const vio = new IntersectionObserver((entries) => entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting && !reduceMotion) {
        if (v.preload === 'none') v.preload = 'auto';
        const p = v.play(); if (p && p.catch) p.catch(() => {});
      } else {
        v.pause();
      }
    }), { threshold: .35 });
    vids.forEach((v) => vio.observe(v));
  }
  if (reduceMotion) vids.forEach((v) => { v.removeAttribute('autoplay'); v.pause(); });

  /* ---------- Misc ---------- */
  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();
  track('ViewContent', { content_name: 'landing' });
  render();
})();
