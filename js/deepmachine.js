/* Tawakkul Deep Machine Project — মূল JS */
(function () {
  'use strict';

  // ===== সেটিংস =====
  var ADMIN_UID = 'isaIBYG4hOXSFHeQF0Ou7XLn13D3';
  var DB_PATH = 'deepmachine/data';
  var MON = 40; // ১ মণ = ৪০ কেজি

  var CATS = {
    e_power: ['বিদ্যুৎ বিল', 'e'], e_caretaker: ['কেয়ারটেকার বেতন', 'e'], e_labour: ['শ্রমিক মজুরি', 'e'],
    e_elec: ['ইলেকট্রিক আইটেম মেরামত', 'e'], e_pump: ['পাম্প / যন্ত্রাংশ মেরামত', 'e'], e_house: ['ঘর মেরামত', 'e'],
    e_other: ['অন্যান্য ব্যয়', 'e'],
    p_in: ['পার্টনার জমা', 'p'], s_store: ['ধান মজুত', 's'], s_sale: ['ধান বিক্রি', 's'], p_out: ['পার্টনার টাকা নিয়েছেন', 'p'], p_paddy: ['পার্টনারকে ধান দিলাম', 'd'], d_recv: ['কৃষকের থেকে ধান পেলাম', 'd'], d_straw: ['পার্টনারকে খড় দিলাম', 'd'], d_ssale: ['খড় বিক্রি', 'd'],
    d_lab: ['শ্রমিককে ধান দিলাম', 'd'], d_mill: ['মাড়াই মেশিনকে ধান দিলাম', 'd'],
    i_paddy: ['ধান বিক্রি', 'i'], i_straw: ['খড় বিক্রি', 'i'], i_other: ['অন্যান্য আয়', 'i']
  };

  var db = null, auth = null, ref = null;
  var data = null;          // পুরো ডেটা
  var editId = null;
  var paddyTimer = null;

  // ===== ছোট সাহায্যকারী =====
  function $(id) { return document.getElementById(id); }
  var BN = '০১২৩৪৫৬৭৮৯';
  function bn(x) { return String(x).replace(/[0-9]/g, function (d) { return BN[d]; }); }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function fmt(n, d) {
    n = Math.round(n * 100) / 100;
    var s = n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d === undefined ? 2 : d });
    return bn(s);
  }
  function taka(n) { return (n < 0 ? '−' : '') + '৳ ' + fmt(Math.abs(n)); }
  function kg(n) { return fmt(n) + ' কেজি'; }
  function monText(k) { var m = Math.floor(k / MON + 1e-9), r = Math.round((k - m * MON) * 100) / 100; return fmt(m) + ' মণ' + (r > 0 ? ' ' + fmt(r) + ' কেজি' : ''); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fdate(s) { if (!s) return ''; var p = s.split('-'); return bn(p[2] + '/' + p[1] + '/' + p[0]); }
  function defDate() {
    var s = season(), t = today(), ym = t.slice(0, 7);
    if (s.from && ym < s.from) return s.from + '-01';
    if (s.to && ym > s.to) { var p = s.to.split('-'); return s.to + '-' + ('0' + new Date(+p[0], +p[1], 0).getDate()).slice(-2); }
    return t;
  }
  var dateSeason = null;
  function uid() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }


  var MONTHS = ['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
  var MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function toEn(x) { return String(x).replace(/[০-৯]/g, function (d) { return BN.indexOf(d); }); }
  function periodWith(s, names, yf, w) {
    function mt(v) { var p = v.split('-'); return names[parseInt(p[1], 10) - 1] + ' ' + yf(p[0]); }
    function mon(v) { return names[parseInt(v.split('-')[1], 10) - 1]; }
    if (!s.from && !s.to) return '';
    if (s.from && !s.to) return w[0] + mt(s.from) + w[1];
    if (!s.from && s.to) return w[2] + mt(s.to) + w[3];
    var fy = s.from.split('-')[0], ty = s.to.split('-')[0];
    if (fy === ty) return mon(s.from) + ' – ' + mon(s.to) + ' ' + yf(ty);
    return mt(s.from) + ' – ' + mt(s.to);
  }
  function period(s) { return periodWith(s, MONTHS_EN, function (y) { return y; }, ['From ', '', 'Until ', '']); }
  function periodBn(s) { return periodWith(s, MONTHS, bn, ['', ' থেকে', '', ' পর্যন্ত']); }
  function seasonKeys() {
    return Object.keys(data.seasons).sort(function (a, b) {
      var x = data.seasons[a], y = data.seasons[b], fa = x.from || '9999-99', fb = y.from || '9999-99';
      if (fa !== fb) return fa < fb ? -1 : 1;
      return (x.created || 0) - (y.created || 0);
    });
  }
  function slabel(k) { return bn(seasonKeys().indexOf(k) + 1) + '. ' + sname(data.seasons[k]); }
  function sname(s) { var p = period(s); return s.name + (p ? ' (' + p + ')' : ''); }


  // ===== মাস-সাল বাছাইয়ের বাক্স =====
  function buildMP() {
    var nowY = new Date().getFullYear();
    [].forEach.call(document.querySelectorAll('.mp'), function (el) {
      var id = el.getAttribute('data-mp'), s = '<select id="' + id + '-s"><option value="">মাস ও সাল নির্বাচন করুন</option>';
      for (var y = nowY - 1; y <= nowY + 6; y++) MONTHS.forEach(function (n, i) { s += '<option value="' + y + '-' + ('0' + (i + 1)).slice(-2) + '">' + n + ' ' + bn(y) + '</option>'; });
      el.innerHTML = s + '</select>';
    });
  }
  function mget(id) { return $(id + '-s').value; }
  function mset(id, v) {
    var s = $(id + '-s');
    if (v && ![].some.call(s.options, function (o) { return o.value === v; })) { var op = document.createElement('option'); op.value = v; var p = v.split('-'); op.textContent = MONTHS[parseInt(p[1], 10) - 1] + ' ' + bn(p[0]); s.appendChild(op); }
    s.value = v || '';
  }
  // ===== গ্রুপ করে সাজানো (একই ধরন/নাম একসাথে, তারিখ অনুযায়ী) =====
  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : (a._id < b._id ? -1 : 1); }
  function groups(list, keyFn, cmp) {
    var m = {}, order = [];
    list.forEach(function (e) { var k = keyFn(e); if (!m[k]) { m[k] = []; order.push(k); } m[k].push(e); });
    order.sort(cmp);
    return order.map(function (k) { m[k].sort(byDate); return { k: k, items: m[k] }; });
  }
  function grpRow(cols, text) { return '<tr class="grp"><td colspan="' + cols + '">' + text + '</td></tr>'; }
  function sum(items, f) { return items.reduce(function (a, e) { return a + (f(e) || 0); }, 0); }
  var CAT_ORDER = ['e_power', 'e_caretaker', 'e_labour', 'e_elec', 'e_pump', 'e_house', 'e_other', 'i_straw', 'i_other', 's_store', 's_sale', 'd_recv', 'p_paddy', 'd_lab', 'd_mill', 'd_straw', 'd_ssale', 'p_in'];
  function catIdx(c) { var i = CAT_ORDER.indexOf(c); return i < 0 ? 99 : i; }
  function vBtn(e) { return e.voucher ? '<button class="row-btn" title="ভাউচার দেখুন" onclick="_dmVoucher(\'' + e._id + '\')">📎</button>' : ''; }
  function actBtns(e, editFn) { return '<td class="no-print">' + vBtn(e) + '<button class="row-btn" onclick="' + editFn + '(\'' + e._id + '\')">✏️</button><button class="row-btn" onclick="_dmDel(\'' + e._id + '\')">🗑</button></td>'; }

  // ===== মোডাল =====
  var modalCb = null;
  function openModal(msg, opts) {
    opts = opts || {};
    $('modal-msg').textContent = msg;
    var inp = $('modal-input');
    inp.style.display = opts.input ? 'block' : 'none';
    inp.value = opts.value || '';
    $('modal-cancel').style.display = opts.cancel ? '' : 'none';
    modalCb = opts.onOk || null;
    $('modal-ok').onclick = function () {
      var v = inp.value, cb = modalCb;
      closeModal();
      if (cb) cb(v);
    };
    $('modal').style.display = 'flex';
    if (opts.input) setTimeout(function () { inp.focus(); }, 50);
  }
  function closeModal() { $('modal').style.display = 'none'; modalCb = null; }
  function showAlert(msg) { openModal(msg, {}); }
  function showConfirm(msg, ok) { openModal(msg, { cancel: true, onOk: ok }); }
  function showPrompt(msg, val, ok) { openModal(msg, { cancel: true, input: true, value: val, onOk: ok }); }
  window.closeModal = closeModal;

  // ===== ডেটা কাঠামো =====
  function blankData() {
    var id = uid();
    var d = { partners: ['বুলবুল', 'পার্টনার-২', 'পার্টনার-৩', 'পার্টনার-৪', 'পার্টনার-৫', 'পার্টনার-৬'], current: id, seasons: {}, archive: {} };
    d.seasons[id] = newSeason('প্রথম মৌসুম');
    return d;
  }
  function newSeason(name) { return { name: name, created: Date.now(), paddy: { katha: 0, kg: 0, mill: 0, labour: 0 }, entries: {} }; }
  function normalize(d) {
    if (!d || typeof d !== 'object') return blankData();
    if (!d.partners || d.partners.length < 6) {
      var p = d.partners ? d.partners.slice() : [];
      var def = ['বুলবুল', 'পার্টনার-২', 'পার্টনার-৩', 'পার্টনার-৪', 'পার্টনার-৫', 'পার্টনার-৬'];
      while (p.length < 6) p.push(def[p.length]);
      d.partners = p;
    }
    if (!d.archive) d.archive = {};
    if (!d.seasons || !Object.keys(d.seasons).length) { var b = blankData(); d.seasons = b.seasons; d.current = b.current; }
    if (!d.seasons[d.current]) d.current = Object.keys(d.seasons)[0];
    Object.keys(d.seasons).forEach(function (k) {
      var s = d.seasons[k];
      if (!s.entries) s.entries = {};
      if (!s.paddy) s.paddy = { katha: 0, kg: 0, mill: 0, labour: 0 };
    });
    return d;
  }
  function season() { return data.seasons[data.current]; }
  function save() { if (ref) ref.set(data).catch(function (e) { showAlert('সেভ হয়নি: ' + e.message); }); }

  // ===== লগইন =====
  function initFirebase() {
    if (typeof firebase === 'undefined') { loginError('Firebase লোড হয়নি। ইন্টারনেট দেখুন।'); return false; }
    if (!firebase.apps.length) {
      if (typeof firebaseConfig === 'undefined') { loginError('js/firebase-config.js ফাইলটি পাওয়া যায়নি।'); return false; }
      firebase.initializeApp(firebaseConfig);
    }
    db = firebase.database(); auth = firebase.auth();
    return true;
  }
  function loginError(m) { var e = $('login-error'); e.textContent = m; e.style.display = 'block'; }
  function showLogin() { document.body.classList.add('locked'); $('login-overlay').style.display = 'flex'; }
  function hideLogin() { document.body.classList.remove('locked'); $('login-overlay').style.display = 'none'; }

  window.doLogin = function () {
    if (!auth) return;
    var em = $('login-email').value.trim(), pw = $('login-pass').value;
    $('login-error').style.display = 'none';
    if (!em || !pw) { loginError('ইমেইল ও পাসওয়ার্ড দিন'); return; }
    $('login-btn').disabled = true;
    auth.signInWithEmailAndPassword(em, pw).catch(function () {
      loginError('ইমেইল বা পাসওয়ার্ড ভুল');
    }).then(function () { $('login-btn').disabled = false; });
  };
  window.doLogout = function () { if (ref) ref.off(); if (stampsRef) stampsRef.off(); auth.signOut(); };

  function onUser(user) {
    if (!user) { data = null; showLogin(); return; }
    if (user.uid !== ADMIN_UID) {
      loginError('এই পেজ শুধু অ্যাডমিনের জন্য।');
      auth.signOut(); return;
    }
    $('user-mail').textContent = user.email;
    hideLogin();
    ref = db.ref(DB_PATH);
    initStamps();
    ref.on('value', function (snap) {
      var v = snap.val();
      var first = !v;
      data = normalize(v);
      if (first) save();
      if (data.stamp && data.stamp.img) {
        var oldS = data.stamp; delete data.stamp;
        db.ref('deepmachine/stamps/' + uid()).set({ title: 'স্ট্যাম্প', year: oldS.year || 0, img: oldS.img, at: Date.now() });
        save();
      }
      renderAll();
    }, function (err) { showAlert('ডেটা পড়া যায়নি: ' + err.message); });
  }

  // ===== মৌসুম =====
  window.switchSeason = function () { data.current = $('season-select').value; save(); renderAll(); };
  window.openNewSeason = function () { mset('new-from', ''); mset('new-to', ''); prefillNewSeason(); $('ns-modal').style.display = 'flex'; };
    window.closeNewSeason = function () { $('ns-modal').style.display = 'none'; };
    window.createSeason = function () {
    var n = $('new-name').value, f = mget('new-from'), t = mget('new-to');
    if (!f || !t) { showAlert('শুরুর মাস ও শেষের মাস বেছে নিন'); return; }
    if (f > t) { showAlert('শেষের মাস শুরুর মাসের আগে হতে পারে না'); return; }
    var id = uid(); var s = newSeason(n); s.from = f; s.to = t;
    data.seasons[id] = s; data.current = id;
    mset('new-from', ''); mset('new-to', ''); $('ns-modal').style.display = 'none'; $('season-search').value = ''; save(); renderAll();
  };


  // ===== নতুন মৌসুম: বছরে ২টা (প্রথম: জুলাই–ডিসেম্বর, দ্বিতীয়: জানুয়ারি–জুন) =====
  var S1 = 'প্রথম মৌসুম', S2 = 'দ্বিতীয় মৌসুম';
  function setSeasonForm(y, m) {
    var first = m >= 7;
    $('new-name').value = first ? S1 : S2;
    mset('new-from', y + '-' + (first ? '07' : '01'));
    mset('new-to', y + '-' + (first ? '12' : '06'));
  }
  function nextSeasonPlace() {
    var last = '';
    Object.keys(data.seasons).forEach(function (k) { var t = data.seasons[k].to; if (t && t > last) last = t; });
    if (!last) { var d = new Date(); return { y: d.getFullYear(), m: d.getMonth() + 1 }; }
    var p = last.split('-'), y = parseInt(p[0], 10), m = parseInt(p[1], 10) + 1;
    if (m > 12) { m = 1; y++; }
    return { y: y, m: m };
  }
  function prefillNewSeason() {
    if (mget('new-from') || mget('new-to')) return;
    var n = nextSeasonPlace(); setSeasonForm(n.y, n.m);
  }
  function bindSeasonForm() {
    ['new-from', 'new-to'].forEach(function (id) {
      $(id + '-s').addEventListener('change', function () {
        // মাস বাছলে মৌসুমের নাম বদলাবে না — শুধু যে মাস বেছেছেন সেটাই বসবে
        if (id !== 'new-from' || !this.value) return;
        var to = mget('new-to');
        if (!to || to < this.value) {            // শেষের মাস ফাঁকা বা আগে হলে শুরুর ৫ মাস পরে বসাই
          var p = this.value.split('-'), y = parseInt(p[0], 10), m = parseInt(p[1], 10) + 5;
          if (m > 12) { m -= 12; y++; }
          mset('new-to', y + '-' + ('0' + m).slice(-2));
        }
      });
    });
    $('new-name').addEventListener('change', function () {
      var v = mget('new-from') || mget('new-to');
      setSeasonForm(v ? parseInt(v.split('-')[0], 10) : new Date().getFullYear(), this.value === S1 ? 7 : 1);
    });
  }

  // ===== মৌসুম খোঁজা, সংশোধন, মোছা =====
  function matchIds(keepCurrent) {
    var q = toEn(($('season-search') ? $('season-search').value : '').trim()).toLowerCase();
    var all = seasonKeys();
    if (!q) return all;
    return all.filter(function (k) { return (keepCurrent && k === data.current) || toEn(slabel(k) + ' ' + periodBn(data.seasons[k])).toLowerCase().indexOf(q) >= 0; });
  }
  window.filterSeasons = function () {
    var cur = $('season-select'), ids = matchIds(true);
    cur.innerHTML = ids.map(function (k) { return '<option value="' + k + '">' + esc(slabel(k)) + '</option>'; }).join('');
    cur.value = data.current;
  };
  var ssKey = null;
  function renderSeasonList(filter) {
    var q = toEn((filter || '').trim()).toLowerCase();
    var items = seasonKeys().filter(function (k) { return !q || toEn(slabel(k) + ' ' + periodBn(data.seasons[k])).toLowerCase().indexOf(q) >= 0; });
    $('ss-list').innerHTML = items.length
      ? items.map(function (k) { return '<div class="ss-item' + (k === data.current ? ' cur' : '') + '" data-k="' + k + '">' + esc(slabel(k)) + '</div>'; }).join('')
      : '<div class="ss-none">কোনো মৌসুম পাওয়া যায়নি</div>';
  }
  window.openSeasonList = function () { if (!data) return; renderSeasonList(''); $('ss-list').style.display = 'block'; };
  window.onSeasonType = function () { if (!data) return; ssKey = null; renderSeasonList($('season-search').value); $('ss-list').style.display = 'block'; };
  document.addEventListener('click', function (e) {
    var it = e.target.closest ? e.target.closest('.ss-item') : null;
    if (it) { ssKey = it.getAttribute('data-k'); $('season-search').value = slabel(ssKey); $('ss-list').style.display = 'none'; return; }
    if (!e.target.closest || !e.target.closest('#ss-wrap')) { var l = $('ss-list'); if (l) l.style.display = 'none'; }
  });
  // বাছাই করা মৌসুম মুছে/বদলে গেলে সার্চ বক্সে পুরনো লেখা পড়ে থাকবে না
  window.syncSearchBox = function () {
    var el = $('season-search'); if (!el || !data) return;
    if (ssKey && (!data.seasons[ssKey] || el.value !== slabel(ssKey))) { el.value = ''; ssKey = null; }
  };
  window.searchSeason = function () {
    if (ssKey && !data.seasons[ssKey]) { $('season-search').value = ''; ssKey = null; showAlert('এই মৌসুমটি আর নেই'); return; }
    if (ssKey && data.seasons[ssKey] && $('season-search').value === slabel(ssKey)) { data.current = ssKey; save(); renderAll(); return; }
    var q = toEn($('season-search').value.trim()).toLowerCase();
    if (!q) { showAlert('খুঁজতে মৌসুমের নাম, মাস বা সাল লিখুন'); return; }
    var ids = matchIds(false);
    if (!ids.length) { $('season-search').value = ''; ssKey = null; showAlert('কোনো মৌসুম পাওয়া যায়নি'); return; }
    data.current = ids[0]; save(); renderAll();
  };
  window.openEdit = function () { $('edit-modal').style.display = 'flex'; };
  window.closeEdit = function () { $('edit-modal').style.display = 'none'; renderAll(); };
  window.saveSeasonEdit = function () {
    var f = mget('s-from'), t = mget('s-to');
    if (f && t && f > t) { showAlert('শেষের মাস শুরুর মাসের আগে হতে পারে না'); return; }
    var s = season(); s.name = $('s-name').value; s.from = f; s.to = t;
    $('edit-modal').style.display = 'none'; save(); renderAll();
  };
  // শেয়ার্ড ব্যয় (৬ পার্টনারের ভাগ হয়): বুলবুলের নিজস্ব হিসাবেও যায়, পার্টনারের তালিকাতেও যায়
  var SHARED = ['e_power', 'e_caretaker', 'e_labour', 'e_elec', 'e_pump', 'e_house'];
  function isSh(e) { return e.sh !== undefined ? !!e.sh : SHARED.indexOf(e.cat) >= 0; }
  function payer(e) { return e.partner || 0; }
  // কোন গ্রুপের এন্ট্রি: অন্য পার্টনারের দেওয়া শেয়ার্ড ব্যয় = 'p' (শুধু পার্টনারের তালিকায়)
  function etype(e) {
    var t = CATS[e.cat] && CATS[e.cat][1];
    return t;
  }
  // পার্টনারের ফর্ম থেকে দেওয়া খরচ (pf): শুধু পার্টনারের হিসাবে যাবে, 'আমার হিসাবে' নয়
  function isPF(e) { return !!e.pf || (e.cat === 'e_other' && e.sh === true); }
  function inMine(e) { var t = etype(e); return (t === 'e' || t === 'i' || t === 's') && !isPF(e); }
  function inPartnerList(e) { var t = CATS[e.cat] && CATS[e.cat][1]; return e.cat === 'p_in' || t === 'd' || (t === 'e' && isSh(e)); }
  function cnt(fn) { var n = 0; entries().forEach(function (e) { if (fn(etype(e))) n++; }); return n; }
  window.openDelete = function () {
    $('del-season').textContent = sname(season());
    for (var i = 1; i <= 6; i++) $('dl-' + i).checked = false;
    var p = season().paddy, hasP = cnt(function (t) { return t === 'd'; }) || p.mill || p.labour;
    $('dl-1-t').textContent = 'আয়-ব্যয়, ধান মজুত ও বিক্রির এন্ট্রি: ' + bn(entries().filter(inMine).length) + 'টি';
    $('dl-2-t').textContent = hasP ? 'ধানের লেনদেন: ' + bn(cnt(function (t) { return t === 'd'; })) + 'টি, শ্রমিক ও মাড়াইয়ের ভাগ' : 'কোনো তথ্য নেই';
    $('dl-4-t').textContent = 'পার্টনারের জমা ও খরচ: ' + bn(entries().filter(function (e) { return etype(e) === 'p' || (etype(e) === 'e' && isPF(e)); }).length) + 'টি';
    $('dl-5-t').textContent = 'তালিকার সব এন্ট্রি: ' + bn(cnt(function () { return true; })) + 'টি';
    $('del-modal').style.display = 'flex';
  };
  window.closeDelete = function () { $('del-modal').style.display = 'none'; };
  window.deleteSelected = function () {
    var sel = [];
    for (var i = 1; i <= 6; i++) if ($('dl-' + i).checked) sel.push(i);
    if (!sel.length) { showAlert('যেটা মুছবেন তাতে টিক দিন'); return; }
    var names = { 1: 'নতুন হিসাব এন্ট্রি', 2: 'ধানের হিসাব', 3: '৬ পার্টনারের নাম', 4: 'পার্টনারের লেনদেন', 5: 'মৌসুমের সকল হিসাব', 6: 'পুরো মৌসুম' };
    var list = sel.map(function (i) { return names[i]; }).join(', ');
    $('del-modal').style.display = 'none';
    showConfirm('"' + sname(season()) + '" থেকে মুছে যাবে: ' + list + '। (মোছা অংশ Archive-এ জমা থাকবে) নিশ্চিত?', function () {
      var s = season(), sid = data.current;
      var rec = { id: uid(), at: Date.now(), sid: sid, sname: sname(s), smeta: { name: s.name, from: s.from || '', to: s.to || '', created: s.created || 0 },
        what: sel.map(function (i) { return names[i]; }), payload: {}, restoredAt: 0 };
      if (sel.indexOf(6) >= 0) {
        rec.payload.season = JSON.parse(JSON.stringify(s));
        rec.what = ['পুরো মৌসুম'];
        delete data.seasons[sid];
        var rest = Object.keys(data.seasons);
        if (!rest.length) { var id = uid(); data.seasons[id] = newSeason('প্রথম মৌসুম'); rest = [id]; }
        rest.sort(function (a, b) { return data.seasons[b].created - data.seasons[a].created; });
        data.current = rest[0]; $('season-search').value = '';
      } else {
        var all = sel.indexOf(5) >= 0, ie = sel.indexOf(1) >= 0, pt = sel.indexOf(4) >= 0, pd = sel.indexOf(2) >= 0, gone = {};
        Object.keys(s.entries).forEach(function (k) {
          var en = s.entries[k], t = etype(en);
          if (all || (ie && inMine(en)) || (pt && (t === 'p' || (t === 'e' && isPF(en)))) || (pd && t === 'd')) { gone[k] = s.entries[k]; delete s.entries[k]; }
        });
        rec.payload.entries = JSON.parse(JSON.stringify(gone));
        if (sel.indexOf(2) >= 0) { rec.payload.paddy = JSON.parse(JSON.stringify(s.paddy)); s.paddy = { katha: 0, kg: 0, mill: 0, labour: 0 }; }
        if (sel.indexOf(3) >= 0) { rec.payload.partners = data.partners.slice(); data.partners = ['বুলবুল', 'পার্টনার-২', 'পার্টনার-৩', 'পার্টনার-৪', 'পার্টনার-৫', 'পার্টনার-৬']; }
      }
      data.archive[rec.id] = rec;
      save(); renderAll();
    });
  };

  // ===== আর্কাইভ =====
  function archList() { return Object.keys(data.archive || {}).map(function (k) { return data.archive[k]; }).sort(function (a, b) { return b.at - a.at; }); }
  function fdt(ts) {
    var d = new Date(ts), hh = d.getHours(), ap = hh >= 12 ? 'PM' : 'AM', h12 = hh % 12 || 12;
    var mm = ('0' + d.getMinutes()).slice(-2);
    return bn(('0' + d.getDate()).slice(-2)) + ' ' + MONTHS[d.getMonth()] + ' ' + bn(String(d.getFullYear()).slice(2)) + ', ' + bn(('0' + h12).slice(-2) + ':' + mm) + ' ' + ap;
  }
  function renderArchive() {
    var l = archList(), n = l.filter(function (r) { return !r.restoredAt; }).length;
    $('arch-count').textContent = l.length ? bn(l.length) : '';
    var html = '';
    if (!l.length) html = '<p class="hint" style="text-align:center">আর্কাইভ খালি। কিছু মুছলে এখানে জমা হবে।</p>';
    l.forEach(function (r) {
      var p = r.payload || {}, ents = p.entries || (p.season ? p.season.entries : {}) || {}, ie = 0, pt = 0, pd = 0;
      Object.keys(ents).forEach(function (k) { var t = etype(ents[k]); if (t === 'p') pt++; else if (t === 'd') pd++; else ie++; });
      html += '<div class="arch-item"><b class="arch-t">' + esc(r.sname) + '</b>' +
        '<div>🕒 মোছা হয়েছে: ' + fdt(r.at) + '</div>' +
        '<div>🗑 যা মোছা হয়েছে: ' + esc(r.what.join(', ')) + '</div>' +
        '<div>📋 হিসাব: ' + bn(ie) + 'টি, পার্টনার জমা: ' + bn(pt) + 'টি, ধানের লেনদেন: ' + bn(pd) + 'টি' + (p.paddy ? ', ধানের হিসাব সহ' : '') + (p.partners ? ', পার্টনারের নাম সহ' : '') + '</div>' +
        (r.restoredAt ? '<div class="arch-ok">♻️ ফিরিয়ে আনা হয়েছে: ' + fdt(r.restoredAt) + '</div>' : '') +
        '<div class="arch-btns"><button class="row-btn" onclick="_dmArch(\'' + r.id + '\',\'dl\')">⬇️ ডাউনলোড</button>' +
        '<button class="row-btn" onclick="_dmArch(\'' + r.id + '\',\'rs\')">♻️ ফিরিয়ে আনুন</button>' +
        '<button class="row-btn arch-del" onclick="_dmArch(\'' + r.id + '\',\'rm\')">✖ আর্কাইভ থেকে মুছুন</button></div></div>';
    });
    $('arch-list').innerHTML = html;
  }
  window.openArchive = function () { renderArchive(); $('arch-modal').style.display = 'flex'; };
  window.closeArchive = function () { $('arch-modal').style.display = 'none'; };
  window._dmArch = function (id, act) {
    var r = data.archive[id]; if (!r) return;
    if (act === 'dl') {
      download(new Blob([JSON.stringify(r)], { type: 'application/json' }), 'DeepMachine-archive-' + r.sname.replace(/[^\u0980-\u09FFA-Za-z0-9 ._-]/g, '') + '.json'); return;
    }
    if (act === 'rm') {
      $('arch-modal').style.display = 'none';
      showConfirm('এটি আর্কাইভ থেকেও চিরতরে মুছে যাবে। নিশ্চিত?', function () { delete data.archive[id]; save(); renderAll(); window.openArchive(); });
      return;
    }
    $('arch-modal').style.display = 'none';
    showConfirm('"' + r.sname + '"-এর মোছা অংশ ফিরিয়ে আনবেন?', function () {
      var p = JSON.parse(JSON.stringify(r.payload || {})), sid = r.sid;
      if (p.season) {
        var nid = data.seasons[sid] ? uid() : sid; data.seasons[nid] = p.season; if (!p.season.entries) p.season.entries = {}; data.current = nid;
      } else {
        var s = data.seasons[sid];
        if (!s) { s = newSeason(r.smeta.name); s.from = r.smeta.from; s.to = r.smeta.to; s.created = r.smeta.created || Date.now(); data.seasons[sid] = s; }
        Object.keys(p.entries || {}).forEach(function (k) { s.entries[s.entries[k] ? uid() : k] = p.entries[k]; });
        if (p.paddy) s.paddy = p.paddy;
        if (p.partners) data.partners = p.partners;
        data.current = sid;
      }
      r.restoredAt = Date.now(); save(); renderAll(); window.openArchive();
    });
  };

  // ===== এন্ট্রি ফর্ম =====
  function show(id, on) { $(id).style.display = on ? '' : 'none'; }
  window.onCatChange = function () {
    var c = $('f-cat').value;
    show('box-who', c === 'e_caretaker');
    show('box-count', c === 'e_labour');
    show('box-rate', c === 'e_labour' || c === 's_sale');
    $('rate-label').textContent = c === 's_sale' ? 'প্রতি মণ দর (৳)' : 'প্রতি জনের মজুরি (৳)';
    show('box-qty', c === 's_store' || c === 's_sale');
    show('box-purpose', c === 'e_other' || c === 'i_other');
    $('purpose-label').textContent = c === 'i_other' ? 'কী বাবদ আয় হয়েছে' : 'কী কাজে ব্যয় করেছেন';
    show('box-amount', c !== 's_store');
    show('box-voucher', c !== 's_store');
  };
  window.calcAmount = function () {
    var c = $('f-cat').value;
    if (c === 'e_labour') { var n = num($('f-count').value), r = num($('f-rate').value); if (n && r) $('f-amount').value = Math.round(n * r * 100) / 100; }
    if (c === 's_sale') { var q = num($('f-qty').value), d = num($('f-rate').value); if (q && d) $('f-amount').value = Math.round(q * d * 100) / 100; }
  };
  function clearForm() {
    editId = null;
    ['f-who', 'f-rate', 'f-amount', 'f-note', 'f-count', 'f-purpose', 'f-qty', 'f-voucher'].forEach(function (i) { $(i).value = ''; });
    $('f-cat').value = ''; $('f-date').value = defDate();
    $('save-btn').textContent = 'Save';
    window.onCatChange();
  }
  window.saveEntry = function () {
    var c = $('f-cat').value, date = $('f-date').value;
    if (!date) { showAlert('তারিখ দিন'); return; }
    if (!c) { showAlert('ধরন নির্বাচন করুন'); return; }
    var amount = num($('f-amount').value);
    var e = { date: date, cat: c, amount: amount, note: $('f-note').value.trim() };
    if (c === 's_store' || c === 's_sale') {
      e.mon = num($('f-qty').value);
      if (!e.mon) { showAlert('কত মণ ধান তা দিন'); return; }
    }
    if (c === 's_store') e.amount = 0;
    else {
      if (c === 'e_labour') { e.count = num($('f-count').value); e.rate = num($('f-rate').value); }
      if (c === 's_sale') e.rate = num($('f-rate').value);
      if (!amount) { showAlert('টাকার পরিমাণ দিন'); return; }
    }
    if (SHARED.indexOf(c) >= 0) e.sh = true; else if (c === 'e_other') e.sh = !!(editId && season().entries[editId] && season().entries[editId].sh === true);
    if (c === 'e_caretaker') e.who = $('f-who').value.trim();
    if (c === 'e_other' || c === 'i_other') {
      e.purpose = $('f-purpose').value.trim();
      if (!e.purpose) { showAlert($('purpose-label').textContent + ' তা লিখুন'); return; }
    }
    var id = editId || uid(), old = season().entries[id], file = $('f-voucher').files[0];
    function commit() { season().entries[id] = e; save(); clearForm(); renderAll(); }
    if (file && c !== 's_store') {
      compress(file, function (img) {
        e.voucher = true;
        db.ref('deepmachine/vouchers/' + id).set({ img: img }).catch(function (er) { showAlert('ভাউচার সেভ হয়নি: ' + er.message); });
        commit();
      });
    } else { if (old && old.voucher) e.voucher = true; commit(); }
  };
  function editEntry(id) {
    var e = season().entries[id]; if (!e) return;
    editId = id;
    $('f-date').value = e.date; $('f-cat').value = e.cat; window.onCatChange();
    $('f-who').value = e.who || ''; $('f-rate').value = e.rate || ''; $('f-qty').value = e.mon || '';
    $('f-count').value = e.count || ''; $('f-purpose').value = e.purpose || '';
    $('f-amount').value = e.amount || ''; $('f-note').value = e.note || ''; $('f-voucher').value = '';
    $('save-btn').textContent = 'Update';
    window.scrollTo({ top: $('f-date').getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' });
  }
  function delEntry(id) {
    showConfirm('এই হিসাবটি মুছে ফেলবেন?', function () {
      var e = season().entries[id];
      if (e && e.voucher) db.ref('deepmachine/vouchers/' + id).remove();
      delete season().entries[id]; save(); renderAll();
    });
  }
  window._dmVoucher = function (id) {
    db.ref('deepmachine/vouchers/' + id).once('value').then(function (s) {
      var v = s.val(); if (!v || !v.img) { showAlert('ছবি পাওয়া যায়নি'); return; }
      $('img-big').src = v.img; $('img-modal').style.display = 'flex';
    }).catch(function (er) { showAlert('ছবি আনা যায়নি: ' + er.message); });
  };
  // ----- পার্টনারের জমা (পার্টনার অংশের ফর্ম) -----
  var editPPid = null;
  var JDEP = { j_dep: 'টাকা জমা দিলেন', j_adv: 'অগ্রিম জমা', j_oth: 'অন্যান্য জমা' };
  window.onPPCat = function () { var c = $('pp-cat').value; show('pp-b-purpose', c === 'e_other'); show('pp-b-name', !!JDEP[c]); };
  function clearPP() { editPPid = null; $('pp-amount').value = ''; $('pp-note').value = ''; $('pp-cat').value = ''; $('pp-partner').value = ''; $('pp-purpose').value = ''; window.onPPCat(); $('pp-date').value = defDate(); $('pp-save').textContent = 'Save'; }
  window.savePartnerPay = function () {
    var date = $('pp-date').value, c = $('pp-cat').value, amt = num($('pp-amount').value);
    var old = editPPid ? season().entries[editPPid] : null;
    if (!date) { showAlert('তারিখ দিন'); return; }
    if (!c) { showAlert('ধরন নির্বাচন করুন'); return; }
    var e;
    if (JDEP[c]) {
      if ($('pp-partner').value === '') { showAlert('কে টাকা জমা দিলেন সেই নাম নির্বাচন করুন'); return; }
      if (!amt) { showAlert('টাকার পরিমাণ দিন'); return; }
      e = { date: date, cat: 'p_in', jt: c, amount: amt, partner: parseInt($('pp-partner').value, 10), note: $('pp-note').value.trim() };
    } else {
      if (c === 'e_other' && !$('pp-purpose').value.trim()) { showAlert('কী কাজে ব্যয় করেছেন তা লিখুন'); return; }
      if (!amt) { showAlert('টাকার পরিমাণ দিন'); return; }
      e = { date: date, cat: c, amount: amt, sh: true, pf: true, note: $('pp-note').value.trim() };
      if (c === 'e_other') e.purpose = $('pp-purpose').value.trim();
    }
    if (old && old.voucher) e.voucher = true;
    season().entries[editPPid || uid()] = e;
    save(); clearPP(); renderAll();
  };
  window._dmEditPP = function (id) {
    var e = season().entries[id]; if (!e) return;
    editPPid = id; $('pp-date').value = e.date;
    $('pp-cat').value = e.cat === 'p_in' ? (e.jt || 'j_dep') : e.cat; window.onPPCat();
    $('pp-partner').value = e.cat === 'p_in' ? (e.partner || 0) : ''; $('pp-purpose').value = e.purpose || '';
    $('pp-amount').value = e.amount || ''; $('pp-note').value = e.note || '';
    $('pp-save').textContent = 'Update';
    window.scrollTo({ top: $('pp-date').getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' });
  };
  window._dmEdit = editEntry; window._dmDel = delEntry;

  // ===== ধানের হিসাব সেভ =====

  // ===== হিসাব =====
  function entries() {
    var a = [], es = season().entries;
    Object.keys(es).forEach(function (k) { var e = es[k]; e._id = k; a.push(e); });
    a.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : (x._id < y._id ? -1 : 1); });
    return a;
  }
  function z6() { return [0, 0, 0, 0, 0, 0]; }
  function calc() {
    var r = { inc: 0, exp: 0, pin: z6(), takenK: z6(), katha: 0, storeMon: 0, soldMon: 0, soldTk: 0 };
    var sharedExp = 0; r.strawSale = 0;
    entries().forEach(function (e) {
      var t = CATS[e.cat] && CATS[e.cat][1];
      if (t === 'e') {
        if (isSh(e)) sharedExp += e.amount;
        if (!isPF(e)) r.exp += e.amount;
      }
      else if (t === 'i') r.inc += e.amount;
      else if (e.cat === 'p_in') { r.pin[e.partner || 0] += e.amount; r.dep = (r.dep || 0) + e.amount; }
      else if (e.cat === 'd_ssale') r.strawSale += e.amount || 0;
      else if (e.cat === 'p_paddy') r.takenK[e.partner || 0] += e.katha || 0;
      else if (e.cat === 'd_recv') r.katha += e.katha || 0;
      else if (e.cat === 'd_lab') r.givenLab = (r.givenLab || 0) + (e.katha || 0);
      else if (e.cat === 'd_mill') r.givenMill = (r.givenMill || 0) + (e.katha || 0);
      else if (e.cat === 's_store') r.storeMon += e.mon || 0;
      else if (e.cat === 's_sale') { r.soldMon += e.mon || 0; r.soldTk += e.amount || 0; }
    });
    r.inc += r.soldTk;
    r.sharedExp = sharedExp;
    r.pinTotal = (r.dep || 0) + r.strawSale;
    r.net = r.inc - r.exp;
    r.share = sharedExp / 6;
    var p = season().paddy;
    r.millRate = p.mill || 0; r.labRate = p.labour || 0;
    r.millKatha = r.katha * r.millRate / 100; r.labKatha = r.katha * r.labRate / 100;
    r.cutKatha = r.millKatha + r.labKatha; r.netKatha = r.katha - r.cutKatha;
    r.takenKTotal = r.takenK.reduce(function (a, b) { return a + b; }, 0);
    r.stockK = r.netKatha - r.takenKTotal;
    r.leftMon = r.storeMon - r.soldMon;
    return r;
  }

  // ===== রেন্ডার =====
  window.renderAll = renderAll;
  function renderAll() {
    if (!data) return;
    if (window.syncSearchBox) window.syncSearchBox();
    var sel = $('season-select');
    var ids = matchIds(true);
    sel.innerHTML = ids.map(function (k) { return '<option value="' + k + '">' + esc(slabel(k)) + '</option>'; }).join('');
    sel.value = data.current;
    $('hero-season').textContent = sname(season());
    $('mine-season').textContent = '— ' + sname(season());
    var sn = $('s-name'), have = false;
    for (var q = 0; q < sn.options.length; q++) if (sn.options[q].value === season().name) have = true;
    if (!have) { var op = document.createElement('option'); op.value = op.textContent = season().name; sn.appendChild(op); }
    sn.value = season().name;
    mset('s-from', season().from || ''); mset('s-to', season().to || '');
    var po = '<option value="" disabled selected>নির্বাচন করুন...</option>' + data.partners.map(function (n, i) { return '<option value="' + i + '">' + esc(n) + '</option>'; }).join('');
    ['pe-partner', 'pp-partner'].forEach(function (id) { var el = $(id), keep = el.value; el.innerHTML = po; if (keep !== '') el.value = keep; });
    if (dateSeason !== data.current) { dateSeason = data.current; var dd = defDate(); $('f-date').value = dd; $('pp-date').value = dd; $('pd-day').value = dd; }
    if (!$('f-date').value) $('f-date').value = defDate();
    if (!$('pp-date').value) $('pp-date').value = defDate();
    renderCards(); renderPaddy(); renderTable(); renderPartners(); renderArchive(); prefillNewSeason();
  }
  function renderCards() {
    var r = calc();
    $('k-income').textContent = taka(r.inc);
    $('k-expense').textContent = taka(r.exp);
    $('k-net').textContent = taka(r.net);
    $('k-net').style.color = r.net < 0 ? '#ff7088' : '#4fd283';
    $('k-stock').textContent = 'i. মোট: ' + fmt(r.netKatha) + ' কাঠা';
    $('k-katha').innerHTML = 'ii. মজুত: ' + fmt(r.storeMon) + ' মণ<br>iii. অবশিষ্ট: ' + fmt(r.leftMon) + ' মণ';
    $('k-sold-mon').textContent = 'i. ' + fmt(r.soldMon) + ' মণ';
    $('k-sold-tk').textContent = 'ii. ' + fmt(r.soldTk) + ' টাকা';
  }
  function renderPaddy() {
    var r = calc();
    $('paddy-season').textContent = '— ' + sname(season());
    $('ct-mill').textContent = 'মাড়াই মেশিন: ' + (r.millRate ? fmt(r.millRate) + '% (কাঠা)' : 'এখনো ঠিক হয়নি');
    $('ct-lab').textContent = 'শ্রমিক: ' + (r.labRate ? fmt(r.labRate) + '% (কাঠা)' : 'এখনো ঠিক হয়নি');
    var mini = function (l, v, gold) { return '<div class="pd-mini' + (gold ? ' gold' : '') + '"><span>' + l + '</span><b>' + v + '</b></div>'; };
    $('pd-note').innerHTML = '<div class="pd-note-h">মৌসুমের<br>মোট ধান</div>' +
      mini('মোট ধান', fmt(r.katha) + ' কাঠা') +
      mini('শ্রমিককে দিলাম', fmt(r.labKatha) + ' কাঠা') +
      mini('মাড়াই মেশিনকে দিলাম', fmt(r.millKatha) + ' কাঠা') +
      mini('মোট বাদ', fmt(r.cutKatha) + ' কাঠা', true);
    if (!$('pd-day').value) $('pd-day').value = defDate();
    var day = $('pd-day').value, dk = 0, dt = 0;
    entries().forEach(function (e) { if (e.date !== day) return; if (e.cat === 'd_recv') dk += e.katha || 0; else if (e.cat === 'p_paddy') dt += e.katha || 0; });
    var dm = dk * r.millRate / 100, dl = dk * r.labRate / 100, dn = dk - dm - dl;
    var gL = 0, gM = 0;
    entries().forEach(function (e) { if (e.date !== day) return; if (e.cat === 'd_lab') gL += e.katha || 0; else if (e.cat === 'd_mill') gM += e.katha || 0; });
    var rm = dm - gM, rl = dl - gL;
    var has = dk > 0, kt = function (v) { return has ? fmt(v) + ' কাঠা' : ''; };
    $('pd-recv').textContent = kt(dk);
    $('pd-cut').textContent = kt(rm + rl);
    $('pd-cut-sub').innerHTML = has ? 'মাড়াই ' + fmt(rm) + ' + শ্রমিক ' + fmt(rl) + ((gM + gL) ? '<br>দিয়েছি ' + fmt(gM + gL) + ' (মাড়াই ' + fmt(gM) + ' + শ্রমিক ' + fmt(gL) + ')' : '') : '';
    $('pd-net').textContent = kt(dn);
    $('pd-each').textContent = kt(dn / 6);
    var given = {};
    entries().forEach(function (e) { if (e.date === day && e.cat === 'p_paddy') given[e.partner || 0] = 1; });
    var pend = [];
    data.partners.forEach(function (nm, i) { if (!given[i]) pend.push(nm); });
    $('pd-pend').innerHTML = !has ? '' : (pend.length ? pend.map(function (n, i) { return '<span>' + bn(i + 1) + '. ' + esc(n) + '</span>'; }).join('') : '<span class="all">✅ সবাইকে দেওয়া হয়েছে</span>');
    $('pd-stock').textContent = kt(dn - dt);
    $('pd-stock-sub').textContent = has && dt ? 'নিয়েছেন ' + fmt(dt) : '';
  }
  // ----- ধানের এন্ট্রি ফর্ম -----
  var editPid = null;
  window.onPaddyType = function () {
    var c = $('pe-type').value;
    show('pe-b-partner', c === 'p_paddy' || c === 'd_straw');
    show('pe-b-qty', c === 'd_recv' || c === 'p_paddy' || c === 'd_lab' || c === 'd_mill');
    show('pe-b-straw', c === 'd_straw');
    show('pe-b-pala', c === 'd_ssale'); show('pe-b-tk', c === 'd_ssale');
  };
  function clearPaddyForm(keepDate) {
    editPid = null; $('pe-qty').value = ''; $('pe-pala').value = ''; $('pe-tk').value = ''; $('pe-straw').value = ''; $('pe-note').value = '';
    $('pe-type').value = ''; $('pe-partner').value = ''; $('pe-save').textContent = 'Save'; window.onPaddyType();
  }
  window.savePaddyEntry = function () {
    var c = $('pe-type').value, date = $('pd-day').value;
    if (!date) { showAlert('তারিখ দিন'); return; }
    if (!c) { showAlert('ধরন নির্বাচন করুন'); return; }
    var e = { date: date, cat: c, amount: 0, note: $('pe-note').value.trim() };
    if (c === 'd_ssale') {
      e.pala = num($('pe-pala').value); e.amount = num($('pe-tk').value);
      if (!e.pala) { showAlert('কত পালা খড় বিক্রি করেছেন তা দিন'); return; }
      if (!e.amount) { showAlert('কত টাকায় বিক্রি করেছেন তা দিন'); return; }
    } else if (c === 'd_straw') {
      e.qtyText = $('pe-straw').value.trim();
      if (!e.qtyText) { showAlert('খড়ের পরিমাণ লিখুন'); return; }
    } else {
      e.katha = num($('pe-qty').value);
      if (!e.katha) { showAlert('ধান কত কাঠা তা দিন'); return; }
    }
    if (c !== 'd_recv' && c !== 'd_ssale' && c !== 'd_lab' && c !== 'd_mill') { if ($('pe-partner').value === '') { showAlert('নাম নির্বাচন করুন'); return; } e.partner = parseInt($('pe-partner').value, 10); }
    season().entries[editPid || uid()] = e;
    $('pd-day').value = date;
    save(); clearPaddyForm(date); renderAll();
  };
  window._dmEditP = function (id) {
    var e = season().entries[id]; if (!e) return;
    editPid = id;
    $('pd-day').value = e.date; renderPaddy(); $('pe-type').value = e.cat; window.onPaddyType();
    $('pe-qty').value = e.katha || ''; $('pe-pala').value = e.pala || ''; $('pe-tk').value = e.cat === 'd_ssale' ? (e.amount || '') : ''; $('pe-straw').value = e.qtyText || ''; $('pe-note').value = e.note || '';
    if (e.partner !== undefined) $('pe-partner').value = e.partner;
    $('pe-save').textContent = 'Update';
    window.scrollTo({ top: $('pe-type').getBoundingClientRect().top + window.scrollY - 160, behavior: 'smooth' });
  };
  // ----- চুক্তি -----
  window.openContract = function () {
    var p = season().paddy; $('ct-mill-in').value = p.mill || ''; $('ct-lab-in').value = p.labour || '';
    $('contract-modal').style.display = 'flex';
  };
  window.closeContract = function () { $('contract-modal').style.display = 'none'; };
  window.saveContract = function () {
    var p = season().paddy; p.mill = num($('ct-mill-in').value); p.labour = num($('ct-lab-in').value);
    $('contract-modal').style.display = 'none'; save(); renderAll();
  };
  function rawDesc(e) {
    var d = [];
    if (e.who) d.push(e.who);
    if (e.cat === 'e_labour' && e.count) d.push(bn(e.count) + ' জন × ৳ ' + fmt(e.rate || 0));
    if (e.purpose) d.push(e.purpose);
    if (e.partner !== undefined && data.partners && CATS[e.cat][1] !== 'e') d.push(data.partners[e.partner] || '');
    if (e.note) d.push(e.note);
    return d;
  }
  function rawQty(e) { return ''; }
  function moneyList() { return entries().filter(function (e) { var t = etype(e); return (t === 'e' || t === 'i') && !isPF(e); }); }
  function renderTable() {
    var list = entries().filter(inMine);
    var gs = groups(list, function (e) { return e.cat; }, function (a, b) { return catIdx(a) - catIdx(b); });
    var html = '', n = 0;
    gs.forEach(function (g) {
      var c = CATS[g.k] || ['?', 'e'], t = c[1], gt;
      if (g.k === 's_store') gt = fmt(sum(g.items, function (e) { return e.mon; })) + ' মণ';
      else if (g.k === 's_sale') gt = fmt(sum(g.items, function (e) { return e.mon; })) + ' মণ · ' + fmt(sum(g.items, function (e) { return e.amount; })) + ' টাকা';
      else gt = '৳ ' + fmt(sum(g.items, function (e) { return e.amount; }));
      g.items.forEach(function (e) {
        n++;
        var amt, qty = '';
        if (t === 's') { qty = fmt(e.mon || 0) + ' মণ'; amt = '<td>' + (g.k === 's_sale' ? fmt(e.amount) + ' টাকা' : '—') + '</td>'; }
        else amt = '<td class="' + (t === 'i' ? 'in' : 'out') + '">' + (t === 'i' ? '+ ' : '− ') + '৳ ' + fmt(e.amount) + '</td>';
        var d = rawDesc(e); if (e.cat === 's_sale' && e.rate) d.unshift('দর ' + fmt(e.rate) + ' টাকা/মণ');
        html += '<tr><td>' + bn(n) + '</td><td>' + fdate(e.date) + '</td><td>' + esc(c[0]) + '</td><td>' + (d.map(esc).join(' · ') || '—') +
          '</td><td>' + qty + '</td>' + amt + actBtns(e, '_dmEdit') + '</tr>';
      });
    });
    $('rows').innerHTML = gs.length ? html : '<tr><td colspan="7" style="color:var(--mut)">এই মৌসুমে এখনো কোনো হিসাব নেই</td></tr>';
  }
  function renderPartners() {
    var r = calc(), html = '', kShare = r.netKatha / 6;
    data.partners.forEach(function (n, i) {
      var paid = r.pin[i] + r.strawSale / 6, due = r.share - paid, kBal = kShare - r.takenK[i];
      html += '<tr><td><input class="pname" value="' + esc(n) + '" onchange="_dmRename(' + i + ',this.value)"></td>' +
        '<td>' + taka(r.share) + '</td><td>' + taka(paid) + '</td>' +
        '<td class="' + (due > 0.005 ? 'neg' : 'pos') + '">' + taka(due) + '</td>' +
        '<td>' + fmt(kShare) + '</td><td>' + fmt(r.takenK[i]) + '</td>' +
        '<td class="' + (kBal < -0.005 ? 'neg' : 'pos') + '">' + fmt(kBal) + '</td></tr>';
    });
    $('p-rows').innerHTML = html;
    $('pt-exp').textContent = taka(r.sharedExp); $('pt-in').textContent = taka(r.pinTotal); var lb = leftBox(r); $('pt-left-l').textContent = lb[0]; $('pt-left').textContent = lb[1]; $('pt-left').style.color = lb[2] ? '#ff7088' : '';
    var TY = ['e', 'p_in', 'd_ssale', 'd_recv', 'p_paddy', 'd_lab', 'd_mill', 'd_straw'];
    function tk(e) { return (CATS[e.cat][1] === 'e') ? 'e' : e.cat; }
    var list = entries().filter(inPartnerList);
    list.sort(function (a, b) {
      var ta = TY.indexOf(tk(a)), tb = TY.indexOf(tk(b));
      if (ta !== tb) return ta - tb;
      if (ta === 0 && catIdx(a.cat) !== catIdx(b.cat)) return catIdx(a.cat) - catIdx(b.cat);
      var pa = a.partner !== undefined ? a.partner : -1, pb = b.partner !== undefined ? b.partner : -1;
      return (pa - pb) || byDate(a, b);
    });
    var tx = '';
    list.forEach(function (e, i) {
      var isE = CATS[e.cat][1] === 'e';
      var lab = e.cat === 'p_in' ? (JDEP[e.jt] || 'টাকা জমা') : CATS[e.cat][0];
      var nm = (e.cat === 'd_recv' || e.cat === 'd_ssale') ? '—' : e.cat === 'd_lab' ? 'শ্রমিক' : e.cat === 'd_mill' ? 'মাড়াই মেশিন' : isE ? 'সবাই (১/৬)' : esc(data.partners[e.partner || 0] || '');
      var q = e.cat === 'd_ssale' ? fmt(e.pala || 0) + ' পালা — ' + fmt(e.amount) + ' টাকা' : (isE || e.cat === 'p_in') ? fmt(e.amount) + ' টাকা' : e.cat === 'd_straw' ? esc(e.qtyText || '') + ' খড়' : fmt(e.katha || 0) + ' কাঠা';
      var ds = isE ? [e.who, e.purpose, e.note].filter(Boolean).join(' · ') : (e.note || '');
      var fn = isE ? '_dmEdit' : (isE || e.cat === 'p_in') ? '_dmEditPP' : '_dmEditP';
      tx += '<tr><td>' + bn(i + 1) + '</td><td>' + fdate(e.date) + '</td><td>' + esc(lab) + '</td><td>' + nm + '</td><td>' + q + '</td><td>' + esc(ds || '—') + '</td>' + actBtns(e, fn) + '</tr>';
    });
    $('p-tx').innerHTML = list.length ? tx : '<tr><td colspan="7" style="color:var(--mut)">এখনো কোনো লেনদেন নেই</td></tr>';
  }
  window.togglePartners = function () {
    var b = $('partner-body'), open = b.style.display === 'none';
    b.style.display = open ? 'block' : 'none'; $('pt-arrow').textContent = open ? '▾' : '▸';
  };
  window._dmRename = function (i, v) {
    v = v.trim(); if (!v) { renderPartners(); return; }
    data.partners[i] = v; save(); renderAll();
  };

  // ===== স্ট্যাম্প (শুধু সুরক্ষিত ডাটাবেসে, GitHub-এ নয়) =====
  var stampsRef = null, stamps = {}, editStampId = null;
  function initStamps() {
    if (stampsRef) stampsRef.off();
    stampsRef = db.ref('deepmachine/stamps');
    stampsRef.on('value', function (snap) { stamps = snap.val() || {}; renderStamps(); },
      function (err) { showAlert('স্ট্যাম্প পড়া যায়নি: ' + err.message); });
  }
  function stampStatus(y) {
    var yr = parseInt(y, 10) || 0, nowY = new Date().getFullYear();
    if (!yr) return { t: 'মেয়াদের সাল দেওয়া নেই', c: '' };
    return yr >= nowY ? { t: 'মেয়াদ আছে — ' + bn(yr) + ' সাল পর্যন্ত (আর ' + bn(yr - nowY) + ' বছর)', c: 'pos' } : { t: '⚠️ মেয়াদ শেষ (' + bn(yr) + ')', c: 'neg' };
  }
  function renderStamps() {
    var ids = Object.keys(stamps).sort(function (a, b) { return (stamps[b].at || 0) - (stamps[a].at || 0); });
    $('stamp-count').textContent = ids.length ? bn(ids.length) : '';
    if (!ids.length) { $('st-list').innerHTML = '<p class="hint" style="text-align:center">এখনো কোনো স্ট্যাম্প নেই। ওপর থেকে যোগ করুন।</p>'; return; }
    $('st-list').innerHTML = '<div class="st-grid">' + ids.map(function (k) {
      var s = stamps[k], st = stampStatus(s.year);
      return '<div class="st-card"><img src="' + s.img + '" alt="" onclick="_dmBig(\'' + k + '\')">' +
        '<b>' + esc(s.title || 'স্ট্যাম্প') + '</b><div class="' + st.c + '">' + st.t + '</div>' +
        '<div class="arch-btns" style="justify-content:center"><button class="row-btn" onclick="_dmStampEdit(\'' + k + '\')">✏️</button><button class="row-btn" onclick="_dmStampDel(\'' + k + '\')">🗑</button></div></div>';
    }).join('') + '</div>';
  }
  function resetStampForm() { editStampId = null; $('st-title').value = ''; $('st-file').value = ''; $('st-year').value = ''; $('st-save').textContent = 'Add'; }
  window.openStamps = function () { renderStamps(); $('stamp-modal').style.display = 'flex'; };
  window.closeStamps = function () { $('stamp-modal').style.display = 'none'; resetStampForm(); };
  function compress(file, cb) {
    var rd = new FileReader();
    rd.onload = function () {
      var img = new Image();
      img.onload = function () {
        var m = 900, s = Math.min(1, m / Math.max(img.width, img.height));
        var cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        cb(cv.toDataURL('image/jpeg', 0.72));
      };
      img.src = rd.result;
    };
    rd.readAsDataURL(file);
  }
  window.saveStamp = function () {
    var title = $('st-title').value.trim(), f = $('st-file').files[0], year = num($('st-year').value);
    if (!title) { showAlert('নাম বা বিবরণ লিখুন'); return; }
    if (!editStampId && !f) { showAlert('স্ট্যাম্পের ছবি বেছে নিন'); return; }
    function done(img) {
      var id = editStampId || uid(), old = stamps[id] || {};
      var rec = { title: title, year: year || 0, img: img || old.img, at: old.at || Date.now() };
      stampsRef.child(id).set(rec).then(function () { resetStampForm(); }).catch(function (e) { showAlert('সেভ হয়নি: ' + e.message); });
    }
    if (f) compress(f, done); else done(null);
  };
  window._dmStampEdit = function (id) {
    var s = stamps[id]; if (!s) return;
    editStampId = id; $('st-title').value = s.title || ''; $('st-year').value = s.year || ''; $('st-file').value = '';
    $('st-save').textContent = 'Update';
  };
  window._dmStampDel = function (id) {
    $('stamp-modal').style.display = 'none';
    showConfirm('এই স্ট্যাম্প মুছে ফেলবেন?', function () { stampsRef.child(id).remove(); window.openStamps(); });
  };
  window._dmBig = function (id) { var s = stamps[id]; if (!s) return; $('img-big').src = s.img; $('img-modal').style.display = 'flex'; };

  // ===== Excel =====
  // ===== প্রিন্ট / Excel / শেয়ার — কোন অংশ বেছে নেওয়া =====
  var scopeAct = null;
  window.askScope = function (act) {
    scopeAct = act;
    $('scope-title').textContent = act === 'print' ? '🖨 কী প্রিন্ট করতে চান?' : act === 'excel' ? '📊 কী Excel-এ নিতে চান?' : '☁️ কী শেয়ার করতে চান?';
    $('scope-ok').textContent = act === 'print' ? '🖨 প্রিন্ট করুন' : act === 'excel' ? '📊 Excel ডাউনলোড' : '☁️ শেয়ার করুন';
    ['sc-m', 'sc-p', 'sc-t'].forEach(function (i) { $(i).checked = false; });
    $('scope-modal').style.display = 'flex';
  };
  window.closeScope = function () { $('scope-modal').style.display = 'none'; };
  window.doScope = function () {
    var sc = { m: $('sc-m').checked, p: $('sc-p').checked, t: $('sc-t').checked };
    if (!sc.m && !sc.p && !sc.t) { showAlert('অন্তত একটা বেছে নিন'); return; }
    window.closeScope();
    if (scopeAct === 'print') doPrint(sc); else if (scopeAct === 'excel') exportExcel(sc); else shareFile(sc);
  };
  function scName(sc, en) {
    var a = [];
    if (sc.m) a.push(en ? 'Hisab' : 'সকল-হিসাব'); if (sc.p) a.push(en ? 'Partner' : 'পার্টনার-ভাগ'); if (sc.t) a.push(en ? 'Lenden' : 'লেনদেন');
    return a.join('-');
  }

  // আমার হিসাবের সারি (প্রিন্ট ও Excel এক)
  function mineRows() {
    var list = entries().filter(inMine);
    var gs = groups(list, function (e) { return e.cat; }, function (a, b) { return catIdx(a) - catIdx(b); });
    var out = [], n = 0;
    gs.forEach(function (g) {
      var c = CATS[g.k] || ['?', 'e'], t = c[1], gt;
      if (g.k === 's_store') gt = fmt(sum(g.items, function (e) { return e.mon; })) + ' মণ';
      else if (g.k === 's_sale') gt = fmt(sum(g.items, function (e) { return e.mon; })) + ' মণ · ' + fmt(sum(g.items, function (e) { return e.amount; })) + ' টাকা';
      else gt = '৳ ' + fmt(sum(g.items, function (e) { return e.amount; }));
      out.push({ g: c[0] + ' · মোট ' + gt });
      g.items.forEach(function (e) {
        n++;
        var d = rawDesc(e); if (e.cat === 's_sale' && e.rate) d.unshift('দর ' + fmt(e.rate) + ' টাকা/মণ');
        var amt = t === 's' ? (g.k === 's_sale' ? fmt(e.amount) + ' টাকা' : '—') : (t === 'i' ? '+ ' : '− ') + '৳ ' + fmt(e.amount);
        out.push({ c: [bn(n), fdate(e.date), c[0], d.join(' · ') || '—', t === 's' ? fmt(e.mon || 0) + ' মণ' : '', amt] });
      });
    });
    return out;
  }
  function partnerSummaryRows(r) {
    var kShare = r.netKatha / 6;
    return data.partners.map(function (n, i) {
      var paid = r.pin[i] + r.strawSale / 6, due = r.share - paid, kBal = kShare - r.takenK[i];
      return [n, taka(r.share), taka(paid), taka(due), fmt(kShare), fmt(r.takenK[i]), fmt(kBal)];
    });
  }
  function partnerTxRows() {
    var TY = ['e', 'p_in', 'd_ssale', 'd_recv', 'p_paddy', 'd_lab', 'd_mill', 'd_straw'];
    function tk(e) { return (CATS[e.cat][1] === 'e') ? 'e' : e.cat; }
    var list = entries().filter(inPartnerList);
    list.sort(function (a, b) {
      var ta = TY.indexOf(tk(a)), tb = TY.indexOf(tk(b));
      if (ta !== tb) return ta - tb;
      if (ta === 0 && catIdx(a.cat) !== catIdx(b.cat)) return catIdx(a.cat) - catIdx(b.cat);
      var pa = a.partner !== undefined ? a.partner : -1, pb = b.partner !== undefined ? b.partner : -1;
      return (pa - pb) || byDate(a, b);
    });
    return list.map(function (e, i) {
      var isE = CATS[e.cat][1] === 'e';
      var lab = e.cat === 'p_in' ? (JDEP[e.jt] || 'টাকা জমা') : CATS[e.cat][0];
      var nm = (e.cat === 'd_recv' || e.cat === 'd_ssale') ? '—' : e.cat === 'd_lab' ? 'শ্রমিক' : e.cat === 'd_mill' ? 'মাড়াই মেশিন' : isE ? 'সবাই (১/৬)' : (data.partners[e.partner || 0] || '');
      var q = e.cat === 'd_ssale' ? fmt(e.pala || 0) + ' পালা — ' + fmt(e.amount) + ' টাকা' : (isE || e.cat === 'p_in') ? fmt(e.amount) + ' টাকা' : e.cat === 'd_straw' ? (e.qtyText || '') + ' খড়' : fmt(e.katha || 0) + ' কাঠা';
      var ds = isE ? [e.who, e.purpose, e.note].filter(Boolean).join(' · ') : (e.note || '');
      return [bn(i + 1), fdate(e.date), lab, nm, q, ds || '—'];
    });
  }
  // জমা − খরচ: ধনাত্মক হলে "হাতে আছে", ঋণাত্মক হলে "এখনো তুলতে হবে (বাকি)" — বিল বাড়লে বাকি বাড়ে
  function leftBox(r) {
    var v = r.pinTotal - r.sharedExp;
    return v >= 0 ? ['হাতে আছে (জমা − খরচ)', taka(v), false] : ['এখনো তুলতে হবে (বাকি)', taka(-v), true];
  }
  function paddyStrip(r) {
    return [['মোট ধান', fmt(r.katha) + ' কাঠা'], ['শ্রমিককে দিলাম', fmt(r.labKatha) + ' কাঠা'], ['মাড়াই মেশিনকে দিলাম', fmt(r.millKatha) + ' কাঠা'], ['মোট বাদ', fmt(r.cutKatha) + ' কাঠা']];
  }
  function contractText(r) {
    return 'মাড়াই মেশিন: ' + (r.millRate ? fmt(r.millRate) + '% (কাঠা)' : '—') + '   শ্রমিক: ' + (r.labRate ? fmt(r.labRate) + '% (কাঠা)' : '—');
  }

  // ---- প্রিন্ট (A4, সাদা-কালো, প্রতি পাতায় হেডার) ----
  function pHead(title) {
    return '<div class="pr-head"><img src="img/tdm-logo.png" class="pr-logo" alt=""><div><div class="pr-t">Tawakkul Deep Machine Project</div><div class="pr-tag">SINCE 1986 · PURE WATER · GREEN HARVEST</div><div class="pr-s">' + esc(sname(season())) + '</div></div></div><h2 class="pr-h2">' + title + '</h2>';
  }
  function pBoxes(items) { return '<div class="pr-boxes">' + items.map(function (x) { return '<div class="pr-box"><span>' + x[0] + '</span><b>' + x[1] + '</b></div>'; }).join('') + '</div>'; }
  function pTable(head, rows, ncols) {
    var h = '<table class="pr-tb"><thead><tr>' + head.map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (x) {
      if (x.g !== undefined) h += '<tr class="pr-g"><td colspan="' + ncols + '">' + esc(x.g) + '</td></tr>';
      else h += '<tr>' + (x.c || x).map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>';
    });
    if (!rows.length) h += '<tr><td colspan="' + ncols + '">কোনো হিসাব নেই</td></tr>';
    return h + '</tbody></table>';
  }
  var printTitleOld = null;
  function doPrint(sc) {
    var r = calc(), html = '';
    var firstDone = false;
    if (sc.m) {
      firstDone = true;
      html += '<div class="pr-page">' + pHead('মৌসুমের সকল হিসাব') + pBoxes([
        ['মোট আয়', taka(r.inc)], ['মোট ব্যয়', taka(r.exp)], ['নিট লাভ / ক্ষতি', taka(r.net)],
        ['মোট ধান', '<div class="pr-l">i. মোট: ' + fmt(r.netKatha) + ' কাঠা<br>ii. মজুত: ' + fmt(r.storeMon) + ' মণ<br>iii. অবশিষ্ট: ' + fmt(r.leftMon) + ' মণ</div>'],
        ['ধান বিক্রি', '<div class="pr-l">i. ' + fmt(r.soldMon) + ' মণ<br>ii. ' + fmt(r.soldTk) + ' টাকা</div>']]) +
        pTable(['ক্রম', 'তারিখ', 'ধরন', 'বিবরণ', 'পরিমাণ', 'টাকা (৳)'], mineRows().filter(function (x) { return x.g === undefined; }), 6) + '</div>';
    }
    if (sc.p || sc.t) {
      var brk = firstDone ? ' pr-break' : '';
      var pg = '<div class="pr-page' + brk + '">';
      if (sc.p) {
        var strip = paddyStrip(r).map(function (x) { return '<td><span>' + x[0] + '</span><b>' + x[1] + '</b></td>'; }).join('');
        pg += pHead('৬ পার্টনারের হিসাব') + pBoxes([['মোট খরচ', taka(r.sharedExp)], ['মোট জমা', taka(r.pinTotal)], leftBox(r).slice(0, 2)]) +
          '<div class="pr-sub">মৌসুমের মোট ধান</div><table class="pr-strip"><tr>' + strip + '<td class="pr-ct">' + esc(contractText(r)) + '</td></tr></table>' +
          '<div class="pr-sub">পার্টনারের হিসাব</div>' + pTable(['পার্টনার', 'ব্যয়ের ভাগ (৳)', 'জমা দিয়েছেন (৳)', 'এখনো দিতে হবে (৳)', 'ধানের ভাগ (কাঠা)', 'ধান নিয়েছেন (কাঠা)', 'ধান বাকি (কাঠা)'], partnerSummaryRows(r), 7);
      } else {
        pg += pHead('পার্টনার ও ধানের লেনদেন');
      }
      if (sc.t) pg += '<div class="pr-sub">পার্টনার ও ধানের লেনদেনের তালিকা</div>' + pTable(['ক্রম', 'তারিখ', 'লেনদেন', 'নাম', 'পরিমাণ', 'বিবরণ'], partnerTxRows(), 6);
      html += pg + '</div>';
    }
    html = '<table class="pr-wrap"><tbody><tr><td>' + html + '</td></tr></tbody><tfoot><tr><td class="pr-sp"></td></tr></tfoot></table><div class="pr-foot">Developed by <b>Mahbub Alam Bulbul</b></div>';
    $('print-area').innerHTML = html;
    printTitleOld = document.title;
    var dn = new Date(), pad = function (n) { return ('0' + n).slice(-2); };
    document.title = ('DeepMachine_' + scName(sc) + '_' + sname(season()).replace(/[^\u0980-\u09FFA-Za-z0-9]+/g, '-') + '_' + dn.getFullYear() + pad(dn.getMonth() + 1) + pad(dn.getDate()) + '-' + pad(dn.getHours()) + pad(dn.getMinutes()) + pad(dn.getSeconds())).replace(/-+_/g, '_');
    var imgs = $('print-area').getElementsByTagName('img'), left = imgs.length, go = function () { if (--left <= 0) window.print(); };
    if (!left) { window.print(); return; }
    [].forEach.call(imgs, function (im) { if (im.complete) go(); else { im.onload = go; im.onerror = go; } });
  }
  window.addEventListener('afterprint', function () { var p = $('print-area'); if (p) p.innerHTML = ''; if (printTitleOld) { document.title = printTitleOld; printTitleOld = null; } });

  // ---- Excel / শেয়ার ----
  function buildXls(sc) {
    var r = calc(), s = season(), st = 'border:1px solid #000;text-align:center;padding:4px;', bd = st + 'font-weight:bold;';
    function row(cells, head) { return '<tr' + (head ? ' style="background:#143a2b;color:#fff"' : '') + '>' + cells.map(function (x) { return '<td style="' + st + '">' + esc(x) + '</td>'; }).join('') + '</tr>'; }
    function title(t) { return '<tr><td colspan="7" style="' + bd + 'font-size:16px">' + esc(t) + '</td></tr>'; }
    function blank() { return '<tr><td colspan="7"></td></tr>'; }
    function tbl(head, rows) {
      var o = row(head, true);
      rows.forEach(function (x) { o += x.g !== undefined ? '<tr><td colspan="7" style="' + bd + 'text-align:left">' + esc(x.g) + '</td></tr>' : row(x.c || x); });
      return o;
    }
    var h = '<html><head><meta charset="UTF-8"></head><body><table style="border-collapse:collapse;font-family:Nikosh,Arial">';
    h += '<tr><td colspan="7" style="text-align:center;font-size:22px;font-weight:bold">Tawakkul Deep Machine Project</td></tr>';
    h += '<tr><td colspan="7" style="text-align:center;color:#b8860b">SINCE 1986 · PURE WATER · GREEN HARVEST</td></tr>';
    h += '<tr><td colspan="7" style="text-align:center;font-size:16px;font-weight:bold">' + esc(sname(s)) + '</td></tr>' + blank();
    if (sc.m) {
      h += title('মৌসুমের সকল হিসাব');
      h += row(['মোট আয়', 'মোট ব্যয়', 'নিট লাভ / ক্ষতি', 'মোট ধান: মোট (কাঠা)', 'মোট ধান: মজুত (মণ)', 'মোট ধান: অবশিষ্ট (মণ)', 'ধান বিক্রি (মণ ও টাকা)'], true);
      h += row([taka(r.inc), taka(r.exp), taka(r.net), fmt(r.netKatha), fmt(r.storeMon), fmt(r.leftMon), fmt(r.soldMon) + ' মণ · ' + fmt(r.soldTk) + ' টাকা']) + blank();
      h += tbl(['ক্রম', 'তারিখ', 'ধরন', 'বিবরণ', 'পরিমাণ', 'টাকা (৳)'], mineRows().filter(function (x) { return x.g === undefined; })) + blank();
    }
    if (sc.p) {
      h += title('৬ পার্টনারের হিসাব');
      h += row(['মোট খরচ', taka(r.sharedExp), 'মোট জমা', taka(r.pinTotal), leftBox(r)[0], leftBox(r)[1]]) + blank();
      h += row(['মৌসুমের মোট ধান', 'মোট ধান ' + fmt(r.katha) + ' কাঠা', 'শ্রমিককে ' + fmt(r.labKatha), 'মাড়াই মেশিনকে ' + fmt(r.millKatha), 'মোট বাদ ' + fmt(r.cutKatha), contractText(r)]) + blank();
      h += tbl(['পার্টনার', 'ব্যয়ের ভাগ (৳)', 'জমা দিয়েছেন (৳)', 'এখনো দিতে হবে (৳)', 'ধানের ভাগ (কাঠা)', 'ধান নিয়েছেন (কাঠা)', 'ধান বাকি (কাঠা)'], partnerSummaryRows(r)) + blank();
    }
    if (sc.t) {
      h += title('পার্টনার ও ধানের লেনদেনের তালিকা') + tbl(['ক্রম', 'তারিখ', 'লেনদেন', 'নাম', 'পরিমাণ', 'বিবরণ'], partnerTxRows());
    }
    return h + '</table></body></html>';
  }
  function xlsBlob(sc) { return new Blob(['\ufeff' + buildXls(sc)], { type: 'application/vnd.ms-excel;charset=utf-8' }); }
  function xlsName(sc) { var s = season(); return 'DeepMachine-' + scName(sc) + '-' + s.name + (s.from ? '-' + s.from : '') + '.xls'; }
  window.exportExcel = function (sc) { download(xlsBlob(sc), xlsName(sc)); };
  function shareFile(sc) {
    var blob = xlsBlob(sc), name = xlsName(sc);
    try {
      var file = new File([blob], name, { type: 'application/vnd.ms-excel' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: 'Deep Machine হিসাব' }).catch(function () {}); return; }
    } catch (e) {}
    download(blob, name);
  }
  function download(blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ===== শেয়ার / ব্যাকআপ =====
  window.shareBackup = function () {
    var copy = JSON.parse(JSON.stringify(data));
    var name = 'DeepMachine-backup-' + today() + '.json';
    var blob = new Blob([JSON.stringify(copy)], { type: 'application/json' });
    try {
      var file = new File([blob], name, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: 'Deep Machine ব্যাকআপ' }).catch(function () {}); return;
      }
    } catch (e) {}
    download(blob, name);
  };

  // ===== থিম =====
  function applyTheme(l) { document.body.classList.toggle('light', l); $('themeToggle').textContent = l ? '☀️' : '🌙'; }
  $('themeToggle').onclick = function () {
    var l = !document.body.classList.contains('light'); applyTheme(l);
    try { localStorage.setItem('dm-theme', l ? 'light' : 'dark'); } catch (e) {}
  };
  try { applyTheme(localStorage.getItem('dm-theme') === 'light'); } catch (e) {}

  // ===== শুরু =====
  buildMP();
  bindSeasonForm();
  if (initFirebase()) auth.onAuthStateChanged(onUser);
})();
