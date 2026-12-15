// ================= লগইন, লগআউট ও ইউজার পরিচয় =================

function isMainPartner() {
    try {
        const u = firebase.auth().currentUser;
        return !!(u && u.uid === MAIN_PARTNER_UID);
    } catch (e) {
        return false;
    }
}

function applyRoleUI() {
    const show = isMainPartner();
    ['batch-delete-btn', 'archive-btn'].forEach(function(id) {
        const el = document.getElementById(id);
        if (el) el.style.display = show ? '' : 'none';
    });
}

function togglePassVisibility() {
    const input = document.getElementById('login-pass');
    const eye = document.getElementById('login-eye');
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.textContent = show ? '🙈' : '👁️';
}

function setLoginLoading(on) {
    const btn = document.getElementById('login-btn');
    if (!btn) return;
    btn.disabled = on;
    btn.textContent = on ? 'লগইন হচ্ছে...' : 'লগইন';
}

function doLogin() {
    const email = document.getElementById('login-email').value.trim();
    const pass = document.getElementById('login-pass').value;
    const errEl = document.getElementById('login-error');
    errEl.style.display = 'none';

    if (!email || !pass) {
        errEl.textContent = 'ইমেইল ও পাসওয়ার্ড দুটোই লিখুন';
        errEl.style.display = 'block';
        return;
    }
    if (typeof firebase === 'undefined') {
        errEl.textContent = '⚠️ ইন্টারনেট সংযোগ নেই। ইন্টারনেট চালু করে পেজটা আবার খুলুন।';
        errEl.style.display = 'block';
        return;
    }

    setLoginLoading(true);
    firebase.auth().signInWithEmailAndPassword(email, pass).then(function() {
        setLoginLoading(false);
    }).catch(function(err) {
        setLoginLoading(false);
        if (err && err.code === 'auth/network-request-failed') {
            errEl.textContent = '⚠️ ইন্টারনেট সংযোগ নেই। প্রথমবার লগইনের জন্য ইন্টারনেট লাগবে।';
        } else {
            errEl.textContent = '❌ ইমেইল বা পাসওয়ার্ড ভুল';
        }
        errEl.style.display = 'block';
    });
}

// ---------- লগআউট ----------
function confirmLogout() {
    openCustomModal({
        mode: 'confirm',
        msg: 'আপনি কি লগআউট করতে চান?',
        okText: 'হ্যাঁ, লগআউট',
        callback: function() { doLogout(); }
    });
}

function doLogout() {
    if (typeof firebase === 'undefined') return;
    firebase.auth().signOut().catch(function() {
        alert('⚠️ লগআউট করা যায়নি। আবার চেষ্টা করুন।');
    });
}

// ইমেইলের @-এর আগের অংশ থেকে ইংরেজি নাম বানানো: mahbub.alam -> Mahbub Alam
function nameFromEmail(mail) {
    return String(mail || '').split('@')[0]
        .replace(/[._\-+]+/g, ' ')
        .replace(/\d+/g, '')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(function(w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); })
        .join(' ');
}

function showUserName(user) {
    const box = document.getElementById('user-name-badge');
    const txt = document.getElementById('user-name-text');
    const mailEl = document.getElementById('user-email-text');
    if (!box || !txt) return;
    let name = '';
    let mail = '';
    if (user) {
        mail = String(user.email || '');
        // ১. firebase-config.js-এর তালিকার নাম  ২. Firebase প্রোফাইলের নাম  ৩. ইমেইল থেকে বানানো নাম
        name = USER_FULL_NAMES[mail.toLowerCase()] || String(user.displayName || '').trim() || nameFromEmail(mail);
    }
    txt.textContent = name;
    if (mailEl) mailEl.textContent = mail;
    box.classList.toggle('empty', !name && !mail);
}

if (typeof firebase !== 'undefined') {
    firebase.initializeApp(firebaseConfig);

    firebase.auth().onAuthStateChanged(function(user) {
        const overlay = document.getElementById('login-overlay');
        applyRoleUI();
        if (user) {
            overlay.style.display = 'none';
            try { localStorage.setItem('farmLoggedIn', '1'); } catch (e) {}
            document.body.classList.remove('locked');
            showUserName(user);
            startCloudSync();
        } else {
            stopCloudSync();
            try { localStorage.removeItem('farmLoggedIn'); } catch (e) {}
            showUserName(null);
            // লগইন ফর্ম পরিষ্কার করা
            const lp = document.getElementById('login-pass');
            if (lp) { lp.value = ''; lp.type = 'password'; }
            const le = document.getElementById('login-error');
            if (le) le.style.display = 'none';
            const eye = document.getElementById('login-eye');
            if (eye) eye.textContent = '👁️';
            if (typeof setLoginLoading === 'function') setLoginLoading(false);
            document.body.classList.add('locked');
            overlay.style.display = 'flex';
        }
    });

    // প্রতিবার সেভ করলে ক্লাউডেও পাঠানো
    const baseSaveData = saveData;
    saveData = function() {
        baseSaveData();
        if (!isSyncingFromCloud) pushToCloud();
    };
} else {
    // Firebase লোড না হলে (ইন্টারনেট নেই) সাইট খুলবে না
    const lockErr = document.getElementById('login-error');
    lockErr.textContent = '⚠️ ইন্টারনেট সংযোগ নেই। ইন্টারনেট চালু করে পেজটা আবার খুলুন।';
    lockErr.style.display = 'block';
    document.getElementById('login-overlay').style.display = 'flex';
}
