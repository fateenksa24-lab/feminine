/* TikTok Pixel — blog and article pages (the landing page has its own copy in index.html) */
window.TT_PIXEL_ID = 'DCKF8R3C77U95FDGFTF0';
!function (w, d, t) {
  w.TiktokAnalyticsObject=t;var ttq=w[t]=w[t]||[];ttq.methods=["page","track","identify","instances","debug","on","off","once","ready","alias","group","enableCookie","disableCookie","holdConsent","revokeConsent","grantConsent"],ttq.setAndDefer=function(t,e){t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}};for(var i=0;i<ttq.methods.length;i++)ttq.setAndDefer(ttq,ttq.methods[i]);ttq.instance=function(t){for(var e=ttq._i[t]||[],n=0;n<ttq.methods.length;n++)ttq.setAndDefer(e,ttq.methods[n]);return e},ttq.load=function(e,n){var r="https://analytics.tiktok.com/i18n/pixel/events.js",o=n&&n.partner;ttq._i=ttq._i||{},ttq._i[e]=[],ttq._i[e]._u=r,ttq._t=ttq._t||{},ttq._t[e]=+new Date,ttq._o=ttq._o||{},ttq._o[e]=n||{};n=d.createElement("script");n.type="text/javascript",n.async=!0,n.src=r+"?sdkid="+e+"&lib="+t;e=d.getElementsByTagName("script")[0];e.parentNode.insertBefore(n,e)};
  ttq.load(w.TT_PIXEL_ID);
  ttq.page();
}(window, document, 'ttq');

/* WhatsApp clicks → Contact, same event as the landing page */
document.addEventListener('click', function (e) {
  var a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
  if (!a) return;
  var data = { content_name: 'whatsapp_' + (location.pathname.indexOf('/articles/') === 0 ? 'article' : 'blog') };
  try { window.ttq.track('Contact', data); } catch (err) {}
  (window.dataLayer = window.dataLayer || []).push({ event: 'fe_Contact', content_name: data.content_name });
});
