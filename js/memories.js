// ================= 📸 স্মৃতির ছবি (খামার ও Deep Machine — একই ফাইল) =================
// ছবি শুধু Firebase-এ থাকে (GitHub-এ নয়)।
//   <path>/meta/<id> : ছোট থাম্বনেইল + ক্যাপশন + তারিখ (গ্যালারির জন্য, হালকা)
//   <path>/full/<id> : বড় ছবি (শুধু খুললে লোড হয়)
// ব্যবহার: TMemories.init({ mount:'id', path:'...', theme:'farm'|'dm', db:function(){...}, by:function(){...} })
(function () {
    'use strict';

    var MAX_FILES = 30;
    var DEFAULT_MAX_MB = 400;      // ছবির জন্য মোট সীমা (ডেটাবেসের ১ GB-এর বাকি জায়গা হিসাব-ডেটার জন্য রাখতে)
    var EST_FULL = 260000;         // পুরনো ছবির আনুমানিক সাইজ (বাইট)
    var MAX_INPUT_MB = 30;

    function bn(n) { try { return Number(n).toLocaleString('bn-BD'); } catch (e) { return String(n); } }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
        });
    }
    function todayStr() {
        var d = new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function parseDate(s) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
        return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    }
    function fmtDate(s) {
        var d = parseDate(s);
        if (!d) return '';
        try { return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return s; }
    }
    function fmtMonth(s) {
        var d = parseDate(s);
        if (!d) return 'তারিখ ছাড়া';
        try { return d.toLocaleDateString('bn-BD', { month: 'long', year: 'numeric' }); } catch (e) { return s.slice(0, 7); }
    }
    function newId() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

    // ছবি ছোট করা (EXIF ঘোরানো ব্রাউজার নিজেই ঠিক করে)
    function loadImage(file) {
        return new Promise(function (resolve, reject) {
            var url = URL.createObjectURL(file);
            var img = new Image();
            img.onload = function () { resolve({ img: img, url: url }); };
            img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('read')); };
            img.src = url;
        });
    }
    function toJpeg(img, maxSide, quality) {
        var scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
        var w = Math.max(1, Math.round(img.naturalWidth * scale));
        var h = Math.max(1, Math.round(img.naturalHeight * scale));
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        var cx = cv.getContext('2d');
        cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h);
        cx.drawImage(img, 0, 0, w, h);
        return { data: cv.toDataURL('image/jpeg', quality), w: w, h: h };
    }
    function processFile(file) {
        return loadImage(file).then(function (o) {
            var full = toJpeg(o.img, 1400, 0.74);
            if (full.data.length > 600000) full = toJpeg(o.img, 1200, 0.62);
            var thumb = toJpeg(o.img, 460, 0.72);
            URL.revokeObjectURL(o.url);
            return { full: full.data, thumb: thumb.data, w: full.w, h: full.h };
        });
    }

    function init(cfg) {
        var mount = document.getElementById(cfg.mount);
        if (!mount || mount.getAttribute('data-mem') === '1') return;
        mount.setAttribute('data-mem', '1');

        var path = cfg.path;
        var maxMB = cfg.maxMB || DEFAULT_MAX_MB;
        function usedBytes() { return items.reduce(function (a, it) { return a + (it.sz || EST_FULL) + (it.thumb ? it.thumb.length : 0); }, 0); }
        function mb(b) { var v = b / 1048576; return bn(v < 10 ? Math.round(v * 10) / 10 : Math.round(v)); }
        var items = [];            // সাজানো তালিকা
        var metaRef = null, started = false, open = false;
        var cache = {};            // id -> বড় ছবির ডেটা
        var cacheOrder = [];
        var cur = -1, slideTimer = null;

        var btnMode = cfg.mode === 'button';
        mount.classList.add('mem', 'mem-' + (cfg.theme || 'farm'));
        var panelHtml =
            '<div class="mem-head" ' + (btnMode ? '' : 'data-act="toggle" role="button" tabindex="0"') + '>' +
                '<h3 class="mem-title">📸 স্মৃতির ছবি <span class="mem-count" data-r="count"></span>' + (btnMode ? '' : ' <span class="mem-arrow" data-r="arrow">▸</span>') + '</h3>' +
                '<div class="mem-actions" data-stop="1"><button type="button" class="mem-btn mem-primary" data-act="add">➕ ছবি যোগ করুন</button>' +
                (btnMode ? ' <button type="button" class="mem-btn" data-act="galclose">✕ বন্ধ করুন</button>' : '') + '</div>' +
            '</div>' +
            '<div class="mem-body" data-r="body"' + (btnMode ? '' : ' hidden') + '>' +
                '<div class="mem-status" data-r="status"></div>' +
                '<div class="mem-grid" data-r="grid"></div>' +
            '</div>' +
            '<input type="file" accept="image/*" multiple hidden data-r="file">' +
            '<div class="mem-drop" data-r="drop"><div>📥 ছবি এখানে ছেড়ে দিন</div></div>';
        var panel = mount, gal = null;
        if (btnMode) {
            mount.innerHTML = '<button type="button" class="mem-topbtn" data-act="galopen" title="স্মৃতির ছবি">📸 <span>স্মৃতি</span> <span class="mem-count" data-r="count"></span></button>';
        } else {
            mount.innerHTML = panelHtml;
        }

        // আলাদা স্তর (ওভারলে) — body-র সরাসরি ভেতরে, যাতে পেজের স্টাইলে আটকে না যায়
        var layer = document.createElement('div');
        layer.className = 'mem mem-layer mem-' + (cfg.theme || 'farm');
        layer.innerHTML =
            // আপলোড ডায়ালগ
            '<div class="mem-ov" data-r="upov">' +
              '<div class="mem-dlg">' +
                '<h3>📸 নতুন ছবি যোগ করুন</h3>' +
                '<div class="mem-up-row"><label>📅 তারিখ</label><input type="date" data-r="update"></div>' +
                '<div class="mem-up-list" data-r="uplist"></div>' +
                '<div class="mem-prog" data-r="prog" hidden><div class="mem-bar"><i data-r="bar"></i></div><span data-r="proglabel"></span></div>' +
                '<div class="mem-dlg-act">' +
                    '<button type="button" class="mem-btn" data-act="more">➕ আরও ছবি</button>' +
                    '<span class="mem-sp"></span>' +
                    '<button type="button" class="mem-btn" data-act="upcancel">বাতিল</button>' +
                    '<button type="button" class="mem-btn mem-primary" data-act="upgo" data-r="upgo">আপলোড করুন</button>' +
                '</div>' +
              '</div>' +
            '</div>' +
            // বড় করে দেখা
            '<div class="mem-lb" data-r="lb">' +
              '<div class="mem-lb-top">' +
                '<span class="mem-lb-n" data-r="lbn"></span>' +
                '<span class="mem-sp"></span>' +
                '<button type="button" class="mem-ib" data-act="play" data-r="playbtn" title="স্লাইডশো (Space)">▶</button>' +
                '<button type="button" class="mem-ib" data-act="dl" title="ডাউনলোড">⬇</button>' +
                '<button type="button" class="mem-ib" data-act="edit" title="ক্যাপশন বদলান">✏️</button>' +
                '<button type="button" class="mem-ib mem-ib-del" data-act="del" title="মুছুন">🗑</button>' +
                '<button type="button" class="mem-ib" data-act="close" title="বন্ধ (Esc)">✕</button>' +
              '</div>' +
              '<button type="button" class="mem-nav mem-prev" data-act="prev" title="আগের (←)">‹</button>' +
              '<div class="mem-stage" data-r="stage"><img class="mem-big" data-r="big" alt=""><div class="mem-spin" data-r="spin"></div></div>' +
              '<button type="button" class="mem-nav mem-next" data-act="next" title="পরের (→)">›</button>' +
              '<div class="mem-lb-cap" data-r="lbcap"></div>' +
            '</div>' +
            // নিশ্চিত করার বক্স
            '<div class="mem-ov" data-r="cfov">' +
              '<div class="mem-dlg mem-dlg-sm">' +
                '<h3 data-r="cftitle">মুছে ফেলবেন?</h3>' +
                '<p data-r="cftext"></p>' +
                '<div class="mem-dlg-act"><span class="mem-sp"></span>' +
                    '<button type="button" class="mem-btn" data-act="cfno">বাতিল</button>' +
                    '<button type="button" class="mem-btn mem-danger" data-act="cfyes">🗑 হ্যাঁ, মুছুন</button>' +
                '</div>' +
              '</div>' +
            '</div>';
        document.body.appendChild(layer);
        if (btnMode) {
            gal = document.createElement('div');
            gal.className = 'mem-gal';
            gal.innerHTML = '<div class="mem-gal-in">' + panelHtml + '</div>';
            layer.appendChild(gal);
            panel = gal.querySelector('.mem-gal-in');
        }

        function r(name) { return (panel.querySelector('[data-r="' + name + '"]') || mount.querySelector('[data-r="' + name + '"]') || layer.querySelector('[data-r="' + name + '"]')); }
        var elBody = r('body'), elGrid = r('grid'), elStatus = r('status'), elCount = mount.querySelector('[data-r="count"]') || r('count'), elCount2 = panel.querySelector('[data-r="count"]'), elArrow = r('arrow');
        var elFile = r('file'), elDrop = r('drop');
        var elLb = r('lb'), elBig = r('big'), elSpin = r('spin'), elLbCap = r('lbcap'), elLbN = r('lbn'), elPlay = r('playbtn');

        function db() { return cfg.db(); }
        function say(msg, kind) {
            elStatus.textContent = msg || '';
            elStatus.className = 'mem-status' + (kind ? ' mem-' + kind : '');
            elStatus.style.display = msg ? 'block' : 'none';
        }
        function permMsg(err) {
            return err && err.code === 'PERMISSION_DENIED' ? 'Firebase Rules-এ ছবির জায়গার অনুমতি নেই (নির্দেশনা দেখুন)।' : 'ইন্টারনেট চেক করুন।';
        }

        // ---------- তালিকা ----------
        function start() {
            if (started) return;
            started = true;
            say('⏳ ছবি লোড হচ্ছে…');
            try {
                metaRef = db().ref(path + '/meta');
                metaRef.on('value', function (snap) {
                    var v = snap.val() || {};
                    items = Object.keys(v).map(function (k) { var o = v[k] || {}; o.id = k; return o; });
                    items.sort(function (a, b) {
                        return String(b.date || '').localeCompare(String(a.date || '')) || ((b.at || 0) - (a.at || 0));
                    });
                    say('');
                    render();
                }, function (err) {
                    started = false;
                    say('⚠️ ' + permMsg(err), 'err');
                });
            } catch (e) { started = false; say('⚠️ ছবি লোড করা যায়নি। ইন্টারনেট চেক করুন।', 'err'); }
        }

        function render() {
            var ct = items.length ? '(' + bn(items.length) + 'টি)' : '';
            elCount.textContent = ct;
            if (elCount2) elCount2.textContent = items.length ? '(' + bn(items.length) + 'টি · প্রায় ' + mb(usedBytes()) + ' MB / ' + bn(maxMB) + ' MB)' : '';
            if (!items.length) {
                elGrid.innerHTML =
                    '<div class="mem-empty" data-act="add">' +
                      '<div class="mem-empty-ic">📷</div>' +
                      '<b>এখনো কোনো স্মৃতির ছবি নেই</b>' +
                      '<span>এখানে চাপ দিন, অথবা ছবি টেনে এনে ছেড়ে দিন</span>' +
                    '</div>';
                return;
            }
            var html = '', lastKey = null;
            items.forEach(function (it, i) {
                var key = (it.date || '').slice(0, 7);
                if (key !== lastKey) { html += '<div class="mem-month">' + esc(fmtMonth(it.date)) + '</div>'; lastKey = key; }
                html += '<figure class="mem-item" data-i="' + i + '" tabindex="0">' +
                    '<img src="' + it.thumb + '" alt="' + esc(it.cap || 'স্মৃতির ছবি') + '" loading="lazy" decoding="async">' +
                    '<figcaption><b>' + esc(it.cap || '') + '</b><span>' + esc(fmtDate(it.date)) + '</span></figcaption>' +
                '</figure>';
            });
            elGrid.innerHTML = html;
            if (elLb.classList.contains('on')) { // খোলা অবস্থায় তালিকা বদলালে ঠিক করা
                if (!items.length) closeLb();
                else { if (cur >= items.length) cur = items.length - 1; showLb(cur, true); }
            }
        }

        function setOpen(v) {
            open = v;
            if (btnMode) {
                gal.classList.toggle('on', v);
                document.documentElement.classList.toggle('mem-noscroll', v);
            } else {
                elBody.hidden = !v;
                elArrow.textContent = v ? '▾' : '▸';
            }
            if (v) start();
        }

        // ---------- আপলোড ----------
        var pending = [];   // {file, url, cap}
        var uploading = false;
        var upov = r('upov'), uplist = r('uplist'), update = r('update'), prog = r('prog'), bar = r('bar'), proglabel = r('proglabel'), upgo = r('upgo');

        function pickFiles() { if (!uploading) elFile.click(); }
        function addFiles(list) {
            var arr = Array.prototype.slice.call(list || []).filter(function (f) { return /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|heic|heif|bmp)$/i.test(f.name); });
            if (!arr.length) { say('⚠️ কোনো ছবির ফাইল পাওয়া যায়নি।', 'err'); setTimeout(function () { say(''); }, 3500); return; }
            var skipped = 0;
            arr.forEach(function (f) {
                if (pending.length >= MAX_FILES || f.size > MAX_INPUT_MB * 1048576) { skipped++; return; }
                pending.push({ file: f, url: URL.createObjectURL(f), cap: '' });
            });
            if (skipped) say('⚠️ ' + bn(skipped) + 'টি ছবি বাদ গেছে (একবারে সর্বোচ্চ ' + bn(MAX_FILES) + 'টি, প্রতিটা ' + bn(MAX_INPUT_MB) + ' MB-র কম)।', 'err');
            if (!updateDateSet) { updateDateSet = true; }
            if (!updateTouched) updateEl().value = todayStr();
            if (!open) setOpen(true);
            drawPending();
            upov.classList.add('on');
        }
        var updateDateSet = false, updateTouched = false;
        function updateEl() { return updatev; }
        var updatev = updateEl_init();
        function updateEl_init() { return layer.querySelector('[data-r="update"]'); }

        function drawPending() {
            uplist.innerHTML = pending.map(function (p, i) {
                return '<div class="mem-up-card"><img src="' + p.url + '" alt="">' +
                    '<input type="text" maxlength="120" placeholder="ক্যাপশন (চাইলে)" value="' + esc(p.cap) + '" data-cap="' + i + '">' +
                    '<button type="button" class="mem-x" data-rm="' + i + '" title="বাদ দিন">✕</button></div>';
            }).join('');
            upgo.textContent = pending.length ? 'আপলোড করুন (' + bn(pending.length) + 'টি)' : 'আপলোড করুন';
            upgo.disabled = !pending.length;
        }
        function clearPending() {
            pending.forEach(function (p) { try { URL.revokeObjectURL(p.url); } catch (e) {} });
            pending = []; updateTouched = false; updateDateSet = false;
            uplist.innerHTML = ''; prog.hidden = true; bar.style.width = '0%';
        }
        function closeUp() {
            if (uploading) return;
            upov.classList.remove('on'); clearPending(); elFile.value = '';
        }
        function doUpload() {
            if (uploading || !pending.length) return;
            var date = updatev.value || todayStr();
            if (usedBytes() + pending.length * EST_FULL > maxMB * 1048576) {
                alert('⚠️ ছবির জন্য রাখা জায়গা (' + maxMB + ' MB) প্রায় ভরে গেছে। হিসাবের ডেটা নিরাপদ রাখতে আর ছবি যোগ করা যাবে না। পুরনো কিছু ছবি মুছে দিন, অথবা কম ছবি দিন।');
                return;
            }
            uploading = true; upgo.disabled = true; prog.hidden = false;
            var total = pending.length, done = 0, failed = 0, lastErr = null;
            var queue = pending.slice();
            function step() {
                if (!queue.length) {
                    uploading = false;
                    upov.classList.remove('on'); clearPending(); elFile.value = '';
                    if (failed) say('⚠️ ' + bn(done) + 'টি যোগ হয়েছে, ' + bn(failed) + 'টি হয়নি। ' + (lastErr || ''), 'err');
                    else { say('✅ ' + bn(done) + 'টি ছবি যোগ হয়েছে।', 'ok'); setTimeout(function () { say(''); }, 3500); }
                    return;
                }
                var p = queue.shift();
                proglabel.textContent = 'ছবি ' + bn(done + failed + 1) + ' / ' + bn(total) + ' আপলোড হচ্ছে…';
                bar.style.width = Math.round((done + failed) / total * 100) + '%';
                processFile(p.file).then(function (o) {
                    var id = newId();
                    return db().ref(path + '/full/' + id).set({ img: o.full }).then(function () {
                        return db().ref(path + '/meta/' + id).set({
                            thumb: o.thumb, sz: o.full.length, cap: (p.cap || '').trim(), date: date, at: Date.now(),
                            by: (cfg.by ? cfg.by() : ''), w: o.w, h: o.h
                        });
                    }).catch(function (err) {
                        try { db().ref(path + '/full/' + id).remove(); } catch (e) {}
                        throw err;
                    });
                }).then(function () { done++; }).catch(function (err) {
                    failed++; lastErr = err && err.code ? permMsg(err) : 'ছবি পড়া বা পাঠানো যায়নি।';
                }).then(function () { bar.style.width = Math.round((done + failed) / total * 100) + '%'; step(); });
            }
            step();
        }

        // ---------- বড় করে দেখা ----------
        function remember(id, data) {
            if (!cache[id]) cacheOrder.push(id);
            cache[id] = data;
            while (cacheOrder.length > 8) delete cache[cacheOrder.shift()];
        }
        function fetchFull(id) {
            if (cache[id]) return Promise.resolve(cache[id]);
            return db().ref(path + '/full/' + id).once('value').then(function (s) {
                var v = s.val();
                if (v && v.img) { remember(id, v.img); return v.img; }
                throw new Error('none');
            });
        }
        function showLb(i, keepSlide) {
            if (i < 0 || i >= items.length) return;
            cur = i;
            var it = items[i];
            elLb.classList.add('on');
            document.documentElement.classList.add('mem-noscroll');
            elLbN.textContent = bn(i + 1) + ' / ' + bn(items.length);
            renderCap(false);
            elBig.classList.add('loading');
            elBig.src = it.thumb;
            elSpin.style.display = 'block';
            var myId = it.id;
            fetchFull(myId).then(function (img) {
                if (!items[cur] || items[cur].id !== myId) return;
                elBig.src = img; elBig.classList.remove('loading'); elSpin.style.display = 'none';
                var nx = items[(cur + 1) % items.length], pv = items[(cur - 1 + items.length) % items.length];
                if (nx && nx.id !== myId) fetchFull(nx.id).catch(function () {});
                if (pv && pv.id !== myId) fetchFull(pv.id).catch(function () {});
            }).catch(function () {
                if (!items[cur] || items[cur].id !== myId) return;
                elSpin.style.display = 'none';
                elLbCap.innerHTML = '<span class="mem-err">⚠️ বড় ছবি লোড হয়নি। ইন্টারনেট চেক করুন।</span>';
            });
            if (!keepSlide) stopSlide();
            layer.classList.toggle('mem-single', items.length < 2);
        }
        function renderCap(editing) {
            var it = items[cur]; if (!it) return;
            if (editing) {
                elLbCap.innerHTML = '<div class="mem-capedit"><input type="text" maxlength="120" value="' + esc(it.cap || '') + '" data-capedit placeholder="ক্যাপশন লিখুন"><button type="button" class="mem-btn mem-primary" data-act="capsave">সেভ</button><button type="button" class="mem-btn" data-act="capcancel">বাতিল</button></div>';
                var inp = elLbCap.querySelector('input'); inp.focus(); inp.select();
                return;
            }
            elLbCap.innerHTML = (it.cap ? '<div class="mem-cap-t">' + esc(it.cap) + '</div>' : '') +
                '<div class="mem-cap-s">' + esc(fmtDate(it.date)) + (it.by ? ' · ' + esc(it.by) : '') + '</div>';
        }
        function closeLb() {
            stopSlide();
            elLb.classList.remove('on');
            document.documentElement.classList.remove('mem-noscroll');
            elBig.src = ''; cur = -1;
        }
        function go(d) {
            if (items.length < 2) return;
            showLb((cur + d + items.length) % items.length, slideTimer !== null);
        }
        function stopSlide() { if (slideTimer) { clearInterval(slideTimer); slideTimer = null; } elPlay.textContent = '▶'; }
        function toggleSlide() {
            if (slideTimer) { stopSlide(); return; }
            if (items.length < 2) return;
            elPlay.textContent = '⏸';
            slideTimer = setInterval(function () { go(1); }, 3500);
        }
        function saveCap() {
            var it = items[cur]; if (!it) return;
            var v = (elLbCap.querySelector('[data-capedit]').value || '').trim();
            db().ref(path + '/meta/' + it.id + '/cap').set(v).then(function () { /* তালিকা নিজেই আপডেট হবে */ })
                .catch(function (e) { say('⚠️ ' + permMsg(e), 'err'); });
            it.cap = v; renderCap(false);
        }
        function download() {
            var it = items[cur]; if (!it) return;
            fetchFull(it.id).then(function (img) {
                var a = document.createElement('a');
                a.href = img; a.download = 'smriti-' + (it.date || 'photo') + '-' + it.id + '.jpg';
                document.body.appendChild(a); a.click(); a.remove();
            }).catch(function () { say('⚠️ ডাউনলোড করা যায়নি।', 'err'); });
        }

        // ---------- মোছা ----------
        var cfov = r('cfov'), cfTarget = null;
        function askDelete(i) {
            var it = items[i]; if (!it) return;
            cfTarget = it.id;
            r('cftext').textContent = 'এই ছবিটা মুছে ফেলবেন?' + (it.cap ? ' (' + it.cap + ')' : '') + ' মুছলে আর ফেরানো যাবে না।';
            cfov.classList.add('on');
        }
        function doDelete() {
            var id = cfTarget; cfTarget = null; cfov.classList.remove('on');
            if (!id) return;
            Promise.all([db().ref(path + '/meta/' + id).remove(), db().ref(path + '/full/' + id).remove()]).then(function () {
                delete cache[id];
                say('🗑 ছবি মুছে ফেলা হয়েছে।', 'ok'); setTimeout(function () { say(''); }, 3000);
            }).catch(function (e) { say('⚠️ ' + permMsg(e), 'err'); });
        }

        // ---------- ইভেন্ট ----------
        elFile.addEventListener('change', function () { addFiles(elFile.files); elFile.value = ''; });

        mount.addEventListener('click', function (ev) {
            if (btnMode && ev.target.closest('[data-act="galopen"]')) setOpen(true);
        });
        panel.addEventListener('click', function (ev) {
            var t = ev.target;
            var del = t.closest('[data-del]');
            var act = t.closest('[data-act]');
            if (act && act.getAttribute('data-act') === 'add') { ev.stopPropagation(); pickFiles(); return; }
            var fig = t.closest('.mem-item');
            if (fig) { showLb(parseInt(fig.getAttribute('data-i'), 10)); return; }
            if (act && act.getAttribute('data-act') === 'galclose') { setOpen(false); return; }
            if (t.closest('[data-stop]')) return;
            if (act && act.getAttribute('data-act') === 'toggle') setOpen(!open);
            if (act && act.getAttribute('data-act') === 'galclose') setOpen(false);
        });
        panel.addEventListener('keydown', function (ev) {
            if (ev.key !== 'Enter' && ev.key !== ' ') return;
            var fig = ev.target.closest && ev.target.closest('.mem-item');
            if (fig) { ev.preventDefault(); showLb(parseInt(fig.getAttribute('data-i'), 10)); return; }
            if (ev.target.getAttribute && ev.target.getAttribute('data-act') === 'toggle') { ev.preventDefault(); setOpen(!open); }
        });

        layer.addEventListener('click', function (ev) {
            var t = ev.target;
            var rm = t.closest('[data-rm]');
            if (rm) { var k = parseInt(rm.getAttribute('data-rm'), 10); try { URL.revokeObjectURL(pending[k].url); } catch (e) {} pending.splice(k, 1); drawPending(); if (!pending.length) closeUp(); return; }
            var a = t.closest('[data-act]');
            if (!a) {
                if (t === cfov) { cfov.classList.remove('on'); cfTarget = null; }
                else if (gal && t === gal) setOpen(false);
                else if (t === elLb || t.classList.contains('mem-stage')) closeLb();
                return;
            }
            switch (a.getAttribute('data-act')) {
                case 'more': pickFiles(); break;
                case 'upcancel': closeUp(); break;
                case 'upgo': doUpload(); break;
                case 'close': closeLb(); break;
                case 'prev': go(-1); break;
                case 'next': go(1); break;
                case 'play': toggleSlide(); break;
                case 'dl': download(); break;
                case 'edit': stopSlide(); renderCap(true); break;
                case 'capsave': saveCap(); break;
                case 'capcancel': renderCap(false); break;
                case 'del': stopSlide(); askDelete(cur); break;
                case 'cfno': cfov.classList.remove('on'); cfTarget = null; break;
                case 'cfyes': doDelete(); break;
            }
        });
        layer.addEventListener('input', function (ev) {
            var c = ev.target.getAttribute && ev.target.getAttribute('data-cap');
            if (c !== null && c !== undefined && pending[+c]) pending[+c].cap = ev.target.value;
            if (ev.target === updatev) updateTouched = true;
        });
        layer.addEventListener('keydown', function (ev) {
            if (ev.key === 'Enter' && ev.target.hasAttribute && ev.target.hasAttribute('data-capedit')) { ev.preventDefault(); saveCap(); }
        });
        document.addEventListener('keydown', function (ev) {
            if (btnMode && ev.key === 'Escape' && open && !elLb.classList.contains('on') && !upov.classList.contains('on') && !cfov.classList.contains('on')) { setOpen(false); return; }
            if (!elLb.classList.contains('on') || cfov.classList.contains('on')) return;
            var typing = ev.target && ev.target.tagName === 'INPUT';
            if (ev.key === 'Escape') { if (typing) renderCap(false); else closeLb(); }
            else if (typing) return;
            else if (ev.key === 'ArrowLeft') go(-1);
            else if (ev.key === 'ArrowRight') go(1);
            else if (ev.key === ' ') { ev.preventDefault(); toggleSlide(); }
        });
        // সোয়াইপ
        var tx = null;
        elLb.addEventListener('touchstart', function (e) { tx = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
        elLb.addEventListener('touchend', function (e) {
            if (tx === null) return;
            var dx = e.changedTouches[0].clientX - tx; tx = null;
            if (Math.abs(dx) > 55) go(dx < 0 ? 1 : -1);
        }, { passive: true });

        // টেনে এনে ছাড়া
        var dragN = 0;
        function hasFiles(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; }
        panel.addEventListener('dragenter', function (e) { if (hasFiles(e)) { dragN++; elDrop.classList.add('on'); } });
        panel.addEventListener('dragleave', function () { dragN = Math.max(0, dragN - 1); if (!dragN) elDrop.classList.remove('on'); });
        panel.addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
        panel.addEventListener('drop', function (e) {
            if (!hasFiles(e)) return;
            e.preventDefault(); dragN = 0; elDrop.classList.remove('on');
            if (!uploading) addFiles(e.dataTransfer.files);
        });

        render();
        elStatus.style.display = 'none';
    }

    window.TMemories = { init: init };
})();
