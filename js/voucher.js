// ================= ভাউচারের ছবি (এন্ট্রির সাথে যুক্ত) =================
// ছবি এন্ট্রির ভেতরে না রেখে আলাদা জায়গায় রাখা হয়, যাতে হিসাবের লাইভ ডেটা ভারী না হয়।
const VOUCHER_PATH = 'tawakkul_farm_vouchers';

function firebaseReady() {
    return typeof firebase !== 'undefined' && firebase.apps && firebase.apps.length > 0;
}

// ছবি ছোট করে (সর্বোচ্চ maxSide পিক্সেল) JPEG ডেটা বানানো
function compressImage(file, maxSide, quality, onDone, onFail) {
    const reader = new FileReader();
    reader.onerror = function() { onFail(); };
    reader.onload = function() {
        const img = new Image();
        img.onerror = function() { onFail(); };
        img.onload = function() {
            const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
            const cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(img.width * scale));
            cv.height = Math.max(1, Math.round(img.height * scale));
            cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            onDone(cv.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
    };
    reader.readAsDataURL(file);
}

function showBigImage(src) {
    document.getElementById('img-view-big').src = src;
    document.getElementById('img-view-overlay').style.display = 'flex';
}

function uploadVoucher(entryId, file, onFail) {
    if (!firebaseReady()) { onFail('ইন্টারনেট নেই'); return; }
    compressImage(file, 1000, 0.72, function(dataUrl) {
        firebase.database().ref(VOUCHER_PATH + '/' + entryId).set({
            img: dataUrl,
            batch: farmData.currentBatch,
            at: Date.now(),
            by: (typeof currentUserEmail === 'function') ? currentUserEmail() : ''
        }).catch(function(err) {
            console.error('ভাউচার সেভ ত্রুটি:', err);
            onFail(err && err.code === 'PERMISSION_DENIED' ? 'Firebase Rules-এ অনুমতি নেই' : 'ইন্টারনেট চেক করুন');
        });
    }, function() { onFail('ছবি পড়া যায়নি'); });
}

function removeVoucher(entryId) {
    if (!firebaseReady()) return;
    firebase.database().ref(VOUCHER_PATH + '/' + entryId).remove().catch(function() {});
}

function viewVoucher(entryId) {
    if (!firebaseReady()) { alert('⚠️ ভাউচার দেখতে ইন্টারনেট লাগবে।'); return; }
    firebase.database().ref(VOUCHER_PATH + '/' + entryId).once('value').then(function(snap) {
        const v = snap.val();
        if (v && v.img) {
            showBigImage(v.img);
        } else {
            alert('এই এন্ট্রির ভাউচারের ছবি পাওয়া যায়নি।');
        }
    }).catch(function() {
        alert('⚠️ ভাউচার লোড করা যায়নি। ইন্টারনেট ও Firebase Rules চেক করুন।');
    });
}
