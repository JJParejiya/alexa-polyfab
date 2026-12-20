/* Alexa Polyfab: enquiry form */
(() => {
  'use strict';
  const { $, $$, track } = window.AP;
  const form = $('[data-enquiry]');
  if (!form) return;
  const el = form.elements;
  const status = $('.status', form);
  const button = $('[type=submit]', form);

  /* campaign attribution, kept for this browser tab only */
  const keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid'];
  const params = new URLSearchParams(location.search);
  try {
    const found = keys.filter((k) => params.get(k)).map((k) => `${k}=${params.get(k).slice(0, 100)}`).join('&');
    if (found) sessionStorage.setItem('ap_utm', found);
    el.utm.value = sessionStorage.getItem('ap_utm') || '';
  } catch { /* storage can be blocked; attribution is optional */ }
  el.source.value = location.pathname;

  const choose = (name) => { const o = [...el.product.options].find((x) => x.text === name); if (o) el.product.value = o.value; };
  $$('[data-product]').forEach((a) => a.addEventListener('click', () => choose(a.dataset.product)));

  const messages = {
    name: 'Enter your name.',
    email: 'Enter an email address like name@company.com.',
    phone: 'Enter a phone number with country code.',
  };
  const valid = {
    name: (v) => v.length > 1,
    email: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v),
    phone: (v) => v.replace(/\D/g, '').length >= 7,
  };
  const check = (name) => {
    const ok = valid[name](el[name].value.trim());
    const err = $(`#${name}-err`);
    err.textContent = ok ? '' : messages[name];
    err.hidden = ok;
    el[name].toggleAttribute('aria-invalid', !ok);
    if (ok) el[name].removeAttribute('aria-describedby');
    else { el[name].setAttribute('aria-invalid', 'true'); el[name].setAttribute('aria-describedby', `${name}-err`); }
    return ok;
  };
  const say = (text, bad) => { status.textContent = text; status.classList.toggle('bad', !!bad); };
  Object.keys(valid).forEach((n) => {
    el[n].addEventListener('change', () => check(n));
    // Clear an error while typing. If it went on leaving the field, the button would move away under the pointer.
    el[n].addEventListener('input', () => {
      if ($(`#${n}-err`).hidden || !valid[n](el[n].value.trim())) return;
      check(n);
      if (!$('.err:not([hidden])', form)) say('');
    });
  });
  const label = $('span', button);
  const busy = (on) => { button.disabled = on; label.textContent = on ? 'Sending…' : 'Request a Quote'; };

  let started = false;
  let token;
  const getToken = () => (token = token || fetch('api/form-token.php', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => { if (j.captcha) captcha(j.captcha); return j.token; }));

  /* Google reCAPTCHA: loaded only when the server says that it is switched on */
  let robot;
  const captcha = ({ key, version }) => {
    robot = robot || new Promise((done, fail) => {
      const box = document.createElement('div');
      box.className = 'cap';
      button.before(box);
      const s = document.createElement('script');
      s.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
      s.onerror = fail;
      s.onload = () => window.grecaptcha.ready(() => {
        try {
          const id = window.grecaptcha.render(box, version === 'v2' ? { sitekey: key } : { sitekey: key, size: 'invisible', badge: 'inline' });
          done({
            answer: () => (version === 'v2' ? window.grecaptcha.getResponse(id) : window.grecaptcha.execute(id, { action: 'enquiry' })),
            again: () => version === 'v2' && window.grecaptcha.reset(id),
          });
        } catch (err) { fail(err); }
      });
      document.head.append(s);
    });
    robot.catch(() => {});
  };
  form.addEventListener('focusin', () => {
    if (started) return;
    started = true;
    track('form_start');
    getToken().catch(() => { token = null; });
  });

  const call = 'Please call +91 98257 91745 or email alexapolyfab2021@gmail.com.';
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (button.disabled) return;
    const bad = Object.keys(valid).filter((n) => !check(n));
    if (bad.length) {
      say(bad.length === 1 ? 'One field needs attention.' : `${bad.length} fields need attention.`, true);
      el[bad[0]].focus();
      track('form_error', { fields: bad.join(',') });
      return;
    }
    busy(true);
    say('');
    try {
      el.token.value = await getToken();
      const body = new FormData(form);
      if (robot) {
        const answer = await (await robot).answer();
        if (!answer) { busy(false); say('Tick the box “I’m not a robot”.', true); return; }
        body.append('captcha', answer);
      }
      const res = await fetch(form.action, { method: 'POST', body, credentials: 'same-origin', headers: { Accept: 'application/json' } });
      const out = await res.json();
      if (!out.ok) throw Object.assign(new Error(out.message || ''), { shown: true, fields: out.fields });
      // The next page shows the reference and counts the enquiry. Nothing personal is passed on.
      try { sessionStorage.setItem('ap_sent', JSON.stringify({ ref: out.ref, product: el.product.value })); } catch { /* the page works without it */ }
      location.assign('thank-you.html');
    } catch (err) {
      busy(false);
      token = null; // each token works once
      if (robot) robot.then((r) => r.again(), () => { robot = null; $('.cap', form)?.remove(); });
      (err.fields || []).forEach((n) => valid[n] && check(n));
      say(err.shown && err.message ? err.message : `Your enquiry was not sent. ${call}`, true);
      track('form_error', { fields: 'server' });
    }
  });
  // Coming back with the browser's Back button: start with a fresh form.
  addEventListener('pageshow', (e) => { if (e.persisted && button.disabled) { form.reset(); token = null; busy(false); } });
})();
