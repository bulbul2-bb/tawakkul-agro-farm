            // ১. ৩-৪ জনের ব্যাকআপ ফাইল একসাথে মার্জ (Merge) করার আপডেট ফাংশন (মূল হিসাব + পার্টনার হিসাবসহ)
    async function mergeBackups(event) {
        const files = Array.from(event.target.files);
        if (!files.length) return;

        let addedEntriesCount = 0;
        let addedPartnerTxCount = 0;
        let validFilesCount = 0;

        for (const file of files) {
            try {
                const text = await file.text();
                const importedData = JSON.parse(text);

                // মুছে ফেলা ব্যাচের ফাইল হলে আলাদাভাবে ফিরিয়ে আনা
                if (importedData && importedData.batchKey && importedData.parts && !importedData.batches) {
                    const target = applyArchiveRestore(importedData);
                    farmData.currentBatch = target;
                    validFilesCount++;
                    addedEntriesCount += toArr(importedData.records).length;
                    addedPartnerTxCount += toArr(importedData.partnerTx).length;
                    continue;
                }

                if (importedData && importedData.batches && typeof importedData.batches === 'object') {
                    validFilesCount++;

                    // মূল হিসাব ও স্টক মার্জ
                    Object.keys(importedData.batches).forEach(function(batchKey) {
                        const incomingRecords = importedData.batches[batchKey];
                        if (!Array.isArray(incomingRecords)) return;

                        if (!Array.isArray(farmData.batches[batchKey])) {
                            farmData.batches[batchKey] = [];
                        }

                        const existingIds = new Set(farmData.batches[batchKey].map(item => String(item.id)));

                        incomingRecords.forEach(function(record) {
                            if (record && !existingIds.has(String(record.id))) {
                                farmData.batches[batchKey].push(record);
                                existingIds.add(String(record.id));
                                addedEntriesCount++;
                            }
                        });

                        farmData.batches[batchKey].sort(function(a, b) {
                            return (a.date || '').localeCompare(b.date || '');
                        });
                    });

                    // ব্যাচের কাস্টম নাম মার্জ
                    if (importedData.batchMeta && typeof importedData.batchMeta === 'object') {
                        if (!farmData.batchMeta) farmData.batchMeta = {};
                        Object.keys(importedData.batchMeta).forEach(function(key) {
                            if (!farmData.batchMeta[key] && importedData.batchMeta[key]) {
                                farmData.batchMeta[key] = importedData.batchMeta[key];
                            }
                        });
                    }

                    // পার্টনারদের নাম মার্জ (যদি ডিফল্ট নাম পরিবর্তন করা থাকে)
                    if (importedData.partnerNames && typeof importedData.partnerNames === 'object') {
                        ensurePartnerData();
                        ['p1', 'p2', 'p3'].forEach(function(pKey, idx) {
                            const defaultName = 'পার্টনার-' + toBengaliNumber(idx + 1);
                            if (farmData.partnerNames[pKey] === defaultName && importedData.partnerNames[pKey] && importedData.partnerNames[pKey] !== defaultName) {
                                farmData.partnerNames[pKey] = importedData.partnerNames[pKey];
                            }
                        });
                    }

                    // পার্টনারদের টাকা জমা ও উত্তোলনের লেনদেন (partnerTx) মার্জ
                    if (importedData.partnerTx && typeof importedData.partnerTx === 'object') {
                        if (!farmData.partnerTx) farmData.partnerTx = {};
                        Object.keys(importedData.partnerTx).forEach(function(batchKey) {
                            const incomingTx = importedData.partnerTx[batchKey];
                            if (!Array.isArray(incomingTx)) return;

                            if (!Array.isArray(farmData.partnerTx[batchKey])) {
                                farmData.partnerTx[batchKey] = [];
                            }

                            const existingTxIds = new Set(farmData.partnerTx[batchKey].map(tx => String(tx.id)));

                            incomingTx.forEach(function(tx) {
                                if (tx && !existingTxIds.has(String(tx.id))) {
                                    farmData.partnerTx[batchKey].push(tx);
                                    existingTxIds.add(String(tx.id));
                                    addedPartnerTxCount++;
                                }
                            });

                            farmData.partnerTx[batchKey].sort(function(a, b) {
                                return (a.date || '').localeCompare(b.date || '');
                            });
                        });
                    }
                }
            } catch (err) {
                console.error('ফাইল পড়তে ত্রুটি:', file.name, err);
            }
        }

        event.target.value = '';

        if (validFilesCount > 0) {
            saveData();
            renderBatchSelector();
            updateBatchDisplay();
            renderDashboardAndTable();
            renderPartnerSection();
            alert(`✅ সফলভাবে ${toBengaliNumber(validFilesCount)}টি ফাইল থেকে মোট ${toBengaliNumber(addedEntriesCount)}টি হিসাব এবং ${toBengaliNumber(addedPartnerTxCount)}টি পার্টনার লেনদেন একত্রিত করা হয়েছে!`);
        } else {
            alert('❌ কোনো সঠিক ব্যাকআপ ফাইল পাওয়া যায়নি!');
        }
    }


    // ২. অটোমেটিক স্টোরেজ ফাইল তৈরি ও সংরক্ষণ সিস্টেম
    let fileHandle = null;
    const DB_NAME = 'TawakkulAutoStorageDB';
    const STORE_NAME = 'handles';
    const SETUP_DONE_KEY = 'tawakkulStorageSetupDone_v1';

    function saveHandleToDB(handle) {
        return new Promise((resolve) => {
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
            req.onsuccess = () => {
                const tx = req.result.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).put(handle, 'mainFile');
                tx.oncomplete = () => resolve();
            };
        });
    }

    function getHandleFromDB() {
        return new Promise((resolve) => {
            const req = indexedDB.open(DB_NAME, 1);
            req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
            req.onsuccess = () => {
                const tx = req.result.transaction(STORE_NAME, 'readonly');
                const getReq = tx.objectStore(STORE_NAME).get('mainFile');
                getReq.onsuccess = () => resolve(getReq.result || null);
                getReq.onerror = () => resolve(null);
            };
            req.onerror = () => resolve(null);
        });
    }

    async function autoCreateMainStorageFile() {
        localStorage.setItem(SETUP_DONE_KEY, 'true');

        if (window.showSaveFilePicker) {
            try {
                fileHandle = await window.showSaveFilePicker({
                    suggestedName: 'Tawakkul_Agro_Farm.json',
                    types: [{ description: 'Tawakkul Agro Database', accept: { 'application/json': ['.json'] } }]
                });
                await saveHandleToDB(fileHandle);
                await writeToConnectedFile();
                updateStorageStatus('✅ স্থায়ী ফাইল সংযুক্ত: ' + fileHandle.name + ' (সব হিসাব অটোমেটিক এই ফাইলে সেভ হচ্ছে)', '#15803d');
                return;
            } catch (err) {
                if (err.name === 'AbortError') return;
            }
        }

        if (navigator.storage && navigator.storage.persist) {
            await navigator.storage.persist();
        }
        saveData();
        const dataStr = JSON.stringify(farmData, null, 2);
        const blob = new Blob([dataStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'Tawakkul_Agro_Farm.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        updateStorageStatus('✅ ফোনের স্থায়ী মেমোরিতে অটো-সেভ চালু আছে (Tawakkul_Agro_Farm.json তৈরি হয়েছে)', '#15803d');
    }

    async function loadFromConnectedFile() {
        if (!fileHandle) return false;
        try {
            const perm = await fileHandle.requestPermission({ mode: 'readwrite' });
            if (perm !== 'granted') return false;

            const file = await fileHandle.getFile();
            const text = await file.text();
            if (text.trim()) {
                const importedData = JSON.parse(text);
                if (importedData && importedData.batches) {
                    farmData = importedData;
                    localStorage.setItem(STORAGE_KEY, JSON.stringify(farmData));
                    renderBatchSelector();
                    updateBatchDisplay();
                    renderDashboardAndTable();
                }
            }
            updateStorageStatus('✅ স্থায়ী ফাইল সংযুক্ত: ' + fileHandle.name + ' (অটো-সেভ চালু)', '#15803d');
            return true;
        } catch (err) {
            return false;
        }
    }

    async function writeToConnectedFile() {
        if (!fileHandle) return;
        try {
            let perm = await fileHandle.queryPermission({ mode: 'readwrite' });
            if (perm !== 'granted') {
                perm = await fileHandle.requestPermission({ mode: 'readwrite' });
            }
            if (perm === 'granted') {
                const writable = await fileHandle.createWritable();
                await writable.write(JSON.stringify(farmData, null, 2));
                await writable.close();
                updateStorageStatus('✅ সংযুক্ত ফাইল: ' + fileHandle.name + ' (সর্বশেষ অটো-সেভ: ' + new Date().toLocaleTimeString('bn-BD') + ')', '#15803d');
            }
        } catch (err) {
            console.error('অটো-সেভ ত্রুটি:', err);
        }
    }

    function updateStorageStatus(htmlText, color) {
        const bar = document.getElementById('storage-status-bar');
        if (bar) {
            bar.innerHTML = htmlText;
            bar.style.color = color || '#1e3799';
        }
    }

    window.addEventListener('DOMContentLoaded', async function() {
        const savedHandle = await getHandleFromDB();

        if (savedHandle) {
            fileHandle = savedHandle;
            const perm = await fileHandle.queryPermission({ mode: 'readwrite' });
            if (perm === 'granted') {
                await loadFromConnectedFile();
            } else {
         updateStorageStatus('🔄 সংযুক্ত ফাইল (' + fileHandle.name + ') চালু হচ্ছে... পেজের যেকোনো জায়গায় ক্লিক করুন।', '#15803d');
                const autoUnlock = async () => {
                    document.removeEventListener('click', autoUnlock);
                    await loadFromConnectedFile();
                };
                document.addEventListener('click', autoUnlock);
            }
        } else if (!localStorage.getItem(SETUP_DONE_KEY)) {
            setTimeout(() => {
                openCustomModal({
                    mode: 'confirm',
					okText: 'হ্যাঁ, তৈরি করুন',
                    msg: 'আপনার স্টোরেজে "Tawakkul_Agro_Farm.json" নামে একটি স্থায়ী ডেটা ফাইল তৈরি করতে চান? (একবার তৈরি করলে এরপর থেকে সব হিসাব অটোমেটিক এই ফাইলেই সেভ হবে)',
                    callback: function() {
                        autoCreateMainStorageFile();
                    }
                });
                const cancelBtn = document.getElementById('custom-alert-cancel');
                if (cancelBtn) cancelBtn.style.display = 'none';
            }, 400);
        } else {
            updateStorageStatus('✅ স্থায়ী স্টোরেজে অটো-সেভ চালু আছে', '#15803d');
        }
    });

    const originalSaveData = saveData;
    saveData = function() {
        originalSaveData();
        if (fileHandle) {
            writeToConnectedFile();
        }
    };
    // Google Drive / Gmail / WhatsApp-এ সরাসরি ব্যাকআপ পাঠানো বা ডাউনলোড করা
    
async function shareOrDownloadBackup() {
        try {
            saveData();
            const dataStr = JSON.stringify(farmData, null, 2);
            const bNow = new Date();
            const bStamp = bNow.getFullYear() + '-' + String(bNow.getMonth() + 1).padStart(2, '0') + '-' + String(bNow.getDate()).padStart(2, '0') + '_' + String(bNow.getHours()).padStart(2, '0') + '-' + String(bNow.getMinutes()).padStart(2, '0');
            const fileName = 'Tawakkul_Agro_Backup_' + bStamp + '.json';
            const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

            // শুধুমাত্র মোবাইল ফোনে থাকলে শেয়ার মেনু (Drive / Gmail / WhatsApp) ওপেন করার চেষ্টা করবে
            if (isMobile && navigator.share && navigator.canShare) {
                try {
                    const file = new File([dataStr], fileName, { type: 'application/json' });
                    if (navigator.canShare({ files: [file] })) {
                        await navigator.share({
                            title: 'Tawakkul Agro Farm Backup',
                            text: 'তাওয়াক্কুল এগ্রো ফার্মের হিসাবের ব্যাকআপ ফাইল',
                            files: [file]
                        });
                        return;
                    }
                } catch (shareErr) {
                    if (shareErr.name === 'AbortError') return;
                    // শেয়ার কাজ না করলে নিচের ডাউনলোড অপশন চলবে
                }
            }

            // পিসিতে (বা ফোনে শেয়ার সাপোর্ট না করলে) সরাসরি ফাইল ডাউনলোড হবে
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);

            alert('✅ "' + fileName + '" ডাউনলোড হয়েছে! এখন এটি আপনার Google Drive বা Gmail-এ আপলোড করে রাখতে পারেন।');
        } catch (err) {
            alert('❌ ব্যাকআপ তৈরি করতে সমস্যা হয়েছে!');
        }
      }

