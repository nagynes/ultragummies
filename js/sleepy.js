/* GummyZZZ — sleepy letters.
   Random letters across the page doze off: some nod, some slump and snore Z's,
   some pull a blanket up, some pull an eye mask down. Click one to wake it. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROOTS = document.querySelectorAll('[data-sleepy]');
  const SKIP = new Set(['SCRIPT', 'STYLE', 'BUTTON', 'INPUT', 'SVG', 'svg']);
  const TALL = /[A-Zbdfhklt0-9!?'"[\]]/;           // letters whose "eyes" sit higher
  const STYLES = ['zzz', 'blanket', 'mask', 'nod', 'blanket', 'zzz', 'mask'];

  /* ---------- 1. split a few words per text block into letters ---------- */
  const letters = [];
  const wrapWord = (word) => {
    const w = document.createElement('span');
    w.className = 'w';
    for (const ch of word) {
      const l = document.createElement('span');
      l.className = 'l';
      l.textContent = ch;
      if (/[A-Za-z]/.test(ch)) letters.push(l);
      w.appendChild(l);
    }
    return w;
  };

  ROOTS.forEach((root) => {
    const isHeading = (el) => /^H[1-3]$/.test(el.tagName) || el.classList.contains('pivot__big');
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        for (let p = n.parentElement; p && p !== root.parentElement; p = p.parentElement) {
          if (SKIP.has(p.tagName) || p.classList.contains('ph') || p.classList.contains('stars') || p.classList.contains('seal')) return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    nodes.forEach((node) => {
      const parts = node.nodeValue.split(/(\s+)/);
      const heading = isHeading(node.parentElement.closest('h1,h2,h3,.pivot__big') || node.parentElement);
      const rate = heading ? 0.45 : 0.16;            // headings get sleepier
      let changed = false;
      const frag = document.createDocumentFragment();
      parts.forEach((part) => {
        if (/^\s*$/.test(part) || part.length < 3 || Math.random() > rate) {
          frag.appendChild(document.createTextNode(part));
        } else {
          frag.appendChild(wrapWord(part));
          changed = true;
        }
      });
      if (changed) node.parentNode.replaceChild(frag, node);
    });
  });

  /* ---------- 2. track which letters are on screen ---------- */
  const visible = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
  }, { rootMargin: '-8% 0px -8% 0px' });
  letters.forEach((l) => io.observe(l));

  /* ---------- 3. sleep / wake ---------- */
  const asleep = new Map();   // letter -> { timer, zTimer }
  let paused = false;

  const spawnZ = (l) => {
    const z = document.createElement('span');
    z.className = 'zz';
    z.setAttribute('aria-hidden', 'true');
    z.textContent = Math.random() < 0.3 ? 'zz' : 'z';
    z.style.left = 55 + Math.random() * 25 + '%';
    z.style.fontSize = 0.32 + Math.random() * 0.2 + 'em';
    l.appendChild(z);
    z.addEventListener('animationend', () => z.remove());
  };

  const prop = (l, cls) => {
    const el = document.createElement('span');
    el.className = cls + (TALL.test(l.textContent) ? '' : ' is-low');
    el.setAttribute('aria-hidden', 'true');
    l.appendChild(el);
    return el;
  };

  function sleep(l, style = STYLES[(Math.random() * STYLES.length) | 0], ms) {
    if (asleep.has(l)) return;
    const st = { style, props: [] };
    l.classList.add('is-asleep');
    l.classList.remove('startle');
    if (style === 'nod') l.classList.add('s-nod');
    if (style === 'zzz') l.classList.add('s-slump');
    if (style === 'blanket') { l.classList.add('s-blanket'); st.props.push(prop(l, 'blanket')); }
    if (style === 'mask') { l.classList.add('s-mask'); st.props.push(prop(l, 'mask')); }
    // snorers and the tucked-in ones breathe out Z's
    if (style === 'zzz' || style === 'blanket' || (style === 'mask' && Math.random() < 0.5)) {
      setTimeout(() => spawnZ(l), 500);
      st.zTimer = setInterval(() => spawnZ(l), 950 + Math.random() * 500);
    }
    st.timer = ms === Infinity ? null : setTimeout(() => wake(l), ms || 4500 + Math.random() * 6000);
    asleep.set(l, st);
  }

  function wake(l, startled) {
    const st = asleep.get(l);
    if (!st) return;
    clearTimeout(st.timer);
    clearInterval(st.zTimer);
    st.props.forEach((p) => { p.classList.add('out'); p.addEventListener('animationend', () => p.remove(), { once: true }); });
    l.classList.remove('is-asleep', 's-nod', 's-slump', 's-blanket', 's-mask');
    if (startled) { void l.offsetWidth; l.classList.add('startle'); }
    asleep.delete(l);
  }

  // click a sleeping letter to wake it with a jolt
  document.addEventListener('click', (e) => {
    const l = e.target.closest && e.target.closest('.l.is-asleep');
    if (l) wake(l, true);
  });
  document.addEventListener('animationend', (e) => {
    if (e.target.classList && e.target.classList.contains('startle')) e.target.classList.remove('startle');
  });

  /* ---------- 4. the scheduler: the longer you sit still, the sleepier it gets ---------- */
  let lastMove = performance.now();
  ['pointermove', 'scroll', 'keydown', 'touchstart'].forEach((ev) =>
    addEventListener(ev, () => { lastMove = performance.now(); }, { passive: true }));

  const pick = () => {
    const pool = [...visible].filter((l) => !asleep.has(l));
    return pool.length ? pool[(Math.random() * pool.length) | 0] : null;
  };

  const tick = () => {
    if (paused || document.hidden) return;
    const idle = (performance.now() - lastMove) / 1000;
    const vw = innerWidth;
    const base = vw < 760 ? 3 : 6;
    const max = Math.min(base + Math.floor(idle / 4) * 2, base * 3);   // idle = drowsier page
    const awakeOnScreen = [...asleep.keys()].filter((l) => visible.has(l)).length;
    if (awakeOnScreen < max) {
      const l = pick();
      if (l) sleep(l);
    }
  };

  if (reduce) {
    // no motion: tuck in a handful of letters, still and quiet
    letters.filter((_, i) => i % 23 === 7).slice(0, 14).forEach((l, i) =>
      sleep(l, i % 2 ? 'blanket' : 'mask', Infinity));
    document.querySelectorAll('.zz').forEach((z) => z.remove());
    asleep.forEach((st) => clearInterval(st.zTimer));
  } else {
    // a few letters in the hero are already dozing when the page loads
    const heroLetters = letters.filter((l) => l.closest('.pdp'));
    ['blanket', 'zzz', 'mask'].forEach((s, i) => {
      const l = heroLetters[Math.floor((heroLetters.length / 3) * i + Math.random() * (heroLetters.length / 3))];
      if (l) setTimeout(() => sleep(l, s), 700 + i * 650);
    });
    setInterval(tick, 900);
  }

  /* ---------- 5. pause switch in the footer ---------- */
  const btn = document.getElementById('letters-toggle');
  btn && btn.addEventListener('click', () => {
    paused = !paused;
    btn.setAttribute('aria-pressed', String(paused));
    btn.textContent = paused ? 'Let the letters doze again' : 'Pause the sleepy letters';
    if (paused) [...asleep.keys()].forEach((l) => wake(l, true));
  });

  /* ---------- 6. ZZZ MODE: the whole page goes to sleep ---------- */
  const zzz = document.getElementById('zzz');
  const zs = zzz.querySelector('.zzz__zs');
  let zTimer = null, lastFocus = null, pausedBefore = false;

  const bigZ = () => {
    const z = document.createElement('span');
    z.className = 'bigz';
    z.textContent = 'Z';
    const mask = zzz.querySelector('.zzz__mask').getBoundingClientRect();
    z.style.left = mask.left + mask.width * (0.78 + Math.random() * 0.12) + 'px';
    z.style.top = mask.top + mask.height * 0.15 + 'px';
    z.style.fontSize = 28 + Math.random() * 60 + 'px';
    z.style.setProperty('--dx', 40 + Math.random() * 160 + 'px');
    zs.appendChild(z);
    z.addEventListener('animationend', () => z.remove());
  };

  function pageSleep() {
    if (!zzz.hidden) return;
    lastFocus = document.activeElement;
    pausedBefore = paused;
    paused = true;                                   // the scheduler stops; we take over
    document.body.classList.add('page-dozing');
    // 1. every letter on screen yawns and tucks in, one after another
    const onScreen = [...visible].sort(() => Math.random() - 0.5).slice(0, reduce ? 0 : 60);
    onScreen.forEach((l, i) => setTimeout(() => sleep(l, ['blanket', 'mask', 'zzz', 'nod'][i % 4], Infinity), i * 18));
    // 2. the giant mask comes down and the lights go out
    setTimeout(() => {
      zzz.hidden = false;
      document.body.classList.add('page-asleep');
      requestAnimationFrame(() => requestAnimationFrame(() => zzz.classList.add('is-on')));
      zzz.querySelector('[data-wake]').focus({ preventScroll: true });
      if (!reduce) { setTimeout(bigZ, 1300); zTimer = setInterval(bigZ, 1100); }
    }, reduce ? 0 : 650);
  }

  function pageWake() {
    if (zzz.hidden || zzz.classList.contains('is-leaving')) return;
    clearInterval(zTimer);
    zzz.classList.add('is-leaving');
    document.body.classList.remove('page-asleep');
    setTimeout(() => {
      zzz.hidden = true;
      zzz.classList.remove('is-on', 'is-leaving');
      zs.innerHTML = '';
      document.body.classList.remove('page-dozing');
      [...asleep.keys()].forEach((l, i) => setTimeout(() => wake(l, true), i * 12));
      paused = pausedBefore;
      lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
    }, reduce ? 0 : 750);
  }

  document.querySelectorAll('[data-zzz]').forEach((b) => b.addEventListener('click', pageSleep));
  zzz.addEventListener('click', pageWake);
  addEventListener('keydown', (e) => { if (!zzz.hidden && e.key !== 'Tab') { e.preventDefault(); pageWake(); } });

  window.gummyzzz = { sleep, wake, letters, pageSleep, pageWake };

  /* ---------- 7. scroll-lit statement in "the turn" ---------- */
  const big = document.querySelector('[data-highlight]');
  if (big && !reduce) {
    const words = [];
    const walk = (node) => {
      [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.nodeValue.split(/(\s+)/).forEach((part) => {
            if (!part.trim()) { frag.appendChild(document.createTextNode(part)); return; }
            const s = document.createElement('span');
            s.className = 'hw'; s.textContent = part; words.push(s); frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else walk(n);
      });
    };
    walk(big);
    const light = () => {
      const r = big.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (innerHeight * 0.45)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle('on', i < n));
    };
    addEventListener('scroll', light, { passive: true });
    light();
  }

  /* ---------- page bits: gallery, sticky cart, reviews filter, facts ---------- */
  const main = document.getElementById('gallery-main');
  document.querySelectorAll('.thumb').forEach((t, _, all) => t.addEventListener('click', () => {
    all.forEach((x) => { x.classList.toggle('is-on', x === t); x.setAttribute('aria-pressed', String(x === t)); });
    main.style.opacity = 0;
    setTimeout(() => { main.src = t.dataset.src; main.alt = t.dataset.alt; main.style.opacity = 1; }, 180);
  }));

  const sticky = document.querySelector('.sticky');
  const cta = document.getElementById('main-cta');
  if (sticky && cta) {
    new IntersectionObserver(([e]) => {
      const show = !e.isIntersecting && e.boundingClientRect.top < 0;
      sticky.classList.toggle('is-on', show);
      sticky.setAttribute('aria-hidden', String(!show));
      sticky.querySelector('a').tabIndex = show ? 0 : -1;
    }).observe(cta);
  }

  const chips = document.querySelectorAll('.chip');
  chips.forEach((c) => c.addEventListener('click', () => {
    chips.forEach((x) => { x.classList.toggle('is-on', x === c); x.setAttribute('aria-pressed', String(x === c)); });
    const f = c.dataset.filter;
    document.querySelectorAll('.review').forEach((r) => { r.hidden = f !== 'all' && r.dataset.tag !== f; });
  }));

  document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => {
    const d = document.getElementById(b.dataset.open);
    d && d.showModal();
  }));
})();
