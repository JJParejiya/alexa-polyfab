/* Alexa Polyfab: statistics and advertising tools
   Nothing here runs until an ID is filled in. Then visitors are asked first, and a tool is
   loaded only after they agree. Set-up and the list of events: docs/tracking-guide.md.
   .htaccess must also allow the tools: see "Content-Security-Policy" there. */
(() => {
  'use strict';
  const ID = {
    gtm: '',       // Google Tag Manager, GTM-XXXXXXX. If this is set, add GA4 and Ads inside Tag Manager.
    ga4: '',       // Google Analytics 4, G-XXXXXXXXXX
    ads: '',       // Google Ads, AW-XXXXXXXXX
    adsLead: '',   // Google Ads conversion label for an enquiry
    clarity: '',   // Microsoft Clarity project ID
    meta: '',      // Meta Pixel ID
  };
  const KEEP = 180; // days until visitors are asked again

  const groups = {
    stats: ID.gtm || ID.ga4 || ID.clarity ? ['Statistics', 'Shows us which pages help and which do not.'] : null,
    ads: ID.gtm || ID.ads || ID.meta ? ['Advertising', 'Shows us which advertisement led to an enquiry.'] : null,
  };
  const names = Object.keys(groups).filter((g) => groups[g]);
  if (!names.length) return;

  const AP = window.AP;
  const { $, $$ } = AP;

  /* the choice of the visitor */
  const read = () => {
    try {
      const c = JSON.parse(localStorage.getItem('ap_consent') || 'null');
      return c && Date.now() - c.at < KEEP * 864e5 ? c : null;
    } catch { return null; }
  };
  const write = (c) => { try { localStorage.setItem('ap_consent', JSON.stringify({ ...c, at: Date.now() })); } catch { /* asked again next time */ } };

  /* the tools */
  const load = (src) => {
    const s = document.createElement('script');
    s.async = true;
    s.src = src;
    s.onerror = () => console.warn(`Not loaded: ${src}. Is this address allowed in .htaccess?`);
    document.head.append(s);
  };
  const on = {};       // tools that are running
  const waiting = [];  // events of this page from before the choice
  function gtag() { (window.apGtag = window.apGtag || []).push(arguments); }
  const signals = (c) => ({ analytics_storage: c.stats ? 'granted' : 'denied', ad_storage: c.ads ? 'granted' : 'denied', ad_user_data: c.ads ? 'granted' : 'denied', ad_personalization: c.ads ? 'granted' : 'denied' });

  const start = (c) => {
    if (ID.gtm) {
      if ((c.stats || c.ads) && !on.gtm) {
        on.gtm = true;
        const consent = function () { window.dataLayer.push(arguments); };
        window.dataLayer = window.dataLayer || [];
        consent('consent', 'default', signals(c));
        window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
        load(`https://www.googletagmanager.com/gtm.js?id=${ID.gtm}`);
      }
    } else {
      const ga4 = c.stats && ID.ga4;
      const ads = c.ads && ID.ads;
      if ((ga4 || ads) && !on.gtag) {
        on.gtag = true;
        gtag('consent', 'default', signals(c));
        gtag('js', new Date());
        load(`https://www.googletagmanager.com/gtag/js?id=${ga4 || ads}&l=apGtag`);
      }
      if (on.gtag) gtag('consent', 'update', signals(c));
      if (ga4 && !on.ga4) { on.ga4 = true; gtag('config', ID.ga4); }
      if (ads && !on.ads) { on.ads = true; gtag('config', ID.ads); }
    }
    if (c.stats && ID.clarity && !on.clarity) {
      on.clarity = true;
      window.clarity = window.clarity || function () { (window.clarity.q = window.clarity.q || []).push(arguments); };
      window.clarity('consentv2', { ad_Storage: c.ads ? 'granted' : 'denied', analytics_Storage: 'granted' });
      load(`https://www.clarity.ms/tag/${ID.clarity}`);
    }
    if (c.ads && ID.meta && !on.meta) {
      on.meta = true;
      const f = (window.fbq = window._fbq = function () { f.callMethod ? f.callMethod(...arguments) : f.queue.push(arguments); });
      Object.assign(f, { push: f, loaded: true, version: '2.0', queue: [] });
      load('https://connect.facebook.net/en_US/fbevents.js');
      f('set', 'autoConfig', false, ID.meta); // no automatic reading of form fields or buttons
      f('init', ID.meta);
      f('track', 'PageView');
    }
    waiting.splice(0).forEach((e) => send(...e));
  };

  /* Events go to the tools that are running. Tag Manager reads dataLayer by itself. */
  const META = { generate_lead: 'Lead', view_item: 'ViewContent', whatsapp_click: 'Contact', click_to_call: 'Contact', email_click: 'Contact' };
  const send = (event, data) => {
    if (on.ga4) {
      const { item_id, item_name, ...rest } = data;
      gtag('event', event, { ...(item_name ? { ...rest, items: [{ item_id: item_id || item_name, item_name }] } : data), send_to: ID.ga4 });
    }
    if (on.ads && ID.adsLead && event === 'generate_lead') gtag('event', 'conversion', { send_to: `${ID.ads}/${ID.adsLead}` });
    if (on.meta && META[event]) window.fbq('track', META[event], data.item_name || data.product ? { content_name: data.item_name || data.product } : {});
    if (on.clarity && event !== 'scroll_depth') window.clarity('event', event);
  };
  const push = AP.track;
  let choice = read();
  AP.track = (event, data = {}) => {
    push(event, data);
    if (choice) send(event, data);
    else waiting.push([event, data]);
  };

  /* the question */
  let box;
  const close = () => { box.close ? box.close() : box.removeAttribute('open'); box.remove(); box = null; };
  const save = (c) => {
    const less = choice && names.some((n) => choice[n] && !c[n]);
    choice = c;
    write(c);
    close();
    if (less) { // agreed before, now not any more: remove the cookies and start again without the tools
      document.cookie.split('; ').map((k) => k.split('=')[0]).filter((k) => /^(_ga|_gid|_gcl|_fbp|_fbc|_clck|_clsk)/.test(k)).forEach((k) => {
        ['', location.hostname, '.' + location.hostname.replace(/^www\./, '')].forEach((d) => { document.cookie = `${k}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`; });
      });
      location.reload();
      return;
    }
    start(c);
  };
  const ask = (details) => {
    if (box) return;
    box = document.createElement('dialog');
    box.className = 'ck';
    box.setAttribute('aria-labelledby', 'ck-t');
    box.innerHTML = `<h2 id="ck-t">May we count your visit?</h2>
<p>We would like to use ${groups.stats ? 'statistics' : ''}${groups.stats && groups.ads ? ' and ' : ''}${groups.ads ? 'advertising' : ''} tools. They set cookies. The website works the same without them. <a href="privacy-policy.html#statistics">Privacy policy</a></p>
<div class="ck-g"${details ? '' : ' hidden'}>${names.map((n) => `<label><input type="checkbox" name="${n}"><span><b>${groups[n][0]}</b>${groups[n][1]}</span></label>`).join('')}</div>
<div class="ck-b"><button type="button" data-a="all">Accept</button><button type="button" data-a="none">Reject</button><button type="button" data-a="pick">${details ? 'Save my choice' : 'Choose'}</button></div>`;
    names.forEach((n) => { $(`[name=${n}]`, box).checked = !!(choice && choice[n]); });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (!b) return;
      const list = $('.ck-g', box);
      if (b.dataset.a === 'pick' && list.hidden) { list.hidden = false; b.textContent = 'Save my choice'; $('input', list).focus(); return; }
      save(Object.fromEntries(names.map((n) => [n, b.dataset.a === 'all' || (b.dataset.a === 'pick' && $(`[name=${n}]`, box).checked)])));
    });
    document.body.append(box);
    if (details && box.showModal) box.showModal();
    else if (box.show) { const at = document.activeElement; box.show(); if (at && at !== document.body) at.focus(); else document.activeElement.blur(); }
    else box.setAttribute('open', '');
  };
  // Escape closes the settings and changes nothing.
  document.addEventListener('close', (e) => { if (e.target === box) { box.remove(); box = null; } }, true);

  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'assets/css/consent.css';
  css.onload = () => { if (!choice) ask(false); };
  document.head.append(css);

  $$('[data-consent]').forEach((a) => {
    if (a.closest('li[hidden]')) a.closest('li').hidden = false;
    a.addEventListener('click', (e) => { e.preventDefault(); if (box) { box.remove(); box = null; } ask(true); });
  });
  if (choice) start(choice);
})();
