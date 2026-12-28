(function () {
  var D = Store.load();
  var open = {};
  function $(s) { return document.querySelector(s); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    try { return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short' }); }
    catch (e) { return d.toISOString().slice(0, 10); }
  }
  var toastTimer;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 1900);
  }
  function counts() {
    var g = D.groups.length, l = D.links.length;
    $('#counts').textContent = g ? (g + ' مجموعة · ' + l + ' رابط') : 'لسه فاضي';
  }
  var META_API = 'https://bazon-name-search-api.vercel.app/api/og';
  var META_KEY = 'bazonMeta.v1';
  var META_TTL = 14 * 24 * 3600 * 1000;
  var meta = {};
  try { meta = JSON.parse(localStorage.getItem(META_KEY)) || {}; } catch (e) { meta = {}; }
  var metaTimer;
  function metaSave() {
    clearTimeout(metaTimer);
    metaTimer = setTimeout(function () { try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch (e) {} }, 900);
  }
  function hueOf(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }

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
    if (m && (Date.now() - (m.ts || 0) < META_TTL)) { apply(m); return; }
    fetch(META_API + '?url=' + encodeURIComponent(url))
      .then(function (r) { return r.json(); })
      .then(function (d) {
        var rec = { t: d.title || '', i: d.image || '', f: d.favicon || '', ts: Date.now() };
        if (rec.i || rec.f || rec.t) { meta[url] = rec; metaSave(); }
        apply(rec);
      })
      .catch(function () {});
  }

  function copyLink(l) {
    if (window.Android && window.Android.copy) { window.Android.copy(l.url); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(l.url).then(function () { toast('اتنسخ'); }, function () { toast('مش قادر أنسخ'); });
    else toast('مش مدعوم');
  }

  function tile(l) {
    var dom = Store.domain(l.url);
    var a = document.createElement('a');
    a.className = 'tile'; a.href = l.url; a.rel = 'noopener noreferrer';
    a.onclick = function (e) { if (window.Android && window.Android.openUrl) { e.preventDefault(); window.Android.openUrl(l.url); } };
    a.innerHTML = '<div class="thumb" style="background:hsl(' + hueOf(dom) + ',34%,23%)">' +
        '<span class="letter">' + esc(Store.letter(l.url)) + '</span></div>' +
      '<div class="tile-body">' +
        '<div class="tile-title">' + esc(l.title || dom) + '</div>' +
        '<div class="tile-domain">' + esc(dom) + '</div>' +
        '<div class="tile-actions"><span class="tile-open">فتح</span><span class="tile-copy">⧉</span></div>' +
      '</div>';
    var thumb = a.querySelector('.thumb');
    var titleEl = a.querySelector('.tile-title');

    var rm = document.createElement('button');
    rm.className = 'tile-del'; rm.textContent = '✕'; rm.title = 'حذف';
    rm.onclick = function (e) {
      e.preventDefault(); e.stopPropagation();
      D.links = D.links.filter(function (x) { return x.id !== l.id; });
      Store.save(D); render(); toast('اتحذف');
    };
    thumb.appendChild(rm);

    a.querySelector('.tile-copy').onclick = function (e) { e.preventDefault(); e.stopPropagation(); copyLink(l); };

    whenVisible(thumb, function () {
      loadMeta(l.url, function (m) {
        if (m.t && !l.title) titleEl.textContent = m.t;
        var chain = [];
        if (m.i) chain.push(m.i);
        if (m.f) chain.push(m.f);
        (function step(k) {
          if (k >= chain.length) return;
          var img = document.createElement('img');
          img.className = 'shot'; img.alt = ''; img.loading = 'lazy'; img.referrerPolicy = 'no-referrer';
          img.onload = function () { thumb.classList.add('has-img'); };
          img.onerror = function () { img.parentNode && img.parentNode.removeChild(img); step(k + 1); };
          img.src = chain[k];
          thumb.appendChild(img);
        })(0);
      });
    });
    return a;
  }

  function render() {
    counts();
    var q = ($('#q').value || '').trim().toLowerCase();
    var host = $('#list');
    host.innerHTML = '';
    if (!D.groups.length) { $('#empty').classList.remove('hidden'); return; }
    var any = false;
    D.groups.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).forEach(function (g) {
      var links = D.links.filter(function (l) { return l.groupId === g.id; });
      if (q) {
        links = links.filter(function (l) {
          return (l.url + ' ' + (l.title || '')).toLowerCase().indexOf(q) >= 0;
        });
        if (!links.length) return;
      }
      any = true;
      var card = document.createElement('section'); card.className = 'card';
      var head = document.createElement('button'); head.className = 'card-head';
      head.innerHTML = '<span class="gname">' + esc(g.name) + '</span>' +
        '<span class="gcount">' + links.length + '</span>' +
        '<span class="chev">' + ((open[g.id] || q) ? '▴' : '▾') + '</span>';
      head.onclick = function () { open[g.id] = !open[g.id]; render(); };
      card.appendChild(head);
      if (open[g.id] || q) {
        var box = document.createElement('div'); box.className = 'links';
        if (!links.length) {
          var p = document.createElement('p'); p.className = 'muted'; p.textContent = 'مفيش روابط في المجموعة دي لسه';
          box.appendChild(p);
        }
        var grid = document.createElement('div'); grid.className = 'grid';
        links.slice().sort(function (a, b) { return b.addedAt - a.addedAt; })
          .forEach(function (l) { grid.appendChild(tile(l)); });
        if (links.length) box.appendChild(grid);
        var del = document.createElement('button');
        del.className = 'danger small'; del.textContent = 'حذف المجموعة';
        del.onclick = function () {
          var n = D.links.filter(function (x) { return x.groupId === g.id; }).length;
          if (!confirm('تحذف «' + g.name + '» و' + n + ' رابط جواها؟')) return;
          D.groups = D.groups.filter(function (x) { return x.id !== g.id; });
          D.links = D.links.filter(function (x) { return x.groupId !== g.id; });
          Store.save(D); render(); toast('اتحذفت');
        };
        box.appendChild(del);
        card.appendChild(box);
      }
      host.appendChild(card);
    });
    $('#empty').classList.toggle('hidden', any || !q);
    if (!any && q) {
      host.innerHTML = '<div class="empty"><h2>مفيش نتايج</h2><p>جرّب كلمة تانية.</p></div>';
    }
  }

  /* ---- add sheet ---- */
  function fillGroups() {
    var sel = $('#fGroup');
    sel.innerHTML = '<option value="">— مجموعة جديدة —</option>';
    D.groups.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).forEach(function (g) {
      var o = document.createElement('option'); o.value = g.id; o.textContent = g.name; sel.appendChild(o);
    });
  }
  function openSheet() {
    fillGroups(); $('#fUrl').value = ''; $('#fTitle').value = ''; $('#fNewGroup').value = '';
    $('#sheet').classList.remove('hidden');
    setTimeout(function () { $('#fUrl').focus(); }, 60);
  }
  function closeSheet() { $('#sheet').classList.add('hidden'); }

  $('#fab').onclick = openSheet;
  $('#fCancel').onclick = closeSheet;
  $('#fSave').onclick = function () {
    var url = Store.cleanUrl($('#fUrl').value);
    if (!url) { toast('اكتب رابط صحيح يبدأ بـ http'); return; }
    var gid = $('#fGroup').value;
    var newName = $('#fNewGroup').value.trim();
    if (newName) {
      var g = Store.addGroup(D, newName);
      gid = g.id;
    } else if (!gid) {
      if (!D.groups.length) { toast('اكتب اسم مجموعة'); return; }
      gid = D.groups.slice().sort(function (a, b) { return b.createdAt - a.createdAt; })[0].id;
    }
    Store.addLink(D, gid, url, $('#fTitle').value);
    open[gid] = true;
    closeSheet(); render();
    toast('اتحفظ');
  };

  /* ---- menu ---- */
  $('#btnMenu').onclick = function () { $('#menu').classList.toggle('hidden'); };
  document.addEventListener('click', function (e) {
    if (!e.target.closest('#menu') && !e.target.closest('#btnMenu')) $('#menu').classList.add('hidden');
  });
  $('#menu').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var act = b.getAttribute('data-act');
    $('#menu').classList.add('hidden');
    if (act === 'export') {
      if (window.Android && window.Android.exportJson) { window.Android.exportJson(JSON.stringify(D)); return; }
      var blob = new Blob([JSON.stringify(D, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ruabti-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      toast('اتنزّل الملف');
    } else if (act === 'import') {
      $('#fileImport').click();
    } else if (act === 'help') {
      alert('من أي تطبيق: دوّس «مشاركة» على الرابط ← اختار «روابطي» من القايمة.\n' +
        'لو مش لاقيها: ثبّت التطبيق الأول من قايمة المتصفح «تثبيت التطبيق».\n\n' +
        'ولو التطبيق مش مثبّت، انسخ الرابط والصقه في + هنا.');
    }
  });
  $('#fileImport').onchange = function (e) {
    var f = e.target.files[0]; if (!f) return;
    var r = new FileReader();
    r.onload = function () {
      try {
        var d = JSON.parse(r.result);
        if (!d || !Array.isArray(d.groups) || !Array.isArray(d.links)) throw 0;
        var added = 0;
        d.groups.forEach(function (g) {
          var ex = D.groups.filter(function (x) { return x.name === g.name; })[0];
          var gid = ex ? ex.id : g.id;
          if (!ex) { D.groups.push({ id: gid, name: g.name, createdAt: g.createdAt || Date.now() }); }
        });
        d.links.forEach(function (l) {
          var g = Store.groupById(D, l.groupId);
          var gid2 = g ? g.id : (D.groups[0] && D.groups[0].id);
          if (!gid2) return;
          var dup = D.links.filter(function (x) { return x.groupId === gid2 && x.url === l.url; })[0];
          if (dup) return;
          D.links.push({ id: l.id || Store.uid(), groupId: gid2, url: l.url, title: l.title || '', addedAt: l.addedAt || Date.now() });
          added++;
        });
        Store.save(D); render(); toast('اتضاف ' + added + ' رابط');
      } catch (err) { toast('الملف مش صحيح'); }
    };
    r.readAsText(f);
  };

  /* ---- install prompt ---- */
  var deferred = null;
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferred = e; $('#btnInstall').classList.remove('hidden');
  });
  $('#btnInstall').onclick = function () {
    if (!deferred) return;
    deferred.prompt();
    deferred = null; $('#btnInstall').classList.add('hidden');
  };

  $('#q').addEventListener('input', render);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
  render();
})();
