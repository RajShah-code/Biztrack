/**
 * BizTrack — Storage Module (v3 – Google Drive)
 *
 * Per-user data isolation via Google Drive appDataFolder.
 * Data categories (products, customers, bills, settings) are stored as
 * individual JSON files inside the user's hidden appDataFolder.
 *
 * Local cache (sessionStorage) is used for fast reads; writes go to both
 * the cache AND Google Drive.
 *
 * Session & Theme stay in localStorage (ephemeral / preferences).
 */

const Storage = (() => {
  /* ── global localStorage keys (local-only) ── */
  const GLOBAL_KEYS = {
    SESSION: 'biz_session',
    THEME: 'biz_theme',
  };

  /* ── cache keys (sessionStorage) ── */
  const CACHE_PREFIX = 'biz_cache_';

  /* ── Drive file names inside appDataFolder ── */
  const DRIVE_FILES = {
    PRODUCTS: 'biztrack_products.json',
    CUSTOMERS: 'biztrack_customers.json',
    BILLS: 'biztrack_bills.json',
    SETTINGS: 'biztrack_settings.json',
  };

  // ──────────────────────────────────────────────
  //  LOW-LEVEL  localStorage / sessionStorage
  // ──────────────────────────────────────────────
  function get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { console.error('Storage.get', e); return null; }
  }
  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) { console.error('Storage.set', e); return false; }
  }
  function remove(key) { localStorage.removeItem(key); }

  function cacheGet(suffix) {
    try {
      const raw = sessionStorage.getItem(CACHE_PREFIX + suffix);
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  }
  function cacheSet(suffix, data) {
    try { sessionStorage.setItem(CACHE_PREFIX + suffix, JSON.stringify(data)); }
    catch (e) { console.warn('cacheSet', e); }
  }

  // ──────────────────────────────────────────────
  //  GOOGLE DRIVE  helpers
  // ──────────────────────────────────────────────
  function _token() {
    const s = get(GLOBAL_KEYS.SESSION);
    return s ? s.accessToken : null;
  }

  /** Dispatch a custom event so pages can react to auth expiry */
  function _signalAuthExpired() {
    document.dispatchEvent(new CustomEvent('biz:authExpired'));
  }

  /** List files in appDataFolder, optionally filtered by name */
  async function _driveFind(fileName) {
    const token = _token();
    if (!token) return null;
    const q = encodeURIComponent(`name='${fileName}'`);
    let res;
    try {
      res = await fetch(
        `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name)`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (e) { console.error('Drive find network error', e); return null; }
    if (res.status === 401) { console.warn('Drive: token expired'); _signalAuthExpired(); return null; }
    if (!res.ok) { console.error('Drive find error', res.status); return null; }
    const data = await res.json();
    return data.files && data.files.length > 0 ? data.files[0] : null;
  }

  /** Read JSON content from a Drive file */
  async function _driveRead(fileId) {
    const token = _token();
    if (!token) return null;
    let res;
    try {
      res = await fetch(
        `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
    } catch (e) { console.error('Drive read network error', e); return null; }
    if (res.status === 401) { console.warn('Drive: token expired'); _signalAuthExpired(); return null; }
    if (!res.ok) { console.error('Drive read error', res.status); return null; }
    return res.json();
  }

  /** Create or update a JSON file in appDataFolder */
  async function _driveWrite(fileName, data) {
    const token = _token();
    if (!token) return false;

    const existing = await _driveFind(fileName);
    const jsonBody = JSON.stringify(data);

    if (existing) {
      // PATCH (update existing file content)
      const res = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${existing.id}?uploadType=media`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: jsonBody,
        }
      );
      return res.ok;
    } else {
      // Create new file in appDataFolder
      const metadata = {
        name: fileName,
        parents: ['appDataFolder'],
        mimeType: 'application/json',
      };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', new Blob([jsonBody], { type: 'application/json' }));

      const res = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        }
      );
      return res.ok;
    }
  }

  /** Delete a file from appDataFolder */
  async function _driveDelete(fileName) {
    const token = _token();
    if (!token) return;
    const file = await _driveFind(fileName);
    if (!file) return;
    await fetch(`https://www.googleapis.com/drive/v3/files/${file.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
  }

  // ──────────────────────────────────────────────
  //  SYNC – load from Drive into local cache
  // ──────────────────────────────────────────────
  let _synced = false;

  /** Call once after login — pull all data from Drive into cache */
  async function syncFromDrive() {
    const promises = Object.entries(DRIVE_FILES).map(async ([key, fname]) => {
      const file = await _driveFind(fname);
      if (file) {
        const data = await _driveRead(file.id);
        if (data !== null) cacheSet(key, data);
      } else {
        cacheSet(key, key === 'SETTINGS' ? {} : []);
      }
    });
    await Promise.all(promises);
    _synced = true;
  }

  function isSynced() { return _synced; }

  /** Push a category back to Drive (fire-and-forget + cache) */
  function _persist(driveKey, data) {
    cacheSet(driveKey, data);
    _driveWrite(DRIVE_FILES[driveKey], data).catch(e => console.error('Drive persist error', e));
  }

  // ──────────────────────────────────────────────
  //  SESSION  (localStorage — ephemeral)
  // ──────────────────────────────────────────────
  function getSession() { return get(GLOBAL_KEYS.SESSION); }
  function setSession(session) { return set(GLOBAL_KEYS.SESSION, session); }
  function clearSession() {
    remove(GLOBAL_KEYS.SESSION);
    // Clear cache
    Object.keys(DRIVE_FILES).forEach(k => {
      try { sessionStorage.removeItem(CACHE_PREFIX + k); } catch { }
    });
    _synced = false;
  }

  // ──────────────────────────────────────────────
  //  PRODUCTS  (cached + Drive)
  // ──────────────────────────────────────────────
  function getProducts() { return cacheGet('PRODUCTS') || []; }
  function setProducts(products) { _persist('PRODUCTS', products); }
  function addProduct(product) {
    const list = getProducts();
    product.id = genId();
    product.createdAt = new Date().toISOString();
    list.push(product);
    setProducts(list);
    return product;
  }
  function updateProduct(id, data) {
    const list = getProducts();
    const idx = list.findIndex(p => p.id === id);
    if (idx === -1) return false;
    list[idx] = { ...list[idx], ...data, updatedAt: new Date().toISOString() };
    setProducts(list);
    return true;
  }
  function deleteProduct(id) { setProducts(getProducts().filter(p => p.id !== id)); }

  // ──────────────────────────────────────────────
  //  CUSTOMERS  (cached + Drive)
  // ──────────────────────────────────────────────
  function getCustomers() { return cacheGet('CUSTOMERS') || []; }
  function setCustomers(customers) { _persist('CUSTOMERS', customers); }
  function addCustomer(customer) {
    const list = getCustomers();
    customer.id = genId();
    customer.createdAt = new Date().toISOString();
    customer.billIds = [];
    list.push(customer);
    setCustomers(list);
    return customer;
  }
  function updateCustomer(id, data) {
    const list = getCustomers();
    const idx = list.findIndex(c => c.id === id);
    if (idx === -1) return false;
    list[idx] = { ...list[idx], ...data, updatedAt: new Date().toISOString() };
    setCustomers(list);
    return true;
  }
  function deleteCustomer(id) { setCustomers(getCustomers().filter(c => c.id !== id)); }
  function findCustomerById(id) { return getCustomers().find(c => c.id === id) || null; }

  // ──────────────────────────────────────────────
  //  BILLS  (cached + Drive)
  // ──────────────────────────────────────────────
  function getBills() { return cacheGet('BILLS') || []; }
  function setBills(bills) { _persist('BILLS', bills); }
  function addBill(bill) {
    const bills = getBills();
    bills.push(bill);
    setBills(bills);
    // link bill to customer
    const customers = getCustomers();
    const cidx = customers.findIndex(c => c.id === bill.customerId);
    if (cidx !== -1) {
      if (!Array.isArray(customers[cidx].billIds)) customers[cidx].billIds = [];
      customers[cidx].billIds.push(bill.id);
      setCustomers(customers);
    }
    return bill;
  }
  function getBillsByCustomer(customerId) {
    return getBills().filter(b => b.customerId === customerId);
  }
  function updateBill(id, data) {
    const bills = getBills();
    const idx = bills.findIndex(b => b.id === id);
    if (idx === -1) return false;
    bills[idx] = { ...bills[idx], ...data };
    setBills(bills);
    return true;
  }
  function deleteBill(id) {
    const bill = getBills().find(b => b.id === id);
    if (bill) {
      updateCustomer(bill.customerId, {
        billIds: (findCustomerById(bill.customerId)?.billIds || []).filter(bid => bid !== id)
      });
    }
    setBills(getBills().filter(b => b.id !== id));
  }

  // ──────────────────────────────────────────────
  //  SETTINGS  (cached + Drive)
  // ──────────────────────────────────────────────
  function getSettings() { return cacheGet('SETTINGS') || {}; }
  function setSettings(settings) { _persist('SETTINGS', settings); }
  function updateSettings(patch) {
    setSettings({ ...getSettings(), ...patch });
  }

  // ──────────────────────────────────────────────
  //  THEME  (localStorage only — local pref)
  // ──────────────────────────────────────────────
  function getTheme() { return get(GLOBAL_KEYS.THEME) || 'dark'; }
  function setTheme(theme) { set(GLOBAL_KEYS.THEME, theme); }

  // ──────────────────────────────────────────────
  //  UTILS
  // ──────────────────────────────────────────────
  function genId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 7);
  }

  function getStats() {
    const products = getProducts();
    const customers = getCustomers();
    const bills = getBills();
    const revenue = bills.reduce((sum, b) => sum + (b.grandTotal || 0), 0);
    return { products: products.length, customers: customers.length, bills: bills.length, revenue };
  }

  // ──────────────────────────────────────────────
  //  DELETE ALL DATA from Drive (account deletion)
  // ──────────────────────────────────────────────
  async function deleteAllDriveData() {
    const promises = Object.values(DRIVE_FILES).map(fname => _driveDelete(fname));
    await Promise.all(promises);
    clearSession();
  }

  /* ── public API ── */
  return {
    KEYS: GLOBAL_KEYS,
    get, set, remove, genId,
    // Session
    getSession, setSession, clearSession,
    // Drive sync
    syncFromDrive, isSynced,
    // Products
    getProducts, setProducts, addProduct, updateProduct, deleteProduct,
    // Customers
    getCustomers, setCustomers, addCustomer, updateCustomer, deleteCustomer, findCustomerById,
    // Bills
    getBills, setBills, addBill, getBillsByCustomer, updateBill, deleteBill,
    // Settings
    getSettings, setSettings, updateSettings,
    // Theme
    getTheme, setTheme,
    // Stats
    getStats,
    // Cleanup
    deleteAllDriveData,
  };
})();
