// ================= ব্যাচ মোছা ও আর্কাইভ (শুধু মেইন পার্টনার) =================
let archiveCache = {};

function openBatchDeleteModal() {
    if (!isMainPartner()) {
        alert('শুধু মেইন পার্টনার ব্যাচ মুছতে পারবেন।');
        return;
    }
    ensurePartnerData();
    const key = farmData.currentBatch;
    const records = farmData.batches[key] || [];
    const ptx = farmData.partnerTx[key] || [];
    const cName = getBatchCustomName(key);

    document.getElementById('bd-title').textContent = '"' + getBatchFullLabel(key) + '" থেকে কী মুছতে চান?';
    document.getElementById('bd-records-count').textContent = toBengaliNumber(records.length);
    document.getElementById('bd-partner-count').textContent = toBengaliNumber(ptx.length);
    document.getElementById('bd-name-text').textContent = cName || 'নাম নেই';

    ['bd-records', 'bd-partner', 'bd-name', 'bd-full'].forEach(function(id) {
        const el = document.getElementById(id);
        el.checked = false;
        el.disabled = false;
    });
    document.getElementById('batch-delete-overlay').style.display = 'flex';
}

function closeBatchDeleteModal() {
    document.getElementById('batch-delete-overlay').style.display = 'none';
}

function onFullDeleteToggle() {
    const full = document.getElementById('bd-full').checked;
    ['bd-records', 'bd-partner', 'bd-name'].forEach(function(id) {
        const el = document.getElementById(id);
        el.checked = full;
        el.disabled = full;
    });
}

function currentUserEmail() {
    try {
        const u = firebase.auth().currentUser;
        return (u && u.email) ? u.email : '';
    } catch (e) {
        return '';
    }
}

function downloadArchiveFile(item) {
    try {
        const d = new Date(item.deletedAt || Date.now());
        const stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
        const batchNo = toEnglishNumber(item.batchTitle || '').replace(/\D/g, '') || 'x';
        const fileName = 'Tawakkul_Deleted_Batch-' + batchNo + '_' + stamp + '.json';
        const blob = new Blob([JSON.stringify(item, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (e) {
        console.error('আর্কাইভ ফাইল ডাউনলোড ত্রুটি:', e);
    }
}

function saveArchiveToCloud(item) {
    if (typeof firebase === 'undefined' || !firebase.apps.length || !isMainPartner()) return;
    firebase.database().ref(ARCHIVE_PATH).push(item).catch(function(err) {
        console.error('আর্কাইভ সেভ ত্রুটি:', err);
        alert('⚠️ মুছে ফেলা অংশ অনলাইন আর্কাইভে সেভ হয়নি। তবে ফোনে ডাউনলোড হওয়া ফাইলে কপি আছে।');
    });
}

function confirmBatchDelete() {
    const full = document.getElementById('bd-full').checked;
    const delRecords = full || document.getElementById('bd-records').checked;
    const delPartner = full || document.getElementById('bd-partner').checked;
    const delName = full || document.getElementById('bd-name').checked;

    if (!delRecords && !delPartner && !delName) {
        alert('কী মুছবেন, অন্তত একটা বেছে নিন।');
        return;
    }
    if (full && Object.keys(farmData.batches).length <= 1) {
        alert('শুধু একটাই ব্যাচ আছে, তাই পুরো ব্যাচ মোছা যাবে না। চাইলে হিসাব ও লেনদেন খালি করতে পারেন।');
        return;
    }

    const key = farmData.currentBatch;
    const label = getBatchFullLabel(key);
    let confirmMsg = '"' + label + '" থেকে বেছে নেওয়া অংশ মুছে ফেলতে চান? সবার ফোন থেকে মুছে যাবে।';
    if (full) {
        confirmMsg = '"' + label + '" পুরোপুরি মুছে ফেলতে চান? সবার ফোন থেকে মুছে যাবে, আর পরের ব্যাচগুলোর নম্বর এক ঘর এগিয়ে আসবে।';
    }

    openCustomModal({
        mode: 'confirm',
        msg: confirmMsg,
        callback: function() {
            ensurePartnerData();
            const keysBefore = getSortedBatchKeys();
            const idx = keysBefore.indexOf(key);
            const records = farmData.batches[key] || [];
            const ptx = (farmData.partnerTx && farmData.partnerTx[key]) || [];
            const cName = getBatchCustomName(key);

            // ১. মুছে ফেলার আগে কপি তৈরি
            const archiveItem = JSON.parse(JSON.stringify({
                batchKey: key,
                batchTitle: formatBatchTitle(key),
                batchName: cName || '',
                deletedAt: Date.now(),
                deletedBy: currentUserEmail(),
                parts: { records: delRecords, partnerTx: delPartner, name: delName, full: full },
                records: delRecords ? records : [],
                partnerTx: delPartner ? ptx : [],
                partnerNames: farmData.partnerNames || {}
            }));
            downloadArchiveFile(archiveItem);
            saveArchiveToCloud(archiveItem);

            // ২. বেছে নেওয়া অংশ মোছা
            if (delRecords) {
                records.forEach(function(r) { markDeleted(r.id); });
                farmData.batches[key] = [];
            }
            if (delPartner) {
                ptx.forEach(function(t) { markDeleted(t.id); });
                farmData.partnerTx[key] = [];
            }
            if (delName) {
                if (!farmData.batchMeta) farmData.batchMeta = {};
                farmData.batchMeta[key] = '';
            }
            if (full) {
                if (!farmData.deletedBatches) farmData.deletedBatches = {};
                farmData.deletedBatches[key] = Date.now();
                delete farmData.batches[key];
                if (farmData.partnerTx) delete farmData.partnerTx[key];
                if (farmData.batchMeta) delete farmData.batchMeta[key];
                if (farmData.batchList) delete farmData.batchList[key];

                const keysAfter = getSortedBatchKeys();
                farmData.currentBatch = keysAfter[Math.max(0, idx - 1)] || keysAfter[0];
            }

            closeBatchDeleteModal();
            saveData();
            renderBatchSelector();
            updateBatchDisplay();
            renderDashboardAndTable();

            if (full) {
                alert('✅ "' + label + '" পুরোপুরি মুছে ফেলা হয়েছে। পরের ব্যাচগুলোর নম্বর এক ঘর এগিয়েছে। কপি আর্কাইভে ও ফোনে সেভ হয়েছে।');
            } else {
                alert('✅ বেছে নেওয়া অংশ মুছে ফেলা হয়েছে। কপি আর্কাইভে ও ফোনে সেভ হয়েছে।');
            }
        }
    });
}

function archivePartsText(p) {
    p = p || {};
    if (p.full) return 'পুরো ব্যাচ (নম্বরসহ)';
    const a = [];
    if (p.records) a.push('খামারের হিসাব');
    if (p.partnerTx) a.push('পার্টনার লেনদেন');
    if (p.name) a.push('ব্যাচের নাম');
    return a.join(', ') || '-';
}

function formatDateTime(ts) {
    const d = new Date(ts || 0);
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    let time = '';
    try {
        time = d.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
    } catch (e) {}
    return formatShortDate(iso) + (time ? ', ' + time : '');
}

function openArchive() {
    if (!isMainPartner()) {
        alert('আর্কাইভ শুধু মেইন পার্টনার দেখতে পারবেন।');
        return;
    }
    const listEl = document.getElementById('archive-list');
    listEl.innerHTML = '<p style="text-align:center; color:#64748b;">লোড হচ্ছে...</p>';
    document.getElementById('archive-overlay').style.display = 'flex';

    firebase.database().ref(ARCHIVE_PATH).once('value').then(function(snap) {
        const val = snap.val() || {};
        archiveCache = val;
        const ids = Object.keys(val).sort(function(a, b) {
            return (val[b].deletedAt || 0) - (val[a].deletedAt || 0);
        });
        if (!ids.length) {
            listEl.innerHTML = '<p style="text-align:center; color:#64748b;">আর্কাইভ খালি — এখনো কিছু মোছা হয়নি।</p>';
            return;
        }
        listEl.innerHTML = ids.map(function(id) {
            const it = val[id];
            const nRec = toArr(it.records).length;
            const nTx = toArr(it.partnerTx).length;
            const title = escapeHtml(it.batchTitle || '') + (it.batchName ? ' (' + escapeHtml(it.batchName) + ')' : '');
            const restored = it.restoredAt
                ? '<div style="color:#15803d; font-weight:bold;">♻️ ফিরিয়ে আনা হয়েছে: ' + formatDateTime(it.restoredAt) + '</div>'
                : '';
            return '<div class="arch-item">' +
                '<strong>' + title + '</strong>' +
                '<div>🕒 মোছা হয়েছে: ' + formatDateTime(it.deletedAt) + '</div>' +
                '<div>🗑️ যা মোছা হয়েছে: ' + archivePartsText(it.parts) + '</div>' +
                '<div>📋 হিসাব: ' + toBengaliNumber(nRec) + 'টি, পার্টনার লেনদেন: ' + toBengaliNumber(nTx) + 'টি</div>' +
                restored +
                '<div class="arch-actions">' +
                    '<button type="button" onclick="downloadArchiveById(\'' + id + '\')">⬇️ ডাউনলোড</button>' +
                    '<button type="button" onclick="restoreArchive(\'' + id + '\')">♻️ ফিরিয়ে আনুন</button>' +
                    '<button type="button" onclick="deleteArchiveItem(\'' + id + '\')" style="color:#be123c;">✖ আর্কাইভ থেকে মুছুন</button>' +
                '</div>' +
            '</div>';
        }).join('');
    }).catch(function(err) {
        console.error(err);
        listEl.innerHTML = '<p style="text-align:center; color:#be123c;">⚠️ আর্কাইভ লোড করা যায়নি। ইন্টারনেট ও Firebase Rules চেক করুন।</p>';
    });
}

function closeArchive() {
    document.getElementById('archive-overlay').style.display = 'none';
}

function downloadArchiveById(id) {
    if (archiveCache[id]) downloadArchiveFile(archiveCache[id]);
}

let restoreIdCounter = 0;

// আর্কাইভ বা ফোনের ফাইল থেকে মুছে ফেলা অংশ ফিরিয়ে আনা (নতুন আইডি দিয়ে)
function applyArchiveRestore(item) {
    ensurePartnerData();
    let target = item.batchKey;
    const keyAlive = target && farmData.batches[target] !== undefined && !(farmData.deletedBatches && farmData.deletedBatches[target]);
    if ((item.parts && item.parts.full) || !keyAlive) {
        target = createBatchKey();
        farmData.batches[target] = [];
    }
    if (!Array.isArray(farmData.batches[target])) farmData.batches[target] = [];
    if (!Array.isArray(farmData.partnerTx[target])) farmData.partnerTx[target] = [];

    const now = Date.now();
    const newId = function() {
        restoreIdCounter++;
        return now + Math.floor(Math.random() * 10000) + restoreIdCounter * 10007;
    };
    toArr(item.records).forEach(function(r) {
        farmData.batches[target].push(Object.assign({}, r, { id: newId(), updatedAt: now }));
    });
    toArr(item.partnerTx).forEach(function(t) {
        farmData.partnerTx[target].push(Object.assign({}, t, { id: newId(), updatedAt: now }));
    });
    if (item.batchName && !getBatchCustomName(target)) {
        if (!farmData.batchMeta) farmData.batchMeta = {};
        farmData.batchMeta[target] = item.batchName;
    }
    return target;
}

function restoreArchive(id) {
    const item = archiveCache[id];
    if (!item) return;
    const nRec = toArr(item.records).length;
    const nTx = toArr(item.partnerTx).length;
    if (item.restoredAt) {
        alert('⚠️ এটা আগেই ফিরিয়ে আনা হয়েছে (' + formatDateTime(item.restoredAt) + ')। আবার আনলে হিসাব দুইবার যোগ হবে।');
        return;
    }
    openCustomModal({
        mode: 'confirm',
        okText: 'হ্যাঁ, ফিরিয়ে আনুন',
        msg: '"' + (item.batchTitle || '') + (item.batchName ? ' (' + item.batchName + ')' : '') + '"-এর মুছে ফেলা অংশ (হিসাব ' + toBengaliNumber(nRec) + 'টি, লেনদেন ' + toBengaliNumber(nTx) + 'টি) ফিরিয়ে আনতে চান?',
        callback: function() {
            const target = applyArchiveRestore(item);
            const now = Date.now();
            farmData.currentBatch = target;
            firebase.database().ref(ARCHIVE_PATH + '/' + id + '/restoredAt').set(now).catch(function() {});

            closeArchive();
            saveData();
            renderBatchSelector();
            updateBatchDisplay();
            renderDashboardAndTable();
            alert('✅ ফিরিয়ে আনা হয়েছে: ' + getBatchFullLabel(target));
        }
    });
}

function deleteArchiveItem(id) {
    openCustomModal({
        mode: 'confirm',
        msg: 'আর্কাইভ থেকে এই কপিটা স্থায়ীভাবে মুছে ফেলতে চান? এরপর আর ফিরিয়ে আনা যাবে না।',
        callback: function() {
            firebase.database().ref(ARCHIVE_PATH + '/' + id).remove().then(function() {
                openArchive();
            }).catch(function() {
                alert('⚠️ মুছতে পারা যায়নি। ইন্টারনেট চেক করুন।');
            });
        }
    });
}
