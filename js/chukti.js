// ================= চুক্তির স্ট্যাম্প (শুধু মেইন পার্টনার) =================
const CHUKTI_PATH = 'tawakkul_farm_chukti';
let chuktiRef = null;
let chuktiData = {};
let chuktiError = '';
let editChuktiId = null;

function startChukti() {
    if (chuktiRef || !firebaseReady() || !isMainPartner()) return;
    chuktiRef = firebase.database().ref(CHUKTI_PATH);
    chuktiRef.on('value', function(snap) {
        chuktiData = snap.val() || {};
        chuktiError = '';
        renderChukti();
    }, function(err) {
        console.error('চুক্তি পড়া যায়নি:', err);
        chuktiError = 'চুক্তি পড়া যায়নি — Firebase Rules-এ "' + CHUKTI_PATH + '" যোগ করুন।';
        chuktiRef = null;
        renderChukti();
    });
}

function stopChukti() {
    try { if (chuktiRef) chuktiRef.off(); } catch (e) {}
    chuktiRef = null;
    chuktiData = {};
    chuktiError = '';
    renderChukti();
}

function chuktiStatus(y) {
    const yr = parseInt(y, 10) || 0;
    const nowY = new Date().getFullYear();
    if (!yr) return { t: 'মেয়াদের সাল দেওয়া নেই', c: '' };
    if (yr >= nowY) return { t: 'মেয়াদ আছে — ' + toBengaliNumber(yr) + ' সাল পর্যন্ত (আর ' + toBengaliNumber(yr - nowY) + ' বছর)', c: 'ck-ok' };
    return { t: '⚠️ মেয়াদ শেষ (' + toBengaliNumber(yr) + ')', c: 'ck-bad' };
}

function renderChukti() {
    const ids = Object.keys(chuktiData).sort(function(a, b) {
        return (chuktiData[b].at || 0) - (chuktiData[a].at || 0);
    });
    const cnt = document.getElementById('chukti-count');
    if (cnt) cnt.textContent = ids.length ? toBengaliNumber(ids.length) : '';

    const list = document.getElementById('ck-list');
    if (!list) return;
    if (chuktiError) {
        list.innerHTML = '<p class="ck-hint" style="color:#be123c;">' + escapeHtml(chuktiError) + '</p>';
        return;
    }
    if (!ids.length) {
        list.innerHTML = '<p class="ck-hint">এখনো কোনো স্ট্যাম্প নেই। ওপর থেকে যোগ করুন।</p>';
        return;
    }
    list.innerHTML = '<div class="ck-grid">' + ids.map(function(k) {
        const s = chuktiData[k];
        const st = chuktiStatus(s.year);
        return '<div class="ck-card">' +
            '<img src="' + escapeHtml(s.img || '') + '" alt="" onclick="chuktiBig(\'' + k + '\')">' +
            '<b>' + escapeHtml(s.title || 'স্ট্যাম্প') + '</b>' +
            '<div class="' + st.c + '">' + st.t + '</div>' +
            '<div class="ck-actions">' +
                '<button type="button" onclick="chuktiEdit(\'' + k + '\')">✏️</button>' +
                '<button type="button" onclick="chuktiDelete(\'' + k + '\')">🗑</button>' +
            '</div></div>';
    }).join('') + '</div>';
}

function resetChuktiForm() {
    editChuktiId = null;
    document.getElementById('ck-title').value = '';
    document.getElementById('ck-file').value = '';
    document.getElementById('ck-year').value = '';
    document.getElementById('ck-save').textContent = 'Add';
}

function openChukti() {
    if (!isMainPartner()) return;
    startChukti();
    renderChukti();
    document.getElementById('chukti-overlay').style.display = 'flex';
}

function closeChukti() {
    document.getElementById('chukti-overlay').style.display = 'none';
    resetChuktiForm();
}

function saveChukti() {
    if (!isMainPartner()) return;
    if (!chuktiRef) { startChukti(); }
    if (!chuktiRef) { alert('⚠️ অনলাইনে সংযোগ নেই বা Firebase Rules-এ অনুমতি নেই।'); return; }

    const title = document.getElementById('ck-title').value.trim();
    const file = document.getElementById('ck-file').files[0];
    const year = parseInt(document.getElementById('ck-year').value, 10) || 0;
    if (!title) { alert('নাম বা বিবরণ লিখুন'); return; }
    if (!editChuktiId && !file) { alert('স্ট্যাম্পের ছবি বেছে নিন'); return; }

    function done(img) {
        const id = editChuktiId || ('c' + Date.now() + Math.floor(Math.random() * 1000));
        const old = chuktiData[id] || {};
        const rec = { title: title, year: year, img: img || old.img, at: old.at || Date.now() };
        chuktiRef.child(id).set(rec).then(function() {
            resetChuktiForm();
        }).catch(function(err) {
            alert('⚠️ সেভ হয়নি: ' + (err && err.message ? err.message : ''));
        });
    }
    if (file) {
        compressImage(file, 1200, 0.75, done, function() { alert('ছবি পড়া যায়নি'); });
    } else {
        done(null);
    }
}

function chuktiEdit(id) {
    const s = chuktiData[id];
    if (!s) return;
    editChuktiId = id;
    document.getElementById('ck-title').value = s.title || '';
    document.getElementById('ck-year').value = s.year || '';
    document.getElementById('ck-file').value = '';
    document.getElementById('ck-save').textContent = 'Update';
}

function chuktiDelete(id) {
    openCustomModal({
        mode: 'confirm',
        msg: 'এই স্ট্যাম্প মুছে ফেলবেন?',
        callback: function() {
            if (chuktiRef) chuktiRef.child(id).remove().catch(function() {
                alert('⚠️ মুছতে পারা যায়নি। ইন্টারনেট চেক করুন।');
            });
        }
    });
}

function chuktiBig(id) {
    const s = chuktiData[id];
    if (s && s.img) showBigImage(s.img);
}

if (firebaseReady()) {
    firebase.auth().onAuthStateChanged(function(user) {
        if (user && isMainPartner()) startChukti(); else stopChukti();
    });
}
