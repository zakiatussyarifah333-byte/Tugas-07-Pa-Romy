/**
 * Invenza - Logika Aplikasi & Manajemen Antarmuka
 * Author : Siti Nor Zakiatus Syarifah
 * Version: 2026.001
 */

(function () {
  'use strict';

  const META = window.INVENZA_META;
  const ROLES = window.INVENZA_ROLES;

  const state = {
    db: null,
    currentRoleId: null,
    currentPage: 'dashboard',
    pbLines: [],
    pjLines: [],
    filters: {
      pbFrom: '',
      pbTo: '',
      pbPartner: '',
      pbSearch: '',
      pjFrom: '',
      pjTo: '',
      pjPartner: '',
      pjSearch: '',
      stokKategori: '',
      stokStatus: '',
      stokSearch: '',
      barangSearch: '',
      supplierSearch: '',
      customerSearch: '',
      phjSearch: ''
    }
  };

  // =========================================================
  // UTILITAS UMUM
  // =========================================================
  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRupiah(num) {
    const n = Number(num) || 0;
    return 'Rp ' + n.toLocaleString('id-ID');
  }

  function formatNumber(num) {
    return (Number(num) || 0).toLocaleString('id-ID');
  }

  function formatDate(isoDate) {
    if (!isoDate) return '-';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const mIdx = parseInt(parts[1], 10) - 1;
    return `${parts[2]} ${months[mIdx] || parts[1]} ${parts[0]}`;
  }

  function getTodayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3400);
  }

  // =========================================================
  // PENYIMPANAN DATA (LOCALSTORAGE)
  // =========================================================
  function loadDatabase() {
    try {
      const raw = localStorage.getItem(META.storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          Array.isArray(parsed.barang) &&
          Array.isArray(parsed.suppliers) &&
          Array.isArray(parsed.customers) &&
          Array.isArray(parsed.pembelian) &&
          Array.isArray(parsed.penjualan) &&
          Array.isArray(parsed.penetapanHarga)
        ) {
          state.db = parsed;
          return;
        }
      }
    } catch (e) {
      console.warn('Gagal membaca penyimpanan lokal, memuat data contoh.', e);
    }
    state.db = cloneData(window.INVENZA_SEED);
    saveDatabase();
  }

  function saveDatabase() {
    try {
      localStorage.setItem(META.storageKey, JSON.stringify(state.db));
    } catch (e) {
      console.warn('Gagal menyimpan ke localStorage.', e);
    }
  }

  function resetToSampleData() {
    openConfirmModal(
      'Reset Data Contoh',
      'Seluruh transaksi baru dan perubahan master data akan dikembalikan ke data contoh awal yang konsisten. Lanjutkan?',
      () => {
        state.db = cloneData(window.INVENZA_SEED);
        saveDatabase();
        initDefaultLines();
        showToast('Data contoh berhasil dipulihkan.', 'success');
        if (state.currentRoleId) {
          renderApp();
        }
      }
    );
  }

  // =========================================================
  // HELPER DATA & PERHITUNGAN
  // =========================================================
  function getRole() {
    return ROLES[state.currentRoleId] || null;
  }

  function hasPermission(perm) {
    const role = getRole();
    return Boolean(role && role.permissions.includes(perm));
  }

  function findBarang(id) {
    return state.db.barang.find((b) => b.id === id);
  }

  function findSupplier(id) {
    return state.db.suppliers.find((s) => s.id === id);
  }

  function findCustomer(id) {
    return state.db.customers.find((c) => c.id === id);
  }

  function getStockStatus(barang) {
    if (barang.stok <= 0) {
      return { label: 'Habis', badge: 'badge-rose', key: 'habis' };
    }
    if (barang.stok <= barang.stokMin) {
      return { label: 'Menipis', badge: 'badge-amber', key: 'menipis' };
    }
    return { label: 'Aman', badge: 'badge-emerald', key: 'aman' };
  }

  function generateNextCode(list, prefix, padLength = 3) {
    let maxNum = 0;
    list.forEach((item) => {
      const code = item.noFaktur || item.kode || item.id || '';
      const match = code.match(/(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    return `${prefix}${String(maxNum + 1).padStart(padLength, '0')}`;
  }

  function getBarangStats(barangId) {
    let totalMasuk = 0;
    let totalKeluar = 0;
    state.db.pembelian.forEach((pb) => {
      pb.items.forEach((it) => {
        if (it.barangId === barangId) totalMasuk += Number(it.qty) || 0;
      });
    });
    state.db.penjualan.forEach((pj) => {
      pj.items.forEach((it) => {
        if (it.barangId === barangId) totalKeluar += Number(it.qty) || 0;
      });
    });
    return { totalMasuk, totalKeluar };
  }

  function initDefaultLines() {
    const firstBarang = state.db.barang[0];
    const firstAvailable = state.db.barang.find((b) => b.stok > 0) || firstBarang;
    state.pbLines = firstBarang
      ? [{ barangId: firstBarang.id, qty: 1, harga: firstBarang.hargaBeli }]
      : [];
    state.pjLines = firstAvailable
      ? [{ barangId: firstAvailable.id, qty: 1, harga: firstAvailable.hargaJual }]
      : [];
  }

  // =========================================================
  // LOGIN & NAVIGASI
  // =========================================================
  function fillLoginForm(roleId) {
    const role = ROLES[roleId];
    if (!role) return;
    const inpUser = document.getElementById('login-username');
    const inpPass = document.getElementById('login-password');
    const errBox = document.getElementById('login-error');

    if (inpUser) inpUser.value = role.username;
    if (inpPass) inpPass.value = role.password;
    if (errBox) errBox.classList.add('hidden');

    document.querySelectorAll('.demo-account-btn').forEach((btn) => {
      btn.classList.toggle('active-role', btn.getAttribute('data-card-role') === roleId);
    });
  }

  function renderLoginScreen() {
    const container = document.getElementById('role-cards');
    const inpUser = document.getElementById('login-username');
    const inpPass = document.getElementById('login-password');
    const errBox = document.getElementById('login-error');

    if (inpUser) inpUser.value = '';
    if (inpPass) inpPass.value = '';
    if (errBox) errBox.classList.add('hidden');

    container.innerHTML = Object.values(ROLES)
      .map(
        (role) => `
        <button type="button" class="demo-account-btn" data-card-role="${role.id}">
          <span class="demo-account-info">
            <span class="badge ${role.badgeClass}">${escapeHtml(role.label)}</span>
            <span class="demo-account-name">${escapeHtml(role.userName)}</span>
          </span>
          <span class="demo-account-cred">
            <strong>${escapeHtml(role.username)}</strong> / ${escapeHtml(role.password)}
          </span>
        </button>
      `
      )
      .join('');

    container.querySelectorAll('.demo-account-btn').forEach((btn) => {
      btn.addEventListener('click', () => fillLoginForm(btn.getAttribute('data-card-role')));
    });
  }

  function loginAs(roleId) {
    if (!ROLES[roleId]) return;
    state.currentRoleId = roleId;
    sessionStorage.setItem(META.sessionKey, roleId);
    state.currentPage = ROLES[roleId].defaultPage;
    initDefaultLines();

    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    renderApp();
    showToast(`Selamat datang, ${ROLES[roleId].userName} (${ROLES[roleId].label})`, 'success');
  }

  function logoutToRoleSelect() {
    state.currentRoleId = null;
    sessionStorage.removeItem(META.sessionKey);
    closeDrawer();
    document.getElementById('app-shell').classList.add('hidden');
    document.getElementById('login-screen').classList.remove('hidden');
    renderLoginScreen();
  }

  function openDrawer() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('drawer-backdrop').classList.add('open');
  }

  function closeDrawer() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('drawer-backdrop').classList.remove('open');
  }

  function navigate(page) {
    if (!hasPermission(page)) {
      showToast('Akses ditolak: Role Anda tidak memiliki izin untuk halaman tersebut.', 'error');
      state.currentPage = getRole().defaultPage;
    } else {
      state.currentPage = page;
    }
    closeDrawer();
    renderApp();
  }

  // =========================================================
  // MENU & SHELL RENDERING
  // =========================================================
  const ICONS = {
    dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>',
    pembelian: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
    penjualan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
    harga: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
    laporan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    stok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/></svg>',
    master: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>'
  };

  const NAV_SECTIONS = [
    {
      label: 'Utama',
      items: [
        { id: 'dashboard', title: 'Beranda', subtitle: 'Ringkasan aktivitas & status persediaan', icon: ICONS.dashboard }
      ]
    },
    {
      label: 'Transaksi',
      items: [
        { id: 'penetapan_harga', title: 'Penetapan Harga Jual', subtitle: 'Transaksi penetapan harga jual resmi barang', icon: ICONS.harga },
        { id: 'transaksi_pembelian', title: 'Transaksi Pembelian', subtitle: 'Catat pengadaan dari supplier (stok otomatis bertambah)', icon: ICONS.pembelian },
        { id: 'transaksi_penjualan', title: 'Transaksi Penjualan', subtitle: 'Catat penjualan ke customer (stok otomatis berkurang)', icon: ICONS.penjualan }
      ]
    },
    {
      label: 'Laporan',
      items: [
        { id: 'laporan_pembelian', title: 'Laporan Pembelian', subtitle: 'Rekap dan detail transaksi pembelian barang', icon: ICONS.laporan },
        { id: 'laporan_penjualan', title: 'Laporan Penjualan', subtitle: 'Rekap dan detail transaksi penjualan barang', icon: ICONS.laporan },
        { id: 'laporan_stok', title: 'Laporan Stok', subtitle: 'Monitoring stok terkini dan kartu mutasi barang', icon: ICONS.stok }
      ]
    },
    {
      label: 'Master Data',
      items: [
        { id: 'master_barang', title: 'Master Barang', subtitle: 'Katalog barang dagang, stok, dan harga terintegrasi', icon: ICONS.stok },
        { id: 'master_supplier', title: 'Master Supplier', subtitle: 'Daftar pemasok barang dagang', icon: ICONS.master },
        { id: 'master_customer', title: 'Master Customer', subtitle: 'Daftar pelanggan perusahaan', icon: ICONS.master }
      ]
    }
  ];

  function renderSidebar() {
    const role = getRole();
    document.getElementById('sidebar-user-card').innerHTML = `
      <span class="badge ${role.badgeClass}">${escapeHtml(role.label)}</span>
      <div class="sidebar-user-name">${escapeHtml(role.userName)}</div>
      <div class="sidebar-user-title">${escapeHtml(role.jabatan)}</div>
    `;

    document.getElementById('topbar-role-pill').innerHTML = `
      <span class="badge ${role.badgeClass}">${escapeHtml(role.label)} &bull; ${escapeHtml(role.userName)}</span>
    `;

    const navHtml = NAV_SECTIONS.map((section) => {
      const visibleItems = section.items.filter((it) => hasPermission(it.id));
      if (!visibleItems.length) return '';
      const itemsHtml = visibleItems
        .map(
          (it) => `
          <button type="button" class="nav-item ${state.currentPage === it.id ? 'active' : ''}" data-nav="${it.id}">
            ${it.icon}
            <span>${escapeHtml(it.title)}</span>
          </button>
        `
        )
        .join('');
      return `<div class="nav-section-label">${escapeHtml(section.label)}</div>${itemsHtml}`;
    }).join('');

    const navEl = document.getElementById('nav-menu');
    navEl.innerHTML = navHtml;
    navEl.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-nav')));
    });
  }

  function getPageMeta(pageId) {
    for (const sec of NAV_SECTIONS) {
      const found = sec.items.find((i) => i.id === pageId);
      if (found) return found;
    }
    return { title: 'Beranda', subtitle: '' };
  }

  function renderApp() {
    if (!getRole()) return;
    if (!hasPermission(state.currentPage)) {
      state.currentPage = getRole().defaultPage;
    }

    renderSidebar();
    const meta = getPageMeta(state.currentPage);
    document.getElementById('page-title').textContent = meta.title;
    document.getElementById('page-subtitle').textContent = meta.subtitle;

    const main = document.getElementById('main-content');
    switch (state.currentPage) {
      case 'dashboard':
        renderDashboard(main);
        break;
      case 'penetapan_harga':
        renderPenetapanHargaPage(main);
        break;
      case 'transaksi_pembelian':
        renderTransaksiPembelianPage(main);
        break;
      case 'transaksi_penjualan':
        renderTransaksiPenjualanPage(main);
        break;
      case 'laporan_pembelian':
        renderLaporanPembelianPage(main);
        break;
      case 'laporan_penjualan':
        renderLaporanPenjualanPage(main);
        break;
      case 'laporan_stok':
        renderLaporanStokPage(main);
        break;
      case 'master_barang':
        renderMasterBarangPage(main);
        break;
      case 'master_supplier':
        renderMasterSupplierPage(main);
        break;
      case 'master_customer':
        renderMasterCustomerPage(main);
        break;
      default:
        renderDashboard(main);
    }
  }

  // =========================================================
  // DASHBOARD / BERANDA
  // =========================================================
  function renderDashboard(container) {
    const role = getRole();
    const isPb = role.id === 'pembelian';
    const isMgr = role.id === 'manajer_penjualan';
    const totalSku = state.db.barang.length;
    const totalUnitStok = state.db.barang.reduce((s, b) => s + b.stok, 0);
    const lowStockItems = state.db.barang.filter((b) => b.stok <= b.stokMin);
    const totalPembelian = state.db.pembelian.reduce((s, p) => s + p.total, 0);
    const totalPenjualan = state.db.penjualan.reduce((s, p) => s + p.total, 0);
    const nilaiStok = state.db.barang.reduce((s, b) => s + b.stok * b.hargaBeli, 0);

    let kpiCards = '';
    let quickButtons = '';
    if (isPb) {
      kpiCards = `
        <div class="kpi-card">
          <div class="kpi-label">Total Pembelian</div>
          <div class="kpi-value">${state.db.pembelian.length} Faktur</div>
          <div class="kpi-sub">${formatRupiah(totalPembelian)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Supplier</div>
          <div class="kpi-value">${state.db.suppliers.length} Mitra</div>
          <div class="kpi-sub">Pemasok terdaftar</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Persediaan</div>
          <div class="kpi-value">${formatNumber(totalUnitStok)} Unit</div>
          <div class="kpi-sub">${totalSku} jenis barang (SKU)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Perlu Restock</div>
          <div class="kpi-value">${lowStockItems.length} Barang</div>
          <div class="kpi-sub">Nilai stok ${formatRupiah(nilaiStok)}</div>
        </div>
      `;
      quickButtons = `
        <button type="button" class="btn btn-primary" data-go="transaksi_pembelian">+ Input Pembelian</button>
        <button type="button" class="btn btn-outline" data-go="laporan_stok">Laporan Stok</button>
        <button type="button" class="btn btn-outline" data-go="master_supplier">Master Supplier</button>
      `;
    } else if (isMgr) {
      const avgMarginPct = state.db.barang.length
        ? (
            state.db.barang.reduce((acc, b) => acc + ((b.hargaJual - b.hargaBeli) / (b.hargaJual || 1)) * 100, 0) /
            state.db.barang.length
          ).toFixed(1)
        : 0;
      kpiCards = `
        <div class="kpi-card">
          <div class="kpi-label">Penetapan Harga</div>
          <div class="kpi-value">${state.db.penetapanHarga.length} Dokumen</div>
          <div class="kpi-sub">Riwayat penetapan resmi</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Rata-rata Margin</div>
          <div class="kpi-value">${avgMarginPct}%</div>
          <div class="kpi-sub">Dari harga beli terkini</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Omzet Penjualan</div>
          <div class="kpi-value">${formatRupiah(totalPenjualan)}</div>
          <div class="kpi-sub">${state.db.penjualan.length} faktur penjualan</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Katalog Barang</div>
          <div class="kpi-value">${totalSku} SKU</div>
          <div class="kpi-sub">${formatNumber(totalUnitStok)} unit siap jual</div>
        </div>
      `;
      quickButtons = `
        <button type="button" class="btn btn-primary" data-go="penetapan_harga">+ Tetapkan Harga Jual</button>
        <button type="button" class="btn btn-emerald" data-go="transaksi_penjualan">+ Input Penjualan</button>
        <button type="button" class="btn btn-outline" data-go="laporan_penjualan">Laporan Penjualan</button>
      `;
    } else {
      kpiCards = `
        <div class="kpi-card">
          <div class="kpi-label">Total Penjualan</div>
          <div class="kpi-value">${state.db.penjualan.length} Faktur</div>
          <div class="kpi-sub">${formatRupiah(totalPenjualan)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Customer</div>
          <div class="kpi-value">${state.db.customers.length} Pelanggan</div>
          <div class="kpi-sub">Pelanggan terdaftar</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Stok Tersedia</div>
          <div class="kpi-value">${formatNumber(totalUnitStok)} Unit</div>
          <div class="kpi-sub">${totalSku} jenis barang (SKU)</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Stok Menipis / Habis</div>
          <div class="kpi-value">${lowStockItems.length} Barang</div>
          <div class="kpi-sub">Pantau sebelum jual</div>
        </div>
      `;
      quickButtons = `
        <button type="button" class="btn btn-emerald" data-go="transaksi_penjualan">+ Input Penjualan</button>
        <button type="button" class="btn btn-outline" data-go="laporan_stok">Laporan Stok</button>
        <button type="button" class="btn btn-outline" data-go="master_customer">Master Customer</button>
      `;
    }

    const recentList = [...(isPb ? state.db.pembelian : state.db.penjualan)].slice(-5).reverse();
    const recentRows = recentList.length
      ? recentList
          .map((tx) => {
            const partner = isPb ? findSupplier(tx.supplierId) : findCustomer(tx.customerId);
            return `
              <tr>
                <td><strong>${escapeHtml(tx.noFaktur)}</strong></td>
                <td>${formatDate(tx.tanggal)}</td>
                <td>${escapeHtml(partner ? partner.nama : '-')}</td>
                <td class="text-right"><strong>${formatRupiah(tx.total)}</strong></td>
                <td><button type="button" class="btn btn-ghost btn-sm" data-dash-detail="${tx.id}">Detail</button></td>
              </tr>
            `;
          })
          .join('')
      : '<tr><td colspan="5" class="empty-state">Belum ada transaksi.</td></tr>';

    const rightCardHtml = isMgr
      ? `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Daftar Harga Jual Resmi</div>
              <div class="card-subtitle">Harga aktif yang berlaku untuk Bagian Penjualan</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-go="penetapan_harga">Kelola Harga &rarr;</button>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Barang</th>
                  <th class="text-right">Harga Beli</th>
                  <th class="text-right">Harga Jual</th>
                </tr>
              </thead>
              <tbody>
                ${state.db.barang
                  .map(
                    (b) => `
                  <tr>
                    <td><strong>${escapeHtml(b.kode)}</strong><br><span class="text-muted">${escapeHtml(b.nama)}</span></td>
                    <td class="text-right">${formatRupiah(b.hargaBeli)}</td>
                    <td class="text-right"><strong>${formatRupiah(b.hargaJual)}</strong></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `
      : `
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Peringatan Stok</div>
              <div class="card-subtitle">Barang dengan stok &le; batas minimum</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-go="laporan_stok">Laporan Stok &rarr;</button>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Barang</th>
                  <th class="text-right">Stok</th>
                  <th class="text-right">Min</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>${
                lowStockItems.length
                  ? lowStockItems
                      .map((b) => {
                        const st = getStockStatus(b);
                        return `
                          <tr>
                            <td><strong>${escapeHtml(b.kode)}</strong><br><span class="text-muted">${escapeHtml(b.nama)}</span></td>
                            <td class="text-right"><strong>${b.stok}</strong> ${escapeHtml(b.satuan)}</td>
                            <td class="text-right">${b.stokMin} ${escapeHtml(b.satuan)}</td>
                            <td><span class="badge ${st.badge}">${st.label}</span></td>
                          </tr>
                        `;
                      })
                      .join('')
                  : '<tr><td colspan="4" class="empty-state">Semua stok barang dalam kondisi aman.</td></tr>'
              }</tbody>
            </table>
          </div>
        </div>
      `;

    container.innerHTML = `
      <div class="alert alert-info">
        <div>
          <strong>${escapeHtml(role.label)}:</strong> ${escapeHtml(role.description)}
        </div>
      </div>

      <div class="kpi-grid">${kpiCards}</div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Aksi Cepat</div>
            <div class="card-subtitle">Navigasi langsung ke modul utama Anda</div>
          </div>
          <div class="toolbar-actions">${quickButtons}</div>
        </div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">${isPb ? 'Pembelian Terbaru' : 'Penjualan Terbaru'}</div>
              <div class="card-subtitle">${isPb ? 'Aktivitas pengadaan terakhir' : 'Aktivitas penjualan terakhir'}</div>
            </div>
            <button type="button" class="btn btn-ghost btn-sm" data-go="${isPb ? 'laporan_pembelian' : 'laporan_penjualan'}">Lihat Semua &rarr;</button>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>No. Faktur</th>
                  <th>Tanggal</th>
                  <th>${isPb ? 'Supplier' : 'Customer'}</th>
                  <th class="text-right">Total</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>${recentRows}</tbody>
            </table>
          </div>
        </div>

        ${rightCardHtml}
      </div>
    `;

    container.querySelectorAll('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.getAttribute('data-go')));
    });

    container.querySelectorAll('[data-dash-detail]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openTransactionDetailModal(isPb ? 'pembelian' : 'penjualan', btn.getAttribute('data-dash-detail'));
      });
    });
  }

  // =========================================================
  // TRANSAKSI PENETAPAN HARGA JUAL (MANAJER PENJUALAN)
  // =========================================================
  function renderPenetapanHargaPage(container) {
    if (!hasPermission('penetapan_harga')) return;
    const optionsHtml = state.db.barang
      .map((b) => `<option value="${b.id}">${escapeHtml(b.kode)} — ${escapeHtml(b.nama)}</option>`)
      .join('');
    const nextDoc = generateNextCode(state.db.penetapanHarga, 'PHJ-2026-');

    container.innerHTML = `
      <div class="alert alert-warning">
        <div>
          <strong>Wewenang Khusus Manajer Penjualan:</strong> Harga jual yang ditetapkan di sini otomatis berlaku di Master Barang dan <strong>dikunci</strong> pada setiap transaksi Bagian Penjualan.
        </div>
      </div>

      <div class="grid-asymmetric">
        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Form Penetapan Harga Jual Baru</div>
              <div class="card-subtitle">No. Dokumen otomatis: <strong>${escapeHtml(nextDoc)}</strong></div>
            </div>
          </div>
          <div class="card-body">
            <form id="form-penetapan-harga" class="form-grid">
              <div class="form-group full">
                <label class="form-label" for="phj-barang">Pilih Barang</label>
                <select id="phj-barang" class="form-control" required>${optionsHtml}</select>
              </div>
              <div class="form-group">
                <label class="form-label" for="phj-tanggal">Tanggal Berlaku</label>
                <input type="date" id="phj-tanggal" class="form-control" value="${getTodayISO()}" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="phj-hbeli">Harga Beli Referensi</label>
                <input type="text" id="phj-hbeli" class="form-control input-locked" readonly>
              </div>
              <div class="form-group">
                <label class="form-label" for="phj-hlama">Harga Jual Saat Ini</label>
                <input type="text" id="phj-hlama" class="form-control input-locked" readonly>
              </div>
              <div class="form-group">
                <label class="form-label" for="phj-hbaru">Harga Jual Baru (Rp)</label>
                <input type="number" id="phj-hbaru" class="form-control" min="1" step="100" required>
              </div>
              <div class="form-group full">
                <label class="form-label">Estimasi Margin</label>
                <div id="phj-margin-preview" class="alert alert-info" style="margin-bottom:0;"></div>
              </div>
              <div class="form-group full">
                <label class="form-label" for="phj-catatan">Catatan Penetapan</label>
                <input type="text" id="phj-catatan" class="form-control" placeholder="Contoh: Penyesuaian harga pasar / margin">
              </div>
              <div class="form-group full">
                <button type="submit" class="btn btn-primary btn-block">Tetapkan &amp; Kunci Harga Jual</button>
              </div>
            </form>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <div class="card-title">Daftar Harga Jual Aktif</div>
              <div class="card-subtitle">Klik Ubah untuk memilih barang di formulir</div>
            </div>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Barang</th>
                  <th class="text-right">Harga Beli</th>
                  <th class="text-right">Harga Jual</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${state.db.barang
                  .map(
                    (b) => `
                  <tr>
                    <td><strong>${escapeHtml(b.kode)}</strong><br><span class="text-muted">${escapeHtml(b.nama)}</span></td>
                    <td class="text-right">${formatRupiah(b.hargaBeli)}</td>
                    <td class="text-right"><strong>${formatRupiah(b.hargaJual)}</strong></td>
                    <td><button type="button" class="btn btn-outline btn-sm" data-pick-phj="${b.id}">Ubah</button></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Riwayat Transaksi Penetapan Harga Jual</div>
            <div class="card-subtitle">Jejak audit perubahan harga jual resmi oleh Manajer Penjualan</div>
          </div>
          <div class="toolbar-actions">
            <input type="search" id="search-phj" class="form-control search-input" placeholder="Cari dokumen / barang..." value="${escapeHtml(state.filters.phjSearch)}">
          </div>
        </div>
        <div id="phj-table-wrap" class="table-responsive"></div>
      </div>
    `;

    const selBarang = document.getElementById('phj-barang');
    const inpHBeli = document.getElementById('phj-hbeli');
    const inpHLama = document.getElementById('phj-hlama');
    const inpHBaru = document.getElementById('phj-hbaru');
    const marginBox = document.getElementById('phj-margin-preview');

    function updateMarginPreview() {
      const b = findBarang(selBarang.value);
      if (!b) return;
      const hargaBaru = Number(inpHBaru.value) || 0;
      const marginRp = hargaBaru - b.hargaBeli;
      const marginPct = hargaBaru > 0 ? ((marginRp / hargaBaru) * 100).toFixed(1) : '0.0';
      marginBox.className = marginRp >= 0 ? 'alert alert-success' : 'alert alert-danger';
      marginBox.innerHTML = `<div>Margin: <strong>${formatRupiah(marginRp)}</strong> (${marginPct}% dari harga jual baru)</div>`;
    }

    function syncSelectedBarang() {
      const b = findBarang(selBarang.value);
      if (!b) return;
      inpHBeli.value = formatRupiah(b.hargaBeli);
      inpHLama.value = formatRupiah(b.hargaJual);
      inpHBaru.value = b.hargaJual;
      updateMarginPreview();
    }

    function updatePhjHistory() {
      const q = state.filters.phjSearch.trim().toLowerCase();
      const filtered = state.db.penetapanHarga.filter((doc) => {
        if (!q) return true;
        const b = findBarang(doc.barangId);
        return (
          doc.noDokumen.toLowerCase().includes(q) ||
          (b && (b.nama.toLowerCase().includes(q) || b.kode.toLowerCase().includes(q)))
        );
      });

      const rowsHtml = filtered.length
        ? filtered
            .slice()
            .reverse()
            .map((doc) => {
              const b = findBarang(doc.barangId);
              const selisih = doc.hargaBaru - doc.hargaLama;
              const selisihBadge =
                selisih > 0
                  ? `<span class="badge badge-emerald">+${formatRupiah(selisih)}</span>`
                  : selisih < 0
                    ? `<span class="badge badge-rose">-${formatRupiah(Math.abs(selisih))}</span>`
                    : `<span class="badge badge-neutral">Tetap</span>`;
              return `
                <tr>
                  <td><strong>${escapeHtml(doc.noDokumen)}</strong></td>
                  <td>${formatDate(doc.tanggal)}</td>
                  <td><strong>${escapeHtml(b ? b.kode : doc.barangId)}</strong> — ${escapeHtml(b ? b.nama : '-')}</td>
                  <td class="text-right">${formatRupiah(doc.hargaLama)}</td>
                  <td class="text-right"><strong>${formatRupiah(doc.hargaBaru)}</strong></td>
                  <td>${selisihBadge}</td>
                  <td class="text-sm">${escapeHtml(doc.catatan || '-')}</td>
                </tr>
              `;
            })
            .join('')
        : '<tr><td colspan="7" class="empty-state">Belum ada riwayat penetapan harga yang cocok.</td></tr>';

      document.getElementById('phj-table-wrap').innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>No. Dokumen</th>
              <th>Tanggal</th>
              <th>Barang</th>
              <th class="text-right">Harga Lama</th>
              <th class="text-right">Harga Baru</th>
              <th>Selisih</th>
              <th>Catatan</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;
    }

    syncSelectedBarang();
    updatePhjHistory();

    selBarang.addEventListener('change', syncSelectedBarang);
    inpHBaru.addEventListener('input', updateMarginPreview);

    container.querySelectorAll('[data-pick-phj]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selBarang.value = btn.getAttribute('data-pick-phj');
        syncSelectedBarang();
        inpHBaru.focus();
      });
    });

    document.getElementById('search-phj').addEventListener('input', (e) => {
      state.filters.phjSearch = e.target.value;
      updatePhjHistory();
    });

    document.getElementById('form-penetapan-harga').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!hasPermission('penetapan_harga')) return;

      const b = findBarang(selBarang.value);
      const tanggal = document.getElementById('phj-tanggal').value;
      const hargaBaru = Number(inpHBaru.value);
      const catatan = document.getElementById('phj-catatan').value.trim();

      if (!b || !tanggal || !hargaBaru || hargaBaru <= 0) {
        showToast('Lengkapi barang, tanggal, dan harga jual baru yang valid (> 0).', 'error');
        return;
      }

      const noDokumen = generateNextCode(state.db.penetapanHarga, 'PHJ-2026-');
      const hargaLama = b.hargaJual;

      b.hargaJual = hargaBaru;
      b.hargaUpdatedBy = `${getRole().userName} (${getRole().label})`;
      b.hargaUpdatedAt = tanggal;

      state.db.penetapanHarga.push({
        id: noDokumen,
        noDokumen,
        tanggal,
        barangId: b.id,
        hargaBeliRef: b.hargaBeli,
        hargaLama,
        hargaBaru,
        petugas: getRole().userName,
        catatan: catatan || 'Penetapan harga jual resmi'
      });

      saveDatabase();
      initDefaultLines();
      showToast(`Harga jual ${b.nama} ditetapkan menjadi ${formatRupiah(hargaBaru)} (${noDokumen}).`, 'success');
      renderPenetapanHargaPage(container);
    });
  }

  // =========================================================
  // TRANSAKSI PEMBELIAN (HANYA BAGIAN PEMBELIAN)
  // =========================================================
  function renderTransaksiPembelianPage(container) {
    if (!hasPermission('transaksi_pembelian')) return;
    if (!state.pbLines.length && state.db.barang.length) {
      initDefaultLines();
    }

    const supplierOpts = state.db.suppliers
      .map((s) => `<option value="${s.id}">${escapeHtml(s.kode)} — ${escapeHtml(s.nama)}</option>`)
      .join('');
    const nextFaktur = generateNextCode(state.db.pembelian, 'PB-2026-');

    container.innerHTML = `
      <div class="alert alert-info">
        <div>
          <strong>Integrasi Stok Pembelian:</strong> Menyimpan transaksi pembelian akan otomatis <strong>menambah stok barang</strong> dan memperbarui harga beli terkini pada Master Barang serta Laporan Stok.
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Input Transaksi Pembelian Baru</div>
            <div class="card-subtitle">No. Faktur otomatis: <strong>${escapeHtml(nextFaktur)}</strong></div>
          </div>
        </div>
        <div class="card-body">
          <form id="form-pembelian">
            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label" for="pb-tanggal">Tanggal Pembelian</label>
                <input type="date" id="pb-tanggal" class="form-control" value="${getTodayISO()}" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="pb-supplier">Supplier</label>
                <select id="pb-supplier" class="form-control" required>${supplierOpts}</select>
              </div>
              <div class="form-group">
                <label class="form-label" for="pb-catatan">Catatan</label>
                <input type="text" id="pb-catatan" class="form-control" placeholder="Contoh: Restock mingguan">
              </div>
            </div>

            <div class="tx-lines-box">
              <div class="tx-lines-header">
                <strong>Daftar Barang Dibeli</strong>
                <button type="button" id="btn-add-pb-line" class="btn btn-outline btn-sm">+ Tambah Baris</button>
              </div>
              <div id="pb-lines-container"></div>
            </div>

            <div class="tx-summary-bar">
              <div>
                <div class="tx-summary-label">Total Nilai Pembelian</div>
                <div id="pb-grand-total" class="tx-grand-total">Rp 0</div>
              </div>
              <button type="submit" class="btn btn-primary">Simpan Pembelian</button>
            </div>
          </form>
        </div>
      </div>

      ${renderRecentTxCard('pembelian')}
    `;

    function updatePbTotal() {
      const total = state.pbLines.reduce((sum, l) => sum + (Number(l.qty) || 0) * (Number(l.harga) || 0), 0);
      document.getElementById('pb-grand-total').textContent = formatRupiah(total);
    }

    function renderPbLines() {
      const box = document.getElementById('pb-lines-container');
      box.innerHTML = state.pbLines
        .map((line, idx) => {
          const bOpts = state.db.barang
            .map(
              (b) =>
                `<option value="${b.id}" ${b.id === line.barangId ? 'selected' : ''}>${escapeHtml(b.kode)} — ${escapeHtml(b.nama)} (Stok: ${b.stok})</option>`
            )
            .join('');
          const subtotal = (Number(line.qty) || 0) * (Number(line.harga) || 0);
          return `
            <div class="tx-line-row" data-pb-idx="${idx}">
              <div class="form-group tx-col-barang">
                <label class="form-label">Barang</label>
                <select class="form-control pb-line-barang">${bOpts}</select>
              </div>
              <div class="form-group">
                <label class="form-label">Qty</label>
                <input type="number" class="form-control pb-line-qty" min="1" value="${line.qty}" required>
              </div>
              <div class="form-group">
                <label class="form-label">Harga Beli (Rp)</label>
                <input type="number" class="form-control pb-line-harga" min="1" step="100" value="${line.harga}" required>
              </div>
              <div class="form-group">
                <label class="form-label">Subtotal</label>
                <input type="text" class="form-control pb-line-sub" value="${formatRupiah(subtotal)}" readonly>
              </div>
              <div class="tx-col-action">
                <button type="button" class="btn btn-danger-soft btn-sm pb-line-remove" ${state.pbLines.length === 1 ? 'disabled' : ''}>Hapus</button>
              </div>
            </div>
          `;
        })
        .join('');

      updatePbTotal();

      box.querySelectorAll('.tx-line-row').forEach((row) => {
        const idx = Number(row.getAttribute('data-pb-idx'));
        row.querySelector('.pb-line-barang').addEventListener('change', (e) => {
          const b = findBarang(e.target.value);
          state.pbLines[idx].barangId = e.target.value;
          state.pbLines[idx].harga = b ? b.hargaBeli : 0;
          renderPbLines();
        });
        row.querySelector('.pb-line-qty').addEventListener('input', (e) => {
          state.pbLines[idx].qty = Math.max(0, parseInt(e.target.value, 10) || 0);
          row.querySelector('.pb-line-sub').value = formatRupiah(state.pbLines[idx].qty * (Number(state.pbLines[idx].harga) || 0));
          updatePbTotal();
        });
        row.querySelector('.pb-line-harga').addEventListener('input', (e) => {
          state.pbLines[idx].harga = Math.max(0, Number(e.target.value) || 0);
          row.querySelector('.pb-line-sub').value = formatRupiah((Number(state.pbLines[idx].qty) || 0) * state.pbLines[idx].harga);
          updatePbTotal();
        });
        row.querySelector('.pb-line-remove').addEventListener('click', () => {
          if (state.pbLines.length > 1) {
            state.pbLines.splice(idx, 1);
            renderPbLines();
          }
        });
      });
    }

    renderPbLines();

    document.getElementById('btn-add-pb-line').addEventListener('click', () => {
      const b = state.db.barang[0];
      if (!b) return;
      state.pbLines.push({ barangId: b.id, qty: 1, harga: b.hargaBeli });
      renderPbLines();
    });

    bindRecentTxCardEvents(container, 'pembelian');

    document.getElementById('form-pembelian').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!hasPermission('transaksi_pembelian')) return;

      const tanggal = document.getElementById('pb-tanggal').value;
      const supplierId = document.getElementById('pb-supplier').value;
      const catatan = document.getElementById('pb-catatan').value.trim();

      if (!tanggal || !supplierId || !state.pbLines.length) {
        showToast('Lengkapi tanggal, supplier, dan minimal 1 barang.', 'error');
        return;
      }

      for (const line of state.pbLines) {
        if (!line.barangId || Number(line.qty) <= 0 || Number(line.harga) <= 0) {
          showToast('Pastikan jumlah dan harga beli setiap barang lebih dari 0.', 'error');
          return;
        }
      }

      const items = state.pbLines.map((l) => ({
        barangId: l.barangId,
        qty: Number(l.qty),
        harga: Number(l.harga)
      }));
      const total = items.reduce((s, it) => s + it.qty * it.harga, 0);
      const noFaktur = generateNextCode(state.db.pembelian, 'PB-2026-');

      items.forEach((it) => {
        const b = findBarang(it.barangId);
        if (b) {
          b.stok += it.qty;
          b.hargaBeli = it.harga;
        }
      });

      state.db.pembelian.push({
        id: noFaktur,
        noFaktur,
        tanggal,
        supplierId,
        petugas: getRole().userName,
        catatan: catatan || '-',
        items,
        total
      });

      saveDatabase();
      initDefaultLines();
      showToast(`Pembelian ${noFaktur} berhasil disimpan. Stok barang otomatis bertambah!`, 'success');
      renderTransaksiPembelianPage(container);
    });
  }

  // =========================================================
  // TRANSAKSI PENJUALAN (BAGIAN PENJUALAN & MANAJER PENJUALAN)
  // =========================================================
  function renderTransaksiPenjualanPage(container) {
    if (!hasPermission('transaksi_penjualan')) return;
    if (!state.pjLines.length && state.db.barang.length) {
      initDefaultLines();
    }

    const role = getRole();
    const customerOpts = state.db.customers
      .map((c) => `<option value="${c.id}">${escapeHtml(c.kode)} — ${escapeHtml(c.nama)}</option>`)
      .join('');
    const nextFaktur = generateNextCode(state.db.penjualan, 'PJ-2026-');

    const priceNotice =
      role.id === 'penjualan'
        ? '<strong>Aturan Harga Jual:</strong> Harga jual otomatis mengikuti ketetapan <strong>Manajer Penjualan</strong> dan <strong>terkunci (tidak dapat diubah)</strong> oleh Bagian Penjualan.'
        : '<strong>Mode Manajer Penjualan:</strong> Transaksi penjualan menggunakan harga jual resmi yang berlaku. Untuk mengubah harga jual barang, gunakan menu <a href="#" id="link-to-phj" style="font-weight:700;color:inherit;text-decoration:underline;">Penetapan Harga Jual</a>.';

    container.innerHTML = `
      <div class="alert alert-warning">
        <div>${priceNotice}</div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Input Transaksi Penjualan Baru</div>
            <div class="card-subtitle">No. Faktur otomatis: <strong>${escapeHtml(nextFaktur)}</strong> &bull; Stok otomatis berkurang saat disimpan</div>
          </div>
        </div>
        <div class="card-body">
          <form id="form-penjualan">
            <div class="form-grid-3">
              <div class="form-group">
                <label class="form-label" for="pj-tanggal">Tanggal Penjualan</label>
                <input type="date" id="pj-tanggal" class="form-control" value="${getTodayISO()}" required>
              </div>
              <div class="form-group">
                <label class="form-label" for="pj-customer">Customer</label>
                <select id="pj-customer" class="form-control" required>${customerOpts}</select>
              </div>
              <div class="form-group">
                <label class="form-label" for="pj-catatan">Catatan</label>
                <input type="text" id="pj-catatan" class="form-control" placeholder="Contoh: Pengiriman reguler">
              </div>
            </div>

            <div class="tx-lines-box">
              <div class="tx-lines-header">
                <strong>Daftar Barang Dijual</strong>
                <button type="button" id="btn-add-pj-line" class="btn btn-outline btn-sm">+ Tambah Baris</button>
              </div>
              <div id="pj-lines-container"></div>
            </div>

            <div class="tx-summary-bar">
              <div>
                <div class="tx-summary-label">Total Nilai Penjualan</div>
                <div id="pj-grand-total" class="tx-grand-total">Rp 0</div>
              </div>
              <button type="submit" class="btn btn-emerald">Simpan Penjualan</button>
            </div>
          </form>
        </div>
      </div>

      ${renderRecentTxCard('penjualan')}
    `;

    const linkPhj = document.getElementById('link-to-phj');
    if (linkPhj) {
      linkPhj.addEventListener('click', (e) => {
        e.preventDefault();
        navigate('penetapan_harga');
      });
    }

    function updatePjTotal() {
      const total = state.pjLines.reduce((sum, l) => {
        const b = findBarang(l.barangId);
        return sum + (Number(l.qty) || 0) * (b ? b.hargaJual : 0);
      }, 0);
      document.getElementById('pj-grand-total').textContent = formatRupiah(total);
    }

    function renderPjLines() {
      const box = document.getElementById('pj-lines-container');
      box.innerHTML = state.pjLines
        .map((line, idx) => {
          const selectedBarang = findBarang(line.barangId);
          const hargaJual = selectedBarang ? selectedBarang.hargaJual : 0;
          const stokTersedia = selectedBarang ? selectedBarang.stok : 0;
          const bOpts = state.db.barang
            .map((b) => {
              const tag = b.stok <= 0 ? ' [STOK HABIS]' : ` (Stok: ${b.stok} ${b.satuan})`;
              return `<option value="${b.id}" ${b.id === line.barangId ? 'selected' : ''}>${escapeHtml(b.kode)} — ${escapeHtml(b.nama)}${escapeHtml(tag)}</option>`;
            })
            .join('');
          const subtotal = (Number(line.qty) || 0) * hargaJual;
          return `
            <div class="tx-line-row" data-pj-idx="${idx}">
              <div class="form-group tx-col-barang">
                <label class="form-label">Barang</label>
                <select class="form-control pj-line-barang">${bOpts}</select>
              </div>
              <div class="form-group">
                <label class="form-label">Qty <span class="text-muted">(Stok: ${stokTersedia})</span></label>
                <input type="number" class="form-control pj-line-qty" min="1" max="${Math.max(1, stokTersedia)}" value="${line.qty}" required>
              </div>
              <div class="form-group">
                <label class="form-label">
                  Harga Jual (Rp)
                  <span class="locked-hint" title="Ditetapkan oleh Manajer Penjualan">Terkunci</span>
                </label>
                <input type="text" class="form-control input-locked" value="${formatRupiah(hargaJual)}" readonly disabled>
              </div>
              <div class="form-group">
                <label class="form-label">Subtotal</label>
                <input type="text" class="form-control pj-line-sub" value="${formatRupiah(subtotal)}" readonly>
              </div>
              <div class="tx-col-action">
                <button type="button" class="btn btn-danger-soft btn-sm pj-line-remove" ${state.pjLines.length === 1 ? 'disabled' : ''}>Hapus</button>
              </div>
            </div>
          `;
        })
        .join('');

      updatePjTotal();

      box.querySelectorAll('.tx-line-row').forEach((row) => {
        const idx = Number(row.getAttribute('data-pj-idx'));
        row.querySelector('.pj-line-barang').addEventListener('change', (e) => {
          state.pjLines[idx].barangId = e.target.value;
          renderPjLines();
        });
        row.querySelector('.pj-line-qty').addEventListener('input', (e) => {
          const qty = Math.max(0, parseInt(e.target.value, 10) || 0);
          state.pjLines[idx].qty = qty;
          const b = findBarang(state.pjLines[idx].barangId);
          row.querySelector('.pj-line-sub').value = formatRupiah(qty * (b ? b.hargaJual : 0));
          updatePjTotal();
        });
        row.querySelector('.pj-line-remove').addEventListener('click', () => {
          if (state.pjLines.length > 1) {
            state.pjLines.splice(idx, 1);
            renderPjLines();
          }
        });
      });
    }

    renderPjLines();

    document.getElementById('btn-add-pj-line').addEventListener('click', () => {
      const b = state.db.barang.find((x) => x.stok > 0) || state.db.barang[0];
      if (!b) return;
      state.pjLines.push({ barangId: b.id, qty: 1 });
      renderPjLines();
    });

    bindRecentTxCardEvents(container, 'penjualan');

    document.getElementById('form-penjualan').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!hasPermission('transaksi_penjualan')) return;

      const tanggal = document.getElementById('pj-tanggal').value;
      const customerId = document.getElementById('pj-customer').value;
      const catatan = document.getElementById('pj-catatan').value.trim();

      if (!tanggal || !customerId || !state.pjLines.length) {
        showToast('Lengkapi tanggal, customer, dan minimal 1 barang.', 'error');
        return;
      }

      const requestedPerBarang = {};
      for (const line of state.pjLines) {
        const qty = Number(line.qty);
        if (!line.barangId || qty <= 0) {
          showToast('Pastikan jumlah setiap barang lebih dari 0.', 'error');
          return;
        }
        requestedPerBarang[line.barangId] = (requestedPerBarang[line.barangId] || 0) + qty;
      }

      for (const [barangId, totalReq] of Object.entries(requestedPerBarang)) {
        const b = findBarang(barangId);
        if (!b) {
          showToast('Barang tidak ditemukan.', 'error');
          return;
        }
        if (b.stok <= 0) {
          showToast(`Transaksi ditolak: Stok "${b.nama}" saat ini habis (0 ${b.satuan}).`, 'error');
          return;
        }
        if (totalReq > b.stok) {
          showToast(`Stok "${b.nama}" tidak mencukupi (tersedia ${b.stok} ${b.satuan}, diminta ${totalReq}).`, 'error');
          return;
        }
      }

      // Harga jual selalu diambil dari Master Barang (ketetapan Manajer Penjualan)
      const items = state.pjLines.map((l) => {
        const b = findBarang(l.barangId);
        return {
          barangId: l.barangId,
          qty: Number(l.qty),
          harga: Number(b.hargaJual)
        };
      });
      const total = items.reduce((s, it) => s + it.qty * it.harga, 0);
      const noFaktur = generateNextCode(state.db.penjualan, 'PJ-2026-');

      items.forEach((it) => {
        const b = findBarang(it.barangId);
        if (b) b.stok -= it.qty;
      });

      state.db.penjualan.push({
        id: noFaktur,
        noFaktur,
        tanggal,
        customerId,
        petugas: role.userName,
        rolePetugas: role.label,
        catatan: catatan || '-',
        items,
        total
      });

      saveDatabase();
      initDefaultLines();
      showToast(`Penjualan ${noFaktur} berhasil disimpan. Stok barang otomatis berkurang!`, 'success');
      renderTransaksiPenjualanPage(container);
    });
  }

  function renderRecentTxCard(kind) {
    const isPb = kind === 'pembelian';
    const list = isPb ? state.db.pembelian : state.db.penjualan;
    const rows = [...list]
      .reverse()
      .slice(0, 5)
      .map((tx) => {
        const partner = isPb ? findSupplier(tx.supplierId) : findCustomer(tx.customerId);
        return `
          <tr>
            <td><strong>${escapeHtml(tx.noFaktur)}</strong></td>
            <td>${formatDate(tx.tanggal)}</td>
            <td>${escapeHtml(partner ? partner.nama : '-')}</td>
            <td class="text-center">${tx.items.length} jenis</td>
            <td class="text-right"><strong>${formatRupiah(tx.total)}</strong></td>
            <td><button type="button" class="btn btn-ghost btn-sm" data-tx-detail="${tx.id}">Detail</button></td>
          </tr>
        `;
      })
      .join('');

    return `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Transaksi ${isPb ? 'Pembelian' : 'Penjualan'} Terakhir</div>
            <div class="card-subtitle">Klik detail untuk melihat rincian barang per faktur</div>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="btn-go-report">Buka Laporan ${isPb ? 'Pembelian' : 'Penjualan'}</button>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>No. Faktur</th>
                <th>Tanggal</th>
                <th>${isPb ? 'Supplier' : 'Customer'}</th>
                <th class="text-center">Item</th>
                <th class="text-right">Total</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>${rows || '<tr><td colspan="6" class="empty-state">Belum ada transaksi.</td></tr>'}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function bindRecentTxCardEvents(container, kind) {
    document.getElementById('btn-go-report').addEventListener('click', () => {
      navigate(kind === 'pembelian' ? 'laporan_pembelian' : 'laporan_penjualan');
    });
    container.querySelectorAll('[data-tx-detail]').forEach((btn) => {
      btn.addEventListener('click', () => openTransactionDetailModal(kind, btn.getAttribute('data-tx-detail')));
    });
  }

  // =========================================================
  // LAPORAN PEMBELIAN & LAPORAN PENJUALAN (SHARED ENGINE)
  // =========================================================
  function renderLaporanPembelianPage(container) {
    if (!hasPermission('laporan_pembelian')) return;
    renderTransactionReportPage(container, {
      kind: 'pembelian',
      title: 'Laporan Transaksi Pembelian',
      subtitle: 'Hanya dapat diakses oleh Bagian Pembelian',
      partnerLabel: 'Supplier',
      partnerKey: 'supplierId',
      partners: state.db.suppliers,
      list: state.db.pembelian,
      qtyLabel: 'Total Qty Barang Masuk',
      totalLabel: 'Total Nilai Pembelian',
      grandLabel: 'Grand Total Pembelian',
      filterKeys: { from: 'pbFrom', to: 'pbTo', partner: 'pbPartner', search: 'pbSearch' },
      csvName: 'laporan_pembelian_invenza.csv'
    });
  }

  function renderLaporanPenjualanPage(container) {
    if (!hasPermission('laporan_penjualan')) return;
    renderTransactionReportPage(container, {
      kind: 'penjualan',
      title: 'Laporan Transaksi Penjualan',
      subtitle: 'Dapat diakses oleh Bagian Penjualan dan Manajer Penjualan',
      partnerLabel: 'Customer',
      partnerKey: 'customerId',
      partners: state.db.customers,
      list: state.db.penjualan,
      qtyLabel: 'Total Qty Barang Terjual',
      totalLabel: 'Total Omzet Penjualan',
      grandLabel: 'Grand Total Penjualan',
      filterKeys: { from: 'pjFrom', to: 'pjTo', partner: 'pjPartner', search: 'pjSearch' },
      csvName: 'laporan_penjualan_invenza.csv'
    });
  }

  function renderTransactionReportPage(container, cfg) {
    const f = state.filters;
    const fk = cfg.filterKeys;

    const partnerOpts = [`<option value="">Semua ${cfg.partnerLabel}</option>`]
      .concat(
        cfg.partners.map(
          (p) => `<option value="${p.id}" ${f[fk.partner] === p.id ? 'selected' : ''}>${escapeHtml(p.nama)}</option>`
        )
      )
      .join('');

    container.innerHTML = `
      <div id="rep-kpi-wrap" class="kpi-grid kpi-grid-3"></div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${escapeHtml(cfg.title)}</div>
            <div class="card-subtitle">${escapeHtml(cfg.subtitle)}</div>
          </div>
          <div class="toolbar-actions no-print">
            <button type="button" id="btn-export-rep" class="btn btn-outline btn-sm">Unduh CSV</button>
            <button type="button" id="btn-print-rep" class="btn btn-primary btn-sm">Cetak Laporan</button>
          </div>
        </div>
        <div class="card-body">
          <div class="toolbar no-print">
            <div class="toolbar-item">
              <label class="form-label" for="f-rep-from">Dari Tanggal</label>
              <input type="date" id="f-rep-from" class="form-control" value="${escapeHtml(f[fk.from])}">
            </div>
            <div class="toolbar-item">
              <label class="form-label" for="f-rep-to">Sampai Tanggal</label>
              <input type="date" id="f-rep-to" class="form-control" value="${escapeHtml(f[fk.to])}">
            </div>
            <div class="toolbar-item">
              <label class="form-label" for="f-rep-partner">${cfg.partnerLabel}</label>
              <select id="f-rep-partner" class="form-control">${partnerOpts}</select>
            </div>
            <div class="toolbar-item">
              <label class="form-label" for="f-rep-search">Cari Faktur / Barang</label>
              <input type="search" id="f-rep-search" class="form-control" placeholder="Kata kunci..." value="${escapeHtml(f[fk.search])}">
            </div>
            <div>
              <button type="button" id="f-rep-reset" class="btn btn-ghost btn-sm">Reset Filter</button>
            </div>
          </div>

          <div id="rep-table-wrap" class="table-responsive"></div>
        </div>
      </div>
    `;

    function getFiltered() {
      return cfg.list.filter((tx) => {
        if (f[fk.from] && tx.tanggal < f[fk.from]) return false;
        if (f[fk.to] && tx.tanggal > f[fk.to]) return false;
        if (f[fk.partner] && tx[cfg.partnerKey] !== f[fk.partner]) return false;
        if (f[fk.search].trim()) {
          const q = f[fk.search].trim().toLowerCase();
          const partner = cfg.kind === 'pembelian' ? findSupplier(tx.supplierId) : findCustomer(tx.customerId);
          const itemNames = tx.items.map((it) => findBarang(it.barangId)?.nama || '').join(' ').toLowerCase();
          if (
            !tx.noFaktur.toLowerCase().includes(q) &&
            !(partner && partner.nama.toLowerCase().includes(q)) &&
            !itemNames.includes(q)
          ) {
            return false;
          }
        }
        return true;
      });
    }

    function updateReportBody() {
      const filtered = getFiltered();
      const totalTransaksi = filtered.length;
      const totalUnit = filtered.reduce((s, tx) => s + tx.items.reduce((a, it) => a + it.qty, 0), 0);
      const totalNilai = filtered.reduce((s, tx) => s + tx.total, 0);

      document.getElementById('rep-kpi-wrap').innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Jumlah Faktur</div>
          <div class="kpi-value">${totalTransaksi}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${escapeHtml(cfg.qtyLabel)}</div>
          <div class="kpi-value">${formatNumber(totalUnit)} Unit</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">${escapeHtml(cfg.totalLabel)}</div>
          <div class="kpi-value">${formatRupiah(totalNilai)}</div>
        </div>
      `;

      const rowsHtml = filtered.length
        ? filtered
            .slice()
            .reverse()
            .map((tx) => {
              const partner = cfg.kind === 'pembelian' ? findSupplier(tx.supplierId) : findCustomer(tx.customerId);
              const rincian = tx.items
                .map((it) => {
                  const b = findBarang(it.barangId);
                  return `${escapeHtml(b ? b.nama : it.barangId)} (${it.qty} &times; ${formatRupiah(it.harga)})`;
                })
                .join('<br>');
              return `
                <tr>
                  <td><strong>${escapeHtml(tx.noFaktur)}</strong><br><span class="text-muted text-sm">${escapeHtml(tx.petugas)}</span></td>
                  <td>${formatDate(tx.tanggal)}</td>
                  <td>${escapeHtml(partner ? partner.nama : '-')}</td>
                  <td class="text-sm">${rincian}</td>
                  <td class="text-right"><strong>${formatRupiah(tx.total)}</strong></td>
                  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-detail-tx="${tx.id}">Detail</button></td>
                </tr>
              `;
            })
            .join('')
        : '<tr><td colspan="6" class="empty-state">Tidak ada transaksi yang sesuai filter.</td></tr>';

      const tableWrap = document.getElementById('rep-table-wrap');
      tableWrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>No. Faktur</th>
              <th>Tanggal</th>
              <th>${cfg.partnerLabel}</th>
              <th>Rincian Barang</th>
              <th class="text-right">Total Nilai</th>
              <th class="no-print">Aksi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="4" class="text-right">${escapeHtml(cfg.grandLabel)}</td>
              <td class="text-right">${formatRupiah(totalNilai)}</td>
              <td class="no-print"></td>
            </tr>
          </tfoot>
        </table>
      `;

      tableWrap.querySelectorAll('[data-detail-tx]').forEach((btn) => {
        btn.addEventListener('click', () => openTransactionDetailModal(cfg.kind, btn.getAttribute('data-detail-tx')));
      });
    }

    updateReportBody();

    ['f-rep-from', 'f-rep-to', 'f-rep-partner'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => {
        f[fk.from] = document.getElementById('f-rep-from').value;
        f[fk.to] = document.getElementById('f-rep-to').value;
        f[fk.partner] = document.getElementById('f-rep-partner').value;
        updateReportBody();
      });
    });

    document.getElementById('f-rep-search').addEventListener('input', (e) => {
      f[fk.search] = e.target.value;
      updateReportBody();
    });

    document.getElementById('f-rep-reset').addEventListener('click', () => {
      f[fk.from] = '';
      f[fk.to] = '';
      f[fk.partner] = '';
      f[fk.search] = '';
      document.getElementById('f-rep-from').value = '';
      document.getElementById('f-rep-to').value = '';
      document.getElementById('f-rep-partner').value = '';
      document.getElementById('f-rep-search').value = '';
      updateReportBody();
    });

    document.getElementById('btn-print-rep').addEventListener('click', () => printReport(cfg.title));
    document.getElementById('btn-export-rep').addEventListener('click', () => {
      const filtered = getFiltered();
      const rows = [['No Faktur', 'Tanggal', cfg.partnerLabel, 'Petugas', 'Total', 'Catatan']];
      filtered.forEach((tx) => {
        const partner = cfg.kind === 'pembelian' ? findSupplier(tx.supplierId) : findCustomer(tx.customerId);
        rows.push([tx.noFaktur, tx.tanggal, partner ? partner.nama : '-', tx.petugas, tx.total, tx.catatan]);
      });
      downloadCsv(cfg.csvName, rows);
    });
  }

  // =========================================================
  // LAPORAN STOK (BAGIAN PEMBELIAN & BAGIAN PENJUALAN)
  // =========================================================
  function renderLaporanStokPage(container) {
    if (!hasPermission('laporan_stok')) return;
    const f = state.filters;
    const categories = Array.from(new Set(state.db.barang.map((b) => b.kategori)));
    const katOpts = ['<option value="">Semua Kategori</option>']
      .concat(categories.map((k) => `<option value="${escapeHtml(k)}" ${f.stokKategori === k ? 'selected' : ''}>${escapeHtml(k)}</option>`))
      .join('');

    container.innerHTML = `
      <div id="stok-kpi-wrap" class="kpi-grid kpi-grid-3"></div>

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Laporan Persediaan &amp; Mutasi Stok</div>
            <div class="card-subtitle">Terintegrasi otomatis dari transaksi Pembelian (+) dan Penjualan (&minus;)</div>
          </div>
          <div class="toolbar-actions no-print">
            <button type="button" id="btn-export-stok" class="btn btn-outline btn-sm">Unduh CSV</button>
            <button type="button" id="btn-print-stok" class="btn btn-primary btn-sm">Cetak Laporan</button>
          </div>
        </div>
        <div class="card-body">
          <div class="toolbar no-print">
            <div class="toolbar-item">
              <label class="form-label" for="f-stok-kat">Kategori</label>
              <select id="f-stok-kat" class="form-control">${katOpts}</select>
            </div>
            <div class="toolbar-item">
              <label class="form-label" for="f-stok-status">Status Stok</label>
              <select id="f-stok-status" class="form-control">
                <option value="">Semua Status</option>
                <option value="aman" ${f.stokStatus === 'aman' ? 'selected' : ''}>Aman</option>
                <option value="menipis" ${f.stokStatus === 'menipis' ? 'selected' : ''}>Menipis</option>
                <option value="habis" ${f.stokStatus === 'habis' ? 'selected' : ''}>Habis</option>
              </select>
            </div>
            <div class="toolbar-item">
              <label class="form-label" for="f-stok-search">Cari Barang</label>
              <input type="search" id="f-stok-search" class="form-control" placeholder="Kode atau nama barang..." value="${escapeHtml(f.stokSearch)}">
            </div>
          </div>

          <div id="stok-table-wrap" class="table-responsive"></div>
        </div>
      </div>
    `;

    function getFiltered() {
      return state.db.barang.filter((b) => {
        if (f.stokKategori && b.kategori !== f.stokKategori) return false;
        if (f.stokStatus && getStockStatus(b).key !== f.stokStatus) return false;
        if (f.stokSearch.trim()) {
          const q = f.stokSearch.trim().toLowerCase();
          if (!b.kode.toLowerCase().includes(q) && !b.nama.toLowerCase().includes(q)) return false;
        }
        return true;
      });
    }

    function updateStokBody() {
      const filtered = getFiltered();
      const totalUnit = filtered.reduce((s, b) => s + b.stok, 0);
      const totalNilaiPersediaan = filtered.reduce((s, b) => s + b.stok * b.hargaBeli, 0);
      const totalPerluRestock = filtered.filter((b) => b.stok <= b.stokMin).length;

      document.getElementById('stok-kpi-wrap').innerHTML = `
        <div class="kpi-card">
          <div class="kpi-label">Barang Ditampilkan</div>
          <div class="kpi-value">${filtered.length} SKU</div>
          <div class="kpi-sub">${formatNumber(totalUnit)} unit tersedia</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Nilai Persediaan</div>
          <div class="kpi-value">${formatRupiah(totalNilaiPersediaan)}</div>
          <div class="kpi-sub">Berdasarkan harga beli</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Perlu Restock</div>
          <div class="kpi-value">${totalPerluRestock} Barang</div>
          <div class="kpi-sub">Status menipis atau habis</div>
        </div>
      `;

      const rowsHtml = filtered.length
        ? filtered
            .map((b) => {
              const stats = getBarangStats(b.id);
              const st = getStockStatus(b);
              return `
                <tr>
                  <td><strong>${escapeHtml(b.kode)}</strong><br>${escapeHtml(b.nama)}</td>
                  <td>${escapeHtml(b.kategori)}</td>
                  <td class="text-right">${b.stokAwal}</td>
                  <td class="text-right text-emerald">+${stats.totalMasuk}</td>
                  <td class="text-right text-rose">-${stats.totalKeluar}</td>
                  <td class="text-right"><strong>${b.stok}</strong> ${escapeHtml(b.satuan)}</td>
                  <td class="text-right">${formatRupiah(b.stok * b.hargaBeli)}</td>
                  <td><span class="badge ${st.badge}">${st.label}</span></td>
                  <td class="no-print"><button type="button" class="btn btn-outline btn-sm" data-mutasi="${b.id}">Kartu Stok</button></td>
                </tr>
              `;
            })
            .join('')
        : '<tr><td colspan="9" class="empty-state">Tidak ada data barang yang sesuai filter.</td></tr>';

      const wrap = document.getElementById('stok-table-wrap');
      wrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Kode / Nama Barang</th>
              <th>Kategori</th>
              <th class="text-right">Awal</th>
              <th class="text-right">Masuk (+)</th>
              <th class="text-right">Keluar (&minus;)</th>
              <th class="text-right">Stok Akhir</th>
              <th class="text-right">Nilai Stok</th>
              <th>Status</th>
              <th class="no-print">Mutasi</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="5" class="text-right">Total Persediaan</td>
              <td class="text-right">${formatNumber(totalUnit)} Unit</td>
              <td class="text-right">${formatRupiah(totalNilaiPersediaan)}</td>
              <td colspan="2"></td>
            </tr>
          </tfoot>
        </table>
      `;

      wrap.querySelectorAll('[data-mutasi]').forEach((btn) => {
        btn.addEventListener('click', () => openStockCardModal(btn.getAttribute('data-mutasi')));
      });
    }

    updateStokBody();

    ['f-stok-kat', 'f-stok-status'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => {
        f.stokKategori = document.getElementById('f-stok-kat').value;
        f.stokStatus = document.getElementById('f-stok-status').value;
        updateStokBody();
      });
    });

    document.getElementById('f-stok-search').addEventListener('input', (e) => {
      f.stokSearch = e.target.value;
      updateStokBody();
    });

    document.getElementById('btn-print-stok').addEventListener('click', () => printReport('Laporan Stok Persediaan'));
    document.getElementById('btn-export-stok').addEventListener('click', () => {
      const filtered = getFiltered();
      const rows = [['Kode', 'Nama Barang', 'Kategori', 'Satuan', 'Stok Awal', 'Masuk', 'Keluar', 'Stok Akhir', 'Harga Beli', 'Harga Jual', 'Nilai Stok', 'Status']];
      filtered.forEach((b) => {
        const st = getStockStatus(b);
        const stats = getBarangStats(b.id);
        rows.push([b.kode, b.nama, b.kategori, b.satuan, b.stokAwal, stats.totalMasuk, stats.totalKeluar, b.stok, b.hargaBeli, b.hargaJual, b.stok * b.hargaBeli, st.label]);
      });
      downloadCsv('laporan_stok_invenza.csv', rows);
    });
  }

  // =========================================================
  // MASTER BARANG
  // =========================================================
  function renderMasterBarangPage(container) {
    if (!hasPermission('master_barang')) return;
    const canEdit = getRole().canEditBarang;
    const noticeHtml = canEdit
      ? `<div class="alert alert-info"><div>Bagian Pembelian dapat menambah atau memperbarui data barang dan harga beli. <strong>Harga Jual</strong> resmi ditetapkan oleh <strong>Manajer Penjualan</strong>.</div></div>`
      : `<div class="alert alert-info"><div>Mode lihat katalog barang. <strong>Harga Jual</strong> terkunci mengikuti ketetapan <strong>Manajer Penjualan</strong>.</div></div>`;

    container.innerHTML = `
      ${noticeHtml}

      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">Master Barang</div>
            <div class="card-subtitle">Total ${state.db.barang.length} barang terdaftar</div>
          </div>
          <div class="toolbar-actions">
            <input type="search" id="search-barang" class="form-control search-input" placeholder="Cari barang..." value="${escapeHtml(state.filters.barangSearch)}">
            ${canEdit ? '<button type="button" id="btn-add-barang" class="btn btn-primary btn-sm">+ Tambah Barang</button>' : ''}
          </div>
        </div>
        <div id="barang-table-wrap" class="table-responsive"></div>
      </div>
    `;

    function updateBarangTable() {
      const q = state.filters.barangSearch.trim().toLowerCase();
      const filtered = state.db.barang.filter(
        (b) => !q || b.kode.toLowerCase().includes(q) || b.nama.toLowerCase().includes(q) || b.kategori.toLowerCase().includes(q)
      );

      const rowsHtml = filtered.length
        ? filtered
            .map((b) => {
              const st = getStockStatus(b);
              return `
                <tr>
                  <td><strong>${escapeHtml(b.kode)}</strong></td>
                  <td>${escapeHtml(b.nama)}</td>
                  <td>${escapeHtml(b.kategori)}</td>
                  <td class="text-right"><strong>${b.stok}</strong> ${escapeHtml(b.satuan)}</td>
                  <td class="text-right">${formatRupiah(b.hargaBeli)}</td>
                  <td class="text-right"><strong>${formatRupiah(b.hargaJual)}</strong></td>
                  <td><span class="badge ${st.badge}">${st.label}</span></td>
                  ${
                    canEdit
                      ? `<td>
                          <div class="action-group">
                            <button type="button" class="btn btn-outline btn-sm" data-edit-barang="${b.id}">Edit</button>
                            <button type="button" class="btn btn-danger-soft btn-sm" data-del-barang="${b.id}">Hapus</button>
                          </div>
                        </td>`
                      : ''
                  }
                </tr>
              `;
            })
            .join('')
        : `<tr><td colspan="${canEdit ? 8 : 7}" class="empty-state">Data barang tidak ditemukan.</td></tr>`;

      const wrap = document.getElementById('barang-table-wrap');
      wrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama Barang</th>
              <th>Kategori</th>
              <th class="text-right">Stok</th>
              <th class="text-right">Harga Beli</th>
              <th class="text-right">Harga Jual</th>
              <th>Status</th>
              ${canEdit ? '<th>Aksi</th>' : ''}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;

      if (canEdit) {
        wrap.querySelectorAll('[data-edit-barang]').forEach((btn) => {
          btn.addEventListener('click', () => openBarangModal(btn.getAttribute('data-edit-barang')));
        });
        wrap.querySelectorAll('[data-del-barang]').forEach((btn) => {
          btn.addEventListener('click', () => deleteBarang(btn.getAttribute('data-del-barang')));
        });
      }
    }

    updateBarangTable();

    document.getElementById('search-barang').addEventListener('input', (e) => {
      state.filters.barangSearch = e.target.value;
      updateBarangTable();
    });

    if (canEdit) {
      document.getElementById('btn-add-barang').addEventListener('click', () => openBarangModal(null));
    }
  }

  function openBarangModal(barangId) {
    const existing = barangId ? findBarang(barangId) : null;
    const isEdit = Boolean(existing);
    const nextKode = existing ? existing.kode : generateNextCode(state.db.barang, 'BRG-');

    const bodyHtml = `
      <form id="modal-barang-form" class="form-grid">
        <div class="form-group">
          <label class="form-label">Kode Barang</label>
          <input type="text" class="form-control" value="${escapeHtml(nextKode)}" readonly>
        </div>
        <div class="form-group">
          <label class="form-label" for="mb-kategori">Kategori</label>
          <input type="text" id="mb-kategori" class="form-control" value="${escapeHtml(existing ? existing.kategori : 'Elektronik')}" required>
        </div>
        <div class="form-group full">
          <label class="form-label" for="mb-nama">Nama Barang</label>
          <input type="text" id="mb-nama" class="form-control" value="${escapeHtml(existing ? existing.nama : '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="mb-satuan">Satuan</label>
          <input type="text" id="mb-satuan" class="form-control" value="${escapeHtml(existing ? existing.satuan : 'Unit')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="mb-stokmin">Stok Minimum</label>
          <input type="number" id="mb-stokmin" class="form-control" min="0" value="${existing ? existing.stokMin : 5}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="mb-stokawal">${isEdit ? 'Stok Saat Ini (Otomatis)' : 'Stok Awal'}</label>
          <input type="number" id="mb-stokawal" class="form-control" min="0" value="${existing ? existing.stok : 0}" ${isEdit ? 'readonly' : 'required'}>
        </div>
        <div class="form-group">
          <label class="form-label" for="mb-hbeli">Harga Beli (Rp)</label>
          <input type="number" id="mb-hbeli" class="form-control" min="0" step="100" value="${existing ? existing.hargaBeli : 0}" required>
        </div>
        <div class="form-group full">
          <label class="form-label" for="mb-hjual">
            ${isEdit ? 'Harga Jual Aktif (Rp)' : 'Harga Jual Awal (Rp)'}
            <span class="locked-hint">${isEdit ? 'Diubah melalui Manajer Penjualan' : 'Penetapan final oleh Manajer Penjualan'}</span>
          </label>
          <input type="number" id="mb-hjual" class="form-control" min="0" step="100" value="${existing ? existing.hargaJual : 0}" ${isEdit ? 'readonly disabled' : 'required'}>
        </div>
      </form>
    `;

    openModal(
      isEdit ? `Edit Barang: ${existing.kode}` : 'Tambah Barang Baru',
      bodyHtml,
      `<button type="button" class="btn btn-outline" id="modal-cancel">Batal</button>
       <button type="submit" form="modal-barang-form" class="btn btn-primary">Simpan</button>`
    );

    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('modal-barang-form').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!getRole().canEditBarang) return;
      const nama = document.getElementById('mb-nama').value.trim();
      const kategori = document.getElementById('mb-kategori').value.trim();
      const satuan = document.getElementById('mb-satuan').value.trim();
      const stokMin = Math.max(0, parseInt(document.getElementById('mb-stokmin').value, 10) || 0);
      const hargaBeli = Math.max(0, Number(document.getElementById('mb-hbeli').value) || 0);

      if (!nama || !kategori || !satuan) {
        showToast('Lengkapi semua field wajib.', 'error');
        return;
      }

      if (isEdit) {
        existing.nama = nama;
        existing.kategori = kategori;
        existing.satuan = satuan;
        existing.stokMin = stokMin;
        existing.hargaBeli = hargaBeli;
        showToast(`Barang ${existing.kode} berhasil diperbarui.`, 'success');
      } else {
        const stokAwal = Math.max(0, parseInt(document.getElementById('mb-stokawal').value, 10) || 0);
        const hargaJual = Math.max(0, Number(document.getElementById('mb-hjual').value) || 0);
        state.db.barang.push({
          id: nextKode,
          kode: nextKode,
          nama,
          kategori,
          satuan,
          stokAwal,
          stok: stokAwal,
          stokMin,
          hargaBeli,
          hargaJual,
          hargaUpdatedBy: 'Registrasi Awal Barang',
          hargaUpdatedAt: getTodayISO()
        });
        showToast(`Barang baru ${nextKode} berhasil ditambahkan.`, 'success');
      }
      saveDatabase();
      closeModal();
      renderApp();
    });
  }

  function deleteBarang(barangId) {
    if (!getRole().canEditBarang) return;
    const used =
      state.db.pembelian.some((p) => p.items.some((i) => i.barangId === barangId)) ||
      state.db.penjualan.some((p) => p.items.some((i) => i.barangId === barangId)) ||
      state.db.penetapanHarga.some((p) => p.barangId === barangId);

    if (used) {
      showToast('Barang tidak dapat dihapus karena sudah tercatat dalam riwayat transaksi.', 'error');
      return;
    }

    const b = findBarang(barangId);
    openConfirmModal('Hapus Barang', `Yakin ingin menghapus barang "${b ? b.nama : barangId}"?`, () => {
      state.db.barang = state.db.barang.filter((x) => x.id !== barangId);
      saveDatabase();
      showToast('Barang berhasil dihapus.', 'success');
      renderApp();
    });
  }

  // =========================================================
  // MASTER SUPPLIER & MASTER CUSTOMER
  // =========================================================
  function renderMasterSupplierPage(container) {
    if (!hasPermission('master_supplier')) return;
    renderPartyMasterPage(container, {
      type: 'supplier',
      title: 'Master Supplier',
      subtitle: 'Daftar pemasok barang untuk transaksi pembelian',
      searchKey: 'supplierSearch',
      list: state.db.suppliers,
      canEdit: getRole().canEditSupplier
    });
  }

  function renderMasterCustomerPage(container) {
    if (!hasPermission('master_customer')) return;
    renderPartyMasterPage(container, {
      type: 'customer',
      title: 'Master Customer',
      subtitle: 'Daftar pelanggan untuk transaksi penjualan',
      searchKey: 'customerSearch',
      list: state.db.customers,
      canEdit: getRole().canEditCustomer
    });
  }

  function renderPartyMasterPage(container, cfg) {
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <div class="card-title">${escapeHtml(cfg.title)}</div>
            <div class="card-subtitle">${escapeHtml(cfg.subtitle)} (${cfg.list.length} data)</div>
          </div>
          <div class="toolbar-actions">
            <input type="search" id="search-party" class="form-control search-input" placeholder="Cari nama / kode..." value="${escapeHtml(state.filters[cfg.searchKey])}">
            ${cfg.canEdit ? `<button type="button" id="btn-add-party" class="btn btn-primary btn-sm">+ Tambah ${cfg.type === 'supplier' ? 'Supplier' : 'Customer'}</button>` : ''}
          </div>
        </div>
        <div id="party-table-wrap" class="table-responsive"></div>
      </div>
    `;

    function updatePartyTable() {
      const q = state.filters[cfg.searchKey].trim().toLowerCase();
      const filtered = cfg.list.filter(
        (item) =>
          !q ||
          item.kode.toLowerCase().includes(q) ||
          item.nama.toLowerCase().includes(q) ||
          item.alamat.toLowerCase().includes(q)
      );

      const rowsHtml = filtered.length
        ? filtered
            .map(
              (item) => `
            <tr>
              <td><strong>${escapeHtml(item.kode)}</strong></td>
              <td><strong>${escapeHtml(item.nama)}</strong></td>
              <td>${escapeHtml(item.telepon)}</td>
              <td>${escapeHtml(item.email)}</td>
              <td>${escapeHtml(item.alamat)}</td>
              ${
                cfg.canEdit
                  ? `<td>
                      <div class="action-group">
                        <button type="button" class="btn btn-outline btn-sm" data-edit-party="${item.id}">Edit</button>
                        <button type="button" class="btn btn-danger-soft btn-sm" data-del-party="${item.id}">Hapus</button>
                      </div>
                    </td>`
                  : ''
              }
            </tr>
          `
            )
            .join('')
        : `<tr><td colspan="${cfg.canEdit ? 6 : 5}" class="empty-state">Tidak ada data ditemukan.</td></tr>`;

      const wrap = document.getElementById('party-table-wrap');
      wrap.innerHTML = `
        <table class="data-table">
          <thead>
            <tr>
              <th>Kode</th>
              <th>Nama</th>
              <th>Telepon</th>
              <th>Email</th>
              <th>Alamat</th>
              ${cfg.canEdit ? '<th>Aksi</th>' : ''}
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;

      if (cfg.canEdit) {
        wrap.querySelectorAll('[data-edit-party]').forEach((btn) => {
          btn.addEventListener('click', () => openPartyModal(cfg.type, btn.getAttribute('data-edit-party')));
        });
        wrap.querySelectorAll('[data-del-party]').forEach((btn) => {
          btn.addEventListener('click', () => deleteParty(cfg.type, btn.getAttribute('data-del-party')));
        });
      }
    }

    updatePartyTable();

    document.getElementById('search-party').addEventListener('input', (e) => {
      state.filters[cfg.searchKey] = e.target.value;
      updatePartyTable();
    });

    if (cfg.canEdit) {
      document.getElementById('btn-add-party').addEventListener('click', () => openPartyModal(cfg.type, null));
    }
  }

  function openPartyModal(type, id) {
    const isSup = type === 'supplier';
    const list = isSup ? state.db.suppliers : state.db.customers;
    const existing = id ? list.find((x) => x.id === id) : null;
    const isEdit = Boolean(existing);
    const kode = existing ? existing.kode : generateNextCode(list, isSup ? 'SUP-' : 'CUS-');
    const label = isSup ? 'Supplier' : 'Customer';

    const bodyHtml = `
      <form id="modal-party-form" class="form-grid">
        <div class="form-group">
          <label class="form-label">Kode ${label}</label>
          <input type="text" class="form-control" value="${escapeHtml(kode)}" readonly>
        </div>
        <div class="form-group">
          <label class="form-label" for="mp-nama">Nama ${label}</label>
          <input type="text" id="mp-nama" class="form-control" value="${escapeHtml(existing ? existing.nama : '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="mp-telp">Telepon</label>
          <input type="text" id="mp-telp" class="form-control" value="${escapeHtml(existing ? existing.telepon : '')}" required>
        </div>
        <div class="form-group">
          <label class="form-label" for="mp-email">Email</label>
          <input type="email" id="mp-email" class="form-control" value="${escapeHtml(existing ? existing.email : '')}" required>
        </div>
        <div class="form-group full">
          <label class="form-label" for="mp-alamat">Alamat</label>
          <textarea id="mp-alamat" class="form-control" required>${escapeHtml(existing ? existing.alamat : '')}</textarea>
        </div>
      </form>
    `;

    openModal(
      isEdit ? `Edit ${label}: ${kode}` : `Tambah ${label} Baru`,
      bodyHtml,
      `<button type="button" class="btn btn-outline" id="modal-cancel">Batal</button>
       <button type="submit" form="modal-party-form" class="btn btn-primary">Simpan</button>`
    );

    document.getElementById('modal-cancel').addEventListener('click', closeModal);
    document.getElementById('modal-party-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const nama = document.getElementById('mp-nama').value.trim();
      const telepon = document.getElementById('mp-telp').value.trim();
      const email = document.getElementById('mp-email').value.trim();
      const alamat = document.getElementById('mp-alamat').value.trim();

      if (!nama || !telepon || !email || !alamat) {
        showToast('Lengkapi seluruh field.', 'error');
        return;
      }

      if (isEdit) {
        existing.nama = nama;
        existing.telepon = telepon;
        existing.email = email;
        existing.alamat = alamat;
        showToast(`${label} ${kode} berhasil diperbarui.`, 'success');
      } else {
        list.push({ id: kode, kode, nama, telepon, email, alamat });
        showToast(`${label} ${kode} berhasil ditambahkan.`, 'success');
      }
      saveDatabase();
      closeModal();
      renderApp();
    });
  }

  function deleteParty(type, id) {
    const isSup = type === 'supplier';
    const used = isSup
      ? state.db.pembelian.some((p) => p.supplierId === id)
      : state.db.penjualan.some((p) => p.customerId === id);

    if (used) {
      showToast(`Tidak dapat menghapus ${isSup ? 'supplier' : 'customer'} karena sudah memiliki riwayat transaksi.`, 'error');
      return;
    }

    const list = isSup ? state.db.suppliers : state.db.customers;
    const item = list.find((x) => x.id === id);
    openConfirmModal(`Hapus ${isSup ? 'Supplier' : 'Customer'}`, `Yakin ingin menghapus "${item ? item.nama : id}"?`, () => {
      if (isSup) state.db.suppliers = state.db.suppliers.filter((x) => x.id !== id);
      else state.db.customers = state.db.customers.filter((x) => x.id !== id);
      saveDatabase();
      showToast('Data berhasil dihapus.', 'success');
      renderApp();
    });
  }

  // =========================================================
  // MODAL DETAIL TRANSAKSI & KARTU STOK
  // =========================================================
  function openTransactionDetailModal(kind, id) {
    const isPb = kind === 'pembelian';
    const tx = (isPb ? state.db.pembelian : state.db.penjualan).find((t) => t.id === id);
    if (!tx) return;

    const partner = isPb ? findSupplier(tx.supplierId) : findCustomer(tx.customerId);
    const partnerLabel = isPb ? 'Supplier' : 'Customer';

    const rowsHtml = tx.items
      .map((it, i) => {
        const b = findBarang(it.barangId);
        return `
          <tr>
            <td>${i + 1}</td>
            <td><strong>${escapeHtml(b ? b.kode : it.barangId)}</strong> — ${escapeHtml(b ? b.nama : '-')}</td>
            <td class="text-right">${it.qty} ${escapeHtml(b ? b.satuan : '')}</td>
            <td class="text-right">${formatRupiah(it.harga)}</td>
            <td class="text-right"><strong>${formatRupiah(it.qty * it.harga)}</strong></td>
          </tr>
        `;
      })
      .join('');

    const bodyHtml = `
      <div class="detail-meta-grid">
        <div><span class="detail-meta-label">No. Faktur</span><br><strong>${escapeHtml(tx.noFaktur)}</strong></div>
        <div><span class="detail-meta-label">Tanggal</span><br><strong>${formatDate(tx.tanggal)}</strong></div>
        <div><span class="detail-meta-label">${partnerLabel}</span><br><strong>${escapeHtml(partner ? partner.nama : '-')}</strong></div>
        <div><span class="detail-meta-label">Petugas</span><br><strong>${escapeHtml(tx.petugas)}</strong></div>
        <div class="full"><span class="detail-meta-label">Catatan</span><br>${escapeHtml(tx.catatan || '-')}</div>
      </div>
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr><th>#</th><th>Barang</th><th class="text-right">Qty</th><th class="text-right">Harga</th><th class="text-right">Subtotal</th></tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="4" class="text-right">Grand Total</td>
              <td class="text-right">${formatRupiah(tx.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;

    openModal(
      `Detail Faktur ${isPb ? 'Pembelian' : 'Penjualan'}: ${tx.noFaktur}`,
      bodyHtml,
      `<button type="button" class="btn btn-primary" id="modal-ok">Tutup</button>`
    );
    document.getElementById('modal-ok').addEventListener('click', closeModal);
  }

  function openStockCardModal(barangId) {
    const b = findBarang(barangId);
    if (!b) return;

    const events = [];
    state.db.pembelian.forEach((pb) => {
      pb.items.forEach((it) => {
        if (it.barangId === barangId) {
          const sup = findSupplier(pb.supplierId);
          events.push({
            tanggal: pb.tanggal,
            order: 1,
            ref: pb.noFaktur,
            ket: `Pembelian (${sup ? sup.nama : '-'})`,
            masuk: it.qty,
            keluar: 0
          });
        }
      });
    });
    state.db.penjualan.forEach((pj) => {
      pj.items.forEach((it) => {
        if (it.barangId === barangId) {
          const cus = findCustomer(pj.customerId);
          events.push({
            tanggal: pj.tanggal,
            order: 2,
            ref: pj.noFaktur,
            ket: `Penjualan (${cus ? cus.nama : '-'})`,
            masuk: 0,
            keluar: it.qty
          });
        }
      });
    });

    events.sort((a, z) => (a.tanggal !== z.tanggal ? a.tanggal.localeCompare(z.tanggal) : a.order - z.order));

    let saldo = b.stokAwal;
    const rowsHtml = [
      `<tr>
        <td>-</td>
        <td><strong>Saldo Awal</strong></td>
        <td>Stok awal master barang</td>
        <td class="text-right">-</td>
        <td class="text-right">-</td>
        <td class="text-right"><strong>${saldo}</strong></td>
      </tr>`
    ];

    events.forEach((ev) => {
      saldo = saldo + ev.masuk - ev.keluar;
      rowsHtml.push(`
        <tr>
          <td>${formatDate(ev.tanggal)}</td>
          <td><strong>${escapeHtml(ev.ref)}</strong></td>
          <td>${escapeHtml(ev.ket)}</td>
          <td class="text-right text-emerald">${ev.masuk ? '+' + ev.masuk : '-'}</td>
          <td class="text-right text-rose">${ev.keluar ? '-' + ev.keluar : '-'}</td>
          <td class="text-right"><strong>${saldo}</strong></td>
        </tr>
      `);
    });

    const bodyHtml = `
      <div class="alert alert-info">
        <div>
          <strong>${escapeHtml(b.kode)} — ${escapeHtml(b.nama)}</strong><br>
          Stok Akhir Terkini: <strong>${b.stok} ${escapeHtml(b.satuan)}</strong> (Minimum: ${b.stokMin} ${escapeHtml(b.satuan)})
        </div>
      </div>
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr><th>Tanggal</th><th>Ref</th><th>Keterangan</th><th class="text-right">Masuk</th><th class="text-right">Keluar</th><th class="text-right">Saldo</th></tr>
          </thead>
          <tbody>${rowsHtml.join('')}</tbody>
        </table>
      </div>
    `;

    openModal(`Kartu Stok: ${b.nama}`, bodyHtml, `<button type="button" class="btn btn-primary" id="modal-ok">Tutup</button>`);
    document.getElementById('modal-ok').addEventListener('click', closeModal);
  }

  // =========================================================
  // MODAL ENGINE, PRINT & CSV EXPORT
  // =========================================================
  function openModal(title, bodyHtml, footerHtml) {
    document.getElementById('modal-title').textContent = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-footer').innerHTML = footerHtml;
    document.getElementById('app-modal').classList.remove('hidden');
  }

  function closeModal() {
    document.getElementById('app-modal').classList.add('hidden');
  }

  function openConfirmModal(title, message, onConfirm) {
    openModal(
      title,
      `<p class="confirm-msg">${escapeHtml(message)}</p>`,
      `<button type="button" class="btn btn-outline" id="confirm-cancel">Batal</button>
       <button type="button" class="btn btn-primary" id="confirm-ok">Ya, Lanjutkan</button>`
    );
    document.getElementById('confirm-cancel').addEventListener('click', closeModal);
    document.getElementById('confirm-ok').addEventListener('click', () => {
      closeModal();
      onConfirm();
    });
  }

  function printReport(reportTitle) {
    const role = getRole();
    document.getElementById('print-report-title').textContent = reportTitle;
    document.getElementById('print-date').textContent = `Dicetak: ${formatDate(getTodayISO())} • Oleh: ${role.userName} (${role.label})`;
    window.print();
  }

  function downloadCsv(filename, rows) {
    const csvContent = rows
      .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`File ${filename} berhasil diunduh.`, 'success');
  }

  // =========================================================
  // INISIALISASI EVENT & BOOTSTRAP
  // =========================================================
  function bindGlobalEvents() {
    const loginForm = document.getElementById('form-login');
    const togglePwBtn = document.getElementById('btn-toggle-pw');

    if (togglePwBtn) {
      togglePwBtn.addEventListener('click', () => {
        const inpPass = document.getElementById('login-password');
        const isHidden = inpPass.type === 'password';
        inpPass.type = isHidden ? 'text' : 'password';
        togglePwBtn.textContent = isHidden ? 'Tutup' : 'Lihat';
      });
    }

    if (loginForm) {
      loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = document.getElementById('login-username').value.trim().toLowerCase();
        const password = document.getElementById('login-password').value;
        const errBox = document.getElementById('login-error');

        const matchedRole = Object.values(ROLES).find(
          (r) => r.username === username && r.password === password
        );

        if (!matchedRole) {
          errBox.textContent = 'Username atau kata sandi salah. Silakan klik salah satu akun simulasi di bawah.';
          errBox.classList.remove('hidden');
          return;
        }

        errBox.classList.add('hidden');
        loginAs(matchedRole.id);
      });
    }

    document.getElementById('btn-open-drawer').addEventListener('click', openDrawer);
    document.getElementById('btn-close-drawer').addEventListener('click', closeDrawer);
    document.getElementById('drawer-backdrop').addEventListener('click', closeDrawer);

    document.getElementById('btn-logout').addEventListener('click', logoutToRoleSelect);
    document.getElementById('btn-topbar-switch').addEventListener('click', logoutToRoleSelect);
    document.getElementById('btn-reset-data').addEventListener('click', resetToSampleData);
    document.getElementById('btn-login-reset').addEventListener('click', resetToSampleData);

    document.getElementById('modal-close').addEventListener('click', closeModal);
    document.getElementById('app-modal').addEventListener('click', (e) => {
      if (e.target.id === 'app-modal') closeModal();
    });
  }

  function bootstrap() {
    loadDatabase();
    bindGlobalEvents();
    renderLoginScreen();

    const savedSession = sessionStorage.getItem(META.sessionKey);
    if (savedSession && ROLES[savedSession]) {
      loginAs(savedSession);
    }
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})();
