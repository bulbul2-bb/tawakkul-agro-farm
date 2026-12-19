// ================= হিসাব / স্টক এন্ট্রি ফর্ম =================

function autoCalc() {
    const cat = document.getElementById('category').value;
    const qty = parseFloat(document.getElementById('quantity').value) || 0;
    const weight = parseFloat(document.getElementById('weight') ? document.getElementById('weight').value : 0) || 0;
    const rate = parseFloat(document.getElementById('rate').value) || 0;
    const amountInput = document.getElementById('amount');

    if (rate > 0) {
        amountInput.disabled = false;
        amountInput.readOnly = false;
        amountInput.style.backgroundColor = '#fff';
        if (cat === 'bird_sell') {
            if (weight > 0) {
                amountInput.value = Math.round(weight * rate);
            }
        } else if (qty > 0) {
            amountInput.value = Math.round(qty * rate);
        }
    } else {
        amountInput.value = '';
        amountInput.disabled = true;
        amountInput.style.backgroundColor = '#e9ecef';
    }
}

function updatePlaceholders() {
    const cat = document.getElementById('category').value;
    const qtyInput = document.getElementById('quantity');
    const amountInput = document.getElementById('amount');
    const rateInput = document.getElementById('rate');
    const qtyLabel = document.getElementById('qty-label');
    const customBox = document.getElementById('custom-cat-box');
    if (customBox) {
        customBox.style.display = (cat === 'custom_expense' || cat === 'custom_income' || cat === 'custom_stock') ? 'block' : 'none';
    }
    const weightBox = document.getElementById('weight-box');
    if (weightBox) {
        weightBox.style.display = (cat === 'bird_sell') ? 'block' : 'none';
        if (cat !== 'bird_sell' && document.getElementById('weight')) {
            document.getElementById('weight').value = '';
        }
    }

    const isFeed = (cat === 'feed_buy' || cat === 'feed_use');
    const feedTypeBox = document.getElementById('feed-type-box');
    const feedBagSizeBox = document.getElementById('feed-bag-size-box');
    const feedKgBox = document.getElementById('feed-kg-box');
    if (feedTypeBox) feedTypeBox.style.display = isFeed ? 'block' : 'none';
    if (feedBagSizeBox) feedBagSizeBox.style.display = isFeed ? 'block' : 'none';
    if (feedKgBox) {
        feedKgBox.style.display = (cat === 'feed_use') ? 'block' : 'none';
        if (cat !== 'feed_use' && document.getElementById('feed-kg')) {
            document.getElementById('feed-kg').value = '';
        }
    }

    if (cat === 'feed_use' || cat === 'bird_death' || cat === 'custom_stock') {
        amountInput.value = '';
        rateInput.value = '';
        amountInput.disabled = true;
        rateInput.disabled = true;
        amountInput.style.backgroundColor = '#e9ecef';
        rateInput.style.backgroundColor = '#e9ecef';
    } else {
        rateInput.disabled = false;
        rateInput.readOnly = false;
        rateInput.style.backgroundColor = '#fff';
        autoCalc();
    }

    if (cat === 'chick_buy' || cat === 'bird_sell' || cat === 'bird_death') {
        qtyLabel.textContent = 'মুরগির সংখ্যা';
        qtyInput.placeholder = '0';
    } else if (cat === 'feed_buy' || cat === 'feed_use') {
        qtyLabel.textContent = 'ফিডের পরিমাণ';
        qtyInput.placeholder = '0';
    } else {
        qtyLabel.textContent = 'পরিমাণ';
        qtyInput.placeholder = '0';
    }

    const unitBadge = document.getElementById('qty-unit-badge');
    if (unitBadge) {
        const info = categoryNames[cat];
        unitBadge.textContent = (info && info.unit && info.unit !== '-') ? info.unit : '';
    }
}

let editingId = null;
// এডিট মোড বাতিল করে ফর্ম আগের অবস্থায় ফেরানো
function cancelEditMode() {
    editingId = null;
    const vNoteC = document.getElementById('voucher-note');
    if (vNoteC) vNoteC.textContent = '';
    const vFileC = document.getElementById('voucher-file');
    if (vFileC) vFileC.value = '';
    const saveBtn = document.getElementById('save-btn');
    if (saveBtn) {
        saveBtn.textContent = 'Save';
        saveBtn.style.background = '#1e3799';
    }
    if (editingPartnerTxId !== null) {
        editingPartnerTxId = null;
        const pSaveBtn = document.querySelector('#partner-section .btn-primary');
        if (pSaveBtn) pSaveBtn.textContent = 'Save';
    }
}
function editEntry(id) {
    const current = farmData.currentBatch;
    const records = farmData.batches[current] || [];
    const item = records.find(function(r) { return r.id === id; });
    if (!item) return;

    document.getElementById('date').value = item.date;
    document.getElementById('category').value = item.category;
    document.getElementById('category').style.color = '#000000';

    document.getElementById('quantity').value = item.quantity;

    updatePlaceholders();
    if (document.getElementById('weight')) {
        document.getElementById('weight').value = item.weight || '';
    }
    if (document.getElementById('feed-type')) {
        document.getElementById('feed-type').value = item.feedType || '';
        document.getElementById('feed-type').style.color = item.feedType ? '#1e293b' : '#64748b';
    }
    if (document.getElementById('feed-bag-size')) {
        const sizeVal = item.category === 'feed_use' ? (item.useBagSize || '') : (item.bagSize || '');
        document.getElementById('feed-bag-size').value = sizeVal;
        document.getElementById('feed-bag-size').style.color = sizeVal ? '#1e293b' : '#64748b';
    }

    if (document.getElementById('feed-kg')) {
        document.getElementById('feed-kg').value = item.feedKg || '';
    }

    document.getElementById('rate').value = item.rate || 0;
    document.getElementById('amount').value = item.amount;
    document.getElementById('description').value = item.description;

    const vFile = document.getElementById('voucher-file');
    if (vFile) vFile.value = '';
    const vNote = document.getElementById('voucher-note');
    if (vNote) vNote.textContent = item.voucher ? '✅ আগের ভাউচার আছে। নতুন ছবি বাছলে সেটা বদলে যাবে।' : '';

    editingId = id;
    const saveBtn = document.getElementById('save-btn');
    saveBtn.textContent = 'আপডেট করুন';
    saveBtn.style.background = '#e67e22';

    document.querySelector('.form-section').scrollIntoView({ behavior: 'smooth' });
}

function addEntry() {
    const dateVal = document.getElementById('date').value;
    const catVal = document.getElementById('category').value;
    if (!catVal) {
        alert('অনুগ্রহ করে কাজের ধরন নির্বাচন করুন!');
        document.getElementById('category').focus();
        return;
    }
    const qtyVal = parseFloat(document.getElementById('quantity').value) || 0;
    const weightVal = (catVal === 'bird_sell' && document.getElementById('weight')) ? (parseFloat(document.getElementById('weight').value) || 0) : 0;
    const isFeedCat = (catVal === 'feed_buy' || catVal === 'feed_use');
    const feedTypeVal = (isFeedCat && document.getElementById('feed-type')) ? document.getElementById('feed-type').value : '';
    const feedKgVal = (isFeedCat && document.getElementById('feed-kg')) ? (parseFloat(document.getElementById('feed-kg').value) || 0) : 0;
    const bagSizeVal = (catVal === 'feed_buy' && document.getElementById('feed-bag-size')) ? (parseFloat(document.getElementById('feed-bag-size').value) || 50) : 50;
    const useBagSizeVal = (catVal === 'feed_use' && document.getElementById('feed-bag-size')) ? (parseFloat(document.getElementById('feed-bag-size').value) || 0) : 0;
    if (isFeedCat && !feedTypeVal) {
        alert('অনুগ্রহ করে ফিডের ধরন নির্বাচন করুন!');
        document.getElementById('feed-type').focus();
        return;
    }
    if (catVal === 'feed_buy' && !document.getElementById('feed-bag-size').value) {
        alert('অনুগ্রহ করে প্রতি বস্তার ওজন নির্বাচন করুন!');
        document.getElementById('feed-bag-size').focus();
        return;
    }

    const voucherInput = document.getElementById('voucher-file');
    const voucherFile = (voucherInput && voucherInput.files && voucherInput.files[0]) ? voucherInput.files[0] : null;

    const rateVal = parseFloat(document.getElementById('rate').value) || 0;
    const amtVal = parseFloat(document.getElementById('amount').value) || 0;
    let descVal = document.getElementById('description').value.trim();
    let customCatVal = '';

    if (catVal === 'custom_expense' || catVal === 'custom_income' || catVal === 'custom_stock') {
        customCatVal = document.getElementById('custom-category-name').value.trim();
        if (!customCatVal) {
            alert('অনুগ্রহ করে ক্যাটাগরির নামটি লিখুন!');
            return;
        }
    }

    const current = farmData.currentBatch;
    if (!Array.isArray(farmData.batches[current])) {
        farmData.batches[current] = [];
    }

    // ফান্ডে পর্যাপ্ত নগদ ক্যাশ না থাকলে ব্যয় (Expense) এন্ট্রি বন্ধ রাখা
    const entryInfo = categoryNames[catVal] || { type: 'expense' };
    if (entryInfo.type === 'expense') {
        ensurePartnerData();
        const curRecords = farmData.batches[current] || [];
        const curPartnerTx = farmData.partnerTx[current] || [];

        let fInc = 0, fExp = 0;
        curRecords.forEach(item => {
            if (editingId !== null && item.id === editingId) return;
            const inf = categoryNames[item.category] || { type: 'expense' };
            if (inf.type === 'income') fInc += Number(item.amount) || 0;
            if (inf.type === 'expense') fExp += Number(item.amount) || 0;
        });

        let pDep = 0, pWit = 0;
        curPartnerTx.forEach(tx => {
            if (tx.type === 'deposit') pDep += Number(tx.amount) || 0;
            else pWit += Number(tx.amount) || 0;
        });

        const availableCash = (pDep + fInc) - (fExp + pWit);
        if (amtVal > availableCash) {
            alert('⚠️ ফান্ডে পর্যাপ্ত টাকা জমা নেই! খরচ করার আগে পার্টনারদের ফান্ডে টাকা জমা দিন।\n\nবর্তমান হাতে নগদ ক্যাশ: ' + toBengaliNumber(Math.max(0, Math.round(availableCash)).toLocaleString()) + ' ৳');
            return;
        }
    }

    let savedId = null;
    if (editingId !== null) {
        savedId = editingId;
        const index = farmData.batches[current].findIndex(function(item) {
            return item.id === editingId;
        });
        if (index !== -1) {
            const hadVoucher = !!farmData.batches[current][index].voucher;
            farmData.batches[current][index] = {
                id: editingId,
                date: dateVal,
                category: catVal,
                quantity: qtyVal,
                weight: weightVal,
                feedType: feedTypeVal,
                feedKg: feedKgVal,
                bagSize: bagSizeVal,
                useBagSize: useBagSizeVal,
                rate: rateVal,
                amount: amtVal,
                description: descVal,
                customCategory: customCatVal,
                voucher: !!voucherFile || hadVoucher,
                updatedAt: Date.now()
            };
        }
        editingId = null;
        const saveBtn = document.getElementById('save-btn');
        saveBtn.textContent = 'Save';
        saveBtn.style.background = '#1e3799';
    } else {
        savedId = Date.now() + Math.floor(Math.random() * 10000);
        farmData.batches[current].push({
            id: savedId,
            date: dateVal,
            category: catVal,
            quantity: qtyVal,
            weight: weightVal,
            feedType: feedTypeVal,
            feedKg: feedKgVal,
            bagSize: bagSizeVal,
            useBagSize: useBagSizeVal,
            rate: rateVal,
            amount: amtVal,
            description: descVal,
            customCategory: customCatVal,
            voucher: !!voucherFile,
            updatedAt: Date.now()
        });
    }

    saveData();
    renderDashboardAndTable();

    // ভাউচারের ছবি আলাদা জায়গায় আপলোড (না গেলে এন্ট্রির 🧾 চিহ্ন তুলে নেওয়া হবে)
    if (voucherFile && typeof uploadVoucher === 'function') {
        uploadVoucher(savedId, voucherFile, function(msg) {
            const list = farmData.batches[current] || [];
            const rec = list.find(function(r) { return r.id === savedId; });
            if (rec) {
                rec.voucher = false;
                rec.updatedAt = Date.now();
                saveData();
                renderDashboardAndTable();
            }
            alert('⚠️ ভাউচারের ছবি সেভ হয়নি (' + msg + ')। এন্ট্রি সেভ আছে, ছবিটা পরে Edit করে আবার দিন।');
        });
    }
    if (voucherInput) voucherInput.value = '';
    const voucherNote = document.getElementById('voucher-note');
    if (voucherNote) voucherNote.textContent = '';

    document.getElementById('category').value = '';
    document.getElementById('category').style.color = '#94a3b8';
    document.getElementById('quantity').value = '';
    if (document.getElementById('weight')) document.getElementById('weight').value = '';
    if (document.getElementById('feed-kg')) document.getElementById('feed-kg').value = '';
    if (document.getElementById('feed-type')) {
        document.getElementById('feed-type').value = '';
        document.getElementById('feed-type').style.color = '#64748b';
    }
    if (document.getElementById('feed-bag-size')) {
        document.getElementById('feed-bag-size').value = '';
        document.getElementById('feed-bag-size').style.color = '#64748b';
    }

    document.getElementById('rate').value = '';
    document.getElementById('amount').value = '';
    document.getElementById('description').value = '';

    if (document.getElementById('custom-category-name')) {
        document.getElementById('custom-category-name').value = '';
    }
    updatePlaceholders();
}

function deleteEntry(id) {
    openCustomModal({
        mode: 'confirm',
        msg: 'এই এন্ট্রিটি মুছে ফেলতে চান?',
        callback: function() {
            markDeleted(id);
            const current = farmData.currentBatch;
            const gone = (farmData.batches[current] || []).find(function(item) { return item.id === id; });
            if (gone && gone.voucher && typeof removeVoucher === 'function') removeVoucher(id);
            farmData.batches[current] = farmData.batches[current].filter(function(item) {
                return item.id !== id;
            });
            saveData();
            renderDashboardAndTable();
        }
    });
}
