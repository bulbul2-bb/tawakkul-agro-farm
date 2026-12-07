    function toBengaliNumber(num) {
        const digits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
        return String(num).replace(/\d/g, function(d) { return digits[d]; });
    }

    function toEnglishNumber(str) {
        const bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
        return String(str).replace(/[০-৯]/g, function(d) {
            return bn.indexOf(d);
        });
    }
            function formatShortDate(dateStr) {
        if (!dateStr) return '-';
        const eng = toEnglishNumber(String(dateStr)).trim();
        const parts = eng.split('-');
        let d;
        if (parts.length === 3) {
            d = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        } else {
            d = new Date(eng);
        }
        if (isNaN(d.getTime())) return dateStr;

        const day = toBengaliNumber(String(d.getDate()).padStart(2, '0'));
        const months = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
        const month = months[d.getMonth()];
        const year = toBengaliNumber(String(d.getFullYear()).slice(-2));
        return day + ' ' + month + ' ' + year;
    }

    function escapeHtml(str) {
        return String(str == null ? '' : str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
function toArr(x) {
    if (Array.isArray(x)) return x.filter(Boolean);
    if (x && typeof x === 'object') return Object.values(x);
    return [];
}
