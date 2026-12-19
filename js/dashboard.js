// ================= ড্যাশবোর্ড কার্ড ও হিসাবের তালিকা =================

function renderDashboardAndTable() {
    const tbody = document.getElementById('transaction-list');
    if (tbody) tbody.innerHTML = '';

    let totalIncome = 0, totalExpense = 0;
    let totalBirdsBought = 0, totalBirdsSold = 0, totalBirdsDead = 0;
    let feedStock = { pre_starter: {}, starter: {}, grower: {} };   // ধরন → { বস্তার ওজন: কেজি }
    let feedBagWeight = { pre_starter: 50, starter: 50, grower: 50 };
    const feedTypeLabels = { pre_starter: 'প্রি-স্টার্টার', starter: 'স্টার্টার', grower: 'গ্রোয়ার' };

    const current = farmData.currentBatch;
    const records = farmData.batches[current] || [];

    for (let i = 0; i < records.length; i++) {
        const item = records[i];
        const info = categoryNames[item.category] || { text: 'অন্যান্য', type: 'expense', unit: '-' };

        if (info.type === 'income') totalIncome += Number(item.amount) || 0;
        if (info.type === 'expense') totalExpense += Number(item.amount) || 0;

        if (item.category === 'chick_buy') totalBirdsBought += Number(item.quantity) || 0;
        if (item.category === 'bird_sell') totalBirdsSold += Number(item.quantity) || 0;
        if (item.category === 'bird_death') totalBirdsDead += Number(item.quantity) || 0;

        if (item.category === 'feed_buy') {
            const bags = Number(item.quantity) || 0;
            const bSize = Number(item.bagSize) || 50;
            const fType = item.feedType || 'pre_starter';
            if (!feedStock[fType]) feedStock[fType] = {};
            feedBagWeight[fType] = bSize;
            feedStock[fType][bSize] = (feedStock[fType][bSize] || 0) + (bags * bSize);
        }
        if (item.category === 'feed_use') {
            const bags = Number(item.quantity) || 0;
            const kgs = Number(item.feedKg) || 0;
            const fType = item.feedType || 'pre_starter';
            if (!feedStock[fType]) feedStock[fType] = {};
            // কোন বস্তা খোলা হয়েছে বলা থাকলে সেটা, না থাকলে শেষবার কেনা বস্তার ওজন
            const bSize = Number(item.useBagSize) || feedBagWeight[fType] || 50;
            feedStock[fType][bSize] = (feedStock[fType][bSize] || 0) - ((bags * bSize) + kgs);
        }

        if (tbody) {
            const tr = document.createElement('tr');
            const badgeClass = info.type === 'income' ? 'badge-in' : (info.type === 'expense' ? 'badge-out' : 'badge-stock');
            let displayCatName = item.customCategory ? item.customCategory : info.text;
            if ((item.category === 'feed_buy' || item.category === 'feed_use') && item.feedType) {
                displayCatName += ' (' + (feedTypeLabels[item.feedType] || '') + ')';
            }

            let qtyText = item.quantity > 0 ? toBengaliNumber(item.quantity) + ' ' + (item.qtyUnit || info.unit) : '-';
            if (item.category === 'bird_sell' && item.weight > 0) {
                qtyText += ' (' + toBengaliNumber(item.weight) + ' কেজি)';
            }
            if (item.category === 'feed_buy' && item.bagSize) {
                qtyText += ' (' + toBengaliNumber(item.bagSize) + ' কেজি/বস্তা)';
            }
            if (item.category === 'feed_use' && item.feedKg > 0) {
                qtyText = item.quantity > 0
                    ? toBengaliNumber(item.quantity) + ' বস্তা ' + toBengaliNumber(item.feedKg) + ' কেজি'
                    : toBengaliNumber(item.feedKg) + ' কেজি';
            }
            if (item.category === 'feed_use' && item.useBagSize) {
                qtyText += ' (' + toBengaliNumber(item.useBagSize) + ' কেজি/বস্তা)';
            }

            const rateText = item.rate && item.rate > 0 ? toBengaliNumber(Number(item.rate).toLocaleString()) + ' ৳' : '-';
            const amtText = item.amount > 0 ? toBengaliNumber(Number(item.amount).toLocaleString()) + ' ৳' : '-';

            const serial = toBengaliNumber(i + 1);
            tr.innerHTML =
                '<td><strong>' + serial + '</strong></td>' +
                '<td style="white-space:nowrap;">' + formatShortDate(item.date) + '</td>' +
                '<td><span class="' + badgeClass + '">' + escapeHtml(displayCatName) + '</span></td>' +
                '<td>' + qtyText + '</td>' +
                '<td>' + rateText + '</td>' +
                '<td class="' + badgeClass + '">' + amtText + '</td>' +
               '<td>' + escapeHtml(item.description || '-') + '</td>' +
                '<td class="no-print" style="white-space:nowrap;">' +
                    '<button type="button" class="btn btn-edit" onclick="editEntry(' + item.id + ')">Edit</button>' +
                    (item.voucher ? '<button type="button" class="btn btn-edit" style="margin-left:0;" onclick="viewVoucher(' + item.id + ')" title="ভাউচার দেখুন">🧾</button>' : '') +
                    '<button type="button" class="btn btn-delete" onclick="deleteEntry(' + item.id + ')">Delete</button>' +
                '</td>';

            tbody.appendChild(tr);
        }
    }

    const netBalance = totalIncome - totalExpense;
    const liveBirds = totalBirdsBought - (totalBirdsSold + totalBirdsDead);

    const setEl = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
    };

    setEl('total-income', '৳ ' + toBengaliNumber(totalIncome.toLocaleString()));
    setEl('total-expense', '৳ ' + toBengaliNumber(totalExpense.toLocaleString()));

    const balanceEl = document.getElementById('net-balance');
    const balanceBox = document.getElementById('balance-box');
    if (balanceEl) {
        const sign = netBalance > 0 ? '+' : (netBalance < 0 ? '-' : '');
        balanceEl.textContent = sign + '৳ ' + toBengaliNumber(Math.abs(netBalance).toLocaleString());
    }

    if (balanceBox) {
        const headerEl = balanceBox.querySelector('h4');
        if (netBalance >= 0) {
            balanceBox.style.borderTop = '4px solid #15803d';
            if (headerEl) {
                headerEl.style.setProperty('background', '#15803d', 'important');
                headerEl.style.setProperty('color', '#ffffff', 'important');
                headerEl.style.borderRadius = '5px';
                headerEl.style.padding = '4px 6px';
                headerEl.style.borderBottom = '2.5px solid #064e3b';
            }
        } else {
            balanceBox.style.borderTop = '4px solid #be123c';
            if (headerEl) {
                headerEl.style.setProperty('background', '#be123c', 'important');
                headerEl.style.setProperty('color', '#ffffff', 'important');
                headerEl.style.borderRadius = '5px';
                headerEl.style.padding = '4px 6px';
                headerEl.style.borderBottom = '2.5px solid #881337';
            }
        }
    }

    setEl('live-birds', toBengaliNumber(liveBirds) + ' টি');
    setEl('dead-count', toBengaliNumber(totalBirdsDead));

    // প্রতিটা ওজনের বস্তা আলাদা গুনে মোট বস্তা ও খোলা কেজি বের করা
    const stockParts = (type) => {
        let b = 0, k = 0;
        Object.keys(feedStock[type] || {}).forEach((size) => {
            const s = Number(size) || 50;
            const kg = Math.round(feedStock[type][size] || 0);
            b += Math.trunc(kg / s);
            k += kg % s;
        });
        return { b: b, k: k };
    };
    const formatBagKg = (b, k) => {
        if (b !== 0 && k !== 0) return toBengaliNumber(b) + ' বস্তা ' + toBengaliNumber(Math.abs(k)) + ' কেজি';
        if (b === 0 && k !== 0) return toBengaliNumber(k) + ' কেজি';
        return toBengaliNumber(b) + ' বস্তা';
    };

    let sumWholeBags = 0;
    let sumLooseKg = 0;
    ['pre_starter', 'starter', 'grower'].forEach((key) => {
        const p = stockParts(key);
        sumWholeBags += p.b;
        sumLooseKg += p.k;
    });
    setEl('total-feed-count', formatBagKg(sumWholeBags, sumLooseKg));

    const feedEl = document.getElementById('feed-stock');
    if (feedEl) {
        const romanNums = ['i.', 'ii.', 'iii.'];
        let breakdown = [];
        ['pre_starter', 'starter', 'grower'].forEach((key, idx) => {
            const p = stockParts(key);
            if (p.b !== 0 || p.k !== 0) {
                breakdown.push(romanNums[idx] + ' ' + feedTypeLabels[key] + ': ' + formatBagKg(p.b, p.k));
            }
        });
        if (breakdown.length > 0) {
            feedEl.innerHTML = '<div style="display:block; width:100%; text-align:left; font-size:16px; line-height:1.55; font-weight:600;">' + breakdown.join('<br>') + '</div>';
        } else {
            feedEl.textContent = '০ বস্তা';
        }
    }
}
