/* 张跃作品集 — 打印版渲染（配合 css/print.css 生成 PDF） */
(function () {
  var S = window.SITE;
  if (!S) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }

  function img(o) {
    if (!o || !o.src) return '';
    var cap = o.cap ? '<figcaption>' + esc(o.cap) + '</figcaption>' : '';
    return '<figure class="reveal"><img src="' + o.src + '" alt="">' + cap + '</figure>';
  }

  function chapter(c, p) {
    var h = '<section class="ch">';
    h += '<div class="ch__rail"><b>' + esc(c.no) + '</b><span>' + esc(c.tag) + '</span></div><div>';
    h += '<h2>' + esc(c.title) + '</h2>';

    var body = (c.body || []).map(function (t) { return '<p>' + t + '</p>'; }).join('');
    var items = '';
    if (c.items && c.items.length) {
      items = '<ul>' + c.items.map(function (it) {
        return '<li><b>' + esc(it.k) + '</b><span>' + esc(it.v) + '</span></li>';
      }).join('') + '</ul>';
    }
    h += c.bodyFirst ? (body + items) : (items + body);

    if (c.tail) h += '<p class="tail">' + esc(c.tail) + '</p>';
    if (c.closing) h += '<p class="tail" style="font-size:11pt;color:var(--ink);margin-top:6mm">' + esc(c.closing) + '</p>';
    if (c.img) h += img(c.img);
    if (c.sign) {
      h += '<table class="tbl"><thead><tr>' + c.sign.head.map(function (x) { return '<th>' + esc(x) + '</th>'; }).join('') +
        '</tr></thead><tbody><tr>' + c.sign.row.map(function (x) { return '<td>' + esc(x) + '</td>'; }).join('') +
        '</tr></tbody></table>';
      if (p.specs && p.specs.length) {
        h += '<div class="spec"><h3>规格 / 结构</h3><dl>' + p.specs.map(function (s) {
          return '<div><dt>' + esc(s.k) + '</dt><dd>' + esc(s.v) + '</dd></div>';
        }).join('') + '</dl></div>';
      }
    }
    h += '</div></section>';
    return h;
  }

  var doc = '';

  /* 封面 */
  doc += '<section class="pg cover"><div class="cover__inner">' +
    '<div class="cover__top"><span>' + esc(S.series) + '</span><span>PORTFOLIO ' + S.projects.length + ' CASES</span></div>' +
    '<div>' +
      '<h1 class="cover__name">' + esc(S.name) + '<em>' + esc(S.en) + ' · ' + esc(S.role) + ' · ' + esc(S.city) + '</em></h1>' +
      '<p class="cover__series">' + esc(S.seriesNote) + '</p>' +
      '<div class="cover__list">' + S.projects.map(function (p) {
        return '<div><i>' + esc(p.model) + '</i><b>' + esc(p.title) + '</b><span>' + esc(p.year) + '</span></div>';
      }).join('') + '</div>' +
    '</div>' +
    '<div class="cover__top"><span>' + esc(S.email) + '</span><span>2026 · 上海</span></div>' +
  '</div></section>';

  /* 三个项目 */
  S.projects.forEach(function (p, i) {
    doc += '<section class="pg open">' +
      '<div class="runhead"><span>' + esc(p.model) + ' · ' + esc(p.caseNo) + '</span><span>' + esc(S.series) + '</span></div>' +
      '<div class="open__meta"><span>' + esc(p.cat) + '</span><span>' + esc(p.year) + '</span></div>' +
      '<h1>' + esc(p.title) + '<em>' + esc(p.en) + '</em></h1>' +
      '<p class="open__sub">' + esc(p.sub) + '</p>' +
      '<div class="open__facts">' + p.facts.map(function (f) {
        return '<div><b>' + esc(f.k) + '</b><span>' + esc(f.v) + '</span></div>';
      }).join('') + '</div>' +
      (p.heroImg ? '<div class="open__shot"><img src="' + p.heroImg.src + '" alt=""></div>' : '') +
      '<div class="pgfoot"><span>' + esc(S.name) + ' · 作品集 2026</span><span>' + esc(p.model) + ' · ' + esc(p.caseNo) + '</span></div>' +
    '</section>';

    p.chapters.forEach(function (c, ci) {
      doc += '<section class="pg">' +
        '<div class="runhead"><span>' + esc(p.title) + ' / ' + esc(c.no) + ' ' + esc(c.tag) + '</span><span>' + esc(p.model) + '</span></div>' +
        chapter(c, p) +
        '<div class="pgfoot"><span>' + esc(S.name) + ' · 作品集 2026</span><span>' + esc(c.no) + ' / ' + (p.chapters.length < 10 ? '0' : '') + p.chapters.length + '</span></div>' +
      '</section>';
    });
  });

  /* 关于 */
  doc += '<section class="pg ab">' +
    '<div class="runhead"><span>ABOUT</span><span>' + esc(S.name) + '</span></div>' +
    '<h1>' + esc(S.name) + '，<br>一个 <em>industrial designer</em>。</h1>' +
    S.about.map(function (t) { return '<p>' + t + '</p>'; }).join('') +
    '<div class="ab__grid">' +
      '<div><h3>能力</h3>' + S.skills.map(function (s) {
        return '<div class="ab__row"><b>' + esc(s.k) + '</b><span>' + esc(s.v) + '</span></div>';
      }).join('') + '</div>' +
      '<div><h3>我怎么做事</h3>' + S.methods.map(function (m) {
        return '<div class="ab__row"><b>' + esc(m.no) + '</b><span>' + esc(m.h) + '——' + esc(m.p) + '</span></div>';
      }).join('') + '</div>' +
    '</div>' +
    '<div class="ab__foot"><span>' + esc(S.email) + '</span><span>' + esc(S.email2) + '</span></div>' +
  '</section>';

  document.getElementById('doc').innerHTML = doc;

  if (/[?&]measure=1/.test(location.search)) {
    var out = [];
    var pgs = document.querySelectorAll('.pg');
    for (var i = 0; i < pgs.length; i++) {
      out.push((i + 1) + ':' + Math.round(pgs[i].getBoundingClientRect().height));
    }
    document.title = 'H ' + out.join(' ');
  }
})();
