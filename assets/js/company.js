/* Alexa Polyfab: company pages
   1 magnifier  2 gallery  3 quote sheet */
(() => {
  'use strict';
  const { $, $$, calm, motion, track } = window.AP;

  /* 1 quality: the magnifier follows the mouse over the fabric */
  const cloth = $('[data-lens]');
  if (cloth && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const glass = $('i', cloth);
    const hero = cloth.parentElement;
    let frame;
    hero.addEventListener('pointermove', (e) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = cloth.getBoundingClientRect();
        const half = glass.offsetWidth / 2;
        if (e.clientX < r.left + r.width * 0.12) return;
        glass.style.setProperty('--x', `${Math.round(Math.min(r.width - half * 0.6, Math.max(half * 1.1, e.clientX - r.left)))}px`);
        glass.style.setProperty('--y', `${Math.round(Math.min(r.height - half * 0.9, Math.max(half * 1.1, e.clientY - r.top)))}px`);
      });
    });
  }

  /* 2 gallery: the range walks past while the page scrolls */
  const shelf = $('[data-shelf]');
  if (shelf && !calm) {
    const row = $('.sh-in', shelf);
    addEventListener('laid', () => motion().then(() => {
      gsap.to(row, { x: () => -Math.max(0, row.getBoundingClientRect().width - innerWidth) * 0.85, ease: 'none', scrollTrigger: { trigger: shelf.parentElement, start: 'top top', end: 'bottom top', scrub: 0.5, invalidateOnRefresh: true } });
    }).catch(() => {}), { once: true });
  }

  /* groups, and a viewer for the large pictures. Without this file a picture opens by itself. */
  const bar = $('[data-gal]');
  if (bar) {
    const items = $$('.wl li');
    const buttons = $$('button', bar);
    const said = $('[role=status]', bar);
    const shown = () => items.filter((i) => !i.hidden);
    const apply = (b) => {
      items.forEach((i) => { i.hidden = !!b.dataset.key && i.dataset.g !== b.dataset.key; });
      buttons.forEach((x) => x.setAttribute('aria-pressed', x === b));
      said.textContent = `${shown().length} pictures`;
    };
    buttons.forEach((b) => b.addEventListener('click', () => {
      track('gallery_filter', { item: b.textContent.trim() });
      if (document.startViewTransition && !calm) document.startViewTransition(() => apply(b));
      else apply(b);
    }));

    const box = $('.lb');
    const frame = $('figure', box);
    const img = $('img', box);
    const text = $('figcaption', box);
    let at = 0;
    const show = (n) => {
      const list = shown();
      at = (n + list.length) % list.length;
      const a = $('a', list[at]);
      img.src = a.href;
      img.alt = $('img', a).alt;
      text.innerHTML = $('span', a).innerHTML;
      frame.className = a.className;
      [1, -1].forEach((d) => { new Image().src = $('a', list[(at + d + list.length) % list.length]).href; });
    };
    items.forEach((i) => $('a', i).addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || !box.showModal) return;
      e.preventDefault();
      show(shown().indexOf(i));
      box.showModal();
      track('gallery_open', { item: img.alt });
    }));
    $('.lb-p', box).addEventListener('click', () => show(at - 1));
    $('.lb-n', box).addEventListener('click', () => show(at + 1));
    $('.x', box).addEventListener('click', () => box.close());
    box.addEventListener('click', (e) => { if (e.target === box) box.close(); });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') show(at - 1);
      if (e.key === 'ArrowRight') show(at + 1);
    });
  }

  /* 3 quote: the sheet beside the form fills in, and the answers become the message */
  const quote = $('[data-quote]');
  if (quote) {
    const form = $('form', quote);
    const el = form.elements;
    const sheet = $('.tk-in', quote);
    const out = (k) => $(`[data-tk="${k}"]`, sheet);
    const pictures = $$('.tk-i picture', sheet);
    const rows = { fill: 'Goes inside', size: 'Size', qty: 'Quantity', material: 'Material', print: 'Print', extras: 'Extras', dest: 'Delivery to' };
    const read = (k) => {
      if (k === 'extras') return $$('[name=extras]:checked', form).map((x) => x.value).join(', ');
      const v = el[k].value.trim();
      return v === 'Not sure' ? '' : v;
    };
    const fill = () => {
      const picked = $('[name=product]:checked', form);
      const id = picked.dataset.id || '';
      const values = Object.keys(rows).map((k) => [k, read(k)]);
      values.forEach(([k, v]) => { out(k).textContent = v; });
      out('product').textContent = id ? picked.value : 'Your requirement';
      sheet.className = `tk-in${id ? ` t-${id}` : ''}`;
      pictures.forEach((p) => { p.hidden = p.dataset.for !== id; });
      const n = values.filter(([, v]) => v).length;
      const said = !id && !n ? 'Choose a product to start' : n === 0 ? 'Add what you know' : n < 4 ? `${n} of 7 details` : `${n} of 7 details. That helps a lot.`;
      if (out('count').textContent !== said) out('count').textContent = said;
      el.message.value = [
        ...values.filter(([, v]) => v).map(([k, v]) => `${rows[k]}: ${v}`),
        el.company.value.trim() && `Company: ${el.company.value.trim()}`,
        el.note.value.trim(),
      ].filter(Boolean).join('\n').slice(0, 2000);
    };
    // a link such as request-quote.html?product=leno opens with that bag chosen
    const want = new URLSearchParams(location.search).get('product');
    const start = want && /^[a-z]+$/.test(want) && $(`[data-id="${want}"]`, form);
    if (start) start.checked = true;
    // the fabric calculator passes its values on as a note
    const note = new URLSearchParams(location.search).get('note');
    if (note) el.note.value = note.slice(0, 300);
    form.addEventListener('input', fill);
    addEventListener('pageshow', fill);
    fill();
  }
})();
