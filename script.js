(function() {
  'use strict';

  const ADMIN_PIN = '117511';
  const STORAGE_KEY = 'mtc_hub_license_keys_v2';
  const REDIRECT_KEY = 'mtc_hub_redirect_url';

  let keys = []; // array of { code, createdAt, validForMinutes, maxUses, used }
  let redirectUrl = '';
  let countdownInterval = null;

  // ---------- DOM ----------
  const verifyBtn = document.getElementById('verifyBtn');
  const licenseInput = document.getElementById('licenseKey');
  const messageBox = document.getElementById('messageBox');
  const adminPanelBtn = document.getElementById('adminPanelBtn');
  const pinModal = document.getElementById('pinModal');
  const pinInput = document.getElementById('pinInput');
  const pinMessage = document.getElementById('pinMessage');
  const submitPinBtn = document.getElementById('submitPinBtn');
  const cancelPinBtn = document.getElementById('cancelPinBtn');
  const adminDashboard = document.getElementById('adminDashboard');
  const closeAdminBtn = document.getElementById('closeAdminBtn');
  const adminKeyList = document.getElementById('adminKeyList');
  const newKeyInput = document.getElementById('newKeyInput');
  const newKeyValidity = document.getElementById('newKeyValidity');
  const newKeyLimit = document.getElementById('newKeyLimit');
  const addKeyBtn = document.getElementById('addKeyBtn');
  const addKeyMsg = document.getElementById('addKeyMsg');
  const totalKeysCount = document.getElementById('totalKeysCount');
  const activeKeysCount = document.getElementById('activeKeysCount');
  const redirectUrlInput = document.getElementById('redirectUrlInput');
  const saveRedirectBtn = document.getElementById('saveRedirectBtn');
  const redirectMsg = document.getElementById('redirectMsg');
  const redirectStatus = document.getElementById('redirectStatus');
  const redirectOverlay = document.getElementById('redirectOverlay');
  const redirectUrlDisplay = document.getElementById('redirectUrlDisplay');
  const countdownDisplay = document.getElementById('countdownDisplay');
  const redirectNowBtn = document.getElementById('redirectNowBtn');

  // ---------- HELPERS ----------
  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function(m) {
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[m];
    });
  }

  function isExpired(key) {
    if (!key.validForMinutes || key.validForMinutes <= 0) return false;
    return Date.now() > key.createdAt + key.validForMinutes * 60 * 1000;
  }

  function isExhausted(key) {
    if (!key.maxUses || key.maxUses <= 0) return false;
    return key.used >= key.maxUses;
  }

  function isActive(key) {
    return !isExpired(key) && !isExhausted(key);
  }

  function formatTimeRemaining(key) {
    if (!key.validForMinutes || key.validForMinutes <= 0) return 'never expires';
    const expiry = key.createdAt + key.validForMinutes * 60 * 1000;
    const diff = expiry - Date.now();
    if (diff <= 0) return 'expired';
    const mins = Math.floor(diff / 60000);
    const secs = Math.floor((diff % 60000) / 1000);
    if (mins > 0) return mins + 'm ' + secs + 's left';
    return secs + 's left';
  }

  function formatUses(key) {
    if (!key.maxUses || key.maxUses <= 0) return key.used + ' / ∞';
    return key.used + ' / ' + key.maxUses;
  }

  // ---------- STORAGE ----------
  function loadKeys() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          keys = parsed.filter(function(k) {
            return k && typeof k === 'object' && typeof k.code === 'string' && k.code.trim();
          }).map(function(k) {
            return {
              code: String(k.code).toUpperCase(),
              createdAt: typeof k.createdAt === 'number' ? k.createdAt : Date.now(),
              validForMinutes: typeof k.validForMinutes === 'number' ? k.validForMinutes : 0,
              maxUses: typeof k.maxUses === 'number' ? k.maxUses : 0,
              used: typeof k.used === 'number' ? k.used : 0
            };
          });
        } else { keys = []; }
      }
    } catch (e) { keys = []; }

    if (keys.length === 0 && !localStorage.getItem(STORAGE_KEY)) {
      keys = [
        { code: 'MTC-2026-ULTRA', createdAt: Date.now(), validForMinutes: 0, maxUses: 0, used: 0 },
        { code: 'M3TECH-VIP-2027', createdAt: Date.now(), validForMinutes: 0, maxUses: 0, used: 0 },
        { code: 'M3XPLAYZ-PRO', createdAt: Date.now(), validForMinutes: 0, maxUses: 0, used: 0 },
        { code: 'BLUE-HUB-ACCESS', createdAt: Date.now(), validForMinutes: 0, maxUses: 0, used: 0 },
        { code: 'MTC-M3-2026', createdAt: Date.now(), validForMinutes: 0, maxUses: 0, used: 0 }
      ];
      saveKeys();
    }
  }

  function saveKeys() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(keys)); } catch (e) {}
  }

  function loadRedirectUrl() {
    try {
      const stored = localStorage.getItem(REDIRECT_KEY);
      redirectUrl = (stored && stored.trim()) ? stored.trim() : '';
    } catch (e) { redirectUrl = ''; }
    if (redirectUrlInput) redirectUrlInput.value = redirectUrl;
    updateRedirectStatus();
  }

  function saveRedirectUrl(url) {
    redirectUrl = url;
    try { localStorage.setItem(REDIRECT_KEY, url); } catch (e) {}
    updateRedirectStatus();
  }

  function updateRedirectStatus() {
    if (!redirectStatus) return;
    if (redirectUrl) {
      redirectStatus.innerHTML = '<i class="fas fa-circle-check" style="color:#34d399;"></i> Active redirect: <strong>' + escapeHtml(redirectUrl) + '</strong>';
    } else {
      redirectStatus.innerHTML = '<i class="fas fa-info-circle"></i> No redirect URL set. Verified users will stay on this page.';
    }
  }

  // ---------- RENDER ----------
  function renderAdminKeys() {
    if (!adminKeyList) return;
    adminKeyList.innerHTML = '';
    if (keys.length === 0) {
      const li = document.createElement('li');
      li.style.textAlign = 'center'; li.style.color = '#5f6a7c';
      li.textContent = 'No keys yet. Create one below.';
      adminKeyList.appendChild(li);
    } else {
      keys.forEach(function(key, index) {
        const li = document.createElement('li');
        const row = document.createElement('div'); row.className = 'key-row';
        const codeSpan = document.createElement('span'); codeSpan.className = 'key-code'; codeSpan.textContent = key.code;
        const delBtn = document.createElement('button'); delBtn.className = 'delete-key';
        delBtn.innerHTML = '<i class="fas fa-trash-can"></i>'; delBtn.title = 'Delete key';
        delBtn.addEventListener('click', function(e) { e.preventDefault(); e.stopPropagation(); deleteKeyAt(index); });
        row.appendChild(codeSpan); row.appendChild(delBtn);

        const meta = document.createElement('div'); meta.className = 'key-meta';
        const expired = isExpired(key);
        const exhausted = isExhausted(key);

        const validitySpan = document.createElement('span');
        validitySpan.textContent = expired ? '⏰ expired' : (key.validForMinutes > 0 ? '⏳ ' + formatTimeRemaining(key) : '⏳ never expires');
        if (expired) validitySpan.className = 'expired';
        meta.appendChild(validitySpan);

        const usesSpan = document.createElement('span');
        usesSpan.textContent = '🔑 ' + formatUses(key);
        if (exhausted) { usesSpan.className = 'expired'; usesSpan.textContent += ' (exhausted)'; }
        else if (key.maxUses > 0) usesSpan.className = 'limit';
        meta.appendChild(usesSpan);

        const statusSpan = document.createElement('span');
        if (expired || exhausted) { statusSpan.className = 'expired'; statusSpan.textContent = '✗ inactive'; }
        else { statusSpan.className = 'valid'; statusSpan.textContent = '✓ active'; }
        meta.appendChild(statusSpan);

        li.appendChild(row); li.appendChild(meta);
        adminKeyList.appendChild(li);
      });
    }
    if (totalKeysCount) totalKeysCount.textContent = keys.length;
    if (activeKeysCount) activeKeysCount.textContent = keys.filter(isActive).length;
  }

  function deleteKeyAt(index) {
    if (index < 0 || index >= keys.length) return;
    keys.splice(index, 1); saveKeys(); renderAdminKeys();
    showInlineMsg(addKeyMsg, 'Key deleted.', 'ok');
  }

  function showInlineMsg(el, text, type) {
    if (!el) return;
    el.textContent = text;
    el.className = 'inline-msg show ' + (type === 'ok' ? 'ok' : 'err');
    clearTimeout(el._t);
    el._t = setTimeout(function() { el.className = 'inline-msg'; el.textContent = ''; }, 3000);
  }

  // ---------- CREATE KEY ----------
  function createKeyFromInputs() {
    const raw = (newKeyInput.value || '').trim().toUpperCase();
    if (!raw) { showInlineMsg(addKeyMsg, 'Please enter a key code.', 'err'); newKeyInput.focus(); return; }
    if (!/^[A-Z0-9\-_]+$/.test(raw)) { showInlineMsg(addKeyMsg, 'Only A-Z, 0-9, dash, underscore allowed.', 'err'); return; }
    const exists = keys.some(function(k) { return k.code === raw; });
    if (exists) { showInlineMsg(addKeyMsg, 'That key already exists.', 'err'); return; }

    const validity = parseInt(newKeyValidity.value, 10);
    const limit = parseInt(newKeyLimit.value, 10);
    const validMinutes = isNaN(validity) || validity < 0 ? 0 : validity;
    const maxUses = isNaN(limit) || limit < 0 ? 0 : limit;

    keys.push({
      code: raw,
      createdAt: Date.now(),
      validForMinutes: validMinutes,
      maxUses: maxUses,
      used: 0
    });
    saveKeys(); renderAdminKeys();
    newKeyInput.value = '';
    if (newKeyValidity.value === '' || isNaN(parseInt(newKeyValidity.value,10))) newKeyValidity.value = '60';
    if (newKeyLimit.value === '' || isNaN(parseInt(newKeyLimit.value,10))) newKeyLimit.value = '1';
    newKeyInput.focus();

    let desc = '✅ Key created: ' + raw;
    desc += ' · ' + (validMinutes > 0 ? validMinutes + ' min' : 'never expires');
    desc += ' · ' + (maxUses > 0 ? maxUses + ' use(s)' : 'unlimited uses');
    showInlineMsg(addKeyMsg, desc, 'ok');
  }

  if (addKeyBtn) addKeyBtn.addEventListener('click', function(e) { e.preventDefault(); createKeyFromInputs(); });
  if (newKeyInput) newKeyInput.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); createKeyFromInputs(); } });

  // ---------- SAVE REDIRECT ----------
  if (saveRedirectBtn) {
    saveRedirectBtn.addEventListener('click', function(e) {
      e.preventDefault();
      const url = (redirectUrlInput.value || '').trim();
      if (url) {
        try {
          const u = new URL(url);
          if (u.protocol !== 'http:' && u.protocol !== 'https:') {
            showInlineMsg(redirectMsg, 'URL must start with http:// or https://', 'err'); return;
          }
        } catch (err) {
          showInlineMsg(redirectMsg, 'Invalid URL. Example: https://example.com', 'err'); return;
        }
        saveRedirectUrl(url);
        showInlineMsg(redirectMsg, '✅ Redirect URL saved.', 'ok');
      } else {
        saveRedirectUrl('');
        showInlineMsg(redirectMsg, 'Redirect URL cleared.', 'ok');
      }
    });
  }

  // ---------- VERIFICATION ----------
  function showMessage(text, type) {
    messageBox.textContent = text;
    messageBox.className = 'message-box';
    if (type) messageBox.classList.add(type);
  }

  function verifyKey() {
    const rawKey = licenseInput.value.trim();
    if (!rawKey) { showMessage('⛔ Please enter a licence key.', 'error'); return; }
    const normalized = rawKey.toUpperCase().replace(/\s+/g, '');

    const found = keys.find(function(k) {
      return k.code.toUpperCase().replace(/\s+/g, '') === normalized;
    });

    if (!found) {
      showMessage('❌ Invalid licence key. Please check or get one from Discord.', 'error');
      flashInputError();
      return;
    }
    if (isExpired(found)) {
      showMessage('⏰ This licence key has expired.', 'error');
      flashInputError();
      return;
    }
    if (isExhausted(found)) {
      showMessage('🚫 This licence key has reached its usage limit.', 'error');
      flashInputError();
      return;
    }

    found.used = (found.used || 0) + 1;
    saveKeys();
    renderAdminKeys();

    if (redirectUrl) {
      showMessage('✅ Licence verified! Redirecting…', 'success');
      startRedirect(redirectUrl);
    } else {
      showMessage('✅ Licence key verified! Welcome to MTC Hub.', 'success');
      licenseInput.style.borderColor = '#34d399';
      licenseInput.style.boxShadow = '0 0 0 3px rgba(52,211,153,0.25)';
      setTimeout(function() {
        licenseInput.style.borderColor = '#2a2f38';
        licenseInput.style.boxShadow = 'inset 0 2px 5px rgba(0,0,0,0.5)';
      }, 2000);
    }
  }

  function flashInputError() {
    licenseInput.style.borderColor = '#f87171';
    licenseInput.style.boxShadow = '0 0 0 3px rgba(248,113,113,0.25)';
    setTimeout(function() {
      licenseInput.style.borderColor = '#2a2f38';
      licenseInput.style.boxShadow = 'inset 0 2px 5px rgba(0,0,0,0.5)';
    }, 2000);
  }

  // ---------- REDIRECT ----------
  function startRedirect(url) {
    stopCountdown();
    redirectUrlDisplay.textContent = url;
    let remaining = 5;
    countdownDisplay.textContent = remaining;
    redirectOverlay.classList.add('active');

    countdownInterval = setInterval(function() {
      remaining--;
      if (remaining <= 0) {
        stopCountdown();
        window.location.href = url;
      } else {
        countdownDisplay.textContent = remaining;
      }
    }, 1000);

    redirectNowBtn.onclick = function() {
      stopCountdown();
      window.location.href = url;
    };
  }

  function stopCountdown() {
    if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
  }

  verifyBtn.addEventListener('click', verifyKey);
  licenseInput.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); verifyKey(); } });
  licenseInput.addEventListener('input', function() {
    if (messageBox.textContent) { messageBox.textContent = ''; messageBox.className = 'message-box'; }
    licenseInput.style.borderColor = '#2a2f38';
    licenseInput.style.boxShadow = 'inset 0 2px 5px rgba(0,0,0,0.5)';
  });

  // ---------- PIN / ADMIN ----------
  function openPinModal() {
    pinModal.classList.add('active');
    pinInput.value = ''; pinMessage.textContent = '';
    setTimeout(function() { pinInput.focus(); }, 50);
  }
  function closePinModal() {
    pinModal.classList.remove('active');
    pinInput.value = ''; pinMessage.textContent = '';
  }
  function verifyPin() {
    const entered = pinInput.value.trim();
    if (!entered) { pinMessage.textContent = 'Please enter the PIN.'; return; }
    if (entered === ADMIN_PIN) {
      pinMessage.textContent = '';
      closePinModal();
      adminDashboard.classList.add('active');
      renderAdminKeys();
      if (redirectUrlInput) redirectUrlInput.value = redirectUrl;
      updateRedirectStatus();
      document.getElementById('verifyCard').style.opacity = '0.3';
      document.getElementById('verifyCard').style.pointerEvents = 'none';
    } else {
      pinMessage.textContent = 'Invalid PIN. Access denied.';
      pinInput.value = ''; pinInput.focus();
    }
  }
  function closeAdminDashboard() {
    adminDashboard.classList.remove('active');
    document.getElementById('verifyCard').style.opacity = '1';
    document.getElementById('verifyCard').style.pointerEvents = 'auto';
  }

  adminPanelBtn.addEventListener('click', openPinModal);
  submitPinBtn.addEventListener('click', verifyPin);
  cancelPinBtn.addEventListener('click', closePinModal);
  pinInput.addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); verifyPin(); } });
  pinModal.addEventListener('click', function(e) { if (e.target === pinModal) closePinModal(); });
  closeAdminBtn.addEventListener('click', closeAdminDashboard);

  // ---------- INIT ----------
  loadKeys();
  loadRedirectUrl();
  renderAdminKeys();
  adminDashboard.classList.remove('active');
  messageBox.textContent = '';

  setInterval(function() {
    if (adminDashboard.classList.contains('active')) renderAdminKeys();
  }, 30000);
})();
