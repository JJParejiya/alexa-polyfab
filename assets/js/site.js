/* Alexa Polyfab: shared behaviour for every page */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  root.classList.add('js');

  const AP = (window.AP = {
    $, $$,
    calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
    // Analytics events. They only sit in dataLayer until a tag manager is added.
    track(event, data = {}) {
      (window.dataLayer = window.dataLayer || []).push({ event, ...data });
    },
    // Run `on` when the element enters the viewport and `off` when it leaves.
    inView(el, on, off = () => {}) {
      new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? on(el) : off(el))), { rootMargin: '80px' }).observe(el);
    },
    // Run `fn` one time, when the element comes within `margin` of the viewport.
    once(el, margin, fn) {
      const io = new IntersectionObserver((es) => {
        if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(el); }
      }, { rootMargin: margin });
      io.observe(el);
    },
    // Wrap every word of a heading, so the words can rise one after another.
    split(el) {
      el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="wd"><span>${w}</span></span>`).join(' ');
      return $$('.wd > span', el);
    },
    // Load GSAP and ScrollTrigger the first time a scene needs them.
    motion() {
      const add = (name) => new Promise((done, fail) => {
        const s = document.createElement('script');
        s.src = `assets/js/vendor/${name}.min.js`;
        s.onload = done;
        s.onerror = fail;
        document.head.append(s);
      });
      AP.gsap = AP.gsap || add('gsap').then(() => add('ScrollTrigger')).then(measure);
      return AP.gsap;
    },
  });

  const measure = () => {
    gsap.registerPlugin(ScrollTrigger);
    /* The library measures from the top of the page. Smooth scrolling would keep it from
       getting there in time, so it is off while it measures. Reading the value back makes the
       browser apply it at once. */
    ScrollTrigger.addEventListener('refreshInit', () => { root.style.scrollBehavior = 'auto'; return getComputedStyle(root).scrollBehavior; });
    ScrollTrigger.addEventListener('refresh', () => requestAnimationFrame(() => { root.style.scrollBehavior = ''; }));
    /* Opening an answer or a late picture changes the heights below. */
    let height = document.body.offsetHeight;
    let timer;
    new ResizeObserver(() => {
      const now = document.body.offsetHeight;
      if (now === height) return;
      height = now;
      clearTimeout(timer);
      timer = setTimeout(() => ScrollTrigger.refresh(), 200);
    }).observe(document.body);
  };

  /* header */
  const head = $('[data-header]');
  const onScroll = () => head.classList.toggle('stuck', scrollY > 24);
  addEventListener('scroll', onScroll, { passive: true });
  requestAnimationFrame(onScroll);

  /* one button that goes down from the first screen, and back up from anywhere else */
  const go = $('.fab-go');
  const aim = () => {
    const up = scrollY > innerHeight * 0.6;
    if (go.classList.contains('up') === up) return;
    go.classList.toggle('up', up);
    go.setAttribute('aria-label', up ? 'Back to the top of the page' : 'Go to the bottom of the page');
  };
  addEventListener('scroll', aim, { passive: true });
  requestAnimationFrame(aim);
  go.addEventListener('click', () => {
    const up = go.classList.contains('up');
    layOutAll();
    scrollTo({ top: up ? 0 : root.scrollHeight, behavior: AP.calm ? 'auto' : 'smooth' });
  });

  /* desktop menus: hover with a mouse, click or Enter for everyone */
  const menus = $$('[data-menu]');
  const setMenu = (li, open) => {
    li.classList.toggle('open', open);
    $('button', li).setAttribute('aria-expanded', open);
  };
  const closeMenus = (except) => menus.forEach((m) => m !== except && setMenu(m, false));
  menus.forEach((li) => {
    let timer;
    let hovered = false;
    li.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(timer);
      timer = setTimeout(() => { closeMenus(li); setMenu(li, true); hovered = true; }, 90);
    });
    li.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(timer);
      timer = setTimeout(() => { setMenu(li, false); hovered = false; }, 180);
    });
    $('button', li).addEventListener('click', () => {
      const open = hovered || !li.classList.contains('open');
      closeMenus(li);
      setMenu(li, open);
    });
    li.addEventListener('focusout', (e) => { if (e.relatedTarget && !li.contains(e.relatedTarget)) setMenu(li, false); });
    $$('.panel a', li).forEach((a) => a.addEventListener('click', () => { hovered = false; setMenu(li, false); }));
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('[data-menu]')) closeMenus(); });

  /* mobile drawer */
  const drawer = $('#drawer');
  const burger = $('.burger');
  const openDrawer = () => {
    drawer.hidden = false;
    drawer.offsetWidth; // let the browser paint the closed state first
    drawer.classList.add('show');
    document.body.classList.add('locked');
    burger.setAttribute('aria-expanded', 'true');
    $('.x', drawer).focus();
  };
  const closeDrawer = (refocus = true) => {
    if (drawer.hidden) return;
    drawer.classList.remove('show');
    document.body.classList.remove('locked');
    burger.setAttribute('aria-expanded', 'false');
    setTimeout(() => { drawer.hidden = true; }, 350);
    if (refocus) burger.focus();
  };
  burger.addEventListener('click', openDrawer);
  $$('[data-close]', drawer).forEach((b) => b.addEventListener('click', () => closeDrawer()));
  $$('a', drawer).forEach((a) => a.addEventListener('click', () => closeDrawer(false)));
  drawer.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const items = $$('a, button, summary', drawer).filter((i) => i.offsetParent);
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  matchMedia('(min-width: 1200px)').addEventListener('change', (e) => e.matches && closeDrawer(false));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = menus.find((m) => m.classList.contains('open'));
    if (open) { setMenu(open, false); if (open.contains(document.activeElement)) $('button', open).focus(); }
    closeDrawer();
  });

  /* Lay out the lower sections one at a time, so the page responds straight away.
     A link into the page needs every height to be final, so it lays out the rest at once. */
  const waiting = $$('main > section:nth-child(n+3)');
  const laid = () => { if (!waiting.length) dispatchEvent(new Event('laid')); };
  const layOutAll = () => { waiting.splice(0).forEach((s) => s.classList.add('laid')); laid(); };
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 60));
  const layOutNext = () => {
    if (!waiting.length) { laid(); return; }
    waiting.shift().classList.add('laid');
    idle(layOutNext);
  };
  if (location.hash) layOutAll();
  else addEventListener('load', () => idle(layOutNext));
  document.addEventListener('click', (e) => { if (e.target.closest('a[href^="#"]')) layOutAll(); }, true);

  /* Start lazy pictures about one screen before their section arrives. */
  addEventListener('load', () => {
    const near = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      near.unobserve(e.target);
      $$('img[loading=lazy]', e.target).forEach((i) => { i.loading = 'eager'; });
    }), { rootMargin: '900px 0px' });
    $$('main > section').forEach((x) => near.observe(x));
  });

  /* small things */
  $$('[data-year]').forEach((y) => { y.textContent = new Date().getFullYear(); });
  const goods = new Map($$('#pn-mega li a').map((a) => [a.getAttribute('href'), $('b', a).textContent]));
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-ev]');
    if (el) AP.track(el.dataset.ev, { product: el.dataset.product || undefined });
    const a = e.target.closest('a[href$=".html"]');
    const name = a && goods.get(a.getAttribute('href'));
    if (name) AP.track('select_item', { item_name: name, item_list_name: a.closest('header, .drawer') ? 'menu' : a.closest('footer') ? 'footer' : 'page' });
  });
  let deepest = 0;
  addEventListener('scroll', () => {
    const pct = Math.floor((scrollY + innerHeight) / root.scrollHeight * 4) * 25;
    if (pct > deepest) { deepest = pct; AP.track('scroll_depth', { percent: pct }); }
  }, { passive: true });
})();
