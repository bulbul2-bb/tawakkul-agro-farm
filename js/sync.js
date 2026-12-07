// ================= GOOGLE FIREBASE লাইভ সিঙ্ক (নিরাপদ মার্জ) =================

// মুছে ফেলা এন্ট্রির চিহ্ন রাখা (যাতে অন্য ফোন থেকে আবার ফিরে না আসে)
function markDeleted(id) {
    if (!farmData.deleted) farmData.deleted = {};
    farmData.deleted[String(id)] = Date.now();
}

// দুই দিকের এন্ট্রি মিলিয়ে একটা লিস্ট: যেটা নতুন আপডেট হয়েছে সেটা থাকবে, মুছে ফেলাগুলো বাদ যাবে
function mergeList(a, b, deleted) {
    const map = {};
    toArr(a).concat(toArr(b)).forEach(function(r) {
        if (!r || r.id == null) return;
        const k = String(r.id);
        if (deleted[k]) return;
        if (!map[k] || (Number(r.updatedAt) || 0) > (Number(map[k].updatedAt) || 0)) {
            map[k] = r;
        }
    });
    return Object.values(map).sort(function(x, y) {
        return (x.date || '').localeCompare(y.date || '') || (Number(x.id) - Number(y.id));
    });
}

// ক্লাউড আর ফোনের ডেটা মার্জ করা
function mergeFarmData(cloud, local, metaFrom) {
    cloud = cloud || {};
    local = local || {};
    const deleted = Object.assign({}, cloud.deleted || {}, local.deleted || {});
    const deletedBatches = Object.assign({}, cloud.deletedBatches || {}, local.deletedBatches || {});
    const preferLocal = metaFrom === 'local';

    // সব ব্যাচের তালিকা (খালি ব্যাচও যাতে সব ফোনে একই থাকে)
    const batchList = {};
    [cloud.batchList, local.batchList, cloud.batches, local.batches, cloud.batchMeta, local.batchMeta].forEach(function(obj) {
        Object.keys(obj || {}).forEach(function(k) { batchList[k] = 1; });
    });
    Object.keys(deletedBatches).forEach(function(k) { delete batchList[k]; });

    let keys = sortBatchKeys(Object.keys(batchList));
    if (!keys.length) {
        const fallback = 'b' + Date.now();
        batchList[fallback] = 1;
        keys = [fallback];
    }

    const metaMerged = preferLocal
        ? Object.assign({}, cloud.batchMeta || {}, local.batchMeta || {})
        : Object.assign({}, local.batchMeta || {}, cloud.batchMeta || {});

    const out = {
        deleted: deleted,
        deletedBatches: deletedBatches,
        batchList: batchList,
        batches: {},
        partnerTx: {},
        batchMeta: {},
        partnerNames: (preferLocal ? local.partnerNames : cloud.partnerNames) || local.partnerNames || cloud.partnerNames,
        currentBatch: null
    };

    keys.forEach(function(k) {
        out.batches[k] = mergeList((cloud.batches || {})[k], (local.batches || {})[k], deleted);
        out.partnerTx[k] = mergeList((cloud.partnerTx || {})[k], (local.partnerTx || {})[k], deleted);
        if (typeof metaMerged[k] === 'string') out.batchMeta[k] = metaMerged[k];
    });

    out.currentBatch = (local.currentBatch && batchList[local.currentBatch]) ? local.currentBatch : keys[0];
    if (!out.partnerNames) delete out.partnerNames;
    return out;
}

// ফোনে এমন কিছু আছে কি না যা এখনো ক্লাউডে যায়নি (যেমন অফলাইনে দেওয়া এন্ট্রি)
function needsPush(cloud, local) {
    cloud = cloud || {};
    const cDel = cloud.deleted || {};
    const cDelBatches = cloud.deletedBatches || {};
    const cBatchList = cloud.batchList || {};
    for (const k in (local.deleted || {})) {
        if (!cDel[k]) return true;
    }
    for (const k in (local.deletedBatches || {})) {
        if (!cDelBatches[k]) return true;
    }
    for (const k in (local.batches || {})) {
        if (!cBatchList[k] && !cDelBatches[k]) return true;
    }
    function check(cMap, lMap) {
        for (const b in (lMap || {})) {
            if (cDelBatches[b]) continue;
            const cIndex = {};
            toArr((cMap || {})[b]).forEach(function(r) { cIndex[String(r.id)] = r; });
            const lList = toArr(lMap[b]);
            for (let i = 0; i < lList.length; i++) {
                const r = lList[i];
                const c = cIndex[String(r.id)];
                if (cDel[String(r.id)]) continue;
                if (!c || (Number(r.updatedAt) || 0) > (Number(c.updatedAt) || 0)) return true;
            }
        }
        return false;
    }
    return check(cloud.batches, local.batches) || check(cloud.partnerTx, local.partnerTx);
}

let cloudRef = null;
let isSyncingFromCloud = false;
let cloudSyncStarted = false;

// পুরো ডেটা ওভাররাইট না করে, ক্লাউডের ডেটার সাথে মিলিয়ে সেভ
function pushToCloud() {
    if (!cloudRef) return;
    cloudRef.transaction(function(cloud) {
        return mergeFarmData(cloud, farmData, 'local');
    }, function(err) {
        if (err) {
            console.error('ক্লাউড সিঙ্ক ত্রুটি:', err);
            updateStorageStatus('⚠️ ক্লাউডে সেভ হয়নি — ইন্টারনেট বা লগইন চেক করুন (ফোনে সেভ আছে)', '#be123c');
        }
    }, false);
}

function startCloudSync() {
    if (cloudSyncStarted) return;
    cloudSyncStarted = true;
    cloudRef = firebase.database().ref('tawakkul_farm_live_data');

    cloudRef.on('value', function(snapshot) {
        const cloudData = snapshot.val();
        const merged = mergeFarmData(cloudData, farmData, cloudData ? 'cloud' : 'local');

        isSyncingFromCloud = true;
        farmData = merged;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(farmData));
        if (fileHandle) writeToConnectedFile();

        renderBatchSelector();
        updateBatchDisplay();
        renderDashboardAndTable();
        updateStorageStatus('☁️ অনলাইন সিঙ্ক চালু: ৩ পার্টনারের হিসাব লাইভ ও ফোনে সেভ আছে', '#15803d');
        isSyncingFromCloud = false;

        if (needsPush(cloudData, farmData)) pushToCloud();
    }, function(err) {
        console.error(err);
        cloudSyncStarted = false;
        updateStorageStatus('⚠️ ক্লাউডে অ্যাক্সেস নেই — সঠিক অ্যাকাউন্টে লগইন করুন', '#be123c');
    });
}

// লগআউটের পর ক্লাউডের লাইভ শোনা বন্ধ (যাতে ভুল ত্রুটি না আসে)
function stopCloudSync() {
    try { if (cloudRef) cloudRef.off(); } catch (e) {}
    cloudSyncStarted = false;
}
