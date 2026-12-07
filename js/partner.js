// ================= ৩ পার্টনারের মূলধন ও লাভ-ক্ষতি হিসাব সিস্টেম =================

function ensurePartnerData() {
    if (!farmData.partnerNames) {
        farmData.partnerNames = { p1: 'পার্টনার-১', p2: 'পার্টনার-২', p3: 'পার্টনার-৩' };
    }
    if (!farmData.partnerTx) {
        farmData.partnerTx = {};
    }
    const current = farmData.currentBatch;
    if (!Array.isArray(farmData.partnerTx[current])) {
        farmData.partnerTx[current] = [];
    }
}

function editPartnerNames() {
    ensurePartnerData();
    const keys = ['p1', 'p2', 'p3'];
    const labels = ['১ম', '২য়', '৩য়'];
    const steps = [];
    keys.forEach(function(k, i) {
        steps.push({ key: k, msg: labels[i] + ' পার্টনারের পুরো নাম লিখুন:' });
        steps.push({ key: k + '_short', msg: labels[i] + ' পার্টনারের ছোট নাম লিখুন (শুধু প্রিন্টে দেখাবে, যেমন: Bulbul):' });
    });
    const newNames = {};

    function ask(i) {
        if (i >= steps.length) {
            Object.keys(newNames).forEach(function(k) {
                // পুরো নাম ফাঁকা রাখলে আগেরটাই থাকবে, ছোট নাম ফাঁকা রাখা যাবে
                if (newNames[k] || k.endsWith('_short')) farmData.partnerNames[k] = newNames[k];
            });
            saveData();
            renderPartnerSection();
            return;
        }
        const s = steps[i];
        openCustomModal({
            mode: 'prompt',
            msg: s.msg,
            defaultValue: farmData.partnerNames[s.key] || '',
            callback: function(val) {
                newNames[s.key] = (val || '').trim();
                ask(i + 1);
            }
        });
    }
    ask(0);
}

let editingPartnerTxId = null;
// নির্দিষ্ট ব্যাচে হাতে নগদ কত আছে (skipTxId থাকলে ওই লেনদেন বাদ দিয়ে)
function calcCashInHand(batchKey, skipTxId) {
    ensurePartnerData();
    const records = farmData.batches[batchKey] || [];
    const txs = (farmData.partnerTx && farmData.partnerTx[batchKey]) || [];
    let inc = 0, exp = 0, dep = 0, wit = 0;

    records.forEach(function(item) {
        const info = categoryNames[item.category] || { type: 'expense' };
        if (info.type === 'income') inc += Number(item.amount) || 0;
        if (info.type === 'expense') exp += Number(item.amount) || 0;
    });
    txs.forEach(function(tx) {
        if (skipTxId != null && tx.id === skipTxId) return;
        if (tx.type === 'deposit') dep += Number(tx.amount) || 0;
        else wit += Number(tx.amount) || 0;
    });
    return (dep + inc) - (exp + wit);
}
function addPartnerTx() {
    ensurePartnerData();
    const dateVal = document.getElementById('p-date').value || document.getElementById('date').value;
    const memberEl = document.getElementById('p-member');
    const typeEl = document.getElementById('p-type');
    const memberVal = memberEl.value;
    const typeVal = typeEl.value;
    const amtVal = parseFloat(document.getElementById('p-amount').value) || 0;
    const noteVal = document.getElementById('p-note').value.trim();

    if (!memberVal) {
        alert('অনুগ্রহ করে পার্টনার নির্বাচন করুন!');
        memberEl.focus();
        return;
    }
    if (!typeVal) {
        alert('অনুগ্রহ করে লেনদেনের ধরন নির্বাচন করুন!');
        typeEl.focus();
        return;
    }
    if (amtVal <= 0) {
        alert('অনুগ্রহ করে সঠিক টাকার পরিমাণ লিখুন!');
        document.getElementById('p-amount').focus();
        return;
    }
    const current = farmData.currentBatch;

    // ক্যাশের চেয়ে বেশি টাকা দেওয়া আটকানো
    const cashBefore = calcCashInHand(current, editingPartnerTxId);
    if (typeVal === 'withdraw' && amtVal > cashBefore) {
        alert('⚠️ হাতে পর্যাপ্ত নগদ ক্যাশ নেই!\n\nবর্তমান হাতে নগদ ক্যাশ: ' + toBengaliNumber(Math.max(0, Math.round(cashBefore)).toLocaleString()) + ' ৳');
        return;
    }
    // জমার এন্ট্রি এডিট করে কমিয়ে ক্যাশ মাইনাসে নেওয়া আটকানো
    if (typeVal === 'deposit' && editingPartnerTxId !== null && (cashBefore + amtVal) < 0) {
        alert('⚠️ এই জমা কমালে হাতে নগদ ক্যাশ মাইনাসে চলে যাবে!');
        return;
    }
    if (editingPartnerTxId !== null) {
        const idx = farmData.partnerTx[current].findIndex(t => t.id === editingPartnerTxId);
        if (idx !== -1) {
            farmData.partnerTx[current][idx] = {
                id: editingPartnerTxId,
                date: dateVal,
                member: memberVal,
                type: typeVal,
                amount: amtVal,
                note: noteVal,
                updatedAt: Date.now()
            };
        }
        editingPartnerTxId = null;
        const pSaveBtn = document.querySelector('#partner-section .btn-primary');
        if (pSaveBtn) pSaveBtn.textContent = 'Save';
    } else {
        farmData.partnerTx[current].push({
            id: Date.now() + Math.floor(Math.random() * 10000),
            date: dateVal,
            member: memberVal,
            type: typeVal,
            amount: amtVal,
            note: noteVal,
            updatedAt: Date.now()
        });
    }

    memberEl.value = '';
    memberEl.style.color = '#94a3b8';
    typeEl.value = '';
    typeEl.style.color = '#94a3b8';
    document.getElementById('p-amount').value = '';
    document.getElementById('p-note').value = '';

    saveData();
    renderPartnerSection();
}

function editPartnerTx(id) {
    ensurePartnerData();
    const current = farmData.currentBatch;
    const tx = farmData.partnerTx[current].find(t => t.id === id);
    if (!tx) return;

    editingPartnerTxId = id;
    if (typeof syncPartnerDateDisplay === 'function') {
        syncPartnerDateDisplay(tx.date);
    } else {
        document.getElementById('p-date').value = tx.date;
    }

    const memberEl = document.getElementById('p-member');
    const typeEl = document.getElementById('p-type');
    memberEl.value = tx.member;
    memberEl.style.color = '#000000';
    typeEl.value = tx.type;
    typeEl.style.color = '#000000';

    document.getElementById('p-amount').value = tx.amount;
    document.getElementById('p-note').value = tx.note || '';

    const pSaveBtn = document.querySelector('#partner-section .btn-primary');
    if (pSaveBtn) pSaveBtn.textContent = 'আপডেট করুন';

    document.getElementById('partner-section').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function deletePartnerTx(id) {
    openCustomModal({
        mode: 'confirm',
        msg: 'পার্টনারের এই লেনদেনটি মুছে ফেলতে চান?',
        callback: function() {
           ensurePartnerData();
            const cur = farmData.currentBatch;
            const target = farmData.partnerTx[cur].find(t => t.id === id);
            if (target && target.type === 'deposit' && calcCashInHand(cur, id) < 0) {
                alert('⚠️ এই জমার এন্ট্রি মুছলে হাতে নগদ ক্যাশ মাইনাসে চলে যাবে, তাই মোছা যাবে না।');
                return;
            }
            markDeleted(id);
            ensurePartnerData();
            const current = farmData.currentBatch;
            farmData.partnerTx[current] = farmData.partnerTx[current].filter(t => t.id !== id);
            saveData();
            renderPartnerSection();
        }
    });
}

function partnerShortName(key) {
    const n = farmData.partnerNames || {};
    return n[key + '_short'] || n[key] || key;
}

function renderPartnerSection() {
    ensurePartnerData();
    const current = farmData.currentBatch;
    const names = farmData.partnerNames;
    const txList = farmData.partnerTx[current] || [];

    const sel = document.getElementById('p-member');
    if (sel && sel.options.length >= 4) {
        sel.options[1].text = 'i. ' + names.p1;
        sel.options[2].text = 'ii. ' + names.p2;
        sel.options[3].text = 'iii. ' + names.p3;
    }

    const records = farmData.batches[current] || [];
    let farmIncome = 0, farmExpense = 0;
    records.forEach(item => {
        const info = categoryNames[item.category] || { type: 'expense' };
        if (info.type === 'income') farmIncome += Number(item.amount) || 0;
        if (info.type === 'expense') farmExpense += Number(item.amount) || 0;
    });
    const netProfit = farmIncome - farmExpense;
    const equalShare = netProfit / 3;

    const stats = {
        p1: { deposit: 0, withdraw: 0 },
        p2: { deposit: 0, withdraw: 0 },
        p3: { deposit: 0, withdraw: 0 }
    };

    let totalDepositAll = 0;
    let totalWithdrawAll = 0;

    txList.forEach(tx => {
        if (stats[tx.member]) {
            if (tx.type === 'deposit') {
                stats[tx.member].deposit += Number(tx.amount) || 0;
                totalDepositAll += Number(tx.amount) || 0;
            } else {
                stats[tx.member].withdraw += Number(tx.amount) || 0;
                totalWithdrawAll += Number(tx.amount) || 0;
            }
        }
    });

    const cashInHand = (totalDepositAll + farmIncome) - (farmExpense + totalWithdrawAll);
    const totalDepBadge = document.getElementById('total-deposit-badge');
    if (totalDepBadge) {
        totalDepBadge.textContent = 'মোট জমা হয়েছে: ' + toBengaliNumber(Math.round(totalDepositAll).toLocaleString()) + ' ৳';
    }

    const cashBadge = document.getElementById('cash-in-hand-badge');
    if (cashBadge) {
        cashBadge.textContent = 'হাতে নগদ ক্যাশ: ' + toBengaliNumber(Math.round(cashInHand).toLocaleString()) + ' ৳';
        if (cashInHand >= 0) {
            cashBadge.style.background = '#f8fafc';
            cashBadge.style.color = '#0f172a';
            cashBadge.style.borderColor = '#94a3b8';
        } else {
            cashBadge.style.background = '#fff1f2';
            cashBadge.style.color = '#be123c';
            cashBadge.style.borderColor = '#fda4af';
        }
    }

    const tbody = document.getElementById('partner-summary-body');
    if (tbody) {
        tbody.innerHTML = '';
        const equalExpense = farmExpense / 3;

        ['p1', 'p2', 'p3'].forEach(key => {
            const dep = stats[key].deposit;
            const dueDeposit = Math.round(equalExpense - dep);
            const wit = stats[key].withdraw;
            const finalDue = Math.round(dep + equalShare - wit);

            let dueDepositLabel = '';
            if (dueDeposit > 0) {
                dueDepositLabel = '<span style="color:#be123c; font-weight:bold;">বাকি: ' + toBengaliNumber(dueDeposit.toLocaleString()) + ' ৳</span>';
            } else if (dueDeposit < 0) {
                dueDepositLabel = '<span style="color:#15803d; font-weight:bold;">সমান (বেশি: ' + toBengaliNumber(Math.abs(dueDeposit).toLocaleString()) + ' ৳)</span>';
            } else {
                dueDepositLabel = '<span style="color:#15803d; font-weight:bold;">সমান (০ ৳)</span>';
            }

            const shareText = (equalShare >= 0 ? '+' : '') + toBengaliNumber(Math.round(equalShare).toLocaleString()) + ' ৳';
            const dueLabel = finalDue >= 0
                ? '<span style="color:#15803d; font-weight:bold;">পাবে: ' + toBengaliNumber(finalDue.toLocaleString()) + ' ৳</span>'
                : '<span style="color:#be123c; font-weight:bold;">ফেরত দেবে: ' + toBengaliNumber(Math.abs(finalDue).toLocaleString()) + ' ৳</span>';

            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td data-short="${escapeHtml(names[key + '_short'] || '')}" style="border:1px solid #94a3b8; padding:7px 8px; text-align:left; white-space:nowrap; font-weight:bold;">${escapeHtml(partnerShortName(key))}</td>
                <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:left; white-space:nowrap; font-weight:600;">${toBengaliNumber(Math.round(equalExpense).toLocaleString())} ৳</td>
                <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:left; white-space:nowrap;">${toBengaliNumber(dep.toLocaleString())} ৳</td>
                <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:left; white-space:nowrap;">${dueDepositLabel}</td>
                <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:left; white-space:nowrap; color:${equalShare >= 0 ? '#15803d' : '#be123c'}; font-weight:bold;">${shareText}</td>
                <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:left; white-space:nowrap;">${toBengaliNumber(wit.toLocaleString())} ৳</td>
                <td style="border:1px solid #94a3b8; padding:7px 8px; text-align:left; white-space:nowrap;">${dueLabel}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    const txBody = document.getElementById('partner-tx-list');
    if (txBody) {
        txBody.innerHTML = '';
        if (txList.length === 0) {
            txBody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:12px; color:#64748b;">এখনো কোনো লেনদেন যুক্ত করা হয়নি</td></tr>`;
        } else {
            const orderedTx = txList.slice().sort(function(a, b) {
                const order = { p1: 1, p2: 2, p3: 3 };
                return (order[a.member] || 9) - (order[b.member] || 9) ||
                       (a.date || '').localeCompare(b.date || '') ||
                       (Number(a.id) - Number(b.id));
            });
            orderedTx.forEach((tx, index) => {
                const tr = document.createElement('tr');
                const typeBadge = tx.type === 'deposit'
                    ? '<span class="badge-in">ফান্ডে জমা (+)</span>'
                    : '<span class="badge-out">প্রদান করা হলো (-)</span>';

                tr.innerHTML = `
                    <td style="text-align:center;">${toBengaliNumber(index + 1)}</td>
                    <td style="white-space:nowrap;">${formatShortDate(tx.date)}</td>
                   <td style="font-weight:bold;">${escapeHtml(partnerShortName(tx.member))}</td>
                    <td>${typeBadge}</td>
                    <td style="text-align:right; font-weight:bold; white-space:nowrap;">${toBengaliNumber(Number(tx.amount).toLocaleString())} ৳</td>
                   <td>${escapeHtml(tx.note || '-')}</td>
                    <td style="text-align:center; white-space:nowrap;">
                        <button type="button" class="btn btn-edit" onclick="editPartnerTx(${tx.id})">Edit</button>
                        <button type="button" class="btn btn-delete" onclick="deletePartnerTx(${tx.id})">Delete</button>
                    </td>
                `;
                txBody.appendChild(tr);
            });
        }
    }
}

// ড্যাশবোর্ড আঁকার সময় পার্টনার সেকশনও আঁকা হবে
// (এই ফাইল অবশ্যই dashboard.js-এর পরে লোড হতে হবে)
const originalRenderDashboard = renderDashboardAndTable;
renderDashboardAndTable = function() {
    originalRenderDashboard();
    renderPartnerSection();
    const batchTitleEl = document.getElementById('print-batch-name');
    if (batchTitleEl && farmData && farmData.currentBatch) {
        batchTitleEl.textContent = farmData.currentBatch;
    }
};
if (document.getElementById('print-batch-name') && farmData && farmData.currentBatch) {
    document.getElementById('print-batch-name').textContent = farmData.currentBatch;
}
