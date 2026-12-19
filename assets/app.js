/* Project page: contents nav, charts read from the tables on the page, BibTeX copy. No external code. */
(function () {
  'use strict';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var each = function (list, fn) { Array.prototype.forEach.call(list, fn); };
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- contents nav: current section ---------- */
  function nav() {
    var links = Array.prototype.slice.call(document.querySelectorAll('#nav-links a'));
    var targets = links.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); });
    var update = function () {
      var cur = 0;
      targets.forEach(function (t, k) { if (t && t.getBoundingClientRect().top <= 90) cur = k; });
      var doc = document.documentElement;
      if (window.innerHeight + window.scrollY >= doc.scrollHeight - 2) cur = targets.length - 1;
      links.forEach(function (a, k) { if (k === cur) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    };
    var queued = false;
    window.addEventListener('scroll', function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; update(); });
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- shared chart helpers ---------- */
  function mk(tag, attrs) {
    var el = document.createElementNS(SVGNS, tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
    return el;
  }
  function txt(tag, attrs, s) { var t = mk(tag, attrs); t.textContent = s; return t; }
  // Cells may carry a typographic minus or a plus sign.
  function parse(s) { var v = parseFloat(String(s).replace(/−/g, '-').replace(/[^0-9.+-]/g, '')); return isNaN(v) ? null : v; }
  function makeTip(el) { var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip); return tip; }
  function fillTip(tip, head, line, foot, cls) {
    tip.textContent = '';
    var s = document.createElement('strong'); s.textContent = head; tip.appendChild(s);
    var d = document.createElement('div');
    var k = document.createElement('span'); k.className = 'key'; k.style.background = 'var(--s-' + cls + ')';
    d.appendChild(k); d.appendChild(document.createTextNode(line)); tip.appendChild(d);
    if (foot) { var f = document.createElement('div'); f.textContent = foot; tip.appendChild(f); }
    tip.hidden = false;
  }
  function placeTip(tip, x, y, W) {
    var half = tip.offsetWidth / 2 + 4;
    tip.style.left = Math.min(Math.max(x, half), W - half) + 'px';
    tip.style.top = y + 'px';
  }
  function barPath(x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w, h / 2));
    return 'M' + x + ',' + y + 'h' + (w - r) + 'a' + r + ',' + r + ' 0 0 1 ' + r + ',' + r +
      'v' + (h - 2 * r) + 'a' + r + ',' + r + ' 0 0 1 ' + (-r) + ',' + r + 'h' + (r - w) + 'z';
  }
  function measure(el, labels) {
    var probe = mk('svg', { width: 10, height: 10 });
    el.appendChild(probe);
    var w = labels.reduce(function (m, s) {
      var t = txt('text', { 'class': 'rowlab' }, s); probe.appendChild(t);
      return Math.max(m, t.getComputedTextLength());
    }, 0);
    el.removeChild(probe);
    return Math.ceil(w);
  }
  function hover(el, g, hit, tip, show) {
    var hide = function () { g.classList.remove('on'); if (tip.t) tip.t.hidden = true; };
    hit.addEventListener('pointerenter', show); hit.addEventListener('pointerleave', hide);
    hit.addEventListener('focus', show); hit.addEventListener('blur', hide);
  }

  /* ---------- bar charts: horizontal bars read from a table ----------
     th[data-panel] marks a charted column (th[data-series], th[data-name] optional); tr[data-label] shortens a row label. */
  function drawBars(el) {
    var W = Math.floor(el.clientWidth);
    if (!W || W === el._w) return;
    el._w = W;
    var table = $(el.getAttribute('data-table'));
    var p = JSON.parse(el.getAttribute('data-panel'));
    var cols = [];
    each(table.tHead.rows[0].cells, function (th, i) {
      if (th.hasAttribute('data-panel')) cols.push({ idx: i, series: th.getAttribute('data-series') || 'ours', name: th.getAttribute('data-name') || th.textContent });
    });
    var rows = [];
    each(table.tBodies[0].rows, function (tr) {
      rows.push({ label: tr.getAttribute('data-label') || tr.cells[0].textContent.trim(),
        bars: cols.map(function (c) { var cell = tr.cells[c.idx]; return { value: parse(cell.textContent), text: cell.textContent.trim(), series: c.series, name: c.name }; }) });
    });
    el.textContent = '';
    var tip = {};
    var BAR = 16, GAP = 2, ROWGAP = 14, RIGHT = 70, TITLE = 26;
    var labW = measure(el, rows.map(function (r) { return r.label; })) + 12;
    var x0 = labW, x1 = W - RIGHT;
    var sx = function (v) { return x0 + (x1 - x0) * Math.min(v, p.max) / p.max; };
    var y = TITLE, lay = rows.map(function (r) { var h = r.bars.length * BAR + (r.bars.length - 1) * GAP, top = y; y += h + ROWGAP; return { top: top, h: h }; });
    var bottom = y - ROWGAP + 6, H = bottom + 4;
    var svg = mk('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'group', 'aria-label': el.getAttribute('data-label') || '' });
    el.appendChild(svg);
    var pt = txt('text', { 'class': 'ptitle', x: x0, y: 15 }, p.title); svg.appendChild(pt);
    if (x0 + pt.getComputedTextLength() > W) pt.setAttribute('x', Math.max(0, W - pt.getComputedTextLength()));
    rows.forEach(function (r, i) {
      svg.appendChild(txt('text', { 'class': 'rowlab', x: labW - 12, y: lay[i].top + lay[i].h / 2 + 5, 'text-anchor': 'end' }, r.label));
      r.bars.forEach(function (b, j) {
        if (b.value === null) return;
        var by = lay[i].top + j * (BAR + GAP), bw = Math.max(1, sx(b.value) - x0), shown = b.text + (p.unit || '');
        var g = mk('g');
        g.appendChild(mk('path', { 'class': 'bar s-' + b.series, d: barPath(x0, by, bw, BAR, 4) }));
        g.appendChild(txt('text', { 'class': 'val', x: x0 + bw + 6, y: by + BAR / 2 + 4.5 }, shown));
        var hit = mk('rect', { 'class': 'hit', x: x0, y: by - GAP / 2, width: Math.max(1, W - x0 - 2), height: BAR + GAP, tabindex: 0, role: 'img',
          'aria-label': r.label + ', ' + b.name + ': ' + shown });
        g.appendChild(hit); svg.appendChild(g);
        hover(el, g, hit, tip, function () {
          if (!tip.t) tip.t = makeTip(el);
          g.classList.add('on');
          fillTip(tip.t, shown, b.name, r.label + ' · ' + p.title, b.series);
          placeTip(tip.t, x0 + bw, by, W);
        });
      });
    });
    svg.appendChild(mk('line', { 'class': 'base', x1: x0 + 0.5, x2: x0 + 0.5, y1: TITLE - 4, y2: bottom }));
  }

  /* ---------- dot charts: a mean and its 95% interval per row, read from a table ----------
     th[data-col="mean|lo|hi"] marks the columns; tr[data-series] colours a row (ours, other); tr[data-label] shortens it.
     data-axis: {title, min, max, ticks, zero, refs: [{v, label}]}. Narrow screens put each label above its row. */
  function drawDots(el) {
    var W = Math.floor(el.clientWidth);
    if (!W || W === el._w) return;
    el._w = W;
    var table = $(el.getAttribute('data-table'));
    var ax = JSON.parse(el.getAttribute('data-axis'));
    var head = table.tHead.rows[table.tHead.rows.length - 1].cells, col = {};
    each(head, function (th, i) { var c = th.getAttribute('data-col'); if (c) col[c] = i; });
    var rows = [];
    each(table.tBodies[0].rows, function (tr) {
      if (tr.hasAttribute('data-skip')) return;
      var mean = parse(tr.cells[col.mean].textContent);
      if (mean === null) return;
      rows.push({ label: tr.getAttribute('data-label') || tr.cells[0].textContent.trim(), mean: mean, text: tr.cells[col.mean].textContent.trim(),
        lo: col.lo !== undefined ? parse(tr.cells[col.lo].textContent) : null, hi: col.hi !== undefined ? parse(tr.cells[col.hi].textContent) : null,
        series: tr.getAttribute('data-series') || 'ours' });
    });
    el.textContent = '';
    var tip = {};
    var RIGHT = 54, TITLE = 30, AXIS = 26;
    var labW = measure(el, rows.map(function (r) { return r.label; })) + 14;
    var stacked = W - labW - RIGHT < 200;
    var ROW = stacked ? 46 : 30;
    var x0 = stacked ? 8 : labW, x1 = W - RIGHT;
    var sx = function (v) { return x0 + (x1 - x0) * (Math.max(ax.min, Math.min(ax.max, v)) - ax.min) / (ax.max - ax.min); };
    var top = TITLE + ((ax.refs || []).length ? 16 : 0);
    var bottom = top + rows.length * ROW, H = bottom + AXIS;
    var svg = mk('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'group', 'aria-label': el.getAttribute('data-label') || '' });
    el.appendChild(svg);
    var pt = txt('text', { 'class': 'ptitle', x: x0, y: 15 }, ax.title); svg.appendChild(pt);
    if (x0 + pt.getComputedTextLength() > W) pt.setAttribute('x', Math.max(0, W - pt.getComputedTextLength()));
    (ax.ticks || []).forEach(function (t) {
      var x = Math.round(sx(t)) + 0.5;
      svg.appendChild(mk('line', { 'class': t === 0 && ax.zero ? 'zero' : 'grid', x1: x, x2: x, y1: top - 4, y2: bottom }));
      svg.appendChild(txt('text', { 'class': 'tick', x: x, y: bottom + 18, 'text-anchor': 'middle' }, (t > 0 && ax.zero ? '+' : '') + String(t).replace('-', '−')));
    });
    (ax.refs || []).forEach(function (r) {
      var x = Math.round(sx(r.v)) + 0.5;
      svg.appendChild(mk('line', { 'class': 'ref', x1: x, x2: x, y1: top - 4, y2: bottom }));
      var lab = txt('text', { 'class': 'reflab', x: x, y: top - 8, 'text-anchor': 'middle' }, r.label);
      svg.appendChild(lab);
      var lw = lab.getComputedTextLength();
      if (x + lw / 2 > W) { lab.setAttribute('text-anchor', 'end'); lab.setAttribute('x', W); }
      else if (x - lw / 2 < 0) { lab.setAttribute('text-anchor', 'start'); lab.setAttribute('x', 0); }
    });
    rows.forEach(function (r, i) {
      var cy = top + i * ROW + (stacked ? 31 : ROW / 2);
      if (stacked) {
        // Label above its row; a white backing keeps grid lines from running through the words.
        var lab = txt('text', { 'class': 'rowlab', x: x0, y: top + i * ROW + 15 }, r.label);
        svg.appendChild(lab);
        var bb = lab.getBBox();
        svg.insertBefore(mk('rect', { x: bb.x - 3, y: bb.y, width: bb.width + 6, height: bb.height, fill: '#fff' }), lab);
      } else svg.appendChild(txt('text', { 'class': 'rowlab', x: labW - 14, y: cy + 5, 'text-anchor': 'end' }, r.label));
      var g = mk('g'), cx = sx(r.mean), hx = r.hi !== null ? sx(r.hi) : cx;
      if (r.lo !== null && r.hi !== null) {
        g.appendChild(mk('line', { 'class': 'mark w-' + r.series, x1: sx(r.lo), x2: hx, y1: cy, y2: cy, 'stroke-width': 2 }));
        [sx(r.lo), hx].forEach(function (x) { g.appendChild(mk('line', { 'class': 'mark w-' + r.series, x1: x, x2: x, y1: cy - 5, y2: cy + 5, 'stroke-width': 1.6 })); });
      }
      g.appendChild(r.series === 'ours' ? mk('circle', { 'class': 'mark s-ours', cx: cx, cy: cy, r: 5.2 })
        : mk('rect', { 'class': 'mark s-' + r.series, x: cx - 4.8, y: cy - 4.8, width: 9.6, height: 9.6 }));
      g.appendChild(txt('text', { 'class': 'val', x: Math.max(cx, hx) + 9, y: cy + 5 }, r.text));
      var shown = r.text + (r.lo !== null ? ' [' + r.lo.toFixed(2) + ', ' + r.hi.toFixed(2) + ']' : '');
      var hit = mk('rect', { 'class': 'hit', x: 0, y: top + i * ROW, width: W, height: ROW, tabindex: 0, role: 'img', 'aria-label': r.label + ': ' + shown });
      g.appendChild(hit); svg.appendChild(g);
      hover(el, g, hit, tip, function () {
        if (!tip.t) tip.t = makeTip(el);
        g.classList.add('on');
        fillTip(tip.t, shown, r.label, ax.title, r.series);
        placeTip(tip.t, cx, cy - 8, W);
      });
    });
  }

  function charts() {
    var kinds = { bars: drawBars, dots: drawDots };
    each(document.querySelectorAll('.chart[data-chart]'), function (el) {
      var fn = kinds[el.getAttribute('data-chart')];
      var run = function () { try { fn(el); } catch (e) { el.textContent = ''; } };
      run();
      if (window.ResizeObserver) new ResizeObserver(run).observe(el); else window.addEventListener('resize', run);
    });
  }

  /* ---------- BibTeX copy ---------- */
  function copy() {
    var btn = $('copy-bib'), code = $('bibtex');
    if (!btn || !code) return;
    function fallback(text) {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }
    btn.addEventListener('click', function () {
      var text = code.textContent;
      var done = function (ok) {
        btn.textContent = ok ? 'Copied' : 'Selected: press Ctrl+C';
        if (!ok) { var r = document.createRange(); r.selectNodeContents(code); var s = getSelection(); s.removeAllRanges(); s.addRange(r); }
        setTimeout(function () { btn.textContent = 'Copy'; }, 1800);
      };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallback(text)); });
      else done(fallback(text));
    });
  }

  /* ---------- a link to the caveats opens them ---------- */
  function caveats() {
    var open = function () { if (location.hash === '#scope') document.querySelector('#scope details').open = true; };
    window.addEventListener('hashchange', open); open();
  }

  nav();
  charts();
  copy();
  caveats();
})();
