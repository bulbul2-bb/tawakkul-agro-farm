function exportToCSV(opts) {
    opts = opts || { partner: true, capital: true, hisab: true };
    const wantPartner = !!opts.partner;   // জমা ও প্রদানের বিস্তারিত তালিকা
    const wantCapital = !!opts.capital;   // মূলধন ও লাভ-ক্ষতি হিসাব
    const wantHisab = !!opts.hisab;
    const current = farmData.currentBatch;
    const records = farmData.batches[current] || [];
    if (wantHisab && records.length === 0) {
        alert('ডাউনলোড করার মতো কোনো তথ্য নেই!');
        return;
    }
    ensurePartnerData();

    const cName = getBatchCustomName(current);
    const batchTitle = cName ? formatBatchTitle(current) + ' (' + cName + ')' : formatBatchTitle(current);
    const feedTypeLabels = { pre_starter: 'প্রি-স্টার্টার', starter: 'স্টার্টার', grower: 'গ্রোয়ার' };
    const BR = '<br style="mso-data-placement:same-cell">';   // একই ঘরের ভেতরে নতুন লাইন
    const bn = function(n) { return toBengaliNumber(Number(n).toLocaleString()); };
    const txt = function(id) { const el = document.getElementById(id); return el ? el.textContent.trim() : ''; };

    // ===== ড্যাশবোর্ডের ৫টা ঘর (স্ক্রিনে যা দেখাচ্ছে হুবহু) =====
    const feedStockHtml = (document.getElementById('feed-stock').innerText || '')
        .split('\n').map(function(s) { return escapeHtml(s.trim()); }).filter(Boolean).join(BR);

    // ===== মূল হিসাবের সারি (প্রিন্টের মতো বাংলা সংখ্যায়) =====
    let rowsHtml = '';
    records.forEach(function(item, index) {
        const info = categoryNames[item.category] || { text: item.category, unit: '-' };
        let cat = item.customCategory ? item.customCategory : info.text;
        if ((item.category === 'feed_buy' || item.category === 'feed_use') && item.feedType) {
            cat += ' (' + (feedTypeLabels[item.feedType] || '') + ')';
        }

        const unit = item.qtyUnit || info.unit;
        let qty = item.quantity > 0 ? toBengaliNumber(item.quantity) + (unit && unit !== '-' ? ' ' + unit : '') : '-';
        if (item.category === 'bird_sell' && item.weight > 0) {
            qty += ' (' + toBengaliNumber(item.weight) + ' কেজি)';
        }
        if (item.category === 'feed_buy' && item.bagSize) {
            qty += ' (' + toBengaliNumber(item.bagSize) + ' কেজি/বস্তা)';
        }
        if (item.category === 'feed_use' && item.feedKg > 0) {
            qty = item.quantity > 0
                ? toBengaliNumber(item.quantity) + ' বস্তা ' + toBengaliNumber(item.feedKg) + ' কেজি'
                : toBengaliNumber(item.feedKg) + ' কেজি';
        }
		if (item.category === 'feed_use' && item.useBagSize) {
            qty += ' (' + toBengaliNumber(item.useBagSize) + ' কেজি/বস্তা)';
        }

        const rate = item.rate > 0 ? bn(item.rate) + ' ৳' : '-';
        const amt = item.amount > 0 ? bn(item.amount) + ' ৳' : '-';

               rowsHtml += '<tr>' +
            '<td class="c">' + toBengaliNumber(index + 1) + '</td>' +
            '<td class="nw">' + formatShortDate(item.date) + '</td>' +
            '<td class="b">' + escapeHtml(cat) + '</td>' +
            '<td>' + qty + '</td>' +
            '<td class="nw">' + rate + '</td>' +
            '<td class="nw b">' + amt + '</td>' +
            '<td>' + escapeHtml(item.description || '-') + '</td>' +
        '</tr>';
    });

    // ===== পার্টনারের মূলধন ও লাভ-ক্ষতি টেবিল (স্ক্রিনের টেবিল থেকে হুবহু) =====
    const pHeads = Array.from(document.querySelectorAll('#partner-summary-table thead th'))
        .map(function(th) { return '<th class="pth">' + escapeHtml(th.textContent.trim()) + '</th>'; }).join('');
    const pRows = Array.from(document.querySelectorAll('#partner-summary-body tr')).map(function(tr) {
        return '<tr>' + Array.from(tr.cells).map(function(td, i) {
            const shortName = td.getAttribute('data-short');
            const val = (i === 0 && shortName) ? shortName : td.textContent.trim();
            return '<td class="ptd' + (i === 0 ? ' b' : '') + '">' + escapeHtml(val) + '</td>';
        }).join('') + '</tr>';
    }).join('');

    // ===== বিস্তারিত তালিকা (শুধু "বিস্তারিত তালিকাসহ প্রিন্ট" টিক দেওয়া থাকলে) =====
        let detailHtml = '';
    if (wantPartner) {
        const txList = (farmData.partnerTx[current] || []).slice().sort(function(a, b) {
            const order = { p1: 1, p2: 2, p3: 3 };
            return (order[a.member] || 9) - (order[b.member] || 9) ||
                   (a.date || '').localeCompare(b.date || '') ||
                   (Number(a.id) - Number(b.id));
        });
        let dRows = '';
        txList.forEach(function(tx, i) {
            dRows += '<tr>' +
                '<td class="c">' + toBengaliNumber(i + 1) + '</td>' +
                '<td class="c nw">' + formatShortDate(tx.date) + '</td>' +
                '<td class="c b">' + escapeHtml(partnerShortName(tx.member)) + '</td>' +
                '<td class="c b">' + (tx.type === 'deposit' ? 'ফান্ডে জমা (+)' : 'প্রদান করা হলো (-)') + '</td>' +
                '<td class="c nw b">' + bn(tx.amount) + ' ৳</td>' +
                '<td class="c" colspan="2">' + escapeHtml(tx.note || '-') + '</td>' +
            '</tr>';
        });
        if (!dRows) dRows = '<tr><td colspan="7" class="c">এখনো কোনো লেনদেন যুক্ত করা হয়নি</td></tr>';

        detailHtml =
            '<tr><td colspan="7" class="gap"></td></tr>' +
            '<tr><td colspan="7" class="sec">📋 পার্টনারদের টাকা জমা ও প্রদানের বিস্তারিত তালিকা</td></tr>' +
            '<tr><th>ক্রমিক নং</th><th>তারিখ</th><th>পার্টনার</th><th>ধরন</th><th>টাকা (৳)</th><th colspan="2">মন্তব্য</th></tr>' +
            dRows;
    }
    const excelTemplate = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8">
<!--[if gte mso 9]>
<xml>
 <x:ExcelWorkbook>
  <x:ExcelWorksheets>
   <x:ExcelWorksheet>
    <x:Name>${formatBatchTitle(current)}</x:Name>
    <x:WorksheetOptions>
     <x:FitToPage/>
     <x:Print>
      <x:FitWidth>1</x:FitWidth>
      <x:FitHeight>0</x:FitHeight>
      <x:ValidPrinterInfo/>
      <x:PaperSizeIndex>9</x:PaperSizeIndex>
      <x:HorizontalResolution>600</x:HorizontalResolution>
      <x:VerticalResolution>600</x:VerticalResolution>
     </x:Print>
     <x:PageBreakZoom>100</x:PageBreakZoom>
     <x:Selected/>
    </x:WorksheetOptions>
   </x:ExcelWorksheet>
  </x:ExcelWorksheets>
 </x:ExcelWorkbook>
</xml>
<![endif]-->
<style>
    @page {
        size: A4 portrait;
        margin: 0.45in 0.4in 0.6in 0.4in;
        mso-header-margin: 0.3in;
        mso-footer-margin: 0.3in;
        mso-page-orientation: portrait;
        mso-horizontal-page-align: center;
        mso-footer-data: "&R&8Developed by &B Mahbub Alam Bulbul";
    }
    body, table, th, td {
        font-family: Nikosh, SolaimanLipi, Vrinda, Arial, sans-serif;
        color: #000000;
    }
    table { border-collapse: collapse; }
    th, td {
        border: .5pt solid #000000;
        padding: 3pt 4pt;
        font-size: 11.5pt;
        vertical-align: middle;
        mso-number-format: "\\@";
    }
    th { background: #f0f0f0; font-weight: bold; text-align: center; }
    .c { text-align: center; }
    .b { font-weight: bold; }
    .nw { white-space: nowrap; }
       .title { font-family: Arial, Helvetica, sans-serif; font-size: 26pt; font-weight: bold; text-align: left; border: none; vertical-align: middle; }
    .tag { font-family: Arial, Helvetica, sans-serif; font-size: 9pt; font-weight: bold; letter-spacing: 2pt; text-align: left; border: none; }
    .sub { font-size: 18pt; font-weight: bold; text-align: left; border: none; }
    .deco { text-align: center; border: none; font-size: 10pt; letter-spacing: 3pt; padding-bottom: 8pt; }
    .logo { text-align: right; vertical-align: middle; border: none; }
    .card-h { text-align: center; font-size: 11.5pt; font-weight: bold; border: 1.2pt solid #000000; border-bottom: .8pt solid #666666; background: #ffffff; }
    .card-v { text-align: center; vertical-align: middle; font-size: 13pt; font-weight: bold; border: 1.2pt solid #000000; border-top: none; }
    .card-vf { text-align: left; vertical-align: middle; font-size: 10pt; font-weight: bold; border: 1.2pt solid #000000; border-top: none; }
    .gap { border: none; height: 10pt; }
    .sec { font-size: 15pt; font-weight: bold; border: none; }
    .badge { font-size: 10.5pt; font-weight: bold; text-align: right; border: none; }
    .pth { font-size: 10.5pt; }
    .ptd { font-size: 11pt; white-space: nowrap; }
</style>
</head>
<body>
<table>
   <col width="42">
<col width="88">
<col width="150">
<col width="125">
<col width="80">
<col width="95">
<col width="150">

       <tr style="height:44pt;">
        <td colspan="2" class="logo"><img src="${location.origin}${location.pathname.replace(/[^\/]*$/, '')}img/emblem-login.png" width="56" height="56"></td>
        <td colspan="5" class="title">Tawakkul Agro Farm</td>
    </tr>
    <tr><td colspan="2" class="tag"></td><td colspan="5" class="tag">SINCE 2026 · TRUST · FRESH · QUALITY</td></tr>
    <tr><td colspan="2" class="sub"></td><td colspan="5" class="sub">${escapeHtml(batchTitle)}</td></tr>
    <tr><td colspan="7" class="deco">━━━━━━━━ ● ◆ ● ━━━━━━━━</td></tr>

    ${wantHisab ? `<tr>
        <td colspan="2" class="card-h">মোট আয়</td>
        <td class="card-h">মোট ব্যয়</td>
        <td class="card-h">নিট লাভ / ক্ষতি</td>
        <td colspan="2" class="card-h">জীবিত মুরগি (মৃত্যু: ${txt('dead-count')})</td>
        <td class="card-h">খাবার মজুদ (${txt('total-feed-count')})</td>
    </tr>
    <tr style="height:52pt;">
        <td colspan="2" class="card-v">${txt('total-income')}</td>
        <td class="card-v">${txt('total-expense')}</td>
        <td class="card-v">${txt('net-balance')}</td>
        <td colspan="2" class="card-v">${txt('live-birds')}</td>
        <td class="card-vf">${feedStockHtml}</td>
    </tr>
    <tr><td colspan="7" class="gap"></td></tr>

    <tr>
        <th>ক্রমিক নং</th>
        <th>তারিখ</th>
        <th>ক্যাটাগরি</th>
        <th>পরিমাণ</th>
        <th>দর (৳)</th>
        <th>টাকা (৳)</th>
		<th>মন্তব্য</th>
    </tr>
    ${rowsHtml}
    ` : ''}

    ${(wantPartner || wantCapital) ? `${wantCapital ? `<tr><td colspan="7" class="gap"></td></tr>
    <tr>
        <td colspan="4" class="sec">পার্টনারের মূলধন ও লাভ-ক্ষতি হিসাব</td>
        <td colspan="3" class="badge">${escapeHtml(txt('cash-in-hand-badge'))}${BR}${escapeHtml(txt('total-deposit-badge'))}</td>
    </tr>
    <tr>${pHeads}</tr>
    ${pRows}` : ''}

    ${detailHtml}
    ` : ''}
</table>
</body>
</html>`;

    const blob = new Blob(['\ufeff' + excelTemplate], { type: 'application/vnd.ms-excel;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const xNow = new Date();
    const xStamp = xNow.getFullYear() + '-' + String(xNow.getMonth() + 1).padStart(2, '0') + '-' + String(xNow.getDate()).padStart(2, '0');
    const xKind = [wantHisab ? 'Hisab' : '', wantCapital ? 'Capital' : '', wantPartner ? 'Deposits' : ''].filter(Boolean).join('-');
    link.download = ('Tawakkul_Agro_' + formatBatchTitle(current) + (cName ? '_' + cName : '') + '_' + xKind + '_' + xStamp)
        .replace(/[\\/:*?"<>|]+/g, '-')
        .replace(/\s+/g, '_') + '.xls';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

// প্রিন্ট ও Excel — কী কী নেবেন, বেছে নেওয়ার বক্স (শুরুতে কিছুই টিক দেওয়া থাকে না)
let reportChoiceKind = 'print';

function openReportChoice(kind) {
    reportChoiceKind = kind;
    document.getElementById('pc-partner').checked = false;
    document.getElementById('pc-capital').checked = false;
    document.getElementById('pc-hisab').checked = false;
    document.getElementById('pc-title').textContent = kind === 'excel' ? '📊 কী Excel-এ নিতে চান?' : '🖨 কী প্রিন্ট করতে চান?';
    document.getElementById('pc-ok').textContent = kind === 'excel' ? '📊 Excel ডাউনলোড' : '🖨 প্রিন্ট করুন';
    document.getElementById('print-choice-overlay').style.display = 'flex';
}

function openPrintChoice() { openReportChoice('print'); }
function openExcelChoice() { openReportChoice('excel'); }

function closePrintChoice() {
    document.getElementById('print-choice-overlay').style.display = 'none';
}

function confirmPrintChoice() {
    const wantPartner = document.getElementById('pc-partner').checked;
    const wantHisab = document.getElementById('pc-hisab').checked;
    const wantCapital = document.getElementById('pc-capital').checked;
    if (!wantPartner && !wantHisab && !wantCapital) {
        alert('অন্তত একটা বেছে নিন।');
        return;
    }
    closePrintChoice();
    if (reportChoiceKind === 'excel') {
        exportToCSV({ partner: wantPartner, capital: wantCapital, hisab: wantHisab });
    } else {
        securePrint({ partner: wantPartner, capital: wantCapital, hisab: wantHisab });
    }
}

 function securePrint(opts) {
        opts = opts || { partner: true, capital: true, hisab: true };
        const wantPartner = !!opts.partner;   // জমা ও প্রদানের বিস্তারিত তালিকা
        const wantCapital = !!opts.capital;   // মূলধন ও লাভ-ক্ষতি হিসাব
        const wantHisab = !!opts.hisab;
        const container = document.querySelector('.container');
        const clone = container.cloneNode(true);
		const pBatchKey = farmData.currentBatch;
        const pCName = getBatchCustomName(pBatchKey);
        const pNow = new Date();
        const pStamp = pNow.getFullYear() + '-' + String(pNow.getMonth() + 1).padStart(2, '0') + '-' + String(pNow.getDate()).padStart(2, '0');
        const printKind = [wantHisab ? 'Hisab' : '', wantCapital ? 'Capital' : '', wantPartner ? 'Deposits' : ''].filter(Boolean).join('-');
        const printFileName = ('Tawakkul_Agro_' + formatBatchTitle(pBatchKey) + (pCName ? '_' + pCName : '') + '_' + printKind + '_' + pStamp)
            .replace(/[\\/:*?"<>|]+/g, '-')
            .replace(/\s+/g, '_');

        // প্রিন্টে অপ্রয়োজনীয় বাটন ও স্ট্যাটাস বার বাদ দেওয়া
        clone.querySelectorAll('.no-print, .dev-footer, #storage-status-bar').forEach(el => el.remove());

        // বেছে না নেওয়া অংশ প্রিন্ট থেকে বাদ
        if (!wantHisab) {
            ['.dashboard-grid', '.table-header'].forEach(function(sel) {
                const el = clone.querySelector(sel);
                if (el) el.remove();
            });
            const hTable = clone.querySelector('#hisab-table');
            if (hTable && hTable.parentElement) hTable.parentElement.remove();
        }
        if (!wantPartner && !wantCapital) {
            const ps = clone.querySelector('#partner-section');
            if (ps) ps.remove();
        }


                const includeDetailList = wantPartner;
        const pSec = clone.querySelector('#partner-section');
        if (pSec) {
            pSec.setAttribute('open', 'true');
            pSec.style.background = '#ffffff';
            pSec.style.border = '1.2pt solid #000000';
            pSec.style.marginTop = '12px';
            pSec.style.padding = '8px';
            pSec.style.width = '100%';
            pSec.style.marginBottom = '25px';

            const pTitle = pSec.querySelector('h3');
            if (pTitle) pTitle.style.setProperty('font-size', '15pt', 'important');


                        const sumTable = pSec.querySelector('#partner-summary-table');
            if (sumTable) {
                sumTable.style.setProperty('width', '100%', 'important');
                sumTable.style.setProperty('table-layout', 'auto', 'important');
            }

            pSec.querySelectorAll('#partner-summary-table th').forEach(th => {
                th.style.setProperty('font-size', '10.5pt', 'important');
                th.style.setProperty('padding', '4px 2px', 'important');
                th.style.setProperty('white-space', 'normal', 'important');
                th.style.setProperty('line-height', '1.2', 'important');
                th.style.setProperty('height', 'auto', 'important');
            });

            pSec.querySelectorAll('#partner-summary-table td').forEach(td => {
                td.style.setProperty('font-size', '11pt', 'important');
                td.style.setProperty('padding', '4px 3px', 'important');
                td.style.setProperty('line-height', '1.25', 'important');
                td.style.setProperty('height', 'auto', 'important');
                if (td.cellIndex === 0) {
                    td.style.setProperty('white-space', 'normal', 'important');
                    td.style.setProperty('min-width', '85px', 'important');
                } else {
                    td.style.setProperty('white-space', 'nowrap', 'important');
                }
            });

                pSec.querySelectorAll('#partner-summary-table td[data-short]').forEach(td => {
                const shortName = td.getAttribute('data-short');
                if (shortName) td.textContent = shortName;
            });


            const detailWrapper = pSec.querySelector('#partner-detail-wrapper');
            if (!includeDetailList) {
                if (detailWrapper) detailWrapper.remove();
            } else {
                const detailBox = pSec.querySelector('#partner-detail-box');
                if (detailBox) detailBox.setAttribute('open', 'true');

                const detailSummary = pSec.querySelector('#partner-detail-box summary');
                if (detailSummary) {
                    detailSummary.style.setProperty('font-size', '15pt', 'important');
                    detailSummary.style.setProperty('margin-top', '10px', 'important');
                    detailSummary.style.setProperty('margin-bottom', '6px', 'important');
                    detailSummary.style.setProperty('color', '#000000', 'important');
                }

                // প্রিন্টে বিস্তারিত তালিকা থেকে অ্যাকশন কলাম (এডিট/মুছুন) সম্পূর্ণ বাদ দেওয়া
                pSec.querySelectorAll('#partner-detail-table tr').forEach(row => {
                    if (row.cells.length > 6) row.deleteCell(6);
                });

                pSec.querySelectorAll('#partner-detail-table th').forEach(th => {
                    th.style.setProperty('font-size', '14pt', 'important');
                    th.style.setProperty('text-align', 'center', 'important');
                    th.style.setProperty('white-space', 'nowrap', 'important');
                    th.style.setProperty('padding', '5px 4px', 'important');
                    th.style.setProperty('height', 'auto', 'important');
                });

               pSec.querySelectorAll('#partner-detail-table td').forEach(td => {
   				 td.style.setProperty('font-size', '14pt', 'important');
    			td.style.setProperty('white-space', 'nowrap', 'important');
    			td.style.setProperty('padding', '4px 6px', 'important');
    			td.style.setProperty('height', 'auto', 'important');
    			td.style.setProperty('text-align', 'center', 'important');
});
            }

                        // ===== প্রিন্টে পার্টনার অংশ পাতায় ভাগ হওয়ার নিয়ম =====
            // details-কে সাধারণ div বানানো, যাতে পাতা ভাগের নিয়ম ঠিকমতো কাজ করে
            const toDiv = function(el) {
                const div = document.createElement('div');
                div.id = el.id;
                div.style.cssText = el.style.cssText;
                while (el.firstChild) div.appendChild(el.firstChild);
                el.replaceWith(div);
                return div;
            };
            const pBox = toDiv(pSec);
            pBox.style.setProperty('box-decoration-break', 'clone');
            pBox.style.setProperty('-webkit-box-decoration-break', 'clone');
            pBox.style.setProperty('padding-bottom', '26px', 'important');

            // ১. শিরোনাম + সামারি টেবিল একসাথে থাকবে, না ধরলে পুরোটা পরের পাতায় যাবে
            const keepBlock = document.createElement('div');
            keepBlock.style.cssText = 'break-inside:avoid; page-break-inside:avoid;';
            const pHead = pBox.querySelector(':scope > summary');
        
            pBox.insertBefore(keepBlock, pBox.firstChild);
            if (pHead) keepBlock.appendChild(pHead);
            if (wantCapital) {
                if (sumTable) keepBlock.appendChild(sumTable.parentElement);
            } else {
                // শুধু বিস্তারিত তালিকা চাইলে মূলধনের শিরোনাম ও টেবিল বাদ
                if (pHead) pHead.remove();
                if (sumTable && sumTable.parentElement) sumTable.parentElement.remove();
            }

            // ২. বিস্তারিত তালিকার শিরোনাম তালিকার সাথে লেগে থাকবে,
            //    তালিকা লম্বা হলে পাতা ধরে গড়িয়ে যাবে (হেডার প্রতি পাতায় আসবে)
            const dBox = pBox.querySelector('#partner-detail-box');
            if (dBox) {
                const dDiv = toDiv(dBox);
                const dHead = dDiv.querySelector(':scope > summary');
                if (dHead) {
                    dHead.style.setProperty('break-after', 'avoid', 'important');
                    dHead.style.setProperty('page-break-after', 'avoid', 'important');
                }
            }

            // প্রতি পাতার নিচে ফুটারের জন্য ফাঁকা জায়গা রাখতে একটা মোড়ক টেবিলে বসানো
            const pWrap = document.createElement('table');
            pWrap.className = 'print-wrap';
            pWrap.innerHTML = '<tbody><tr><td></td></tr></tbody><tfoot><tr><td class="print-wrap-gap"></td></tr></tfoot>';
            pWrap.querySelector('tbody td').appendChild(pBox);
            clone.appendChild(pWrap);
        }


        const cashBadgePrint = clone.querySelector('#cash-in-hand-badge');
        if (cashBadgePrint) {
            cashBadgePrint.style.background = '#f0f0f0';
            cashBadgePrint.style.color = '#000000';
            cashBadgePrint.style.border = '1pt solid #000000';
            cashBadgePrint.style.setProperty('font-size', '10.5pt', 'important');
            cashBadgePrint.style.setProperty('padding', '3px 8px', 'important');
        }
        const totalDepPrint = clone.querySelector('#total-deposit-badge');
        if (totalDepPrint) {
            totalDepPrint.style.background = '#f0f0f0';
            totalDepPrint.style.color = '#000000';
            totalDepPrint.style.border = '1pt solid #000000';
            totalDepPrint.style.setProperty('font-size', '10.5pt', 'important');
            totalDepPrint.style.setProperty('padding', '3px 8px', 'important');
        }


        const printFeedDiv = clone.querySelector('#feed-stock div');
        if (printFeedDiv) {
            printFeedDiv.style.fontSize = '8.5pt';
            printFeedDiv.style.lineHeight = '1.25';
            printFeedDiv.style.whiteSpace = 'nowrap';
        }
        const printBalanceHeader = clone.querySelector('#balance-box h4');
        if (printBalanceHeader) {
            printBalanceHeader.style.removeProperty('background');
            printBalanceHeader.style.removeProperty('color');
            printBalanceHeader.style.borderRadius = '0';
            printBalanceHeader.style.padding = '';
            printBalanceHeader.style.borderBottom = '';
        }

        const oldFrame = document.getElementById('secure-print-frame');
        if (oldFrame) oldFrame.remove();

        const iframe = document.createElement('iframe');
        iframe.id = 'secure-print-frame';
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const doc = iframe.contentWindow.document;
                doc.open();
        doc.write(`
            <!DOCTYPE html>
            <html lang="bn">
                       <head>
                <meta charset="UTF-8">
                <title>${printFileName}</title>
              <link rel="stylesheet" href="${'https://' + 'fonts.maateen.me' + '/nikosh/font.css'}">

	 <style>
                 
		  @page {
                        size: A4 portrait;
                        margin: 12mm 12mm 16mm 12mm;
                    }
                    * {
                        box-sizing: border-box;
                        font-family: 'Nikosh', 'SolaimanLipi', 'Arial', sans-serif !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
						color: #000000 !important;
                    }
                    html, body {
                        margin: 0;
                        padding: 0;
                        width: 100%;
                        background: #ffffff !important;
                        color: #000000 !important;
                        font-family: 'Nikosh', 'SolaimanLipi', 'Arial', sans-serif !important;
                    }

                    .container {
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        padding: 0 3px 0 0 !important;
                        background: #ffffff !important;
                        border: none !important;
                        box-shadow: none !important;
                    }
                    .farm-header {
                        text-align: center;
                        margin: 0 0 8px 0 !important;
                    }
                    .farm-header h1 {
                        color: #000000 !important;
                        font-size: 24pt !important;
                        font-weight: bold !important;
                        margin: 0 !important;
                    }
                    .print-batch-title {
                        display: block !important;
                        font-size: 18pt !important;
                        font-weight: bold !important;
                        color: #000000 !important;
                        margin-top: 3px !important;
                    }
                    .brand-bar {
                        display: flex !important;
                        align-items: center;
                        justify-content: center;
                        gap: 14px;
                        margin: 0 0 2px 0;
                    }
                    .brand-emblem {
                        display: block;
                        height: 62px;
                        width: auto;
                        filter: grayscale(100%);
                    }
                    .emblem-dark {
                        display: none !important;
                    }
                    .brand-text {
                        text-align: left;
                        line-height: 1.2;
                    }
                    .brand-text h1 {
                        margin: 0 !important;
                    }
                    .brand-tagline {
                        font-size: 9pt;
                        font-weight: bold;
                        letter-spacing: 1.6px;
                        margin-top: 2px;
                        white-space: nowrap;
                    }
                    .header-graphic {
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        gap: 10px;
                        margin-top: 6px !important;
                    }
                    .header-line-left, .header-line-right {
                        height: 1.5px;
                        width: 120px;
                        background: #000000 !important;
                    }
                    .header-emblem {
                        display: inline-flex;
                        align-items: center;
                        gap: 5px;
                    }
                    .emblem-dot {
                        width: 5px;
                        height: 5px;
                        background: #000000 !important;
                        border-radius: 50%;
                    }
                    .emblem-diamond {
                        width: 8px;
                        height: 8px;
                        background: #000000 !important;
                        transform: rotate(45deg);
                    }
                                        .dashboard-grid {
                        display: grid !important;
                        grid-template-columns: 1fr 1fr 1.15fr 1.25fr 1.55fr !important;
                        gap: 5px !important;
                        margin: 0 0 10px 0 !important;
                        width: 100% !important;
                    }
                    .card {
                        min-width: 0 !important;
                        background: #ffffff !important;
                        color: #000000 !important;
                        border: 1.2pt solid #000000 !important;
                        border-radius: 6px !important;
                        padding: 5px 3px !important;
                        text-align: center !important;
                        box-shadow: none !important;
                        display: flex !important;
                        flex-direction: column !important;
                        justify-content: space-between !important;
                    }
                    .card h4 {
                        color: #000000 !important;
                        font-size: 10.5pt !important;
                        font-weight: bold !important;
                        margin: 0 0 4px 0 !important;
                        padding-bottom: 3px !important;
                        border-bottom: 0.8pt solid #666666 !important;
                        white-space: nowrap !important;
                    }
                    .card h4 span {
                        font-size: 8.5pt !important;
                    }
                    .card p {
                        color: #000000 !important;
                        font-size: 11.5pt !important;
                        font-weight: bold !important;
                        margin: auto 0 !important;
                        white-space: nowrap !important;
                    }
                    #feed-stock div {
                        font-size: 7.5pt !important;
                        line-height: 1.25 !important;
                        color: #000000 !important;
                        white-space: nowrap !important;
                        text-align: left !important;
                    }


                    .table-header {
                        margin: 0 0 5px 0 !important;
                    }
                    .table-header h3 {
                        color: #000000 !important;
                        font-size: 16pt !important;
                        font-weight: bold !important;
                        margin: 0 !important;
                    }
                    div[style*="overflow-x"] {
                        overflow: visible !important;
                        width: 100% !important;
                    }
                    table {
                        width: 100% !important;
                        max-width: 100% !important;
                        table-layout: auto !important;
                        border-collapse: collapse !important;
                        font-family: 'Nikosh', 'SolaimanLipi', 'Kalpurush', 'Arial', sans-serif !important;
                        font-size: 11.5pt !important;
                        color: #000000 !important;
                    }
                    thead {
                        display: table-header-group;
                    }
                    tr {
                        page-break-inside: avoid;
                        break-inside: avoid;
                        height: auto !important;
                    }
                    th {
                        background-color: #f0f0f0 !important;
                        color: #000000 !important;
                        border: 1pt solid #000000 !important;
                        padding: 4px 3px !important;
                        font-family: 'Nikosh', 'SolaimanLipi', 'Kalpurush', 'Arial', sans-serif !important;
                        font-size: 11.5pt !important;
                        font-weight: bold !important;
                        text-align: center !important;
                        white-space: nowrap !important;
                    }
                    td {
                        color: #000000 !important;
                        border: 1pt solid #000000 !important;
                        padding: 3.5px 4px !important;
                        font-family: 'Nikosh', 'SolaimanLipi', 'Kalpurush', 'Arial', sans-serif !important;
                        font-size: 11.5pt !important;
                        vertical-align: middle !important;
                        white-space: normal !important;
                        word-break: break-word !important;
                        height: auto !important;
                    }

                    td:first-child, th:first-child {
                        text-align: center !important;
                        width: 48px !important;
                        white-space: nowrap !important;
                    }
					td:nth-child(2), td:nth-child(5), td:nth-child(6) {
   					 white-space: nowrap !important;
					}
					td:nth-child(5), td:nth-child(6) {
   					 text-align: left !important;
					}


                    .badge-in, .badge-out, .badge-stock {
                        color: #000000 !important;
                        font-weight: bold !important;
                    }
                    table.print-wrap {
                        border: 0 !important;
                    }
                    table.print-wrap > tbody > tr,
                    table.print-wrap > tfoot > tr {
                        break-inside: auto !important;
                        page-break-inside: auto !important;
                    }
                    table.print-wrap > tbody > tr > td,
                    table.print-wrap > tfoot > tr > td {
                        border: 0 !important;
                        padding: 0 !important;
                        width: auto !important;
                        text-align: left !important;
                        white-space: normal !important;
                    }
                    table.print-wrap > tfoot > tr > td.print-wrap-gap {
                        height: 20px !important;
                    }
                    table.print-wrap > tfoot {
                        display: table-footer-group !important;
                    }
                    .print-only-tfoot {
                        display: table-footer-group !important;
                    }
                                        .print-only-tfoot td {
                        border: none !important;
                        height: 18px !important;
                    }
                    @media print {
                        .vector-footer {
                            position: fixed !important;
                            bottom: 0mm !important;
                            right: 0mm !important;
                            left: 0 !important;
                            width: 100% !important;
                            text-align: right !important;
                            font-size: 7.5pt !important;
                            color: #000000 !important;
                            background: transparent !important;
                            z-index: 9999 !important;
                        }
                    }
                    .vector-footer {
                        position: fixed;
                        bottom: 0mm;
                        right: 0mm;
                        left: 0;
                        width: 100%;
                        text-align: right;
                        font-size: 7.5pt;
                        color: #000000;
                        background: transparent;
                        z-index: 9999;
                    }
                    .vector-footer span {
                        font-weight: bold !important;
                    }
                </style>

            </head>
            <body>
                ${clone.outerHTML}
                <div class="vector-footer">Developed by <span>Mahbub Alam Bulbul</span></div>
            </body>
            </html>
        `);
        doc.close();

               iframe.onload = function() {
            setTimeout(() => {
                const oldTitle = document.title;
                let restored = false;
                const restoreTitle = function() {
                    if (restored) return;
                    restored = true;
                    document.title = oldTitle;
                };
                document.title = printFileName;
                iframe.contentWindow.addEventListener('afterprint', restoreTitle);
                window.addEventListener('afterprint', restoreTitle, { once: true });

                iframe.contentWindow.focus();
                iframe.contentWindow.print();
                setTimeout(restoreTitle, 5000);
            }, 200);
        };
    }


