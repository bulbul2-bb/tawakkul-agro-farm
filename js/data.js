// ================= মূল ডেটা: সংরক্ষণ কী, লোড, সেভ ও ক্যাটাগরি =================
const STORAGE_KEY = 'tawakkulFarmData_Final_v1';

(function setToday() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    document.getElementById('date').value = yyyy + '-' + mm + '-' + dd;
})();

let farmData = null;
try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) farmData = JSON.parse(saved);
} catch (e) {
    farmData = null;
}

if (!farmData || !farmData.batches || Object.keys(farmData.batches).length === 0) {
    farmData = {
        currentBatch: 'ব্যাচ-০১',
        batches: { 'ব্যাচ-০১': [] }
    };
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(farmData));
    } catch (e) {}
}

const categoryNames = {
    chick_buy: { text: 'বাচ্চা কেনা', type: 'expense', unit: 'টি' },
    feed_buy: { text: 'ফিড কেনা', type: 'expense', unit: 'বস্তা' },
    medicine: { text: 'ওষুধ ও ভ্যাকসিন', type: 'expense', unit: 'টাকা' },
    other_expense: { text: 'বিদ্যুৎ বিল', type: 'expense', unit: 'টাকা' },
    bird_sell: { text: 'মুরগি বিক্রি', type: 'income', unit: 'টি' },
    egg_sell: { text: 'ডিম বিক্রি', type: 'income', unit: 'পিস/কেস' },
    litter_sell: { text: 'লিটার বিক্রি', type: 'income', unit: 'কেজি/বস্তা' },
    sack_sell: { text: 'বস্তা বিক্রি', type: 'income', unit: 'টি' },
    feed_use: { text: 'ফিড ব্যবহার', type: 'stock', unit: 'বস্তা' },
    bird_death: { text: 'মুরগি মৃত্যু', type: 'stock', unit: 'টি' },
    custom_expense: { text: 'অন্যান্য ব্যয়', type: 'expense', unit: 'টাকা' },
    custom_income: { text: 'অন্যান্য আয়', type: 'income', unit: 'টাকা' },
    custom_stock: { text: 'অন্যান্য আপডেট', type: 'stock', unit: '-' },
};
