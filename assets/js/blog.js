/* Alexa Polyfab: blog
   1 list: search, groups and more  2 article: contents, reading bar, copy link */
(() => {
  'use strict';
  const { $, $$, calm, track } = window.AP;

  /* 1 list. Without this file every article is in the page and visible. */
  const list = $('[data-list]');
  if (list) {
    const bar = $('[data-blog]');
    const items = $$('li', list);
    const buttons = $$('button', bar);
    const input = $('input', bar);
    const said = $('[role=status]', bar);
    const more = $('.b-m');
    const none = $('.b-n');
    const first = Number(list.dataset.list);
    let key = '';
    let all = false;
    const apply = () => {
      const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hits = items.filter((i) => (!key || i.dataset.cat === key) && words.every((w) => i.dataset.text.includes(w)));
      const free = !key && !words.length;
      items.forEach((i) => { i.hidden = !hits.includes(i) || (free && !all && hits.indexOf(i) >= first); });
      more.hidden = !free || all || hits.length <= first;
      none.hidden = hits.length > 0;
      buttons.forEach((b) => b.setAttribute('aria-pressed', b.dataset.key === key));
      said.textContent = free ? '' : `${hits.length} ${hits.length === 1 ? 'article' : 'articles'}`;
    };
    const change = () => { if (document.startViewTransition && !calm) document.startViewTransition(apply); else apply(); };
    const choose = (k) => { key = buttons.some((b) => b.dataset.key === k) ? k : ''; };
    buttons.forEach((b) => b.addEventListener('click', () => { choose(b.dataset.key); change(); track('blog_filter', { item: b.textContent.trim() }); }));
    let timer;
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 150); });
    more.addEventListener('click', () => {
      all = true;
      apply();
      const next = $('a', items[first]);
      if (next) next.focus({ preventScroll: true });
    });
    // a link such as blog.html#materials opens that group
    const fromHash = () => { if (location.hash.length > 1) { choose(location.hash.slice(1)); apply(); } };
    addEventListener('hashchange', fromHash);
    fromHash();
    apply();
  }

  /* 2 article */
  const copy = $('[data-copy]');
  if (copy) copy.addEventListener('click', () => {
    const done = (ok) => { copy.textContent = ok ? 'Link copied' : 'Copy the address above'; setTimeout(() => { copy.textContent = 'Copy link'; }, 2500); };
    if (navigator.clipboard) navigator.clipboard.writeText(location.href.split('#')[0]).then(() => done(true), () => done(false));
    else done(false);
    track('share');
  });

  const toc = $('.toc');
  if (toc && matchMedia('(max-width: 1199px)').matches) toc.open = false;
  if (toc) {
    const links = $$('a', toc);
    const heads = links.map((a) => document.getElementById(a.hash.slice(1)));
    const body = $('[data-read]');
    const line = document.createElement('i');
    line.className = 'rdg';
    line.setAttribute('aria-hidden', 'true');
    document.body.append(line);
    let now;
    let read = false;
    let wait;
    const look = () => {
      wait = 0;
      const r = body.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight)));
      line.style.setProperty('--p', p.toFixed(4));
      let at = -1;
      heads.forEach((h, i) => { if (h.getBoundingClientRect().top < innerHeight * 0.36) at = i; });
      if (at !== now) { now = at; links.forEach((a, i) => (i === at ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'))); }
      if (p > 0.75 && !read && body.hasAttribute('data-read') && body.closest('article')) { read = true; track('blog_read', { item: document.title.split(' | ')[0] }); }
    };
    addEventListener('scroll', () => { wait = wait || requestAnimationFrame(look); }, { passive: true });
    requestAnimationFrame(look);
  }
})();
