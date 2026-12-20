/* Alexa Polyfab: resource pages
   1 search in a list  2 fabric calculator  3 selection guide */
(() => {
  'use strict';
  const { $, $$, calm, track } = window.AP;

  /* 1 search: hides the entries that do not contain every word */
  $$('[data-find]').forEach((input) => {
    const items = $$(input.dataset.find);
    const text = items.map((i) => i.textContent.toLowerCase());
    const said = input.parentElement.querySelector('[role=status]');
    const start = said.textContent;
    const none = $('.b-n');
    let timer;
    const apply = () => {
      const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      items.forEach((item, i) => {
        const on = words.every((w) => text[i].includes(w));
        item.hidden = !on;
        if (item.tagName === 'DETAILS') item.open = on && words.length > 0 && n < 3;
        if (on) n++;
      });
      $$('.q-l .faq').forEach((g) => { g.hidden = !$('details:not([hidden])', g); });
      if (none) none.hidden = n > 0;
      said.textContent = words.length ? `${n} found` : start;
      if (words.length) track('site_search', { area: location.pathname.split('/').pop() });
    };
    input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 180); });
  });

  /* 2 fabric calculator */
  const calc = $('[data-calc]');
  if (calc) {
    const v = (id) => Number($(`#${id}`, calc).value);
    const canvas = $('canvas', calc);
    const g = canvas.getContext('2d');
    const S = canvas.width;
    const shade = (x0, y0, x1, y1, c) => { const l = g.createLinearGradient(x0, y0, x1, y1); c.forEach(([p, k]) => l.addColorStop(p, k)); return l; };
    const draw = (den, warp, weft, coat) => {
      // a tape of 0.04 mm polypropylene: its width follows from the denier
      const mm = den / 9000 / 1000 / 0.91 / 0.04 * 1000;
      const px = S / 25.4;
      const cw = S / warp;
      const ch = S / weft;
      const tw = Math.min(cw * 0.97, mm * px);
      const th = Math.min(ch * 0.97, mm * px);
      g.fillStyle = '#083d27';
      g.fillRect(0, 0, S, S);
      const up = shade(0, 0, tw, 0, [[0, '#c6ccb9'], [0.3, '#f3f5ea'], [0.6, '#fff'], [1, '#bfc6b1']]);
      const across = shade(0, 0, 0, th, [[0, '#cdd3bf'], [0.35, '#fbfcf6'], [0.65, '#fff'], [1, '#b9c1aa']]);
      const one = (x, y, h) => {
        g.save();
        if (h) { g.translate(x * cw - cw * 0.06, y * ch + (ch - th) / 2); g.fillStyle = across; g.fillRect(0, 0, cw * 1.12, th); } else { g.translate(x * cw + (cw - tw) / 2, y * ch - ch * 0.06); g.fillStyle = up; g.fillRect(0, 0, tw, ch * 1.12); }
        // the tape bends down at both ends
        const len = (h ? cw : ch) * 1.12;
        g.fillStyle = h ? shade(0, 0, len, 0, [[0, 'rgb(8 61 39 / .5)'], [0.2, 'rgb(8 61 39 / 0)'], [0.8, 'rgb(8 61 39 / 0)'], [1, 'rgb(8 61 39 / .5)']]) : shade(0, 0, 0, len, [[0, 'rgb(8 61 39 / .5)'], [0.2, 'rgb(8 61 39 / 0)'], [0.8, 'rgb(8 61 39 / 0)'], [1, 'rgb(8 61 39 / .5)']]);
        if (h) g.fillRect(0, 0, len, th); else g.fillRect(0, 0, tw, len);
        g.restore();
      };
      for (const top of [false, true]) for (let y = 0; y < weft; y++) for (let x = 0; x < warp; x++) one(x, y, ((x + y) % 2 === 0) === top);
      if (coat) {
        g.fillStyle = shade(0, 0, S, S * 0.8, [[0, 'rgb(255 255 255 / 0)'], [0.36, 'rgb(255 255 255 / .06)'], [0.44, `rgb(255 255 255 / ${0.3 + coat / 70})`], [0.54, 'rgb(255 255 255 / .08)'], [1, 'rgb(255 255 255 / .2)']]);
        g.fillRect(0, 0, S, S);
        g.fillStyle = `rgb(166 206 57 / ${coat / 260})`;
        g.fillRect(0, 0, S, S);
      }
    };
    let frame;
    const run = () => {
      const [den, warp, weft, coat, w, l] = ['cd', 'cw', 'cf', 'cc', 'cx', 'cy'].map(v);
      const gsm = den * (warp + weft) / 228.6;
      const all = gsm + coat;
      $('[data-gsm]', calc).textContent = Math.round(gsm);
      $('[data-all]', calc).textContent = Math.round(all);
      $('[data-bag]', calc).textContent = Math.round(2 * w * l * 0.00064516 * all);
      const note = `Fabric from the calculator: ${den} denier, ${warp} x ${weft} mesh, about ${Math.round(all)} g/m2${coat ? ` including ${coat} g/m2 coating` : ''}. Bag ${w} x ${l} inch.`;
      $('[data-ask]', calc).href = `request-quote.html?note=${encodeURIComponent(note)}`;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => draw(den, warp, weft, coat));
    };
    $$('input', calc).forEach((i) => i.addEventListener('input', () => {
      $(`[data-out=${i.id}]`, calc).textContent = Number(i.value).toLocaleString('en-IN') + i.dataset.unit;
      run();
    }));
    let used = false;
    calc.addEventListener('change', () => { if (!used) { used = true; track('calculator_use'); } });
    run();
  }

  /* 3 selection guide. The table on the page gives the same answers. */
  const pick = $('[data-pick]');
  if (pick) {
    const form = $('form', pick);
    const panels = $$('[data-bag]', pick);
    const said = $('[data-said]', pick);
    const product = $('.contact select[name=product]');
    const rule = ({ in: what, kg, fill, go }) => {
      const ask = [];
      const add = (...t) => t.forEach((x) => !ask.includes(x) && ask.push(x));
      let id = '';
      if (!what) {
        if (kg === 'l') id = 'fibc';
        else if (fill === 'auto') id = 'valve';
        else if (go === 'shelf') id = 'bopp';
        else if (kg || fill || go) id = 'sacks';
        else return { id, ask };
      } else if (what === 'cloth') { id = 'rolls'; add('Tube or slit'); } else if (what === 'fresh') { id = 'leno'; add('Printed label strip'); } else if (what === 'goods') { id = kg === 'l' ? 'courier' : 'box'; add(kg === 'l' ? 'Numbered seal' : 'Zip and handles'); } else if (what === 'parcel') { id = 'courier'; add('Numbered seal'); } else if (kg === 'l') id = 'fibc';
      else if (what === 'sand') { id = 'cement'; add('Double stitch'); } else if (fill === 'auto' && what !== 'grain') id = 'valve';
      else if (go === 'shelf') id = 'bopp';
      else if (what === 'powder') id = 'liner';
      else if (what === 'pellet') id = go === 'yard' || go === 'sea' ? 'liner' : 'sacks';
      else id = 'sacks';
      if (id === 'fibc') add(what === 'powder' ? 'LDPE liner' : 'Filling spout', 'Safety factor 5:1 or 6:1');
      if (id === 'valve') add(what === 'powder' || !what ? 'Micro-perforation' : 'Self-closing valve');
      if (id === 'bopp') add('Up to 8 colours', 'Side gusset');
      if (id === 'liner') add('LDPE or HDPE liner');
      if (id === 'sacks' && what === 'grain' && go !== 'sea') add('Plain fabric that breathes');
      if (go === 'yard') add('UV stabiliser');
      if (go === 'sea' && ['sacks', 'bopp', 'fibc', 'cement'].includes(id)) add('Lamination or liner');
      if (go === 'dry' && ['sacks', 'bopp', 'liner'].includes(id)) add('Anti-slip weave for high stacks');
      return { id, ask };
    };
    let last = '';
    const show = () => {
      const { id, ask } = rule(Object.fromEntries(new FormData(form)));
      const panel = panels.find((p) => p.dataset.bag === id);
      const swap = () => {
        panels.forEach((p) => { p.hidden = p !== panel; });
        pick.className = `sg t-${id || 'sacks'}`;
        const list = $('.sg-a', panel);
        if (list) list.innerHTML = ask.map((t) => `<span>${t}</span>`).join('');
      };
      swap();
      if (!id) { last = ''; said.textContent = ''; return; }
      said.textContent = `${$('h2', panel).textContent}. Ask for: ${ask.join(', ')}.`;
      if (id !== last) {
        last = id;
        track('selector_result', { item: id });
        if (product) { const o = [...product.options].find((x) => x.text === $('h2', panel).textContent); if (o) product.value = o.value; }
      }
      // on a phone the answer is below the questions: show it after the last one
      if (form.querySelectorAll('input:checked').length === 4 && matchMedia('(max-width: 999px)').matches) $('.sg-r', pick).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
    };
    form.addEventListener('change', show);
    form.addEventListener('reset', () => setTimeout(show));
    form.addEventListener('submit', (e) => e.preventDefault());
    $$('picture img', pick).forEach((i) => { i.loading = 'lazy'; });
    show();
  }
})();
