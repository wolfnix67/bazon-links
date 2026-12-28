/* روابطي - helpers مشتركة */
(function (g) {
  var KEY = 'bazonLinks.v1';

  var mem = null;
  function rawGet() {
    try { var v = localStorage.getItem(KEY); if (v !== null) return v; } catch (e) {}
    if (window.Android && window.Android.getData) { try { var n = window.Android.getData(); if (n) return n; } catch (e) {} }
    return mem;
  }
  function rawSet(v) {
    mem = v;
    try { localStorage.setItem(KEY, v); } catch (e) {}
    if (window.Android && window.Android.setData) { try { window.Android.setData(v); } catch (e) {} }
  }
  function load() {
    try {
      var d = JSON.parse(rawGet());
      if (d && Array.isArray(d.groups) && Array.isArray(d.links)) return d;
    } catch (e) {}
    return { groups: [], links: [] };
  }
  function save(d) { rawSet(JSON.stringify(d)); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  var TRACK = /^(utm_|fbclid$|gclid$|igshid$|si$|mc_cid$|mc_eid$|ref_src$|ref_url$|s$|t$|share_id$)/i;

  function cleanUrl(u) {
    if (!u) return '';
    u = String(u).trim();
    if (!/^https?:\/\//i.test(u)) return '';
    try {
      var x = new URL(u);
      var keep = [];
      x.searchParams.forEach(function (v, k) { if (!TRACK.test(k)) keep.push([k, v]); });
      x.search = '';
      keep.forEach(function (p) { x.searchParams.append(p[0], p[1]); });
      x.hash = '';
      return x.toString();
    } catch (e) { return u; }
  }

  function pickUrl(raw, text) {
    var c = cleanUrl(raw);
    if (c) return c;
    var m = String(text || '').match(/https?:\/\/[^\s<>"']+/);
    return m ? cleanUrl(m[0]) : '';
  }

  function domain(u) {
    try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return String(u || ''); }
  }
  function letter(u) {
    var d = domain(u).replace(/^[^a-z0-9\u0600-\u06FF]+/i, '');
    return (d.charAt(0) || '?').toUpperCase();
  }

  function addLink(d, groupId, url, title) {
    url = cleanUrl(url);
    if (!url) return null;
    var exists = d.links.filter(function (l) { return l.groupId === groupId && l.url === url; })[0];
    if (exists) return exists;
    var l = { id: uid(), groupId: groupId, url: url, title: (title || '').trim().slice(0, 200), addedAt: Date.now() };
    d.links.push(l);
    save(d);
    return l;
  }
  function addGroup(d, name) {
    name = (name || '').trim();
    if (!name) return null;
    var ex = d.groups.filter(function (x) { return x.name === name; })[0];
    if (ex) return ex;
    var gr = { id: uid(), name: name.slice(0, 60), createdAt: Date.now() };
    d.groups.push(gr);
    save(d);
    return gr;
  }
  function groupById(d, id) {
    return d.groups.filter(function (x) { return x.id === id; })[0] || null;
  }

  g.Store = { load: load, save: save, uid: uid, cleanUrl: cleanUrl, pickUrl: pickUrl,
    domain: domain, letter: letter, addLink: addLink, addGroup: addGroup, groupById: groupById };
})(window);
