    // বাংলা ক্যালেন্ডার কন্ট্রোলার
    let bnCalCurrent = new Date();
    const bnFullMonths = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

    function syncBnDateDisplay() {
        const val = document.getElementById('date').value;
        const textEl = document.getElementById('bn-date-text');
        if (textEl && val) {
            textEl.textContent = formatShortDate(val);
            const parts = val.split('-');
            if (parts.length === 3) {
                bnCalCurrent = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
            }
        }
    }

    (function hookDateInput() {
        const dateInput = document.getElementById('date');
        if (!dateInput) return;
        const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
        Object.defineProperty(dateInput, 'value', {
            get: function() { return descriptor.get.call(this); },
            set: function(val) {
                descriptor.set.call(this, val);
                syncBnDateDisplay();
            }
        });
        syncBnDateDisplay();
    })();

    function toggleBnCalendar() {
        const popup = document.getElementById('bn-calendar-popup');
        if (popup.style.display === 'none') {
            renderBnCalendar();
            popup.style.display = 'block';
        } else {
            popup.style.display = 'none';
        }
    }

   function changeBnMonth(step) {
    bnCalCurrent.setDate(1);   // ৩১ তারিখ থেকে মাস লাফ ঠেকাতে
    bnCalCurrent.setMonth(bnCalCurrent.getMonth() + step);
    renderBnCalendar();
}
    function setBnToday() {
        const d = new Date();
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        document.getElementById('date').value = yyyy + '-' + mm + '-' + dd;
        document.getElementById('bn-calendar-popup').style.display = 'none';
    }

    function renderBnCalendar() {
        const year = bnCalCurrent.getFullYear();
        const month = bnCalCurrent.getMonth();
        document.getElementById('bn-cal-month-year').textContent = bnFullMonths[month] + ' ' + toBengaliNumber(year);

        const firstDay = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const selectedVal = document.getElementById('date').value;

        const daysGrid = document.getElementById('bn-cal-days');
        daysGrid.innerHTML = '';

        for (let i = 0; i < firstDay; i++) {
            daysGrid.innerHTML += '<div></div>';
        }

        for (let day = 1; day <= daysInMonth; day++) {
            const mm = String(month + 1).padStart(2, '0');
            const dd = String(day).padStart(2, '0');
            const fullDateStr = year + '-' + mm + '-' + dd;
            const isSelected = (fullDateStr === selectedVal);

            const cell = document.createElement('div');
            cell.textContent = toBengaliNumber(day);
            cell.style.padding = '6px 0';
            cell.style.borderRadius = '5px';
            cell.style.cursor = 'pointer';
            cell.style.fontWeight = isSelected ? 'bold' : 'normal';
            cell.style.background = isSelected ? '#1e3799' : 'transparent';
            cell.style.color = isSelected ? '#fff' : '#1e293b';

            cell.onmouseover = function() { if (!isSelected) this.style.background = '#e2e8f0'; };
            cell.onmouseout = function() { if (!isSelected) this.style.background = 'transparent'; };
            cell.onclick = function() {
                document.getElementById('date').value = fullDateStr;
                document.getElementById('bn-calendar-popup').style.display = 'none';
            };
            daysGrid.appendChild(cell);
        }
    }

    document.addEventListener('click', function(e) {
        const popup = document.getElementById('bn-calendar-popup');
        const display = document.getElementById('bn-date-display');
        if (popup && display && !popup.contains(e.target) && !display.contains(e.target)) {
            popup.style.display = 'none';
        }
    });
    
    // ================= পার্টনার সেকশনের নিজস্ব বাংলা ক্যালেন্ডার পিকার =================
    let pCalYear = new Date().getFullYear();
    let pCalMonth = new Date().getMonth();

    function syncPartnerDateDisplay(isoStr) {
        const pDateEl = document.getElementById('p-date');
        const pTextEl = document.getElementById('p-date-text');
        if (!pDateEl) return;
        const targetIso = isoStr || pDateEl.value || document.getElementById('date').value;
        pDateEl.value = targetIso;
        if (pTextEl && targetIso) {
            pTextEl.textContent = typeof formatShortDate === 'function' ? formatShortDate(targetIso) : targetIso;
        }
    }

    function openPartnerDatePicker(event) {
        if (event) event.stopPropagation();
        let popup = document.getElementById('partner-cal-popup');
        if (!popup) {
            popup = document.createElement('div');
            popup.id = 'partner-cal-popup';
            popup.style.cssText = 'position:fixed; background:#ffffff; border:1px solid #cbd5e1; border-radius:10px; box-shadow:0 10px 25px rgba(0,0,0,0.18); padding:12px; z-index:99999; width:275px; display:none;';
            popup.onclick = (e) => e.stopPropagation();
            document.body.appendChild(popup);
            document.addEventListener('click', () => { popup.style.display = 'none'; });
        }

        if (popup.style.display === 'block') {
            popup.style.display = 'none';
            return;
        }

        const curVal = document.getElementById('p-date').value || document.getElementById('date').value;
        if (curVal) {
            const parts = curVal.split('-');
            pCalYear = parseInt(parts[0], 10);
            pCalMonth = parseInt(parts[1], 10) - 1;

        }

        renderPartnerCalPopup();

        const btn = document.getElementById('p-date-display');
        const rect = btn.getBoundingClientRect();
        popup.style.top = (rect.bottom + 5) + 'px';
        popup.style.left = Math.min(rect.left, window.innerWidth - 290) + 'px';
        popup.style.display = 'block';
    }

    function changePartnerCalMonth(step) {
        pCalMonth += step;
        if (pCalMonth < 0) { pCalMonth = 11; pCalYear--; }
        if (pCalMonth > 11) { pCalMonth = 0; pCalYear++; }
        renderPartnerCalPopup();
    }

    function selectPartnerCalDate(isoStr) {
        syncPartnerDateDisplay(isoStr);
        const popup = document.getElementById('partner-cal-popup');
        if (popup) popup.style.display = 'none';
    }

    function renderPartnerCalPopup() {
        const popup = document.getElementById('partner-cal-popup');
        if (!popup) return;

        const dark = document.documentElement.classList.contains('dark');
        const c = dark
            ? { bg:'#1e293b', border:'#475569', text:'#e2e8f0', head:'#e2e8f0', sub:'#94a3b8',
                btnBg:'#1e3a5f', btnCol:'#60a5fa', btnBorder:'#3b82f6', today:'#60a5fa', close:'#f87171', line:'#475569' }
            : { bg:'#ffffff', border:'#cbd5e1', text:'#0f172a', head:'#1e3799', sub:'#64748b',
                btnBg:'#f8fafc', btnCol:'#1e3799', btnBorder:'#cbd5e1', today:'#1e3799', close:'#dc2626', line:'#e2e8f0' };

        popup.style.background = c.bg;
        popup.style.border = '1px solid ' + c.border;

        const bnMonths = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
        const bnDays = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহ', 'শুক্র', 'শনি'];
        const selectedIso = document.getElementById('p-date').value;

        const firstDay = new Date(pCalYear, pCalMonth, 1).getDay();
        const totalDays = new Date(pCalYear, pCalMonth + 1, 0).getDate();
        const btnStyle = 'padding:2px 8px; border:1px solid ' + c.btnBorder + '; background:' + c.btnBg + '; color:' + c.btnCol + '; border-radius:4px; cursor:pointer; font-weight:bold;';

        let html = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                <span style="font-weight:bold; color:${c.head}; font-size:15px;">${bnMonths[pCalMonth]} ${toBengaliNumber(pCalYear)}</span>
                <div style="display:flex; gap:4px;">
                    <button type="button" onclick="changePartnerCalMonth(-1)" style="${btnStyle}">↑</button>
                    <button type="button" onclick="changePartnerCalMonth(1)" style="${btnStyle}">↓</button>
                </div>
            </div>
            <div style="display:grid; grid-template-columns:repeat(7, 1fr); text-align:center; font-size:12px; font-weight:bold; color:${c.sub}; margin-bottom:4px;">
                ${bnDays.map(d => `<div>${d}</div>`).join('')}
            </div>
            <div style="display:grid; grid-template-columns:repeat(7, 1fr); gap:2px; text-align:center;">
        `;

        for (let i = 0; i < firstDay; i++) {
            html += `<div></div>`;
        }

        for (let d = 1; d <= totalDays; d++) {
            const iso = `${pCalYear}-${String(pCalMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
            const isSel = iso === selectedIso;
            const bg = isSel ? '#1e3799' : 'transparent';
            const col = isSel ? '#ffffff' : c.text;
            const fw = isSel ? 'bold' : 'normal';
            html += `<div onclick="selectPartnerCalDate('${iso}')" style="padding:5px 0; border-radius:6px; cursor:pointer; font-size:13.5px; background:${bg}; color:${col}; font-weight:${fw};">${toBengaliNumber(d)}</div>`;
        }

        const todayObj = new Date();
        const todayIso = `${todayObj.getFullYear()}-${String(todayObj.getMonth() + 1).padStart(2, '0')}-${String(todayObj.getDate()).padStart(2, '0')}`;

        html += `
            </div>
            <div style="display:flex; justify-content:space-between; margin-top:8px; padding-top:6px; border-top:1px solid ${c.line}; font-size:12.5px; font-weight:bold;">
                <span onclick="selectPartnerCalDate('${todayIso}')" style="color:${c.today}; cursor:pointer;">আজকের তারিখ</span>
                <span onclick="document.getElementById('partner-cal-popup').style.display='none'" style="color:${c.close}; cursor:pointer;">বন্ধ করুন</span>
            </div>
        `;
        popup.innerHTML = html;
    }

    const origRenderPartnerForDate = renderPartnerSection;
    renderPartnerSection = function() {
        origRenderPartnerForDate();
        syncPartnerDateDisplay();
    };
    syncPartnerDateDisplay();
