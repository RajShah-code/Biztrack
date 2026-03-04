/**
 * BizTrack — UI Utilities v2
 * Toast, Modal, Sidebar, Theme, Typeahead
 */

// =============================================
// TOAST
// =============================================
const Toast = (() => {
    function _ensureContainer() {
        let c = document.getElementById('toast-container');
        if (!c) { c = document.createElement('div'); c.id = 'toast-container'; document.body.appendChild(c); }
        return c;
    }
    function show(message, type = 'default', duration = 3200) {
        const container = _ensureContainer();
        const icons = { success: '✅', error: '❌', warning: '⚠️', default: 'ℹ️' };
        const el = document.createElement('div');
        el.className = `toast toast-${type}`;
        el.innerHTML = `<span class="toast-icon">${icons[type] || icons.default}</span><span class="toast-msg">${message}</span>`;
        container.appendChild(el);
        setTimeout(() => { el.classList.add('toast-hide'); el.addEventListener('animationend', () => el.remove()); }, duration);
    }
    return {
        success: (m) => show(m, 'success'),
        error: (m) => show(m, 'error'),
        warning: (m) => show(m, 'warning'),
        info: (m) => show(m, 'default'),
    };
})();

// =============================================
// MODAL
// =============================================
const Modal = (() => {
    function open(id) { const el = document.getElementById(id); if (el) el.classList.add('open'); }
    function close(id) { const el = document.getElementById(id); if (el) el.classList.remove('open'); }

    function confirm(title, message, onYes, dangerBtn = true) {
        let overlay = document.getElementById('_confirm_modal');
        if (overlay) overlay.remove();
        overlay = document.createElement('div');
        overlay.id = '_confirm_modal';
        overlay.className = 'modal-overlay open';
        overlay.innerHTML = `
          <div class="modal-box" style="max-width:420px">
            <div class="modal-header">
              <h3 class="modal-title">${title}</h3>
              <button class="modal-close" id="_cm_cancel">✕</button>
            </div>
            <p style="color:var(--text-muted);font-size:.9rem;line-height:1.6">${message}</p>
            <div class="modal-footer">
              <button class="btn btn-ghost" id="_cm_no">Cancel</button>
              <button class="btn ${dangerBtn ? 'btn-danger' : 'btn-primary'}" id="_cm_yes">Confirm</button>
            </div>
          </div>`;
        document.body.appendChild(overlay);
        const _close = () => overlay.remove();
        overlay.querySelector('#_cm_cancel').onclick = _close;
        overlay.querySelector('#_cm_no').onclick = _close;
        overlay.querySelector('#_cm_yes').onclick = () => { onYes(); _close(); };
        overlay.addEventListener('click', (e) => { if (e.target === overlay) _close(); });
    }

    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) e.target.classList.remove('open');
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') document.querySelectorAll('.modal-overlay.open').forEach(m => m.classList.remove('open'));
    });

    return { open, close, confirm };
})();

// =============================================
// SIDEBAR
// =============================================
const Sidebar = (() => {
    function init() {
        const hamburger = document.getElementById('hamburger');
        const sidebar = document.getElementById('sidebar');
        const overlay = document.getElementById('sidebar-overlay');
        if (!hamburger || !sidebar) return;
        hamburger.addEventListener('click', () => {
            sidebar.classList.toggle('open');
            if (overlay) overlay.classList.toggle('open');
        });
        if (overlay) {
            overlay.addEventListener('click', () => {
                sidebar.classList.remove('open');
                overlay.classList.remove('open');
            });
        }
    }
    return { init };
})();

// =============================================
// THEME
// =============================================
const Theme = (() => {
    function init() {
        const saved = Storage.getTheme();
        if (saved === 'light') document.body.classList.add('light-mode');
        _updateBtn();
        document.querySelectorAll('.theme-toggle').forEach(btn => btn.addEventListener('click', toggle));
    }
    function toggle() {
        document.body.classList.toggle('light-mode');
        const isLight = document.body.classList.contains('light-mode');
        Storage.setTheme(isLight ? 'light' : 'dark');
        _updateBtn();
    }
    function _updateBtn() {
        const isLight = document.body.classList.contains('light-mode');
        document.querySelectorAll('.theme-toggle').forEach(btn => {
            btn.textContent = isLight ? '🌙' : '☀️';
            btn.title = isLight ? 'Switch to dark mode' : 'Switch to light mode';
        });
    }
    return { init, toggle };
})();

// =============================================
// SIDEBAR USER CHIP
// =============================================
function initSidebarUser() {
    // Always read fresh from localStorage to avoid bfcache stale data
    const user = Storage.getSession();
    if (!user) return;

    const nameEl = document.getElementById('sidebar-user-name');
    const roleEl = document.getElementById('sidebar-user-role');
    const avatarEl = document.getElementById('sidebar-avatar');

    if (nameEl) nameEl.textContent = user.name;
    if (roleEl) roleEl.textContent = user.firmName || user.email;

    // Show Google profile picture if available
    if (avatarEl) {
        if (user.picture) {
            avatarEl.innerHTML = `<img src="${user.picture}" alt="${user.name}" style="width:100%;height:100%;border-radius:50%;object-fit:cover">`;
        } else {
            avatarEl.textContent = user.name.charAt(0).toUpperCase();
        }
    }

    // Make user-chip clickable → settings page
    const chip = document.querySelector('.user-chip');
    if (chip) {
        chip.style.cursor = 'pointer';
        chip.title = 'Open Account Settings';
        chip.addEventListener('click', () => { window.location.href = 'settings.html'; });
    }

    document.querySelectorAll('.logout-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            Modal.confirm('Log Out', 'Are you sure you want to log out?', () => Auth.logout(), false);
        });
    });
}

// =============================================
// BfCACHE FIX — call on every protected page
// =============================================
function guardPageshow() {
    window.addEventListener('pageshow', (e) => {
        if (e.persisted) {
            // Page restored from bfcache — re-validate session
            if (!Auth.isLoggedIn()) {
                window.location.replace('login.html');
            } else {
                initSidebarUser(); // refresh user chip with current session
            }
        }
    });
}

// =============================================
// TYPEAHEAD UTILITY
// =============================================
/**
 * Attach a typeahead dropdown to a text input.
 * @param {HTMLInputElement} inputEl
 * @param {object} opts - { getData, getLabel, onSelect }
 *   getData(): returns the current array of items to search
 *   getLabel(item): display string for each item
 *   onSelect(item): called when user picks an item
 * @returns {{ hide, update }}
 */
function initTypeahead(inputEl, { getData, getLabel, onSelect }) {
    // Wrap input
    const wrapper = inputEl.parentNode;
    wrapper.style.position = 'relative';

    // Create dropdown list
    const list = document.createElement('div');
    list.className = 'typeahead-list hidden';
    wrapper.appendChild(list);

    let filtered = [];

    function show(items) {
        filtered = items;
        if (!items.length) { list.classList.add('hidden'); return; }
        list.innerHTML = items.slice(0, 12).map((item, i) =>
            `<div class="typeahead-item" data-i="${i}">${getLabel(item)}</div>`
        ).join('');
        list.classList.remove('hidden');
    }

    function hide() { list.classList.add('hidden'); }

    inputEl.addEventListener('input', () => {
        const q = inputEl.value.trim().toLowerCase();
        if (!q) { hide(); return; }
        show(getData().filter(item => getLabel(item).toLowerCase().includes(q)));
    });

    inputEl.addEventListener('focus', () => {
        if (inputEl.value.trim()) inputEl.dispatchEvent(new Event('input'));
    });

    list.addEventListener('mousedown', (e) => {
        // Use mousedown so it fires before blur hides the list
        const el = e.target.closest('[data-i]');
        if (!el) return;
        e.preventDefault();
        const item = filtered[+el.dataset.i];
        if (!item) return;
        inputEl.value = getLabel(item);
        onSelect(item);
        hide();
    });

    document.addEventListener('click', (e) => {
        if (!wrapper.contains(e.target)) hide();
    });

    // Keyboard nav
    let activeIdx = -1;
    inputEl.addEventListener('keydown', (e) => {
        const items = list.querySelectorAll('[data-i]');
        if (list.classList.contains('hidden') || !items.length) return;
        if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = Math.min(activeIdx + 1, items.length - 1); items.forEach((el, i) => el.classList.toggle('active', i === activeIdx)); }
        if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = Math.max(activeIdx - 1, 0); items.forEach((el, i) => el.classList.toggle('active', i === activeIdx)); }
        if (e.key === 'Enter' && activeIdx >= 0) { e.preventDefault(); items[activeIdx]?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); }
        if (e.key === 'Escape') hide();
    });

    return { hide };
}

// =============================================
// HELPERS
// =============================================
function formatCurrency(amount) {
    return '₹' + Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/** PDF-safe amount — no ₹ symbol (jsPDF standard fonts don't support it) */
function formatAmt(amount) {
    return 'Rs. ' + Number(amount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(isoStr) {
    if (!isoStr) return '—';
    return new Date(isoStr).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function generateBillNo() {
    const now = new Date();
    const d = now.getFullYear().toString() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
    return `BILL-${d}-${Math.floor(Math.random() * 9000 + 1000)}`;
}
