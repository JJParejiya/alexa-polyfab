/* Alexa Polyfab: every page except the home page
   1 thank you  2 product filter  3 scroll motion */
(() => {
  'use strict';
  const { $, $$, calm, motion, split, track } = window.AP;

  /* 1 thank you: show the reference, and count the enquiry once */
  const ref = $('[data-ref]');
  if (ref) {
    try {
      const sent = JSON.parse(sessionStorage.getItem('ap_sent') || 'null');
      if (sent && /^AP-\d{6}-[0-9A-F]{4}$/.test(sent.ref)) {
        $('b', ref).textContent = sent.ref;
        ref.hidden = false;
        const chat = $('[data-chat]');
        chat.href = `https://wa.me/919825791745?text=${encodeURIComponent(`Hello Alexa Polyfab, I sent enquiry ${sent.ref}.`)}`;
        if (!sent.counted) {
          track('generate_lead', { product: String(sent.product || '').slice(0, 60) });
          sessionStorage.setItem('ap_sent', JSON.stringify({ ...sent, counted: true }));
        }
      }
    } catch { /* storage can be blocked; the page is complete without it */ }
  }

  /* a product page was opened */
  const item = $('[data-item]');
  if (item) track('view_item', { item_id: item.dataset.item, item_name: $('[aria-current=page]', item).textContent });

  /* 2 product filter */
  const bar = $('[data-filter]');
  if (bar) {
    const items = $$('.pl');
    const buttons = $$('button', bar);
    const said = $('[role=status]', bar);
    const apply = (b) => {
      const key = b.dataset.key;
      let n = 0;
      items.forEach((i) => { const on = !key || i.dataset.for.split(' ').includes(key); i.hidden = !on; if (on) n++; });
      buttons.forEach((x) => x.setAttribute('aria-pressed', x === b));
      said.textContent = n === items.length ? `All ${n} products` : `${n} of ${items.length} products`;
    };
    buttons.forEach((b) => b.addEventListener('click', () => {
      track('product_filter', { item: b.textContent.trim() });
      if (document.startViewTransition && !calm) document.startViewTransition(() => apply(b));
      else apply(b);
    }));
  }

  /* 3 scroll motion. Nothing is hidden before GSAP is here, so the page also works without it. */
  if (calm) return;
  const below = (el) => el.getBoundingClientRect().top > innerHeight * 0.92;
  const scenes = () => {
    const mm = gsap.matchMedia();

    /* The picture beside the steps moves with the scroll. On the BOPP page printed film is laid over
       the bare fabric. The other products have one value for each step, from 0 to 1: --s1, --s2 ... */
    const film = $('[data-film]');
    if (film) {
      const view = $('.fm-v', film);
      const steps = $$('.st li', film);
      const last = steps.length - 1;
      const count = $('.cnt', view);
      const num = count && count.dataset.count.split(',').map(Number);
      const play = (p) => {
        const q = Math.min(1, Math.max(0, (p - 0.03) / 0.92)) * steps.length;
        const s = steps.map((_, i) => { const t = Math.min(1, Math.max(0, (q - i) / 0.86)); return t * t * (3 - 2 * t); });
        s.forEach((v, i) => view.style.setProperty(`--s${i + 1}`, v.toFixed(4)));
        if (num) {
          const [from, to, up, down] = num;
          const n = from + (to - from) * s[up] * (down ? 1 - s[down] : 1);
          count.textContent = Math.round(n).toLocaleString('en-IN') + count.dataset.unit;
        }
        const now = Math.min(last, Math.floor(q));
        steps.forEach((x, i) => x.classList.toggle('on', i === now));
      };
      const lay = view.classList.contains('sn') ? play : (p) => {
        const e = Math.min(1, Math.max(0, (p - 0.14) / 0.68));
        view.style.setProperty('--e', `${(e * 100).toFixed(2)}%`);
        const now = p < 0.16 ? 0 : p < 0.46 ? 1 : p < 0.84 ? 2 : last;
        steps.forEach((s, i) => s.classList.toggle('on', i === now));
      };
      const run = (trigger) => {
        const at = { p: 0 };
        film.classList.add('driven');
        lay(0);
        gsap.to(at, { p: 1, ease: 'none', onUpdate: () => lay(at.p), scrollTrigger: { ...trigger, scrub: 0.4 } });
      };
      mm.add('(min-width: 1000px)', () => run({ trigger: film, start: () => `top ${$('.site-header').offsetHeight}px`, end: 'bottom bottom' }));
      mm.add('(max-width: 999px) and (min-height: 600px)', () => run({ trigger: steps[0], start: 'top 68%', endTrigger: steps[last], end: 'bottom 72%' }));
    }

    /* headings rise word by word, blocks come up one after another */
    $$('[data-words]').filter(below).forEach((h) => gsap.from(split(h), { yPercent: 110, duration: 0.9, ease: 'power3.out', stagger: 0.07, scrollTrigger: { trigger: h, start: 'top 86%' } }));
    $$('[data-up]').forEach((box) => {
      const kids = [...box.children].filter(below);
      if (!kids.length) return;
      gsap.set(kids, { y: 48, autoAlpha: 0 });
      ScrollTrigger.batch(kids, { start: 'top 92%', once: true, onEnter: (b) => gsap.to(b, { y: 0, autoAlpha: 1, duration: 0.75, ease: 'power3.out', stagger: 0.08, clearProps: 'all' }) });
    });

    /* the product sinks back a little while the page moves over it */
    const hero = $('.p-hero');
    if (hero) mm.add('(min-width: 1000px)', () => { gsap.to('.p-i, .l-i', { yPercent: 7, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } }); });
    if ($('.pk-l')) gsap.from('.pk-l', { xPercent: -9, ease: 'none', scrollTrigger: { trigger: '.pk-l', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    if ($('.pk-r')) gsap.from('.pk-r', { xPercent: 9, ease: 'none', scrollTrigger: { trigger: '.pk-l', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    gsap.fromTo('.ft-w text', { strokeDasharray: 1600, strokeDashoffset: 1600 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top 60%', end: 'bottom bottom', scrub: true } });

    ScrollTrigger.refresh();
  };
  let ran = false;
  addEventListener('laid', () => {
    if (ran) return;
    ran = true;
    motion().then(scenes).catch(() => {});
  });
})();
