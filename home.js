(function () {
  var D = Store.load();
  var UKEY = 'bazonUI.v1';
  var U = { theme: 'dark', sort: 'new', filter: 'all', group: '', gsort: 'new' };
  try { var u = JSON.parse(localStorage.getItem(UKEY)); if (u) for (var k in U) if (u[k]) U[k] = u[k]; } catch (e) {}
  function saveU() { try { localStorage.setItem(UKEY, JSON.stringify(U)); } catch (e) {} }

  var open = {}, sel = {}, selMode = false, undoBox = null;
  function $(s) { return document.querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    try { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); } catch (e) { return ''; }
  }
  var tt;
  function toast(msg, actionLabel, action) {
    var t = $('#toast');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (actionLabel ? ' <button id="toastAct">' + esc(actionLabel) + '</button>' : '');
    t.classList.remove('hidden');
    if (actionLabel) $('#toastAct').onclick = function () { action(); t.classList.add('hidden'); };
    clearTimeout(tt);
    tt = setTimeout(function () { t.classList.add('hidden'); }, actionLabel ? 6000 : 2000);
  }
  function applyTheme() { document.body.classList.toggle('light', U.theme === 'light'); }
  function persist() { Store.save(D); }

  D.links.forEach(function (l) { if (l.pinned === undefined) l.pinned = false; if (l.seen === undefined) l.seen = false; });
  D.groups.forEach(function (g) { if (g.pinned === undefined) g.pinned = false; });
  function groupById(id) { for (var i = 0; i < D.groups.length; i++) if (D.groups[i].id === id) return D.groups[i]; return null; }
  function linksOf(gid) { return D.links.filter(function (l) { return l.groupId === gid; }); }

  function sortLinks(arr) {
    var a = arr.slice();
    if (U.sort === 'old') a.sort(function (x, y) { return x.addedAt - y.addedAt; });
    else if (U.sort === 'az') a.sort(function (x, y) { return (x.title || x.url).localeCompare(y.title || y.url, 'ar'); });
    else a.sort(function (x, y) { return y.addedAt - x.addedAt; });
    a.sort(function (x, y) { return (y.pinned ? 1 : 0) - (x.pinned ? 1 : 0); });
    return a;
  }
  function sortGroups(arr) {
    var a = arr.slice();
    if (U.gsort === 'az') a.sort(function (x, y) { return x.name.localeCompare(y.name, 'ar'); });
    else if (U.gsort === 'old') a.sort(function (x, y) { return x.createdAt - y.createdAt; });
    else a.sort(function (x, y) { return y.createdAt - x.createdAt; });
    a.sort(function (x, y) { return (y.pinned ? 1 : 0) - (x.pinned ? 1 : 0); });
    return a;
  }
  function matchFilter(l) {
    if (U.filter === 'unread' && l.seen) return false;
    if (U.filter === 'pinned' && !l.pinned) return false;
    return true;
  }

  function counts() {
    var un = D.links.filter(function (l) { return !l.seen; }).length;
    $('#counts').textContent = D.groups.length
      ? D.groups.length + ' مجموعة · ' + D.links.length + ' رابط'
      : 'ابدأ بأول رابط';
    var st = $('#stats');
    if (st) st.innerHTML =
      '<div class="stat"><b>' + D.groups.length + '</b><span>مجموعة</span></div>' +
      '<div class="stat"><b>' + D.links.length + '</b><span>رابط</span></div>' +
      '<div class="stat' + (un ? ' warn' : '') + '"><b>' + un + '</b><span>غير مقروء</span></div>';
  }

  function openLink(l) {
    l.lastOpenedAt = Date.now();
    l.seen = true;
    persist();
    if (window.Android && window.Android.openUrl) { window.Android.openUrl(l.url); return; }
    window.open(l.url, '_blank', 'noopener');
  }
  function copyText(txt, msg) {
    if (window.Android && window.Android.copy) { window.Android.copy(txt); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(function () { toast(msg || 'اتنسخ'); }, function () { toast('مش قادر أنسخ'); });
    else toast('مش مدعوم');
  }
  function shareText(txt) {
    if (window.Android && window.Android.shareText) { window.Android.shareText(txt); return; }
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); return; }
    copyText(txt, 'اتنسخ (مفيش مشاركة هنا)');
  }

  function tagHtml(l) {
    var t = l.tags || [];
    if (!t.length) return '';
    return '<div class="tags">' + t.slice(0, 3).map(function (x) { return '<span class="tag">' + esc(x) + '</span>'; }).join('') + '</div>';
  }

  function tile(l) {
    var dom = Store.domain(l.url);
    var a = document.createElement('a');
    a.className = 'tile' + (sel[l.id] ? ' picked' : '');
    a.href = l.url; a.rel = 'noopener noreferrer';
    a.onclick = function (e) {
      e.preventDefault();
      if (selMode) { sel[l.id] = !sel[l.id]; render(); return; }
      openLink(l);
    };
    a.innerHTML = '<div class="thumb loading" style="background:hsl(' + hueOf(dom) + ',34%,23%)">' +
        '<span class="letter">' + esc(Store.letter(l.url)) + '</span>' +
        (l.pinned ? '<span class="pin">📌</span>' : '') +
        (l.seen ? '' : '<span class="dot"></span>') +
        (selMode ? '<span class="check">' + (sel[l.id] ? '✓' : '') + '</span>' : '') +
      '</div>' +
      '<div class="tile-body">' +
        '<div class="tile-title">' + esc(l.title || dom) + '</div>' +
        '<div class="tile-domain">' + esc(dom) + '</div>' + tagHtml(l) +
        '<div class="tile-actions"><span class="tile-open">فتح</span>' +
        '<button class="tile-more" type="button" data-more="' + esc(l.id) + '">⋯</button></div>' +
      '</div>';
    var thumb = a.querySelector('.thumb');
    var titleEl = a.querySelector('.tile-title');
    a.querySelector('.tile-more').onclick = function (e) {
      e.preventDefault(); e.stopPropagation(); linkMenu(l);
    };
    whenVisible(thumb, function () {
      loadMeta(l.url, function (m) {
        if (m.t && !l.title) titleEl.textContent = m.t;
        var extra = (m.images && m.images.length) ? m.images.slice() : [];
        if (!extra.length) { if (m.i) extra.push(m.i); if (m.f) extra.push(m.f); }
        var chain = [IMG_API + '?v=3&url=' + encodeURIComponent(l.url)].concat(extra);
        (function step(k) {
          if (k >= chain.length) { thumb.classList.remove('loading'); return; }
          var img = document.createElement('img');
          img.className = 'shot'; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          var done = false;
          var timer = setTimeout(function () {
            if (done) return;
            done = true;
            if (img.parentNode) img.parentNode.removeChild(img);
            step(k + 1);
          }, 12000);
          img.onload = function () { done = true; clearTimeout(timer); thumb.classList.remove('loading'); thumb.classList.add('has-img'); };
          img.onerror = function () { if (done) return; done = true; clearTimeout(timer); if (img.parentNode) img.parentNode.removeChild(img); step(k + 1); };
          img.src = chain[k];
          thumb.appendChild(img);
        })(0);
      });
    });
    return a;
  }

  function groupCard(g) {
    var all = linksOf(g.id);
    var links = all.filter(matchFilter);
    var card = document.createElement('section'); card.className = 'card' + (open[g.id] ? ' open' : '');
    var first = all.slice().sort(function (a, b) { return b.addedAt - a.addedAt; })[0];
    var cov = document.createElement('div'); cov.className = 'cover';
    var hue = hueOf(g.name);
    cov.style.background = 'linear-gradient(120deg,hsl(' + hue + ',52%,30%),hsl(' + ((hue + 38) % 360) + ',58%,20%))';
    var mm = first && meta[first.url] && (meta[first.url].i || (meta[first.url].im && meta[first.url].im[0]));
    if (mm) {
      var ci = document.createElement('img');
      ci.src = mm; ci.alt = ''; ci.onerror = function () { if (ci.parentNode) ci.parentNode.removeChild(ci); };
      cov.appendChild(ci);
    }
    card.appendChild(cov);
    var head = document.createElement('div'); head.className = 'card-head';
    head.innerHTML = '<button class="ghead"><span class="gname">' + esc(g.name) + '</span>' +
      '<span class="gcount">' + links.length + '</span>' +
      '<span class="chev">' + (open[g.id] ? '▴' : '▾') + '</span></button>' +
      '<button class="gmore" title="خيارات">⋯</button>';
    head.querySelector('.ghead').onclick = function () { open[g.id] = !open[g.id]; render(); };
    head.querySelector('.gmore').onclick = function () { groupMenu(g); };
    card.appendChild(head);
    if (open[g.id]) {
      var box = document.createElement('div'); box.className = 'links';
      if (!links.length) {
        var p = document.createElement('p'); p.className = 'muted'; p.textContent = 'مفيش روابط هنا' + (U.filter !== 'all' ? ' بالفلتر الحالي' : ' لسه');
        box.appendChild(p);
      } else {
        var grid = document.createElement('div'); grid.className = 'grid';
        sortLinks(links).forEach(function (l) { grid.appendChild(tile(l)); });
        box.appendChild(grid);
      }
      card.appendChild(box);
    }
    return card;
  }

  function render() {
    applyTheme();
    counts();
    var host = $('#list');
    host.innerHTML = '';
    var q = ($('#q').value || '').trim().toLowerCase();
    var groups = sortGroups(D.groups);
    if (U.group) groups = groups.filter(function (g) { return g.id === U.group; });
    var shown = 0;
    groups.forEach(function (g) {
      var all = linksOf(g.id);
      var links = all.filter(matchFilter);
      if (q) {
        links = links.filter(function (l) {
          return (l.url + ' ' + (l.title || '') + ' ' + Store.domain(l.url) + ' ' + (l.tags || []).join(' ')).toLowerCase().indexOf(q) >= 0;
        });
        if (!links.length) return;
        open[g.id] = true;
      }
      if (!all.length && (q || U.filter !== 'all')) return;
      shown++;
      host.appendChild(groupCard(g));
    });
    $('#empty').classList.toggle('hidden', shown > 0 || !!q || U.filter !== 'all');
    if (!shown && (q || U.filter !== 'all')) {
      host.innerHTML = '<div class="empty"><h2>مفيش نتايج</h2><p>جرّب كلمة تانية أو غيّر الفلتر.</p></div>';
    }
    renderRecent(q);
    renderSelbar();
  }

  function renderSelbar() {
    var bar = $('#selbar');
    bar.classList.toggle('hidden', !selMode);
    $('#btnSel').classList.toggle('on', selMode);
    if (!selMode) return;
    var n = Object.keys(sel).filter(function (k) { return sel[k]; }).length;
    $('#selCount').textContent = n + ' محدد';
  }

  function hueOf(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }

  var META_API = 'https://bazon-name-search-api.vercel.app/api/og';
  var META_V = '?v=3&url=';
  var IMG_API = 'https://bazon-name-search-api.vercel.app/api/img';
  var ERR_KEY = 'bazonErr.v1';
  function logErr(msg, extra) {
    try {
      var list = JSON.parse(localStorage.getItem(ERR_KEY) || '[]');
      list.unshift({ t: new Date().toISOString().slice(11, 19), m: String(msg).slice(0, 150), x: String(extra || '').slice(0, 80) });
      localStorage.setItem(ERR_KEY, JSON.stringify(list.slice(0, 20)));
    } catch (e) {}
  }
  var META_KEY = 'bazonMeta.v2';
  var META_TTL = 14 * 24 * 3600 * 1000;
  var meta = {};
  try { meta = JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch (e) { meta = {}; }
  var metaTimer;
  function metaSave() {
    clearTimeout(metaTimer);
    metaTimer = setTimeout(function () { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} }, 900);
  }
  var io = null;
  function whenVisible(el, job) {
    if (!('IntersectionObserver' in window)) { job(); return; }
    if (!io) {
      io = new IntersectionObserver(function (list) {
        list.forEach(function (en) {
          if (!en.isIntersecting) return;
          io.unobserve(en.target);
          var f = en.target.__job; if (f) { en.target.__job = null; f(); }
        });
      }, { rootMargin: '300px 0px' });
    }
    el.__job = job;
    io.observe(el);
  }
  function loadMeta(url, apply) {
    var m = meta[url];
    if (m && (Date.now() - (m.ts || 0) < META_TTL)) { apply({ t: m.t, i: m.i, f: m.f, images: m.im || [] }); return; }
    fetch(META_API + META_V + encodeURIComponent(url))
      .then(function (r) { if (!r.ok) logErr('og ' + r.status, url); return r.json(); })
      .then(function (d) {
        var rec = { t: d.title || '', i: d.image || '', f: d.favicon || '', im: d.images || [], ts: Date.now() };
        if (rec.i || rec.f || rec.t || rec.im.length) { meta[url] = rec; metaSave(); }
        apply(rec);
      })
      .catch(function (e) { logErr('og fail: ' + (e && e.message), url); apply({}); });
  }

  /* ---------- sheets ---------- */
  function sheetOpen(html) {
    $('#sheetInner').innerHTML = html;
    $('#sheet').classList.remove('hidden');
  }
  function sheetClose() { $('#sheet').classList.add('hidden'); }
  $('#sheet').onclick = function (e) { if (e.target.id === 'sheet') sheetClose(); };

  function menuSheet(title, items) {
    var h = '<h3>' + esc(title) + '</h3><div class="menu-list">';
    items.forEach(function (it, i) {
      if (it === '-') { h += '<div class="sep"></div>'; return; }
      h += '<button class="mrow' + (it.danger ? ' danger2' : '') + '" data-i="' + i + '">' + esc(it.label) + '</button>';
    });
    h += '</div><button class="btn ghost" id="mClose" style="margin-top:12px">إغلاق</button>';
    sheetOpen(h);
    $('#mClose').onclick = sheetClose;
    Array.prototype.forEach.call(document.querySelectorAll('.mrow'), function (b) {
      b.onclick = function () { var it = items[Number(b.getAttribute('data-i'))]; sheetClose(); setTimeout(it.onClick, 60); };
    });
  }

  function linkMenu(l) {
    var g = groupById(l.groupId);
    menuSheet(l.title || Store.domain(l.url), [
      { label: 'فتح الرابط', onClick: function () { openLink(l); } },
      { label: 'تعديل العنوان', onClick: function () { editTitle(l); } },
      { label: 'الوسوم' + ((l.tags && l.tags.length) ? ' (' + l.tags.length + ')' : ''), onClick: function () { tagsSheet(l); } },
      { label: 'نقل لمجموعة تانية', onClick: function () { moveSheet([l.id]); } },
      { label: l.pinned ? 'إلغاء التثبيت' : 'تثبيت فوق', onClick: function () { l.pinned = !l.pinned; persist(); render(); } },
      { label: l.seen ? 'علّمه غير مقروء' : 'علّمه مقروء', onClick: function () { l.seen = !l.seen; persist(); render(); } },
      { label: 'نسخ الرابط', onClick: function () { copyText(l.url); } },
      { label: 'مشاركة الرابط', onClick: function () { shareText(l.url); } },
      '-',
      { label: 'حذف الرابط', danger: true, onClick: function () { deleteLinks([l.id]); } }
    ]);
  }

  function groupMenu(g) {
    menuSheet(g.name, [
      { label: 'فتح كل الروابط (' + linksOf(g.id).length + ')', onClick: function () { openAll(g); } },
      { label: 'نسخ كل روابط المجموعة', onClick: function () {
          var txt = linksOf(g.id).map(function (l) { return l.url; }).join('\n');
          copyText(txt, 'اتنسخت ' + linksOf(g.id).length + ' رابط');
        } },
      { label: 'إعادة تسمية', onClick: function () { renameGroup(g); } },
      { label: g.pinned ? 'إلغاء تثبيت المجموعة' : 'تثبيت المجموعة فوق', onClick: function () { g.pinned = !g.pinned; persist(); render(); } },
      { label: 'تحديد كل روابطها', onClick: function () { selMode = true; linksOf(g.id).forEach(function (l) { sel[l.id] = true; }); render(); } },
      '-',
      { label: 'حذف المجموعة', danger: true, onClick: function () { delGroup(g); } }
    ]);
  }

  function editTitle(l) {
    sheetOpen('<h3>عنوان الرابط</h3><input id="eTitle" type="text" value="' + esc(l.title || '') + '" placeholder="' + esc(Store.domain(l.url)) + '">' +
      '<button class="btn" id="eSave" style="margin-top:14px">حفظ</button><button class="btn ghost" id="eCancel" style="margin-top:10px">إلغاء</button>');
    $('#eTitle').focus();
    $('#eCancel').onclick = sheetClose;
    $('#eSave').onclick = function () { l.title = $('#eTitle').value.trim(); persist(); sheetClose(); render(); toast('اتحفظ'); };
  }

  function renameGroup(g) {
    sheetOpen('<h3>اسم المجموعة</h3><input id="gName" type="text" value="' + esc(g.name) + '">' +
      '<button class="btn" id="gSave" style="margin-top:14px">حفظ</button><button class="btn ghost" id="gCancel" style="margin-top:10px">إلغاء</button>');
    $('#gName').focus();
    $('#gCancel').onclick = sheetClose;
    $('#gSave').onclick = function () {
      var v = $('#gName').value.trim();
      if (!v) { toast('اكتب اسم'); return; }
      g.name = v.slice(0, 60); persist(); sheetClose(); render(); toast('اتغيّر الاسم');
    };
  }

  function moveSheet(ids) {
    var h = '<h3>انقل ' + ids.length + ' لمجموعة</h3><div class="gpick">';
    sortGroups(D.groups).forEach(function (g) {
      h += '<button data-gid="' + esc(g.id) + '"><span>' + esc(g.name) + '</span><span class="n">' + linksOf(g.id).length + ' رابط</span></button>';
    });
    h += '</div><div class="share-h">أو مجموعة جديدة</div><input id="mvNew" type="text" placeholder="اسم المجموعة الجديدة">' +
      '<button class="btn" id="mvGo" style="margin-top:12px">انقل</button><button class="btn ghost" id="mvCancel" style="margin-top:10px">إلغاء</button>';
    sheetOpen(h);
    $('#mvCancel').onclick = sheetClose;
    function doMove(gid) {
      var n = 0;
      ids.forEach(function (id) {
        var l = D.links.filter(function (x) { return x.id === id; })[0];
        if (l && l.groupId !== gid) { l.groupId = gid; n++; }
      });
      persist(); sheetClose(); sel = {}; selMode = false; render(); toast('اتنقل ' + n + ' رابط');
    }
    Array.prototype.forEach.call(document.querySelectorAll('.gpick button'), function (b) {
      b.onclick = function () { doMove(b.getAttribute('data-gid')); };
    });
    $('#mvGo').onclick = function () {
      var v = $('#mvNew').value.trim();
      if (!v) { toast('اكتب اسم'); return; }
      var g = Store.addGroup(D, v); doMove(g.id);
    };
  }

  function deleteLinks(ids) {
    var removed = D.links.filter(function (l) { return ids.indexOf(l.id) >= 0; });
    D.links = D.links.filter(function (l) { return ids.indexOf(l.id) < 0; });
    persist(); sel = {}; selMode = false; render();
    toast('اتحذف ' + removed.length + ' رابط', 'تراجع', function () {
      D.links = D.links.concat(removed); persist(); render(); toast('رجعوا تاني');
    });
  }

  function delGroup(g) {
    var n = linksOf(g.id).length;
    if (!confirm('تحذف «' + g.name + '» و' + n + ' رابط جواها؟')) return;
    var links = D.links.filter(function (l) { return l.groupId === g.id; });
    D.groups = D.groups.filter(function (x) { return x.id !== g.id; });
    D.links = D.links.filter(function (l) { return l.groupId !== g.id; });
    persist(); render();
    toast('اتحذفت «' + g.name + '»', 'تراجع', function () {
      D.groups.push(g); D.links = D.links.concat(links); persist(); render(); toast('رجعت تاني');
    });
  }

  function openAll(g) {
    var ls = linksOf(g.id);
    if (!ls.length) { toast('مفيش روابط'); return; }
    if (ls.length > 8 && !confirm('تفتح ' + ls.length + ' رابط مرة واحدة؟')) return;
    ls.slice(0, 12).forEach(function (l, i) {
      setTimeout(function () { openLink(l); }, i * 120);
    });
    if (ls.length > 12) toast('فتحت أول 12 رابط');
  }

  function addSheet() {
    var h = '<h3>أضف رابط</h3>' +
      '<div class="field"><label for="fUrl">الرابط</label><input id="fUrl" type="url" inputmode="url" placeholder="https://…" autocomplete="off">' +
      '<button class="btn ghost" id="fPaste" style="margin-top:8px;padding:12px">الصق من الحافظة</button></div>' +
      '<div class="field"><label for="fTitle">إسم الرابط (اختياري)</label><input id="fTitle" type="text" placeholder="مثال: فيديو شرح"></div>' +
      '<div class="field"><label for="fGroup">المجموعة</label><select id="fGroup"></select></div>' +
      '<div class="field"><label for="fNewGroup">أو مجموعة جديدة</label><input id="fNewGroup" type="text" placeholder="اسم المجموعة"></div>' +
      '<button class="btn" id="fSave">حفظ</button><button class="btn ghost" id="fCancel" style="margin-top:10px">إلغاء</button>';
    sheetOpen(h);
    var sel2 = $('#fGroup');
    sel2.innerHTML = '<option value="">— بدون —</option>';
    sortGroups(D.groups).forEach(function (g) {
      var o = document.createElement('option'); o.value = g.id; o.textContent = g.name; sel2.appendChild(o);
    });
    setTimeout(function () { $('#fUrl').focus(); }, 80);
    var pb = $('#fPaste');
    if (pb) pb.onclick = function () {
      function put(t) { if (t) $('#fUrl').value = String(t).trim(); else toast('الحافظة فاضية'); }
      if (window.Android && window.Android.readClip) { put(window.Android.readClip()); return; }
      if (navigator.clipboard && navigator.clipboard.readText) {
        navigator.clipboard.readText().then(put, function () { toast('مش قادر أقرا الحافظة'); });
      } else toast('مش مدعوم هنا');
    };
    $('#fCancel').onclick = sheetClose;
    $('#fSave').onclick = function () {
      var url = Store.cleanUrl($('#fUrl').value);
      if (!url) { toast('اكتب رابط صحيح يبدأ بـ http'); return; }
      var gid = sel2.value, name = $('#fNewGroup').value.trim();
      if (name) gid = Store.addGroup(D, name).id;
      else if (!gid) {
        if (!D.groups.length) { toast('اكتب اسم مجموعة'); return; }
        gid = D.groups[0].id;
      }
      var exists = D.links.some(function (l) { return l.groupId === gid && l.url === url; });
      Store.addLink(D, gid, url, $('#fTitle').value);
      open[gid] = true; sheetClose(); render();
      toast(exists ? 'الرابط موجود في المجموعة دي خلاص' : 'اتحفظ');
    };
  }

  /* ---------- settings / about ---------- */
  function settingsSheet() {
    var h = '<h3>الإعدادات</h3>' +
      '<div class="set-row"><span>المظهر</span><span class="seg"><button data-theme="dark" class="' + (U.theme !== 'light' ? 'on' : '') + '">داكن</button>' +
      '<button data-theme="light" class="' + (U.theme === 'light' ? 'on' : '') + '">فاتح</button></span></div>' +
      '<div class="set-row"><span>ترتيب المجموعات</span><span class="seg"><button data-gsort="new" class="' + (U.gsort !== 'az' ? 'on' : '') + '">الأحدث</button>' +
      '<button data-gsort="az" class="' + (U.gsort === 'az' ? 'on' : '') + '">أبجدي</button></span></div>' +
      '<div class="menu-list" style="margin-top:14px">' +
      '<button class="mrow" id="sJson">تصدير نسخة JSON</button>' +
      '<button class="mrow" id="sHtml">تصدير HTML (لمتصفح)</button>' +
      '<button class="mrow" id="sImport">استيراد (JSON أو bookmarks.html)</button>' +
      '<button class="mrow" id="sDup">فحص الروابط المكررة</button>' +
      '<button class="mrow" id="sAbout">عن التطبيق</button>' +
      '</div><button class="btn ghost" id="sClose" style="margin-top:12px">إغلاق</button>' +
      '<p class="credit">Made_with : Ebrahim"H"</p>';
    sheetOpen(h);
    $('#sClose').onclick = sheetClose;
    Array.prototype.forEach.call(document.querySelectorAll('[data-theme]'), function (b) {
      b.onclick = function () { U.theme = b.getAttribute('data-theme'); saveU(); settingsSheet(); render(); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-gsort]'), function (b) {
      b.onclick = function () { U.gsort = b.getAttribute('data-gsort'); saveU(); settingsSheet(); render(); };
    });
    $('#sJson').onclick = exportJson;
    $('#sHtml').onclick = exportHtml;
    $('#sImport').onclick = pickImport;
    $('#sDup').onclick = dupSheet;
    $('#sAbout').onclick = aboutSheet;
  }

  function aboutSheet() {
    sheetOpen('<div class="about"><img src="icon-192.png" alt="" class="alogo">' +
      '<h3>روابطي</h3><p class="ver">الإصدار 1.0.1</p>' +
      '<p class="desc">حافظ روابط: شارك أي رابط من أي تطبيق واحفظه في مجموعة بإسمها، مع صور مصغّرة وبحث وتصدير.</p>' +
      '<p class="desc">البيانات كلها على تليفونك — مفيش حساب ولا سيرفر بيحفظ روابطك. الصور المصغّرة بس هي اللي بتتطلب من النت.</p>' +
      '<p class="credit">Made_with : Ebrahim"H"</p>' +
      '<button class="btn ghost" id="aClose" style="margin-top:16px">إغلاق</button></div>');
    $('#aClose').onclick = sheetClose;
  }

  function download(name, text, mime) {
    if (window.Android && window.Android.shareText) {
      window.Android.shareText(text);
      return;
    }
    try {
      var blob = new Blob([text], { type: mime });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      toast('اتنزّل الملف');
    } catch (e) { copyText(text, 'اتنسخ بدل التنزيل'); }
  }
  function exportJson() {
    sheetClose();
    download('ruabti-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(D, null, 2), 'application/json');
  }
  function escHtml(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function exportHtml() {
    var out = ['<!DOCTYPE NETSCAPE-Bookmark-file-1>',
      '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
      '<TITLE>Bookmarks</TITLE>', '<H1>Bookmarks</H1>', '<DL><p>'];
    sortGroups(D.groups).forEach(function (g) {
      out.push('    <DT><H3>' + escHtml(g.name) + '</H3>');
      out.push('    <DL><p>');
      linksOf(g.id).forEach(function (l) {
        out.push('        <DT><A HREF="' + escHtml(l.url) + '" ADD_DATE="' + Math.floor(l.addedAt / 1000) + '">' + escHtml(l.title || l.url) + '</A>');
      });
      out.push('    </DL><p>');
    });
    out.push('</DL><p>');
    sheetClose();
    download('ruabti-bookmarks.html', out.join('\n'), 'text/html');
  }

  function pickImport() {
    var inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,.html,application/json,text/html';
    inp.onchange = function () {
      var f = inp.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var txt = String(r.result || '');
        if (/^\s*[{[]/.test(txt)) importJson(txt); else importHtml(txt);
      };
      r.readAsText(f);
    };
    inp.click();
  }

  function importJson(txt) {
    var d;
    try { d = JSON.parse(txt); } catch (e) { toast('الملف مش JSON صحيح'); return; }
    if (!d || !Array.isArray(d.groups) || !Array.isArray(d.links)) { toast('الملف مش نسخة روابطي'); return; }
    var added = 0, map = {};
    d.groups.forEach(function (g) {
      var ex = D.groups.filter(function (x) { return x.name === g.name; })[0];
      if (ex) { map[g.id] = ex.id; return; }
      var ng = { id: Store.uid(), name: g.name, createdAt: g.createdAt || Date.now(), pinned: !!g.pinned };
      D.groups.push(ng); map[g.id] = ng.id;
    });
    d.links.forEach(function (l) {
      var gid = map[l.groupId] || (D.groups[0] && D.groups[0].id);
      if (!gid) return;
      if (D.links.some(function (x) { return x.groupId === gid && x.url === l.url; })) return;
      D.links.push({ id: Store.uid(), groupId: gid, url: l.url, title: l.title || '', addedAt: l.addedAt || Date.now(), pinned: !!l.pinned, seen: !!l.seen });
      added++;
    });
    persist(); sheetClose(); render();
    toast('اتضاف ' + added + ' رابط');
  }

  function parseBookmarks(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var out = [];
    (function walk(node, folder) {
      var kids = node.children || [];
      for (var i = 0; i < kids.length; i++) {
        var el = kids[i], tag = el.tagName;
        if (tag === 'DL') { walk(el, folder); continue; }
        if (tag !== 'DT') continue;
        var h3 = el.querySelector('h3');
        var a = el.querySelector('a');
        if (h3) { walk(el, (h3.textContent || '').trim() || folder); }
        else if (a) {
          var href = a.getAttribute('href') || '';
          if (/^https?:/i.test(href)) out.push({ url: href, title: (a.textContent || '').trim(), folder: folder || '' });
        }
      }
    })(doc.body, '');
    return out;
  }

  function importHtml(html) {
    var rows = parseBookmarks(html);
    if (!rows.length) { toast('مفيش روابط في الملف'); return; }
    var added = 0;
    rows.forEach(function (r) {
      var gname = r.folder || 'مستورد';
      var g = D.groups.filter(function (x) { return x.name === gname; })[0] || Store.addGroup(D, gname);
      if (D.links.some(function (x) { return x.groupId === g.id && x.url === r.url; })) return;
      D.links.push({ id: Store.uid(), groupId: g.id, url: r.url, title: r.title || '', addedAt: Date.now(), pinned: false, seen: false });
      added++;
    });
    persist(); sheetClose(); render();
    toast('اتضاف ' + added + ' رابط من ' + rows.length);
  }

  function normUrl(u) { return String(u || '').replace(/\/+$/, '').toLowerCase(); }
  function dupSheet() {
    var map = {};
    D.links.forEach(function (l) { var k = normUrl(l.url); (map[k] = map[k] || []).push(l); });
    var dups = Object.keys(map).map(function (k) { return map[k]; }).filter(function (a) { return a.length > 1; });
    var extra = dups.reduce(function (a, b) { return a + b.length - 1; }, 0);
    var h = '<h3>روابط مكررة</h3>';
    if (!dups.length) h += '<p class="desc">مفيش تكرار — كل رابط متسجل مرة واحدة.</p>';
    else {
      h += '<p class="desc">' + dups.length + ' رابط متكرر في ' + extra + ' نسخة زيادة.</p><div class="items">';
      dups.slice(0, 30).forEach(function (arr) {
        var gnames = arr.map(function (l) { var g = groupById(l.groupId); return g ? g.name : ''; });
        h += '<div class="item"><div class="imeta"><div class="ttl">' + esc(arr[0].title || Store.domain(arr[0].url)) + '</div>' +
          '<div class="dm">' + esc(Store.domain(arr[0].url)) + ' · ' + arr.length + ' نسخة (' + esc(gnames.join('، ')) + ')</div></div></div>';
      });
      h += '</div><button class="btn" id="dClean" style="margin-top:12px">احذف الزيادة (' + extra + ')</button>';
    }
    h += '<button class="btn ghost" id="dClose" style="margin-top:10px">إغلاق</button>';
    sheetOpen(h);
    $('#dClose').onclick = sheetClose;
    if (dups.length) $('#dClean').onclick = function () {
      var kill = {};
      dups.forEach(function (arr) {
        arr.slice().sort(function (a, b) { return a.addedAt - b.addedAt; });
        arr.slice(1).forEach(function (l) { kill[l.id] = true; });
      });
      var removed = D.links.filter(function (l) { return kill[l.id]; });
      D.links = D.links.filter(function (l) { return !kill[l.id]; });
      persist(); sheetClose(); render();
      toast('اتحذف ' + removed.length + ' مكرر', 'تراجع', function () {
        D.links = D.links.concat(removed); persist(); render(); toast('رجعوا');
      });
    };
  }

  function tagsSheet(l) {
    sheetOpen('<h3>وسوم الرابط</h3><p class="desc" style="margin-bottom:12px">اكتب كلمات مفصولة بفاصلة (أو مسافة).</p>' +
      '<input id="tgIn" type="text" value="' + esc((l.tags || []).join('، ')) + '" placeholder="مثال: برمجة، تصميم">' +
      '<button class="btn" id="tgSave" style="margin-top:14px">حفظ</button>' +
      '<button class="btn ghost" id="tgCancel" style="margin-top:10px">إلغاء</button>');
    $('#tgIn').focus();
    $('#tgCancel').onclick = sheetClose;
    $('#tgSave').onclick = function () {
      var raw = $('#tgIn').value || '';
      var parts = raw.indexOf(',') >= 0 || raw.indexOf('،') >= 0 ? raw.split(/[،,]+/) : raw.split(/\s+/);
      var seen = {};
      l.tags = parts.map(function (x) { return x.trim().slice(0, 24); }).filter(function (x) {
        if (!x || seen[x]) return false; seen[x] = 1; return true;
      }).slice(0, 12);
      persist(); sheetClose(); render();
      toast(l.tags.length ? 'اتحفظت الوسوم' : 'اتشالت الوسوم');
    };
  }

  function renderRecent(q) {
    var host = $('#recent');
    if (!host) return;
    if (q || U.filter !== 'all' || U.group) { host.innerHTML = ''; return; }
    var recent = D.links.filter(function (l) { return l.lastOpenedAt; })
      .sort(function (a, b) { return b.lastOpenedAt - a.lastOpenedAt; }).slice(0, 8);
    if (recent.length < 2) { host.innerHTML = ''; return; }
    var h = '<div class="recent"><div class="recent-h"><span>آخر ما فتحت</span></div><div class="recent-row">';
    recent.forEach(function (l) {
      var m = meta[l.url] || {};
      var img = m.i || (m.im && m.im[0]) || '';
      h += '<a class="rcard" href="' + esc(l.url) + '" data-rid="' + esc(l.id) + '">' +
        '<div class="rthumb" style="background:hsl(' + hueOf(Store.domain(l.url)) + ',34%,23%)">' +
        (img ? '<img src="' + esc(img) + '" alt="" loading="lazy">' : '<span class="letter">' + esc(Store.letter(l.url)) + '</span>') +
        '</div><div class="rtitle">' + esc(l.title || Store.domain(l.url)) + '</div></a>';
    });
    h += '</div></div>';
    host.innerHTML = h;
    Array.prototype.forEach.call(host.querySelectorAll('[data-rid]'), function (a) {
      a.onclick = function (e) {
        e.preventDefault();
        var l = D.links.filter(function (x) { return x.id === a.getAttribute('data-rid'); })[0];
        if (l) openLink(l);
      };
    });
  }

  function onboard() {
    sheetOpen('<div class="onb"><img src="icon-192.png" alt=""><h3>أهلاً بيك في روابطي</h3>' +
      '<div class="step"><span class="num">١</span><p>من أي تطبيق: دوس «مشاركة» على الرابط<small>هتلاقي «روابطي» في قايمة المشاركة بعد التثبيت</small></p></div>' +
      '<div class="step"><span class="num">٢</span><p>اختار مجموعة موجودة أو اكتب اسم مجموعة جديدة<small>وكل رابط بياخد صورته وعنوانه لوحده</small></p></div>' +
      '<div class="step"><span class="num">٣</span><p>افتح «روابطي» تلاقي كل حاجة مرتبة<small>وفيه بحث ووسوم وتصدير ونسخة احتياطية</small></p></div>' +
      '<button class="btn" id="onbOk">يلا نبدأ</button></div>');
    $('#onbOk').onclick = function () { try { localStorage.setItem('bazonOnboarded', '1'); } catch (e) {} sheetClose(); };
  }

  /* ---------- init ---------- */
  function refreshGroupFilter() {
    var s = $('#groupFilter');
    s.innerHTML = '<option value="">كل المجموعات</option>';
    sortGroups(D.groups).forEach(function (g) {
      var o = document.createElement('option'); o.value = g.id; o.textContent = g.name; s.appendChild(o);
    });
    s.value = U.group || '';
  }

  $('#q').addEventListener('input', render);
  $('#sortSel').value = U.sort;
  $('#sortSel').onchange = function () { U.sort = this.value; saveU(); render(); };
  $('#groupFilter').onchange = function () { U.group = this.value; saveU(); render(); };
  $('#chips').addEventListener('click', function (e) {
    var b = e.target.closest('.chip[data-filter]'); if (!b) return;
    U.filter = b.getAttribute('data-filter'); saveU();
    Array.prototype.forEach.call(document.querySelectorAll('.chip[data-filter]'), function (c) {
      c.classList.toggle('on', c === b);
    });
    render();
  });
  $('#btnSel').onclick = function () {
    selMode = !selMode; sel = {}; render();
    if (selMode) toast('دوس على الروابط اللي تحددها');
  };
  $('#selbar').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var act = b.getAttribute('data-act');
    var ids = Object.keys(sel).filter(function (k) { return sel[k]; });
    if (act === 'cancel') { selMode = false; sel = {}; render(); }
    else if (act === 'all') {
      var q = ($('#q').value || '').trim().toLowerCase();
      D.links.forEach(function (l) {
        if (U.group && l.groupId !== U.group) return;
        if (!matchFilter(l)) return;
        if (q && (l.url + ' ' + (l.title || '')).toLowerCase().indexOf(q) < 0) return;
        sel[l.id] = true;
      });
      render();
    } else if (act === 'move') {
      if (!ids.length) { toast('اختار روابط الأول'); return; }
      moveSheet(ids);
    } else if (act === 'del') {
      if (!ids.length) { toast('اختار روابط الأول'); return; }
      deleteLinks(ids);
    }
  });
  $('#btnMenu').onclick = settingsSheet;
  $('#fab').onclick = addSheet;

  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e; $('#btnInstall').classList.remove('hidden');
  });
  $('#btnInstall').onclick = function () {
    if (!deferred) return;
    deferred.prompt(); deferred = null; $('#btnInstall').classList.add('hidden');
  };

  function openDiag() {
    var errs = [];
    try { errs = JSON.parse(localStorage.getItem(ERR_KEY) || '[]'); } catch (e) {}
    var net = (window.Android && window.Android.netState) ? window.Android.netState() : 'web';
    var h = '<h3>تشخيص</h3><div class="diag">' +
      '<div class="drow"><b>الشبكة</b><span>' + esc(net) + '</span></div>' +
      '<div class="drow"><b>المتصفح</b><span>' + esc(navigator.onLine ? 'online' : 'offline') + '</span></div>' +
      '<div class="drow"><b>الأصل</b><span>' + esc(location.origin) + '</span></div>' +
      '<div class="drow"><b>السيرفر</b><span>' + esc(META_API.replace('https://', '')) + '</span></div>' +
      '<div class="share-h">آخر الأخطاء (٥)</div>';
    if (!errs.length) h += '<p class="desc">مفيش أخطاء مسجلة.</p>';
    else errs.slice(0, 5).forEach(function (e) {
      h += '<div class="drow small"><span>' + esc(e.t) + '</span><span>' + esc(e.m) + '</span></div>';
    });
    h += '<button class="btn" id="dTest" style="margin-top:14px">اختبر الاتصال بالسيرفر</button>' +
      '<button class="btn ghost" id="dClear" style="margin-top:10px">امسح السجل</button>' +
      '<button class="btn ghost" id="dClose" style="margin-top:10px">إغلاق</button></div>';
    sheetOpen(h);
    $('#dClose').onclick = sheetClose;
    $('#dClear').onclick = function () { try { localStorage.removeItem(ERR_KEY); } catch (e) {} sheetClose(); };
    $('#dTest').onclick = function () {
      var el = $('#dTest');
      el.textContent = 'بيختبر…';
      fetch(META_API + META_V + encodeURIComponent('https://example.com'), { cache: 'no-store' })
        .then(function (r) { el.textContent = 'رد السيرفر: ' + r.status; if (!r.ok) logErr('test ' + r.status); })
        .catch(function (e) { el.textContent = 'فشل: ' + (e && e.message); logErr('test failed: ' + (e && e.message)); });
    };
  }

  (function bindDiag() {
    var logo = document.querySelector('.logo');
    if (!logo) return;
    var tmr = null;
    function start(e) { if (tmr) clearTimeout(tmr); tmr = setTimeout(function () { tmr = null; openDiag(); }, 650); }
    function stop() { if (tmr) { clearTimeout(tmr); tmr = null; } }
    logo.addEventListener('touchstart', start, { passive: true });
    logo.addEventListener('touchend', stop);
    logo.addEventListener('touchcancel', stop);
    logo.addEventListener('mousedown', start);
    logo.addEventListener('mouseup', stop);
    logo.addEventListener('mouseleave', stop);
  })();

  if ('serviceWorker' in navigator && location.hostname !== 'appassets.androidplatform.net') {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
  setTimeout(function () {
    var sp = document.getElementById('splash');
    if (sp) { sp.classList.add('gone'); setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 420); }
  }, 380);
  try { if (!localStorage.getItem('bazonOnboarded')) setTimeout(onboard, 700); } catch (e) {}

  refreshGroupFilter();
  Array.prototype.forEach.call(document.querySelectorAll('.chip[data-filter]'), function (c) {
    c.classList.toggle('on', c.getAttribute('data-filter') === U.filter);
  });
  render();
  var mo = new MutationObserver(function () { refreshGroupFilter(); });
  mo.observe(document.getElementById('list'), { childList: true });
})();
