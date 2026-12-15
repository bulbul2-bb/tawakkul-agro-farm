// ================= অ্যাপ চালু করা =================
// এই ফাইল সবার শেষে লোড হয়, যাতে অন্য সব ফাইলের ফাংশন তৈরি থাকে।

renderBatchSelector();
updatePlaceholders();
renderDashboardAndTable();

(function loadHtml2Canvas() {
    const s = document.createElement('script');
    s.src = 'https://' + 'cdn.jsdelivr.net' + '/npm/html2canvas@1.4.1/dist/html2canvas.min.js';
    document.head.appendChild(s);
})();

// Nikosh ফন্ট লোড করার কোড
(function loadNikoshFont() {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://' + 'fonts.maateen.me' + '/nikosh/font.css';
    document.head.appendChild(link);
})();
document.addEventListener('DOMContentLoaded', function () {
  const themeBtn = document.getElementById('themeToggle');
  if (!themeBtn) return;

  function applyTheme(t) {
    document.documentElement.classList.toggle('dark', t === 'dark');
    themeBtn.textContent = t === 'dark' ? '☀️' : '🌙';
  }

  applyTheme(localStorage.getItem('theme') || 'light');

  themeBtn.addEventListener('click', function () {
    const t = document.documentElement.classList.contains('dark') ? 'light' : 'dark';
    localStorage.setItem('theme', t);
    applyTheme(t);
  });
});
