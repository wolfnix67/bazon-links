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
  var rawUrl = p.get('url') || '';
  var text = p.get('text') || '';
  var title = (p.get('title') || '').trim();
  var url = Store.pickUrl(rawUrl, text);

  if (!url && !text && !rawUrl) {
    // opened directly, not from a share
    location.replace('./index.html');
    return;
  }

  function linkCard() {
    var d = Store.domain(url);
    return '<div class="linkcard"><span class="fav">' + esc(Store.letter(url)) + '</span>' +
      '<div style="min-width:0;flex:1">' +
      '<div class="ttl">' + esc(title || d) + '</div>' +
      '<div class="dm">' + esc(d) + '</div>' +
      '<div class="u">' + esc(url) + '</div></div></div>';
  }

  function viewPick() {
    var h = '<h2 style="font-size:20px;margin-bottom:4px">تحفظ الرابط فين؟</h2>';
    h += '<div style="margin-top:16px">' + linkCard() + '</div>';
    h += '<div class="share-h">اختار مجموعة موجودة</div><div class="gpick" id="gp">';
    var gs = D.groups.slice().sort(function (a, b) { return b.createdAt - a.createdAt; });
    if (!gs.length) h += '<div class="muted" style="padding:0 0 4px">مفيش مجموعات لسه — اعمل واحدة تحت.</div>';
    gs.forEach(function (g) {
      var n = D.links.filter(function (l) { return l.groupId === g.id; }).length;
      h += '<button data-gid="' + esc(g.id) + '"><span>' + esc(g.name) + '</span><span class="n">' + n + ' رابط</span></button>';
    });
    h += '</div>';
    h += '<div class="share-h">أو مجموعة جديدة</div>';
    h += '<input id="newName" type="text" placeholder="اسم المجموعة الجديدة" autocomplete="off">';
    h += '<button id="saveNew" class="btn" style="margin-top:12px">حفظ في مجموعة جديدة</button>';
    h += '<button id="goHome" class="btn ghost" style="margin-top:10px">روابطي (من غير حفظ)</button>';
    app.innerHTML = h;

    var gp = document.getElementById('gp');
    gp.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      saveTo(b.getAttribute('data-gid'));
    });
    document.getElementById('saveNew').onclick = function () {
      var name = document.getElementById('newName').value.trim();
      if (!name) { toast('اكتب اسم المجموعة'); return; }
      var g = Store.addGroup(D, name);
      saveTo(g.id);
    };
    document.getElementById('newName').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') document.getElementById('saveNew').click();
    });
    document.getElementById('goHome').onclick = function () { location.href = './index.html'; };
  }

  function saveTo(gid) {
    var g = Store.groupById(D, gid);
    if (!g) { toast('مش لاقي المجموعة'); return; }
    var existed = D.links.filter(function (l) { return l.groupId === gid && l.url === url; })[0];
    Store.addLink(D, gid, url, title);
    viewDone(g.name, !!existed);
  }

  function viewDone(groupName, existed) {
    var h = '<div class="done"><div class="tick">✓</div>' +
      '<h2>' + (existed ? 'الرابط موجود عندك خلاص' : 'اتحفظ') + '</h2>' +
      '<p>' + (existed ? 'كان محفوظ في مجموعة «' : 'في مجموعة «') + esc(groupName) + '»</p>';
    h += '<button class="btn" id="openLink">افتح الرابط</button>';
    h += '<button class="btn ghost" id="toHome">روابطي</button></div>';
    app.innerHTML = h;
    document.getElementById('openLink').onclick = function () { window.open(url, '_blank', 'noopener'); };
    document.getElementById('toHome').onclick = function () { location.href = './index.html'; };
    if (navigator.vibrate) { try { navigator.vibrate(30); } catch (e) {} }
  }

  function viewNoUrl() {
    var h = '<h2 style="font-size:19px;margin-bottom:8px">مفيش رابط في اللي اتبعت</h2>' +
      '<p style="color:#93a1bd;font-size:15px;margin-bottom:14px">' +
      (text ? 'النص: ' + esc(text.slice(0, 300)) : 'مفيش نص ولا رابط.') + '</p>' +
      '<input id="manualUrl" type="url" inputmode="url" placeholder="الصق الرابط هنا">' +
      '<button class="btn" id="useManual" style="margin-top:12px">كمّل</button>';
    app.innerHTML = h;
    document.getElementById('useManual').onclick = function () {
      var u = Store.cleanUrl(document.getElementById('manualUrl').value);
      if (!u) { toast('الرابط مش صحيح'); return; }
      url = u; title = title || ''; viewPick();
    };
  }

  if (!url) viewNoUrl(); else viewPick();
})();
