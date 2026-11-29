/* 张跃 / Zhang Yue — portfolio behaviour (no build step) */
(function () {
  'use strict';

  var SITE = window.SITE || { projects: [] };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  /* 截图/验收用：任意页加 ?static=1 关掉全部过渡，headless 下才拍得到终态 */
  if (/[?&]static=1/.test(location.search)) document.documentElement.classList.add('no-anim');
  var coarse = window.matchMedia('(hover: none)').matches;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------------- shared: custom cursor ---------------- */
  function initCursor() {
    var dot = document.getElementById('cursor');
    if (!dot || coarse) return;
    document.documentElement.classList.add('has-cursor');
    var x = innerWidth / 2, y = innerHeight / 2, tx = x, ty = y;
    addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; }, { passive: true });
    (function loop() {
      x += (tx - x) * 0.35; y += (ty - y) * 0.35;
      dot.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0) translate(-50%,-50%)';
      requestAnimationFrame(loop);
    })();
    document.addEventListener('pointerover', function (e) {
      var hot = e.target.closest && e.target.closest('a,button');
      dot.classList.toggle('is-hot', !!hot);
    });
  }

  /* ---------------- shared: scroll reveal ---------------- */
  function initReveal(scope) {
    var items = [].slice.call((scope || document).querySelectorAll('.reveal,.figure,.p-rv,[data-reveal]'));
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reduce) {
      items.forEach(function (el) { el.classList.add('in', 'is-in'); });
      return;
    }
    var vh = innerHeight || 900;
    items.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.9 && r.bottom > 0) el.classList.add('in', 'is-in');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in', 'is-in'); io.unobserve(en.target); }
      });
    }, { threshold: [0.18], rootMargin: '0px 0px -10% 0px' });
    items.forEach(function (el) { if (!el.classList.contains('in')) io.observe(el); });
  }

  /* ---------------- shared: chrome (progress, veil, nav) ---------------- */
  function initChrome() {
    var bar = document.getElementById('progress');
    if (bar) {
      var tick = function () {
        var h = document.documentElement.scrollHeight - innerHeight;
        var p = h > 0 ? Math.min(1, Math.max(0, scrollY / h)) : 0;
        bar.style.width = (p * 100).toFixed(2) + '%';
      };
      addEventListener('scroll', tick, { passive: true });
      addEventListener('resize', tick);
      tick();
    }

    var veil = document.getElementById('veil');
    if (veil && !reduce) {
      /* page entrance: curtain lifts on load */
      requestAnimationFrame(function () {
        veil.classList.add('is-out');
        setTimeout(function () { veil.style.display = 'none'; }, 1000);
      });
    } else if (veil) {
      veil.style.display = 'none';
    }

    if (reduce || !veil) return;
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || a.target === '_blank' || a.hasAttribute('download')) return;
      if (/^(mailto:|tel:|https?:)/i.test(href)) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      veil.style.display = '';
      veil.classList.remove('is-out');
      veil.classList.add('is-in');
      setTimeout(function () { location.href = href; }, 470);
    });

    /* mark current nav item */
    var here = location.pathname.split('/').pop() || 'index.html';
    [].slice.call(document.querySelectorAll('.p-nav a')).forEach(function (a) {
      var to = (a.getAttribute('href') || '').split('/').pop().split('?')[0];
      if (to === here) a.classList.add('is-on');
    });
  }

  /* ---------------- intro stage ---------------- */
  function initIntro() {
    var stage = document.getElementById('stage');
    var lit = document.getElementById('lit');
    var dim = document.getElementById('dim');
    if (!stage || !lit || !dim) return;
    var word = lit.querySelector('.word');
    var wrap = lit.querySelector('.wordwrap');
    var cta = document.getElementById('cta');
    var ctaText = document.getElementById('ctaText');
    var pctEl = document.getElementById('pct');
    var rvBar = document.getElementById('rvBar');
    var hint = document.getElementById('hint');
    var meter = document.getElementById('meter');
    var panel = document.getElementById('indexPanel');
    var btnIndex = document.getElementById('indexBtn');
    var btnClose = document.getElementById('indexClose');
    if (!word) return;

    stage.style.opacity = '0';

    /* dim twin layer: same markup, faint (ids stripped so lookups stay unique) */
    dim.innerHTML = lit.innerHTML;
    [].slice.call(dim.querySelectorAll('[id]')).forEach(function (el) { el.removeAttribute('id'); });

    var spans = [].slice.call(word.querySelectorAll('span'));
    var twins = [].slice.call(dim.querySelectorAll('.word span'));
    var parts = spans.map(function (el, i) {
      return { el: el, tw: twins[i] || null, dx: 0, dy: 0, rot: 0, sc: 1, op: 0.62,
               dx0: 0, dy0: 0, rot0: 0, sc0: 1, sx: 0, sy: 0 };
    });

    var W = innerWidth, H = innerHeight;
    var lx = W * 0.5, ly = H * 0.46, tlx = lx, tly = ly;
    var LR = 240;
    var FLY_AT = 6000, FLY_MS = 1150;
    var flying = false, landed = false, unlocked = false;
    var t0 = 0, frames = 0;
    var grid = null, cols = 0, rows = 0, cell = 44, visited = 0, total = 1, cover = 0;

    function setLampRadius() {
      LR = Math.max(150, Math.min(W, H) * 0.32);
      document.documentElement.style.setProperty('--lr', LR.toFixed(1) + 'px');
    }

    function buildGrid() {
      cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
      grid = new Uint8Array(cols * rows); visited = 0; total = cols * rows; cover = 0;
    }

    function measure() {
      var strip = [];
      parts.forEach(function (p) { strip.push(p.el.style.transform); p.el.style.transform = 'none'; });
      parts.forEach(function (p) {
        var r = p.el.getBoundingClientRect();
        p.sx = r.left + r.width / 2;
        p.sy = r.top + r.height / 2;
      });
      parts.forEach(function (p, i) { p.el.style.transform = strip[i]; });
    }

    var ZONES = [[0.10, 0.17], [0.30, 0.10], [0.53, 0.16], [0.75, 0.10], [0.91, 0.31],
                 [0.09, 0.47], [0.17, 0.81], [0.45, 0.87], [0.79, 0.83]];

    function scatter() {
      parts.forEach(function (p, i) {
        var z = ZONES[i % ZONES.length];
        var tx = z[0] * W + (Math.random() - 0.5) * W * 0.10;
        var ty = z[1] * H + (Math.random() - 0.5) * H * 0.10;
        p.dx0 = tx - p.sx;
        p.dy0 = ty - p.sy;
        p.rot0 = (Math.random() - 0.5) * 46;
        p.sc0 = 0.70 + Math.random() * 0.36;
        p.dx = p.dx0; p.dy = p.dy0; p.rot = p.rot0; p.sc = p.sc0;
      });
      paint();
    }

    function paint() {
      parts.forEach(function (p) {
        var t = 'translate3d(' + p.dx.toFixed(1) + 'px,' + p.dy.toFixed(1) + 'px,0) rotate(' +
                p.rot.toFixed(2) + 'deg) scale(' + p.sc.toFixed(3) + ')';
        p.el.style.transform = t;
        if (p.tw) p.tw.style.transform = t;
        p.el.style.opacity = p.op;
        if (p.tw) p.tw.style.opacity = p.op;
      });
    }

    function track() {
      var r = LR * 0.78;
      var c0 = Math.max(0, Math.floor((lx - r) / cell)), c1 = Math.min(cols - 1, Math.floor((lx + r) / cell));
      var r0 = Math.max(0, Math.floor((ly - r) / cell)), r1 = Math.min(rows - 1, Math.floor((ly + r) / cell));
      for (var cy = r0; cy <= r1; cy++) {
        for (var cx = c0; cx <= c1; cx++) {
          var px = (cx + 0.5) * cell, py = (cy + 0.5) * cell;
          if (Math.hypot(px - lx, py - ly) > r) continue;
          var k = cy * cols + cx;
          if (!grid[k]) { grid[k] = 1; visited++; }
        }
      }
      cover = visited / total;
      if (pctEl) pctEl.textContent = Math.round(cover * 100) + '%';
      if (rvBar) rvBar.style.width = (cover * 100).toFixed(1) + '%';
      if (!unlocked && cover >= 0.42) unlock();
    }

    function unlock() {
      if (unlocked) return;
      unlocked = true;
      if (cta) cta.classList.add('is-on');
      if (ctaText) ctaText.textContent = '进入作品';
      if (rvBar) rvBar.style.width = '100%';
      if (pctEl) pctEl.textContent = '100%';
    }

    function fly() {
      if (flying || landed) return;
      flying = true;
      stage.classList.add('is-full');
      stage.classList.remove('is-lit-hint');
      parts.forEach(function (p, i) {
        [p.el, p.tw].forEach(function (el) {
          if (!el) return;
          el.style.transition = 'transform ' + (FLY_MS / 1000) + 's cubic-bezier(.19,.92,.16,1) ' + (i * 58) + 'ms, opacity .9s ease';
          el.style.transform = 'translate3d(0px,0px,0) rotate(0deg) scale(1)';
          el.style.opacity = '1';
        });
      });
      setTimeout(land, FLY_MS + 9 * 58 + 80);
    }

    function land() {
      if (landed) return;
      flying = false; landed = true;
      parts.forEach(function (p) {
        [p.el, p.tw].forEach(function (el) {
          if (!el) return;
          el.style.transition = '';
          el.style.transform = '';
          el.style.opacity = '';
        });
      });
      if (wrap) wrap.classList.add('is-on');
      unlock();
      if (hint) hint.style.opacity = '0';
      /* 字归位之后产品带才淡入：行依次 80ms 错开，光心随之接管高亮 */
      setTimeout(function () {
        if (!prod) return;
        prod.classList.add('is-in');
        measureBand();
        bandTick();
      }, 320);
    }

    function step(now) {
      if (!t0) t0 = now;
      frames++;
      lx += (tlx - lx) * 0.17;
      ly += (tly - ly) * 0.17;
      if (sweepOn) { lx = tlx; ly = tly; }
      document.documentElement.style.setProperty('--lx', lx.toFixed(1) + 'px');
      document.documentElement.style.setProperty('--ly', ly.toFixed(1) + 'px');
      bandTick(now);

      if (!flying && !landed) {
        var R = Math.min(W, H) * 0.60;
        parts.forEach(function (p) {
          var bx = p.sx + p.dx0, by = p.sy + p.dy0;
          var d = Math.hypot(lx - bx, ly - by);
          var pull = d < R ? (1 - d / R) : 0;
          var tx = p.dx0 + (lx - bx) * pull * 0.34;
          var ty = p.dy0 + (ly - by) * pull * 0.34;
          p.dx += (tx - p.dx) * 0.055;
          p.dy += (ty - p.dy) * 0.055;
          p.rot = p.rot0 * (1 - pull * 0.8);
          p.op = 0.62 + pull * 0.30;
        });
        paint();
        if (frames % 3 === 0) track();
        if (now - t0 >= FLY_AT) fly();
      } else if (flying) {
        track();
      }
      requestAnimationFrame(step);
    }

    /* 自动扫光：加载 1.2s 后从左到右扫一次（900ms），只播一次；有人动指针立即交还 */
    var sweepOn = false, sweepStart = 0, sweepDone = false, lockAt = 0;
    var RUN = 1400, HOLD = 100, FADE = 240;
    function bez(k) {
      var t = k, i, x, d;
      for (i = 0; i < 8; i++) {
        x = 3 * (1 - t) * (1 - t) * t * 0.45 + 3 * (1 - t) * t * t * 0.35 + t * t * t;
        d = 3 * (1 - t) * (1 - t) * 0.45 + 6 * (1 - t) * t * (0.35 - 0.45) + 3 * t * t * (1 - 0.35);
        if (Math.abs(d) < 1e-5) break;
        t -= (x - k) / d;
        t = Math.max(0, Math.min(1, t));
      }
      return 3 * (1 - t) * (1 - t) * t * 0.05 + 3 * (1 - t) * t * t * 1 + t * t * t;
    }
    function lampOpacity(v) { document.documentElement.style.setProperty('--lo', v); }
    function sweepTick(ts) {
      if (!sweepOn) return;
      var t = ts - sweepStart;
      if (t < RUN) {
        tlx = -0.15 * W + 1.30 * W * bez(t / RUN);
        tly = H * 0.46;
      } else if (t < RUN + HOLD) {
        tlx = 1.15 * W;
      } else if (t < RUN + HOLD + FADE) {
        lampOpacity((1 - (t - RUN - HOLD) / FADE).toFixed(3));
      } else {
        /* 淡出后直接归位，不沿画面滑回 */
        sweepOn = false;
        tlx = lx = W * 0.5; tly = ly = H * 0.46;
        lampOpacity('1');
        return;
      }
      requestAnimationFrame(sweepTick);
    }
    function cancelSweep() { sweepOn = false; lampOpacity('1'); lockAt = 0; }
    function startSweep() {
      if (sweepOn || sweepDone || landed || reduce) return;
      sweepDone = true; sweepOn = true; sweepStart = performance.now();
      requestAnimationFrame(sweepTick);
    }

    /* 截图/验收用：index.html?sweep=0.42 把灯固定在扫光进度的 42%，不带这个参数时完全不生效 */
    var shotSweep = parseFloat((location.search.match(/[?&]sweep=([0-9.]+)/) || [])[1]);
    if (!isNaN(shotSweep)) {
      sweepOn = true;
      tlx = lx = -0.15 * W + 1.30 * W * Math.max(0, Math.min(1, shotSweep));
      tly = ly = H * 0.46;
    }

    function move(e) {
      if (sweepOn) {
        if (performance.now() - sweepStart < 260) return;
        if (!lockAt) { lockAt = 1; p0x = e.clientX; p0y = e.clientY; return; }
        if (Math.hypot(e.clientX - p0x, e.clientY - p0y) < 24) return;
        cancelSweep();
      }
      tlx = e.clientX; tly = e.clientY;
    }
    var p0x = 0, p0y = 0;
    addEventListener('pointermove', move, { passive: true });
    addEventListener('pointerdown', move, { passive: true });
    addEventListener('touchmove', function (e) {
      cancelSweep();
      var t = e.touches[0]; if (t) { tlx = t.clientX; tly = t.clientY; }
    }, { passive: true });
    addEventListener('keydown', function (e) {
      var k = 58;
      if (e.key.indexOf('Arrow') === 0) cancelSweep();
      if (e.key === 'ArrowLeft') { tlx = Math.max(0, tlx - k); e.preventDefault(); }
      else if (e.key === 'ArrowRight') { tlx = Math.min(W, tlx + k); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { tly = Math.max(0, tly - k); e.preventDefault(); }
      else if (e.key === 'ArrowDown') { tly = Math.min(H, tly + k); e.preventDefault(); }
      else if (e.key === 'Escape') closePanel();
    });

    function fillPanel() {
      if (!panel) return;
      var list = document.getElementById('indexList');
      if (list) {
        var rows = '';
        SITE.projects.forEach(function (p, i) {
          rows += '<a class="ix-row" href="work.html?p=' + p.id + '">' +
            '<span class="ix-row__no">' + String(i + 1).padStart(2, '0') + '</span>' +
            '<span class="ix-row__title">' + p.title + '<i>' + (p.en || '') + '</i></span>' +
            '<span class="ix-row__cat">' + p.cat + ' · ' + p.year + '</span>' +
            '<span class="ix-row__go">→</span></a>';
        });
        list.innerHTML = rows;
      }
      [].slice.call(panel.querySelectorAll('[data-cat]')).forEach(function (box) {
        var cat = box.getAttribute('data-cat');
        var html = '';
        SITE.projects.forEach(function (p) {
          if (cat !== '*' && p.cat !== cat) return;
          html += '<a href="work.html?p=' + p.id + '">' + p.title + '<em>' + p.year + '</em></a>';
        });
        box.innerHTML = html || '<a href="works.html">全部项目 →</a>';
      });
    }
    function openPanel() {
      if (!panel) return;
      fillPanel();
      panel.classList.add('is-open');
      panel.removeAttribute('aria-hidden');
      panel.style.visibility = 'visible';
      document.body.style.overflow = 'hidden';
    }
    function closePanel() {
      if (!panel) return;
      panel.classList.remove('is-open');
      panel.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }

    /* ---------- 首页产品带：三行，每行自带 56px 方图 ----------
       默认 18% 暗；光心进到某一行，那一行的缩略、字和左侧竖线才亮。
       未解锁时整行不可点：按下去只把光推一下，不跳转。 */
    var prod = document.getElementById('prod');
    var pRows = [];
    if (prod) {
      prod.innerHTML = SITE.projects.map(function (p, i) {
        return '<a class="prod__row" href="work.html?p=' + p.id + '" style="--d:' + (i * 0.08).toFixed(2) + 's">' +
          '<i class="prod__bar" aria-hidden="true"></i>' +
          '<span class="prod__thumb" aria-hidden="true"><img src="' + p.cover + '" alt="" loading="eager" decoding="async"></span>' +
          '<b class="prod__no">' + esc(p.model || '') + '</b>' +
          '<span class="prod__txt"><b>' + esc(p.title) + '</b><span>' + esc(p.line || p.sub || '') + '</span></span>' +
        '</a>';
      }).join('');
      pRows = [].slice.call(prod.querySelectorAll('.prod__row'));
      prod.addEventListener('click', function (e) {
        var row = e.target.closest ? e.target.closest('.prod__row') : null;
        if (!row || unlocked) return;
        e.preventDefault();
        startSweep();
      });
    }
    var pY = [];
    var activeRow = -2;
    function measureBand() {
      pY = pRows.map(function (r) {
        var b = r.getBoundingClientRect();
        return b.top + b.height / 2;
      });
    }
    function setActive(i) {
      if (i === activeRow) return;
      activeRow = i;
      for (var a = 0; a < pRows.length; a++) pRows[a].classList.toggle('is-hot', a === i);
    }
    /* 截图/验收用：index.html?hot=1 把某一行固定在「被照亮」状态，不带参数不生效 */
    var shotHot = (location.search.match(/[?&]hot=(\d)/) || [])[1];
    function bandTick() {
      if (!pRows.length) return;
      if (shotHot != null) {
        document.body.classList.add('is-shot');
        prod.classList.add('is-in');
        measureBand();
        setActive(parseInt(shotHot, 10));
        return;
      }
      if (!prod.classList.contains('is-in')) return;
      var hit = -1;
      for (var j = 0; j < pRows.length; j++) if (Math.abs(ly - pY[j]) < 36) hit = j;
      setActive(hit);
    }

    if (cta) cta.addEventListener('click', function () {
      if (unlocked) openPanel();
      else if (hint) {
        hint.textContent = '再扫一点 — 光走过的地方才算看见';
        hint.style.color = 'rgba(239,233,220,.72)';
      }
    });
    if (btnIndex) btnIndex.addEventListener('click', openPanel);
    if (btnClose) btnClose.addEventListener('click', closePanel);
    if (!reduce && !landed && isNaN(shotSweep)) setTimeout(startSweep, 1200);

    /* 验收用：index.html?open=1 直接打开作品索引浮层 */
    if (/[?&]open=1/.test(location.search)) setTimeout(function () { openPanel(); unlock(); }, 700);

    if (location.hash === '#works' || location.hash === '#index') {
      openPanel();
      unlock();
    }

    var rz;
    addEventListener('resize', function () {
      clearTimeout(rz);
      rz = setTimeout(function () {
        W = innerWidth; H = innerHeight;
        setLampRadius(); buildGrid(); measureBand();
        if (!landed && !flying) { measure(); scatter(); }
      }, 160);
    });

    function boot() {
      W = innerWidth; H = innerHeight;
      setLampRadius(); buildGrid();
      measure(); measureBand();
      if (reduce) {
        stage.classList.add('is-full');
        if (wrap) wrap.classList.add('is-on');
        if (hint) hint.style.opacity = '0';
        if (meter) meter.style.opacity = '0';
        unlocked = true; landed = true;
        if (cta) cta.classList.add('is-on');
        if (ctaText) ctaText.textContent = '进入作品';
        stage.style.opacity = '1';
        return;
      }
      scatter();
      stage.style.opacity = '1';
      requestAnimationFrame(step);
      /* 截图/验收用：index.html?land=1 直接落到「字已归位」的终态 */
      if (/[?&]land=1/.test(location.search)) setTimeout(function () {
        stage.classList.add('is-full');
        stage.classList.remove('is-lit-hint');
        land();
      }, 60);
      setTimeout(function () { if (!unlocked) unlock(); }, 20000);
    }

    requestAnimationFrame(boot);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (flying || landed) return;
        W = innerWidth; H = innerHeight;
        setLampRadius(); buildGrid(); measure(); scatter();
      });
    }
    setTimeout(function () {
      if (stage.style.opacity === '0') stage.style.opacity = '1';
    }, 3000);
  }

  /* ---------------- works index ---------------- */
  function renderIndex() {
    var list = document.getElementById('list');
    if (!list) return;
    var html = '';
    SITE.projects.forEach(function (p, i) {
      html += '<a class="p-entry p-rv" href="work.html?p=' + p.id + '">' +
        '<div class="p-entry__body">' +
          '<span class="p-entry__no">' + esc(p.model || String(i + 1).padStart(2, '0')) + '</span>' +
          '<h2 class="p-entry__title">' + esc(p.title) + '</h2>' +
          '<span class="p-entry__en">' + esc(p.en) + '</span>' +
          '<p class="p-entry__sub">' + esc(p.sub) + '</p>' +
          '<div class="p-entry__tags"><i>' + esc(p.cat) + '</i><i>' + esc(p.year) + '</i></div>' +
          '<span class="p-entry__arrow">查看项目 →</span>' +
        '</div>' +
        '<div class="p-entry__shot"><img src="' + p.cover + '" alt="' + esc(p.title) + '"></div>' +
      '</a>';
    });
    list.innerHTML = html;
  }

  function fillText() {
    [].slice.call(document.querySelectorAll('[data-site]')).forEach(function (el) {
      var k = el.getAttribute('data-site');
      if (SITE[k] != null) el.innerHTML = SITE[k];
    });
    var about = document.getElementById('aboutBody');
    if (about && SITE.about) {
      about.innerHTML = SITE.about.map(function (t) { return '<p>' + t + '</p>'; }).join('');
    }
    var skills = document.getElementById('aboutSkills');
    if (skills && SITE.skills) {
      skills.innerHTML = SITE.skills.map(function (g) {
        return '<div><dt>' + esc(g.k) + '</dt><dd>' + esc(g.v) + '</dd></div>';
      }).join('');
    }
    var methods = document.getElementById('methods');
    if (methods && SITE.methods) {
      methods.innerHTML = SITE.methods.map(function (m, i) {
        return '<article class="p-rv"><b>0' + (i + 1) + '</b><h3>' + esc(m.h) + '</h3><p>' + esc(m.p) + '</p></article>';
      }).join('');
    }
    var mails = document.getElementById('mails');
    if (mails) {
      mails.innerHTML = '<a class="p-mail" href="mailto:' + SITE.email + '"><span>' + SITE.email + '</span></a>' +
        '<a class="p-mail" href="mailto:' + SITE.email2 + '"><span>' + SITE.email2 + '</span></a>';
    }
    var count = document.getElementById('count');
    if (count) count.textContent = String(SITE.projects.length).padStart(2, '0') + ' 件';
  }

  /* ---------------- case page ---------------- */
  function cap(im, dly) {
    return im.cap ? '<figcaption class="reveal" style="transition-delay:' + (dly || 0.12) + 's">' + esc(im.cap) + '</figcaption>' : '';
  }
  function frame(im, extra) {
    var ar = im.ar || '1/1';
    var kind = ar === '1/1' ? 'square' : (ar === '2.72/1' ? 'screen' : 'wide');
    var st = '--ar:' + ar + (im.w ? ';--w:' + im.w : '');
    return '<figure class="p-fig p-fig--' + kind + ' p-fig--' + (im.align || 'center') + (extra ? ' ' + extra : '') + '" style="' + st + '">' +
      '<div class="figure p-img"><img src="' + im.src + '" alt="' + esc(im.cap || '') + '"' +
      (im.eager ? '' : ' loading="lazy"') + ' decoding="async"></div>' + cap(im) + '</figure>';
  }
  function pairBlock(pr) {
    var ar = pr.ar || '16/9';
    return '<div class="p-pair" style="--ar:' + ar + '">' +
      frame({ src: pr.a.src, cap: pr.a.cap, ar: ar, w: 100 }, 'p-pair__item') +
      frame({ src: pr.b.src, cap: pr.b.cap, ar: ar, w: 100 }, 'p-pair__item p-pair__item--b') +
    '</div>';
  }

  function renderCase() {
    var root = document.getElementById('caseRoot');
    if (!root) return;
    var id = new URLSearchParams(location.search).get('p');
    var p = SITE.projects.filter(function (x) { return x.id === id; })[0] || SITE.projects[0];
    if (!p) { root.innerHTML = '<p style="padding:30vh 4vw">找不到这个项目。<a href="works.html">回作品列表</a></p>'; return; }

    document.title = p.title + ' — 张跃 / Zhang Yue';

    var html = '';
    var num = ('0' + (SITE.projects.indexOf(p) + 1)).slice(-2);
    var tag = '<div class="p-case-head__tag"><b>' + esc(p.model || num) + '</b><span>' + esc(SITE.series || '') + '</span><span>' + esc(p.year) + '</span><span>CASE ' + num + '</span></div>';
    var h1 = '<h1 class="p-rv">' + esc(p.title) + '<em>' + esc(p.en) + '</em></h1>';
    var sub = '<p class="p-case-head__sub p-rv" data-delay="1">' + esc(p.sub || p.hero) + '</p>';
    var did = '<ul class="p-did">' + (p.did || []).map(function (t, i) {
      return '<li class="reveal" style="transition-delay:' + (0.16 + i * 0.06).toFixed(2) + 's">' + esc(t) + '</li>';
    }).join('') + '</ul>';
    var hi = { src: p.heroImg.src, cap: p.heroImg.cap, ar: p.heroImg.ar || '2.72/1', w: 100, eager: true };

    function facts(cls) {
      return '<section class="p-facts ' + cls + '">' + p.facts.map(function (f, i) {
        return '<div class="p-rv" style="transition-delay:' + (0.2 + i * 0.05).toFixed(2) + 's"><b>' + esc(f.k) + '</b><span>' + esc(f.v) + '</span></div>';
      }).join('') + '</section>';
    }

    if (p.heroImg.layout === 'side') {
      hi.ar = '1/1';
      html += '<header class="p-case-hero p-case-hero--side">' +
        tag +
        '<div class="p-case-hero__text">' + h1 + sub + did + facts('p-facts--inline') + '</div>' +
        frame(hi, 'p-hero-fig p-hero-fig--side') +
      '</header>';
    } else {
      html += '<header class="p-case-head">' + tag + h1 + sub + did + facts('p-facts--head') + '</header>' +
        frame(hi, 'p-hero-fig p-hero-fig--screen');
    }

    html += '<div class="p-hair"></div>';

    function ruler(no, total) {
      var out = '<div class="p-ruler">';
      for (var i = 1; i <= (total || 4); i++) {
        var n = ('0' + i).slice(-2);
        out += '<i' + (n === no ? ' class="is-now"' : '') + '><u></u><em>' + n + '</em></i>';
      }
      return out + '</div>';
    }

    p.chapters.forEach(function (c) {
      var inner = '';
      inner += '<h2 class="reveal" style="transition-delay:0s">' + esc(c.title) + '</h2>';
      if (c.items && c.items.length) {
        inner += '<ul class="p-items">' + c.items.map(function (it, i) {
          return '<li class="reveal" style="transition-delay:' + (0.08 + Math.min(i, 5) * 0.06).toFixed(2) + 's">' +
            '<b>' + esc(it.k) + '</b><span>' + esc(it.v) + '</span></li>';
        }).join('') + '</ul>';
      }
      inner += (c.body || []).map(function (t) {
        return '<p class="reveal" style="transition-delay:.08s">' + t + '</p>';
      }).join('');
      if (c.lines && c.lines.length) {
        inner += '<div class="p-lines">' + c.lines.map(function (t, i) {
          return '<p class="reveal" style="transition-delay:' + (0.26 + i * 0.06).toFixed(2) + 's">' + esc(t) + '</p>';
        }).join('') + '</div>';
      }
      if (c.after && c.after.length) {
        inner += c.after.map(function (t) {
          return '<p class="reveal" style="transition-delay:.3s">' + t + '</p>';
        }).join('');
      }
      if (c.notes && c.notes.length) {
        inner += '<ul class="reveal" style="transition-delay:.34s">' + c.notes.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>';
      }
      if (c.tail) {
        inner += '<p class="p-items__tail reveal" style="transition-delay:.4s">' + esc(c.tail) + '</p>';
      }
      if (c.img) inner += frame(c.img);
      if (c.pair) inner += pairBlock(c.pair);
      if (c.sign) {
        inner += '<div class="p-sign reveal" style="transition-delay:.32s"><table>' +
          '<thead><tr>' + c.sign.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead>' +
          '<tbody><tr>' + c.sign.row.map(function (h) { return '<td>' + esc(h) + '</td>'; }).join('') + '</tr></tbody>' +
        '</table></div>';
        if (p.specs && p.specs.length) {
          inner += '<div class="p-specs p-specs--paper reveal" style="transition-delay:.36s">' +
            '<h3>规格 / 结构</h3><dl>' +
            p.specs.map(function (s) { return '<div><dt>' + esc(s.k) + '</dt><dd>' + esc(s.v) + '</dd></div>'; }).join('') +
            '</dl></div>';
        }
        inner = '<div class="p-slot__main">' + inner + '</div><div class="p-sign__slot" aria-hidden="true"></div>';
      }
      html += '<section class="p-chapter' + (c.paper ? ' is-paper' : '') + '">' +
        '<div class="p-chapter__rail">' + (c.paper ? ruler(c.no, p.chapters.length) : '') +
          '<b>' + esc(c.no) + '</b><span>' + esc(c.tag) + '</span></div>' +
        '<div class="p-chapter__body' + (c.sign ? ' p-chapter__body--slot' : '') + '">' + inner + '</div>' +
      '</section>';
    });

    /* 收束 + 成果表 + 规格表（v5：不再占一个章节号，刻度轨只到 04） */
    if (p.closing) {
      var close = '<p class="p-closing reveal" style="transition-delay:0s">' + esc(p.closing) + '</p>';
      close += '<div class="p-close__rule reveal" style="transition-delay:.08s"></div>';
      if (p.table) {
        close += '<div class="p-sign reveal" style="transition-delay:.12s"><table>' +
          '<thead><tr>' + p.table.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead>' +
          '<tbody><tr>' + p.table.row.map(function (h) { return '<td>' + esc(h) + '</td>'; }).join('') + '</tr></tbody>' +
        '</table></div>';
      }
      if (p.specs && p.specs.length) {
        close += '<div class="p-specs p-specs--paper reveal" style="transition-delay:.16s">' +
          '<h3>规格 / 结构</h3><dl>' +
          p.specs.map(function (s) { return '<div><dt>' + esc(s.k) + '</dt><dd>' + esc(s.v) + '</dd></div>'; }).join('') +
          '</dl></div>';
      }
      html += '<section class="p-chapter is-paper p-chapter--close">' +
        '<div class="p-chapter__rail"></div>' +
        '<div class="p-chapter__body p-chapter__body--slot">' +
          '<div class="p-slot__main">' + close + '</div><div class="p-sign__slot" aria-hidden="true"></div>' +
        '</div>' +
      '</section>';
    }

    var nx = SITE.projects.filter(function (x) { return x.id === p.next; })[0] || SITE.projects[0];
    html += '<a class="p-next" href="work.html?p=' + nx.id + '">' +
      '<span><small>下一个项目</small><strong>' + esc(nx.title) + '</strong></span><i>→</i></a>';

    html += '<footer class="p-foot"><span>© 2026 张跃 · 上海</span><span><a href="works.html">全部项目</a> · <a href="about.html">关于</a></span></footer>';

    root.innerHTML = html;
  }

  /* ---------------- boot ---------------- */
  function boot() {
    initCursor();
    initChrome();
    initIntro();
    fillText();
    renderIndex();
    renderCase();
    initReveal();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
