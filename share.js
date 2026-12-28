(function () {
  var D = Store.load();
  var app = document.getElementById('app');
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var tt;
  function toast(m) {
    var t = document.getElementById('toast');
    t.textContent = m; t.classList.remove('hidden');
    clearTimeout(tt); tt = setTimeout(function () { t.classList.add('hidden'); }, 1800);
  }

  var p = new URLSearchParams(location.search);
  var titles = p.getAll('title');
  var texts = p.getAll('text');
  var urls = p.getAll('url');

  var items = [];
  function addItem(raw, title) {
    var u = Store.cleanUrl(raw);
    if (!u) return;
    for (var i = 0; i < items.length; i++) if (items[i].url === u) return;
    items.push({ url: u, title: (title || '').trim().slice(0, 120), drop: false });
  }
  urls.forEach(function (u, i) { addItem(u, titles[i] || (urls.length === 1 ? titles[0] : '')); });
  texts.forEach(function (t) {
    var s = String(t || '');
    var found = s.match(/https?:\/\/[^\s<>"'،؛]+/g) || [];
    var rest = s.replace(/https?:\/\/[^\s<>"'،؛]+/g, ' ').replace(/\s+/g, ' ').trim();
    found.forEach(function (u, k) {
      addItem(u, k === 0 && rest.length <= 120 ? rest : '');
    });
  });

  if (!items.length && !texts.length && !urls.length) { location.replace('./index.html'); return; }

  var chosen = null;
  var newName = '';

  function existingIn(url) {
    var hits = [];
    D.groups.forEach(function (g) {
      if (D.links.some(function (l) { return l.groupId === g.id && l.url === url; })) hits.push(g.name);
    });
    return hits;
  }

  function itemRow(it, idx) {
    var dom = Store.domain(it.url);
    var dup = existingIn(it.url);
    var h = '<div class="item" data-i="' + idx + '">' +
      '<span class="fav">' + esc(Store.letter(it.url)) + '</span>' +
      '<div class="imeta"><div class="ttl">' + esc(it.title || dom) + '</div>' +
      '<div class="dm">' + esc(dom) +
      (dup.length ? ' · <span class="dup">موجود في «' + esc(dup[0]) + '»</span>' : '') +
      '</div></div>' +
      '<button class="rm" data-rm="' + idx + '" title="شيل">✕</button></div>';
    return h;
  }

  function renderPick() {
    var live = items.filter(function (x) { return !x.drop; });
    var h = '<h2 style="font-size:20px;margin-bottom:2px">تحفظ الروابط فين؟</h2>';
    h += '<div class="share-sub">' + (live.length === 1 ? 'رابط واحد' : live.length + ' روابط') + '</div>';
    h += '<div class="items">';
    items.forEach(function (it, idx) { if (!it.drop) h += itemRow(it, idx); });
    if (!live.length) h += '<div class="muted" style="padding:10px 0">مفيش روابط فاضلة</div>';
    h += '</div>';

    h += '<div class="share-h">اختار مجموعة موجودة</div><div class="gpick" id="gp">';
    var gs = D.groups.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
    if (!gs.length) h += '<div class="muted" style="padding:0 0 6px">مفيش مجموعات لسه — اعمل واحدة تحت.</div>';
    gs.forEach(function (g) {
      var n = D.links.filter(function (l) { return l.groupId === g.id; }).length;
      h += '<button data-gid="' + esc(g.id) + '" class="' + (chosen === g.id ? 'sel' : '') + '">' +
        '<span>' + esc(g.name) + '</span><span class="n">' + n + ' رابط</span></button>';
    });
    h += '</div>';

    h += '<div class="share-h">أو مجموعة جديدة</div>';
    h += '<input id="newName" type="text" placeholder="اسم المجموعة الجديدة" autocomplete="off" value="' + esc(newName) + '">';
    var label = live.length === 1 ? 'احفظ الرابط' : 'احفظ الكل (' + live.length + ')';
    h += '<button id="saveAll" class="btn" style="margin-top:14px">' + label + '</button>';
    h += '<button id="goHome" class="btn ghost" style="margin-top:10px">روابطي (من غير حفظ)</button>';
    app.innerHTML = h;

    Array.prototype.forEach.call(app.querySelectorAll('[data-rm]'), function (b) {
      b.onclick = function () {
        items[Number(b.getAttribute('data-rm'))].drop = true;
        renderPick();
      };
    });
    document.getElementById('gp').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      chosen = b.getAttribute('data-gid'); newName = '';
      renderPick();
    });
    var inp = document.getElementById('newName');
    inp.addEventListener('input', function () {
      newName = inp.value;
      if (newName.trim()) { chosen = null; }
      var gpb = app.querySelectorAll('#gp button');
      Array.prototype.forEach.call(gpb, function (b) { b.classList.remove('sel'); });
      var live2 = items.filter(function (x) { return !x.drop; }).length;
      document.getElementById('saveAll').textContent = live2 === 1 ? 'احفظ الرابط' : 'احفظ الكل (' + live2 + ')';
    });
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') saveAll(); });
    document.getElementById('saveAll').onclick = saveAll;
    document.getElementById('goHome').onclick = function () { location.href = './index.html'; };
  }

  function saveAll() {
    var live = items.filter(function (x) { return !x.drop; });
    if (!live.length) { toast('مفيش روابط'); return; }
    var gid = chosen;
    if (newName.trim()) {
      var g = Store.addGroup(D, newName.trim());
      gid = g.id;
    } else if (!gid) {
      if (D.groups.length === 1) { gid = D.groups[0].id; }
      else { toast('اختار مجموعة أو اكتب اسم جديدة'); return; }
    }
    var gr = Store.groupById(D, gid);
    if (!gr) { toast('مش لاقي المجموعة'); return; }
    var added = 0, dup = 0;
    live.forEach(function (it) {
      var had = D.links.some(function (l) { return l.groupId === gid && l.url === it.url; });
      if (had) { dup++; return; }
      Store.addLink(D, gid, it.url, it.title);
      added++;
    });
    viewDone(gr.name, added, dup);
  }

  function viewDone(groupName, added, dup) {
    var h = '<div class="done"><div class="tick">✓</div><h2>' +
      (added === 0 ? 'كله موجود عندك خلاص' : 'اتحفظ ' + added + (added === 1 ? ' رابط' : ' روابط') + ' في مجموعة «' + esc(groupName) + '»') +
      '</h2>' + (dup > 0 ? '<p>' + dup + ' كانوا موجودين في نفس المجموعة قبل كده.</p>' : '<p></p>');
    h += '<button class="btn ghost" id="toHome">روابطي</button></div>';
    app.innerHTML = h;
    document.getElementById('toHome').onclick = function () { location.href = './index.html'; };
    if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} }
  }

  function viewNoUrl() {
    var h = '<h2 style="font-size:19px;margin-bottom:8px">مفيش رابط في اللي اتبعت</h2>' +
      '<p style="color:#93a1bd;font-size:15px;margin-bottom:14px">' +
      (texts.length ? 'النص: ' + esc(String(texts[0]).slice(0, 300)) : 'مفيش نص ولا رابط.') + '</p>' +
      '<input id="manualUrl" type="url" inputmode="url" placeholder="الصق الرابط هنا">' +
      '<button class="btn" id="useManual" style="margin-top:12px">كمّل</button>';
    app.innerHTML = h;
    document.getElementById('useManual').onclick = function () {
      var u = Store.cleanUrl(document.getElementById('manualUrl').value);
      if (!u) { toast('الرابط مش صحيح'); return; }
      addItem(u, '');
      renderPick();
    };
  }

  if (!items.length) viewNoUrl(); else renderPick();
})();
