 let alertFocusTarget = null;
    let modalCallback = null;
    let modalMode = 'alert';

    function openCustomModal(options) {
        const overlay = document.getElementById('custom-alert-overlay');
        const msgEl = document.getElementById('custom-alert-msg');
        const inputEl = document.getElementById('custom-modal-input');
        const cancelBtn = document.getElementById('custom-alert-cancel');
        const okBtn = document.getElementById('custom-alert-ok');

        msgEl.textContent = options.msg || '';
        modalMode = options.mode || 'alert';
        modalCallback = options.callback || null;
        alertFocusTarget = options.focusEl || null;

        if (modalMode === 'prompt') {
            inputEl.style.display = 'block';
            inputEl.value = options.defaultValue || '';
            cancelBtn.style.display = 'inline-block';
            okBtn.textContent = 'সেভ করুন';
        } else if (modalMode === 'confirm') {
            inputEl.style.display = 'none';
            cancelBtn.style.display = 'inline-block';
            okBtn.textContent = options.okText || 'হ্যাঁ, মুছুন';
        } else {
            inputEl.style.display = 'none';
            cancelBtn.style.display = 'none';
            okBtn.textContent = 'ঠিক আছে';
        }

        overlay.style.display = 'flex';
        if (modalMode === 'prompt') {
            inputEl.focus();
            inputEl.select();
        } else {
            okBtn.focus();
        }
    }

    function handleModalOk() {
    const overlay = document.getElementById('custom-alert-overlay');
    const inputVal = document.getElementById('custom-modal-input').value;
    const cb = modalCallback;
    const mode = modalMode;
    const focusEl = alertFocusTarget;

    modalCallback = null;
    alertFocusTarget = null;
    overlay.style.display = 'none';

    if (mode === 'prompt' && cb) {
        cb(inputVal);
    } else if (mode === 'confirm' && cb) {
        cb(true);
    }

    if (focusEl) focusEl.focus();
}

    function handleModalCancel() {
        const overlay = document.getElementById('custom-alert-overlay');
        overlay.style.display = 'none';
        modalCallback = null;
        if (alertFocusTarget) {
            alertFocusTarget.focus();
            alertFocusTarget = null;
        }
    }

    window.alert = function(msg) {
        openCustomModal({ mode: 'alert', msg: msg });
    };