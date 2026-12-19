/* Alexa Polyfab: home page interactions and motion
   1 product sheets  2 hero  3 build your bag  4 industries  5 scroll motion */
(() => {
  'use strict';
  const { $, $$, calm, inView, once, motion, track } = window.AP;
  const root = document.documentElement;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* 1 product sheets: native popovers, so the cards work without this file.
     Menu and industry links go to the product and open its sheet as well. */
  $$('[data-spec]').forEach((a) => a.addEventListener('click', () => {
    const sheet = $('#p-' + a.dataset.spec);
    if (sheet.showPopover) setTimeout(() => sheet.showPopover(), calm ? 0 : 420);
  }));
  $$('.sheet').forEach((s) => {
    s.addEventListener('toggle', (e) => {
      const open = e.newState === 'open';
      document.body.classList.toggle('locked', open);
      if (open) { $('.s-t', s).scrollTop = 0; track('view_item', { product: s.id.slice(2) }); }
    });
    $$('a', s).forEach((a) => a.addEventListener('click', () => s.hidePopover()));
  });
  once($('.ex-map'), '0px 0px -18%', (el) => el.classList.add('in'));

  /* 2 hero: six products, one ground each. The old picture is pulled away in tapes,
     every second one up and the others down, like warp on a loom. */
  const hero = $('[data-hero]');
  const slides = $$('.slide', hero);
  const words = $$('.h-w > span', hero);
  const picks = $$('.pick button:not(.hold)', hero);
  const bars = picks.map((b) => $('i', b));
  const hold = $('.hold', hero);
  const TAPES = 10;
  const STAY = 4.6;
  let now = 0;
  let busy = false;
  let clock = null;
  let paused = calm;

  const clip = (p) => {
    const top = [];
    const bottom = [];
    for (let i = 0; i < TAPES; i++) {
      const late = (i * 7) % TAPES / TAPES * 0.45;
      const t = Math.min(1, Math.max(0, (p - late) / 0.55));
      const cut = (t * t * (3 - 2 * t)) * 100;
      const a = i / TAPES * 100;
      const b = (i + 1) / TAPES * 100;
      top.push(`${a}% ${i % 2 ? 0 : cut}%`, `${b}% ${i % 2 ? 0 : cut}%`);
      bottom.unshift(`${b}% ${i % 2 ? 100 - cut : 100}%`, `${a}% ${i % 2 ? 100 - cut : 100}%`);
    }
    return `polygon(${[...top, ...bottom].join(',')})`;
  };
  const setTone = (n) => {
    hero.dataset.tone = slides[n].dataset.tone;
    root.classList.toggle('on-dark', slides[n].dataset.tone === 'fibc');
    root.classList.toggle('on-lime', slides[n].dataset.tone === 'box');
    picks.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
    words.forEach((w, i) => { if (i === n) w.removeAttribute('aria-hidden'); else w.setAttribute('aria-hidden', 'true'); });
  };
  const run = () => {
    clock?.kill();
    if (!window.gsap) return;
    gsap.set(bars, { scaleX: 0 });
    clock = gsap.fromTo(bars[now], { scaleX: 0 }, { scaleX: 1, duration: STAY, ease: 'none', paused: paused || hero.classList.contains('gone'), onComplete: () => show(now + 1) });
  };
  const show = async (to) => {
    const next = (to + slides.length) % slides.length;
    if (next === now || busy) return;
    busy = true;
    const old = slides[now];
    const inn = slides[next];
    inn.hidden = false;
    await $('img', inn).decode().catch(() => {});
    const wOld = words[now];
    const wIn = words[next];
    now = next;
    setTone(next);
    $$('img[loading=lazy]', slides[(next + 1) % slides.length]).forEach((i) => { new Image().src = i.currentSrc || i.src; });
    const done = () => {
      old.hidden = true;
      old.style.cssText = '';
      wOld.classList.remove('on');
      wOld.style.transform = '';
      busy = false;
      run();
    };
    wIn.classList.add('on');
    if (!window.gsap || calm) { wOld.classList.remove('on'); done(); return; }
    clock?.kill();
    gsap.set(old, { zIndex: 2 });
    gsap.set(inn, { zIndex: 1 });
    const cut = { p: 0 };
    gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: done })
      .to(cut, { p: 1, duration: 1.25, ease: 'power1.inOut', onUpdate: () => { old.style.clipPath = clip(cut.p); } }, 0)
      .fromTo($('img', inn), { yPercent: 9, scale: 0.93 }, { yPercent: 0, scale: 1, duration: 1.35, clearProps: 'transform' }, 0.1)
      .fromTo(wOld, { yPercent: 0 }, { yPercent: -115, duration: 0.45, ease: 'power2.in' }, 0)
      .fromTo(wIn, { yPercent: 115 }, { yPercent: 0, duration: 0.8, clearProps: 'transform' }, 0.46);
  };
  picks.forEach((b, i) => b.addEventListener('click', () => { show(i); track('hero_pick', { item: b.textContent.trim() }); }));
  const setHold = (on) => {
    paused = on;
    hold.classList.toggle('off', on);
    hold.setAttribute('aria-label', on ? 'Play the slides' : 'Pause the slides');
    if (clock) clock.paused(on);
  };
  hold.addEventListener('click', () => setHold(!paused));
  if (calm) setHold(true);

  /* 3 build your bag: the choices become part of the enquiry */
  const opts = $('[data-opts]');
  const oBtns = $$('.op-g button', opts);
  const said = $('[data-picked]', opts);
  const chosen = () => oBtns.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => $('b', b).textContent);
  const lines = $('.op-l', opts);
  const drawLines = () => {
    const box = lines.getBoundingClientRect();
    const im = $('.op-bag img', opts);
    if (!box.width || !im.naturalWidth) return;
    // layout boxes, so a running animation does not move the points; the picture sits inside its box
    const k = Math.min(im.offsetWidth / im.naturalWidth, im.offsetHeight / im.naturalHeight);
    const w = im.naturalWidth * k;
    const h = im.naturalHeight * k;
    const frame = $('.op-bag', opts);
    const x0 = frame.offsetLeft + im.offsetLeft + (im.offsetWidth - w) / 2;
    const y0 = frame.offsetTop + im.offsetTop + (im.offsetHeight - h) / 2;
    oBtns.forEach((b, i) => {
      const g = lines.children[i];
      const r = b.getBoundingClientRect();
      const left = i < 6;
      const sx = (left ? r.right : r.left) - box.left;
      const sy = r.top + r.height / 2 - box.top;
      const ex = x0 + w * b.dataset.x / 100;
      const ey = y0 + h * b.dataset.y / 100;
      const mx = sx + (ex - sx) * 0.45;
      g.firstChild.setAttribute('d', `M${sx} ${sy}C${mx} ${sy} ${mx} ${ey} ${ex} ${ey}`);
      g.lastChild.setAttribute('cx', ex);
      g.lastChild.setAttribute('cy', ey);
      g.lastChild.setAttribute('r', 5 * parseFloat(getComputedStyle(root).fontSize) / 16);
    });
  };
  lines.innerHTML = oBtns.map(() => '<g><path pathLength="1"/><circle/></g>').join('');
  const lineFor = (b, on) => lines.children[oBtns.indexOf(b)].classList.toggle('on', on);
  oBtns.forEach((b) => {
    const picked = () => b.getAttribute('aria-pressed') === 'true';
    b.addEventListener('click', () => {
      b.setAttribute('aria-pressed', !picked());
      lineFor(b, picked());
      const list = chosen();
      said.textContent = list.length ? `${list.length} chosen: ${list.join(', ')}` : 'Nothing chosen yet';
    });
    b.addEventListener('pointerenter', () => lineFor(b, true));
    b.addEventListener('pointerleave', () => lineFor(b, picked()));
    b.addEventListener('focus', () => lineFor(b, true));
    b.addEventListener('blur', () => lineFor(b, picked()));
  });
  $('[data-addopts]', opts).addEventListener('click', () => {
    const note = $('#message');
    const list = chosen();
    const rest = note.value.split('\n').filter((l) => !l.startsWith('Options: ')).join('\n').trim();
    note.value = [list.length ? `Options: ${list.join(', ')}` : '', rest].filter(Boolean).join('\n');
  });
  new ResizeObserver(drawLines).observe($('.op-g', opts));
  $('.op-bag img', opts).addEventListener('load', drawLines);

  /* 4 industries: the matching bag follows the pointer */
  const peek = $('.peek');
  const follow = () => {
    const list = $('.inds ul');
    const x = gsap.quickTo(peek, 'x', { duration: 0.6, ease: 'power3' });
    const y = gsap.quickTo(peek, 'y', { duration: 0.6, ease: 'power3' });
    const turn = gsap.quickTo(peek, 'rotation', { duration: 0.6, ease: 'power3' });
    let last = 0;
    gsap.set(peek, { scale: 0.6, autoAlpha: 0 });
    list.addEventListener('pointermove', (e) => {
      x(Math.min(innerWidth - peek.offsetWidth - 24, e.clientX + 40));
      y(Math.min(innerHeight - peek.offsetHeight - 24, Math.max(90, e.clientY - peek.offsetHeight / 2)));
      turn(Math.max(-10, Math.min(10, (e.clientX - last) * 0.9)));
      last = e.clientX;
    });
    list.addEventListener('pointerenter', (e) => {
      gsap.set(peek, { x: e.clientX + 40, y: e.clientY - 160 });
      gsap.to(peek, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(1.6)', overwrite: 'auto' });
    });
    list.addEventListener('pointerleave', () => gsap.to(peek, { scale: 0.6, autoAlpha: 0, duration: 0.25, overwrite: 'auto' }));
    $$('a', list).forEach((a) => a.addEventListener('pointerenter', () => $$('div', peek).forEach((d) => d.classList.toggle('on', d.dataset.id === a.dataset.spec))));
  };

  /* Start lazy pictures about one screen before their section arrives. */
  addEventListener('load', () => {
    const near = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      near.unobserve(e.target);
      $$('img[loading=lazy]', e.target).forEach((i) => { i.loading = 'eager'; });
    }), { rootMargin: '900px 0px' });
    $$('main > section').forEach((s) => near.observe(s));
  });

  /* 5 scroll motion. Nothing is hidden before GSAP is here, so the page also works without it. */
  if (calm) return;
  const split = (el) => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map((w) => `<span class="wd"><span>${w}</span></span>`).join(' ');
    return $$('.wd > span', el);
  };
  const below = (el) => el.getBoundingClientRect().top > innerHeight * 0.92;

  const scenes = () => {
    /* The library measures from the top of the page. Smooth scrolling would keep it from
       getting there in time, so it is off while it measures. Reading the value back makes the
       browser apply it at once. */
    ScrollTrigger.addEventListener('refreshInit', () => { root.style.scrollBehavior = 'auto'; return getComputedStyle(root).scrollBehavior; });
    ScrollTrigger.addEventListener('refresh', () => requestAnimationFrame(() => { root.style.scrollBehavior = ''; }));
    const mm = gsap.matchMedia();
    const st = (trigger, start, end, scrub = true) => ({ trigger, start, end, scrub });

    /* headings rise word by word */
    $$('[data-words]').filter(below).forEach((h) => gsap.from(split(h), { yPercent: 110, duration: 0.9, ease: 'power3.out', stagger: 0.07, scrollTrigger: { trigger: h, start: 'top 86%' } }));

    /* the sentence about the company fills with ink */
    const say = $('[data-fill]');
    say.innerHTML = say.textContent.trim().split(/\s+/).map((w) => `<span class="dim">${w}</span>`).join(' ');
    const ws = $$('span', say);
    ScrollTrigger.create({ ...st(say, 'top 78%', 'bottom 42%'), onUpdate: (s) => ws.forEach((w, i) => w.classList.toggle('dim', i / ws.length >= s.progress)), onRefresh: (s) => ws.forEach((w, i) => w.classList.toggle('dim', i / ws.length >= s.progress)) });

    /* the numbers count up once */
    $$('[data-count]').forEach((n) => {
      const end = +n.textContent.replace(',', '');
      const c = { v: 0 };
      once(n, '0px 0px -8%', () => gsap.to(c, { v: end, duration: 1.6, ease: 'power3.out', onUpdate: () => { n.textContent = Math.round(c.v).toLocaleString('en-US'); } }));
    });

    mm.add('(min-width: 700px)', () => {
      root.classList.add('driven');
      /* hero sinks back as the page slides over it */
      gsap.to('.slides', { yPercent: 8, scale: 1.04, ease: 'none', scrollTrigger: st('.about', 'top bottom', 'top top') });
      gsap.to('.hero-in', { yPercent: -10, ease: 'none', scrollTrigger: st('.about', 'top bottom', 'top top') });
      /* the store of rolls opens from a window to the full screen */
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: st('[data-grow]', 'top 85%', 'bottom bottom') })
        .fromTo('.grow-p', { clipPath: 'inset(9% 12% 9% 12% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 0px)', duration: 0.62 }, 0)
        .fromTo('.grow-p img', { scale: 1.3 }, { scale: 1, duration: 1 }, 0)
        .fromTo('.figs > div', { autoAlpha: 0, y: 60 }, { autoAlpha: 1, y: 0, duration: 0.16, stagger: 0.05 }, 0.6);
      return () => root.classList.remove('driven');
    });

    /* cards come up one after another, the product a little later than its ground */
    $$('.card').filter(below).forEach((c, i) => {
      const tl = gsap.timeline({ scrollTrigger: { trigger: c, start: 'top 92%' } });
      tl.from(c, { y: 70, autoAlpha: 0, duration: 0.8, ease: 'power3.out', delay: (i % 3) * 0.08, clearProps: 'all' });
      if (c.id !== 'item-rolls') tl.from($('picture', c), { y: 60, duration: 0.9, ease: 'power3.out', clearProps: 'all' }, '<.1');
    });

    /* how it is made: the production line runs past while the steps scroll by */
    const line = $('[data-line]');
    const view = $('.line-view', line);
    const belt = $('.line-svg', line);
    const steps = $$('.line-steps li', line);
    const last = steps.length - 1;
    line.classList.add('driven');
    view.classList.add('driven');
    view.removeAttribute('tabindex');
    // distance from the first station in the middle of the view to the last one
    const shift = () => {
      const cell = belt.getBoundingClientRect().width / steps.length;
      const from = (view.clientWidth - cell) / 2;
      return { from: Math.min(0, from), to: from - cell * last };
    };
    const mark = (p) => steps.forEach((li, i) => li.classList.toggle('on', i === Math.round(p * last)));
    const roll = (trigger) => gsap.fromTo(belt, { x: () => shift().from }, { x: () => shift().to, ease: 'none', scrollTrigger: { ...trigger, scrub: 0.5, invalidateOnRefresh: true, onUpdate: (s) => mark(s.progress) } });
    mm.add('(min-width: 1000px)', () => { roll({ trigger: line, start: () => `top ${$('.site-header').offsetHeight}px`, end: 'bottom bottom' }); });
    mm.add('(max-width: 999px)', () => { roll({ trigger: steps[0], start: 'top 45%', endTrigger: steps[last], end: 'top 45%' }); });
    inView(line, () => line.classList.add('go-on'), () => line.classList.remove('go-on'));

    /* the lines reach out from the bag */
    mm.add('(min-width: 1000px)', () => {
      drawLines();
      gsap.from('.op-l path', { strokeDasharray: 1, strokeDashoffset: 1, duration: 1.1, ease: 'power2.inOut', stagger: 0.05, scrollTrigger: { trigger: '.op-g', start: 'top 62%' }, clearProps: 'all' });
      gsap.from('.op-l circle', { scale: 0, transformOrigin: '50% 50%', duration: 0.4, stagger: 0.05, delay: 0.7, scrollTrigger: { trigger: '.op-g', start: 'top 62%' }, clearProps: 'all' });
    });
    gsap.from('.op-bag img', { y: 90, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.op-g', start: 'top 72%' }, clearProps: 'all' });

    /* the quality picture is woven in, tape by tape */
    const comb = $('[data-comb]');
    if (below(comb)) {
      const c = { p: 1 };
      const pic = $('picture', comb);
      pic.style.clipPath = clipIn(1);
      gsap.to(c, { p: 0, duration: 1.5, ease: 'power1.inOut', scrollTrigger: { trigger: comb, start: 'top 72%' }, onUpdate: () => { pic.style.clipPath = clipIn(c.p); }, onComplete: () => { pic.style.clipPath = ''; } });
    }
    gsap.fromTo('[data-comb] img', { scale: 1.16, yPercent: -5 }, { scale: 1.16, yPercent: 5, ease: 'none', scrollTrigger: st(comb, 'top bottom', 'bottom top') });
    gsap.from('.cert', { y: 90, rotation: 7, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.cert', start: 'top 92%' } });
    gsap.from('.q-t li', { y: 24, autoAlpha: 0, duration: 0.5, ease: 'power2.out', stagger: 0.06, scrollTrigger: { trigger: '.q-t ul', start: 'top 88%' } });

    /* the range walks in from both sides of the form */
    gsap.from('.pk-l', { xPercent: -9, ease: 'none', scrollTrigger: st('.pk-l', 'top bottom', 'bottom bottom') });
    gsap.from('.pk-r', { xPercent: 9, ease: 'none', scrollTrigger: st('.pk-l', 'top bottom', 'bottom bottom') });

    /* the name at the very end draws itself */
    gsap.fromTo('.ft-w text', { strokeDasharray: 1600, strokeDashoffset: 1600 }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: st('.foot', 'top 60%', 'bottom bottom') });

    if (fine) follow();

    /* Some scenes make their section taller, so everything is measured once more at the end. */
    ScrollTrigger.refresh();

    /* Opening an answer or a late picture changes the heights below. */
    let height = document.body.offsetHeight;
    let timer;
    new ResizeObserver(() => {
      const h = document.body.offsetHeight;
      if (h === height) return;
      height = h;
      clearTimeout(timer);
      timer = setTimeout(() => ScrollTrigger.refresh(), 200);
    }).observe(document.body);
  };
  /* tapes that close: odd ones come from above, even ones from below */
  function clipIn(p) {
    const pts = [];
    for (let i = 0; i < TAPES; i++) {
      const late = (i * 7) % TAPES / TAPES * 0.45;
      const t = Math.min(1, Math.max(0, (1 - p - late) / 0.55));
      const on = (t * t * (3 - 2 * t)) * 100;
      const a = i / TAPES * 100;
      const b = (i + 1) / TAPES * 100 + 0.15;
      const top = i % 2 ? 0 : 100 - on;
      const end = i % 2 ? on : 100;
      pts.push(`${a}% 0%`, `${a}% ${top}%`, `${a}% ${end}%`, `${b}% ${end}%`, `${b}% ${top}%`, `${a}% ${top}%`, `${a}% 0%`);
    }
    return `polygon(${pts.join(',')})`;
  }

  addEventListener('laid', () => {
    if (scenes.ran) return;
    scenes.ran = true;
    motion().then(() => {
      scenes();
      run();
      // once the page covers the first screen, it rests
      let resting = false;
      const rest = () => {
        const on = scrollY >= hero.offsetHeight;
        if (on === resting) return;
        resting = on;
        hero.classList.toggle('gone', on);
        clock?.paused(on || paused);
      };
      addEventListener('scroll', rest, { passive: true });
      rest();
    }).catch(() => {});
  });
})();
