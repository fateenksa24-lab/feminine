/* Feminine Essence — landing page interactions */
(() => {
  'use strict';

  const WA_NUMBER = '966533790234';
  const MIN_ORDER = 150;
  const GREETING = 'مرحباً فيمينين إيسنس 🌸';
  const STORE_KEY = 'fe_cart_v1';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Campaign attribution (utm_source / utm_campaign) ---------- */
  const params = new URLSearchParams(location.search);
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

  $$('[data-goto-tab]').forEach((b) => b.addEventListener('click', () => {
    selectTab(b.dataset.gotoTab);
    $('#menu').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
  }));

  /* ---------- Menu items ---------- */
  const items = $$('.item');
  const byId = Object.fromEntries(items.map((el) => [el.dataset.id, el]));
  const fmt = (n) => n.toLocaleString('en-US');

  items.forEach((el) => {
    const d = el.dataset;
    const meta = [];
    if (d.meta) meta.push(`<span>${d.meta}</span>`);
    if (d.old) meta.push('<span class="badge badge--offer">عرض لفترة محدودة</span>');
    if (d.hint) meta.push(`<span>${d.hint}</span>`);
    el.innerHTML = `
      <span class="item__check" aria-hidden="true"><svg><use href="#i-check"/></svg></span>
      <span class="item__main">
        <span class="item__name">${d.name}</span>
        ${meta.length ? `<span class="item__meta">${meta.join('')}</span>` : ''}
      </span>
      <span class="item__price">
        ${d.old ? `<s>${d.old} ريال</s>` : ''}
        <b>${d.price}</b><small>ريال</small>
      </span>`;
    el.setAttribute('aria-label', `${d.name}${d.meta ? ' ' + d.meta : ''}، ${d.price} ريال${d.old ? ' بدل ' + d.old : ''}`);
  });

  // cart state: ordered list of ids
  let cart = [];
  try { cart = JSON.parse(sessionStorage.getItem(STORE_KEY) || '[]').filter((id) => byId[id]); } catch (e) { cart = []; }

  const hasBase = (base) => cart.some((id) => byId[id].dataset.base === base);
  const itemLabel = (el) => el.dataset.name + (el.dataset.meta ? ` (${el.dataset.meta})` : '');
  const total = () => cart.reduce((s, id) => s + Number(byId[id].dataset.price), 0);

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
    if (el.dataset.requires && !hasBase(el.dataset.requires)) {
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
    const orphans = cart.filter((x) => byId[x].dataset.requires && !hasBase(byId[x].dataset.requires));
    if (orphans.length) {
      cart = cart.filter((x) => !orphans.includes(x));
      toast('تمت إزالة الإضافة لأنها تُطلب مع الخدمة الأساسية');
    }
  }

  items.forEach((el) => el.addEventListener('click', () => {
    if (cart.includes(el.dataset.id)) remove(el.dataset.id); else add(el.dataset.id);
    render();
  }));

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

  function render() {
    const sum = total();
    const n = cart.length;
    const remaining = Math.max(0, MIN_ORDER - sum);
    const ok = n > 0 && remaining === 0;

    // items state
    items.forEach((el) => {
      const on = cart.includes(el.dataset.id);
      el.setAttribute('aria-pressed', on);
      const locked = !!el.dataset.requires && !hasBase(el.dataset.requires);
      el.setAttribute('aria-disabled', locked && !on);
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
      $('#cartCount').textContent = countLabel(n);
      $('#cartTotal').textContent = fmt(sum);
      $('#meterFill').style.width = Math.min(100, (sum / MIN_ORDER) * 100) + '%';
      const msg = $('#cartMsg');
      msg.classList.toggle('is-ok', ok);
      msg.textContent = ok ? '✓ اكتمل الحد الأدنى — طلبكِ جاهز للإرسال' : `باقي ${fmt(remaining)} ريال لإكمال الحد الأدنى للطلب`;
    }

    // sheet
    $('#sheetList').innerHTML = cart.map((id) => {
      const el = byId[id];
      return `<li>
        <span class="sl-name">${el.dataset.name}${el.dataset.meta ? `<small>${el.dataset.meta}</small>` : ''}</span>
        <span class="sl-price">${el.dataset.price}</span>
        <button type="button" class="sl-del" data-del="${id}" aria-label="إزالة ${itemLabel(el)}"><svg aria-hidden="true"><use href="#i-close"/></svg></button>
      </li>`;
    }).join('');
    $('#sheetTotal').textContent = fmt(sum);
    const alert = $('#sheetAlert');
    alert.classList.toggle('is-ok', ok);
    alert.innerHTML = ok
      ? 'التوصيل مجاني لأحياء الرياض المشمولة بالتغطية.'
      : `أقل طلب للزيارة المنزلية ${MIN_ORDER} ريال — باقي <b>${fmt(remaining)} ريال</b>. <a href="#menu" data-close>أضيفي خدمة</a>`;
    sendBtn.setAttribute('aria-disabled', !ok);

    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(cart)); } catch (e) {}
    if (!n && !sheet.hidden) closeSheet();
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
    track('InitiateCheckout', { value: total(), currency: 'SAR' });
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
      const f = $$('button, input, a[href]', sheet).filter((x) => x.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  sendBtn.addEventListener('click', () => {
    const sum = total();
    if (sum < MIN_ORDER) {
      const a = $('#sheetAlert');
      a.animate && a.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], { duration: 300 });
      return;
    }
    const sel = $('#fDistrict');
    const dv = sel.value;
    const isFee = sel.selectedOptions[0] && sel.selectedOptions[0].dataset.fee;
    const district = dv === 'other' ? 'حي آخر (حابة أتأكد من التغطية ورسوم التوصيل)' : (isFee ? `${dv} (برسوم توصيل)` : dv);
    const when = [chipVal('day'), chipVal('time')].filter(Boolean).join(' · ');
    const lines = [
      GREETING,
      'حابة أحجز الخدمات التالية:',
      ...cart.map((id) => `• ${itemLabel(byId[id])} — ${byId[id].dataset.price} ريال`),
      '',
      `الإجمالي: ${fmt(sum)} ريال`,
      `الحي: ${district}`,
      `الموعد المناسب: ${when}`
    ];
    track('PlaceAnOrder', {
      value: sum, currency: 'SAR',
      contents: cart.map((id) => ({ content_id: id, content_name: itemLabel(byId[id]), price: Number(byId[id].dataset.price), quantity: 1 }))
    });
    track('Contact', { content_name: 'whatsapp_order', value: sum, currency: 'SAR' });
    window.open(waUrl(withSource(lines).join('\n')), '_blank', 'noopener');
  });

  $('#fDistrict').addEventListener('change', (e) => {
    const opt = e.target.selectedOptions[0];
    const note = $('#districtNote');
    if (e.target.value === 'other') note.textContent = 'ما لقيتي حيّك ضمن القائمة؟ أرسلي الطلب، ويسعدنا التحقق من إمكانية تغطية موقعك وتحديد رسوم التوصيل 🤍';
    else if (opt && opt.dataset.fee) note.textContent = 'التوصيل لحيّكِ برسوم توصيل نبلغكِ بها قبل تأكيد الحجز.';
    else if (e.target.value) note.textContent = 'حيّكِ ضمن التوصيل المجاني ✓ نأكد موعدكِ فوراً على واتساب.';
    else note.textContent = 'نأكد موعدكِ فوراً على واتساب.';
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
