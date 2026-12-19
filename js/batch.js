// ================= ব্যাচ: নাম, নম্বর, তৈরি, খোঁজা, বদল =================

function getBatchCustomName(batchKey) {
    if (farmData.batchMeta && farmData.batchMeta[batchKey]) {
        return farmData.batchMeta[batchKey];
    }
    return '';
}

// ব্যাচের নম্বর এখন ক্রম অনুযায়ী হিসাব হয় (মাঝের ব্যাচ মুছলে পরেরগুলো এগিয়ে আসে)
function formatBatchTitle(name) {
    if (farmData && farmData.batches && Object.prototype.hasOwnProperty.call(farmData.batches, name)) {
        const idx = getSortedBatchKeys().indexOf(name);
        if (idx !== -1) {
            const num = idx + 1;
            return 'ব্যাচ-' + toBengaliNumber(num < 10 ? '0' + num : String(num));
        }
    }
    const str = String(name).trim();
    const eng = toEnglishNumber(str);
    if (/^\d+$/.test(eng)) {
        const num = parseInt(eng, 10);
        const padded = num < 10 ? '0' + num : String(num);
        return 'ব্যাচ-' + toBengaliNumber(padded);
    }
    const match = eng.match(/^ব্যাচ[-\s]*(\d+)$/);
    if (match) {
        const num = parseInt(match[1], 10);
        const padded = num < 10 ? '0' + num : String(num);
        return 'ব্যাচ-' + toBengaliNumber(padded);
    }
    return str;
}

function getBatchFullLabel(key) {
    const cName = getBatchCustomName(key);
    return cName ? formatBatchTitle(key) + ' (' + cName + ')' : formatBatchTitle(key);
}

function sortBatchKeys(keys) {
    const num = function(k) {
        const n = parseInt(toEnglishNumber(k).replace(/\D/g, ''), 10);
        return isNaN(n) ? 0 : n;
    };
    return keys.slice().sort(function(a, b) {
        const diff = num(a) - num(b);
        if (diff !== 0) return diff;
        return a < b ? -1 : (a > b ? 1 : 0);
    });
}

function getSortedBatchKeys() {
    return sortBatchKeys(Object.keys(farmData.batches));
}

// নতুন ব্যাচের জন্য স্থায়ী, অনন্য কী (একসাথে দুই ফোনে ব্যাচ বানালেও মিশে যাবে না)
function createBatchKey() {
    let key = 'b' + Date.now();
    while (farmData.batches[key] || (farmData.deletedBatches && farmData.deletedBatches[key])) {
        key = 'b' + (Date.now() + Math.floor(Math.random() * 1000));
    }
    return key;
}

function updateBatchDisplay() {
    const display = document.getElementById('current-batch-display');
    const subtitle = document.getElementById('current-batch-subtitle');
    const formatted = formatBatchTitle(farmData.currentBatch);
    const customName = getBatchCustomName(farmData.currentBatch);

    if (display) {
        display.textContent = formatted;
    }
    if (subtitle) {
        subtitle.textContent = customName;
        subtitle.style.display = customName ? 'block' : 'none';
    }

    const printHeader = document.getElementById('print-batch-header');
    if (printHeader) {
        printHeader.textContent = customName ? formatted + ' (' + customName + ')' : formatted;
    }
    const datalist = document.getElementById('batch-options');
    if (datalist) {
        datalist.innerHTML = '';
        const sortedKeys = getSortedBatchKeys();
        sortedKeys.forEach(function(name) {
            const opt = document.createElement('option');
            opt.value = getBatchFullLabel(name);
            datalist.appendChild(opt);
        });
    }
}

function renderBatchSelector() {
    const selector = document.getElementById('batch-selector');
    if (!selector) return;
    selector.innerHTML = '';
    const batchKeys = getSortedBatchKeys();

    if (typeof farmData.currentBatch !== 'string' || !farmData.batches[farmData.currentBatch]) {
        farmData.currentBatch = batchKeys[0];
        saveData();
    }

    for (let i = 0; i < batchKeys.length; i++) {
        const name = batchKeys[i];
        const opt = document.createElement('option');
        opt.value = name;
        const cName = getBatchCustomName(name);
        opt.textContent = cName ? formatBatchTitle(name) + ' - ' + cName : formatBatchTitle(name);
        if (name === farmData.currentBatch) opt.selected = true;
        selector.appendChild(opt);
    }
    updateBatchDisplay();
}

function searchBatch() {
    const input = document.getElementById('batch-search');
    if (!input) return;
    const query = input.value.trim().toLowerCase();
    if (!query) return;

    const engQuery = toEnglishNumber(query);
    const numQuery = engQuery.replace(/\D/g, '');
    const batchKeys = getSortedBatchKeys();

    // ১. ড্রপডাউন থেকে বেছে নেওয়া পুরো লেবেল হুবহু মিললে
    let found = batchKeys.find(function(key) {
        return getBatchFullLabel(key).toLowerCase() === query;
    });

    // ২. ব্যাচ নম্বর মিললে (যেমন "৩" বা "ব্যাচ-০৩")
    if (!found && numQuery !== '') {
        found = batchKeys.find(function(key) {
            const num = toEnglishNumber(formatBatchTitle(key)).replace(/\D/g, '');
            return num !== '' && Number(num) === Number(numQuery);
        });
    }

    // ৩. ব্যাচের নামের অংশ মিললে
    if (!found) {
        found = batchKeys.find(function(key) {
            const cName = getBatchCustomName(key).toLowerCase();
            return cName && (cName.includes(query) || toEnglishNumber(cName).includes(engQuery));
        });
    }

    if (found) {
         cancelEditMode();
        farmData.currentBatch = found;
        saveData();
        updateBatchDisplay();

        const selector = document.getElementById('batch-selector');
        if (selector) selector.value = found;

        renderDashboardAndTable();
        input.value = '';
    } else {
        alert('"' + input.value + '" নামে কোনো ব্যাচ পাওয়া যায়নি!');
    }
}

function showBatchDropdown(filterText = '') {
    const dropdown = document.getElementById('custom-batch-dropdown');
    if (!dropdown) return;
    dropdown.innerHTML = '';

    const sortedKeys = getSortedBatchKeys();
    const query = toEnglishNumber(String(filterText).trim().toLowerCase());

    const filteredKeys = sortedKeys.filter(name => {
        if (!query) return true;
        const fullLabel = getBatchFullLabel(name).toLowerCase();
        return toEnglishNumber(fullLabel).includes(query);
    });

    const listToShow = filteredKeys.length > 0 ? filteredKeys : sortedKeys;

    listToShow.forEach(name => {
        const label = getBatchFullLabel(name);
        const item = document.createElement('div');
        item.textContent = label;
        item.style.cssText = 'padding:6px 12px; cursor:pointer; font-size:14.5px; border-bottom:1px solid #f1f5f9; color:#0f172a; font-weight:' + (name === farmData.currentBatch ? 'bold' : 'normal') + '; background:' + (name === farmData.currentBatch ? '#eff6ff' : '#ffffff') + ';';

        item.onmouseover = () => { item.style.background = '#dbeafe'; };
        item.onmouseout = () => { item.style.background = (name === farmData.currentBatch ? '#eff6ff' : '#ffffff'); };
        item.onclick = () => {
            document.getElementById('batch-search').value = label;
            dropdown.style.display = 'none';
        };
        dropdown.appendChild(item);
    });

    dropdown.style.display = 'block';
}

function toggleBatchDropdown(e) {
    if (e) e.stopPropagation();
    const dropdown = document.getElementById('custom-batch-dropdown');
    if (!dropdown) return;
    if (dropdown.style.display === 'block') {
        dropdown.style.display = 'none';
    } else {
        showBatchDropdown('');
    }
}

document.addEventListener('click', function(e) {
    const wrap = document.getElementById('batch-search-wrap');
    const dropdown = document.getElementById('custom-batch-dropdown');
    if (wrap && dropdown && !wrap.contains(e.target)) {
        dropdown.style.display = 'none';
    }
});

function openNewBatch() {
    openCustomModal({
        mode: 'prompt',
        msg: '➕ নতুন ব্যাচের নাম লিখুন:',
        defaultValue: '',
        callback: function(v) {
            if (!v || !v.trim()) {
                alert('অনুগ্রহ করে নতুন ব্যাচের নাম লিখুন!');
                setTimeout(openNewBatch, 50);
                return;
            }
            createBatch(v);
        }
    });
}

function createBatch(label) {
    const customLabel = String(label || '').trim();
    if (!customLabel) return;
     cancelEditMode();
    const name = createBatchKey();

    if (!farmData.batchMeta) {
        farmData.batchMeta = {};
    }
    farmData.batchMeta[name] = customLabel;

    farmData.batches[name] = [];
    farmData.currentBatch = name;
    saveData();
    renderBatchSelector();
    updateBatchDisplay();
    renderDashboardAndTable();
}

function switchBatch() {
     cancelEditMode();
    const selector = document.getElementById('batch-selector');
    farmData.currentBatch = selector.value;
    saveData();
    updateBatchDisplay();
    renderDashboardAndTable();
}

function renameCurrentBatch() {
    const current = farmData.currentBatch;
    const oldName = getBatchCustomName(current);
    openCustomModal({
        mode: 'prompt',
        msg: formatBatchTitle(current) + '-এর নতুন নাম লিখুন:',
        defaultValue: oldName,
        callback: function(newName) {
            if (!farmData.batchMeta) farmData.batchMeta = {};
            farmData.batchMeta[current] = newName.trim();
            saveData();
            renderBatchSelector();
            updateBatchDisplay();
        }
    });
}
