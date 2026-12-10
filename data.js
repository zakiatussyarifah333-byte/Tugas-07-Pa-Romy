/**
 * InvenTRA - Inventory & Trading Application
 * Author : Siti Nor Zakiatus Syarifah
 * Version: 2026.001
 */

window.INVENTRA_META = {
  appName: 'InvenTRA',
  tagline: 'Inventory & Trading Application',
  author: 'Siti Nor Zakiatus Syarifah',
  version: '2026.001',
  storageKey: 'inventra_db_v2026_001',
  sessionKey: 'inventra_session_v2026_001'
};

window.INVENTRA_ROLES = {
  pembelian: {
    id: 'pembelian',
    label: 'Bagian Pembelian',
    username: 'pembelian',
    password: '123456',
    userName: 'Budi Santoso',
    jabatan: 'Staf Pembelian & Pengadaan',
    badgeClass: 'badge-teal',
    description: 'Mengelola pengadaan barang dari supplier, transaksi & laporan pembelian, master supplier & barang, serta memantau laporan stok.',
    permissions: [
      'dashboard',
      'transaksi_pembelian',
      'laporan_pembelian',
      'laporan_stok',
      'master_supplier',
      'master_barang'
    ],
    canEditBarang: true,
    canEditHargaJual: false,
    canEditCustomer: false,
    canEditSupplier: true,
    defaultPage: 'dashboard'
  },
  penjualan: {
    id: 'penjualan',
    label: 'Bagian Penjualan',
    username: 'penjualan',
    password: '123456',
    userName: 'Siti Aminah',
    jabatan: 'Staf Penjualan',
    badgeClass: 'badge-emerald',
    description: 'Melayani transaksi penjualan ke customer (menggunakan harga jual resmi dari Manajer Penjualan), laporan penjualan, laporan stok, dan master customer.',
    permissions: [
      'dashboard',
      'transaksi_penjualan',
      'laporan_penjualan',
      'laporan_stok',
      'master_customer',
      'master_barang'
    ],
    canEditBarang: false,
    canEditHargaJual: false,
    canEditCustomer: true,
    canEditSupplier: false,
    defaultPage: 'dashboard'
  },
  manajer_penjualan: {
    id: 'manajer_penjualan',
    label: 'Manajer Penjualan',
    username: 'manajer',
    password: '123456',
    userName: 'Rina Kusuma',
    jabatan: 'Manajer Penjualan',
    badgeClass: 'badge-amber',
    description: 'Berwenang melakukan transaksi penetapan harga jual resmi serta mengelola transaksi dan laporan penjualan.',
    permissions: [
      'dashboard',
      'penetapan_harga',
      'transaksi_penjualan',
      'laporan_penjualan',
      'master_customer',
      'master_barang'
    ],
    canEditBarang: false,
    canEditHargaJual: true,
    canEditCustomer: true,
    canEditSupplier: false,
    defaultPage: 'dashboard'
  }
};

window.INVENTRA_SEED = {
  suppliers: [
    {
      id: 'SUP-001',
      kode: 'SUP-001',
      nama: 'PT Teknologi Sentosa',
      telepon: '021-5550192',
      email: 'order@teknologisentosa.co.id',
      alamat: 'Jl. Mangga Dua Raya No. 45, Jakarta Pusat'
    },
    {
      id: 'SUP-002',
      kode: 'SUP-002',
      nama: 'CV Sumber Makmur',
      telepon: '031-8892310',
      email: 'sales@sumbermakmur.id',
      alamat: 'Jl. Basuki Rahmat No. 112, Surabaya'
    },
    {
      id: 'SUP-003',
      kode: 'SUP-003',
      nama: 'UD Mitra Abadi',
      telepon: '022-7741908',
      email: 'mitraabadi@bdg.net.id',
      alamat: 'Jl. Soekarno Hatta No. 88, Bandung'
    }
  ],
  customers: [
    {
      id: 'CUS-001',
      kode: 'CUS-001',
      nama: 'CV Maju Bersama',
      telepon: '021-7788234',
      email: 'procurement@majubersama.co.id',
      alamat: 'Jl. Jend. Sudirman Kav. 21, Jakarta Selatan'
    },
    {
      id: 'CUS-002',
      kode: 'CUS-002',
      nama: 'PT Karya Mandiri',
      telepon: '024-3541209',
      email: 'admin@karyamandiri.com',
      alamat: 'Jl. Pemuda No. 70, Semarang'
    },
    {
      id: 'CUS-003',
      kode: 'CUS-003',
      nama: 'Toko Sinar Harapan',
      telepon: '0274-512904',
      email: 'sinarharapan.yk@gmail.com',
      alamat: 'Jl. Malioboro No. 19, Yogyakarta'
    }
  ],
  barang: [
    {
      id: 'BRG-001',
      kode: 'BRG-001',
      nama: 'Laptop ProBook 14"',
      kategori: 'Elektronik',
      satuan: 'Unit',
      stokAwal: 5,
      stok: 13,
      stokMin: 5,
      hargaBeli: 7600000,
      hargaJual: 9000000,
      hargaUpdatedBy: 'Rina Kusuma (Manajer Penjualan)',
      hargaUpdatedAt: '2026-12-01'
    },
    {
      id: 'BRG-002',
      kode: 'BRG-002',
      nama: 'Monitor LED 24" IPS',
      kategori: 'Elektronik',
      satuan: 'Unit',
      stokAwal: 8,
      stok: 9,
      stokMin: 5,
      hargaBeli: 1650000,
      hargaJual: 2150000,
      hargaUpdatedBy: 'Rina Kusuma (Manajer Penjualan)',
      hargaUpdatedAt: '2026-11-25'
    },
    {
      id: 'BRG-003',
      kode: 'BRG-003',
      nama: 'Printer Inkjet Wireless',
      kategori: 'Perangkat Kantor',
      satuan: 'Unit',
      stokAwal: 4,
      stok: 3,
      stokMin: 4,
      hargaBeli: 1850000,
      hargaJual: 2400000,
      hargaUpdatedBy: 'Rina Kusuma (Manajer Penjualan)',
      hargaUpdatedAt: '2026-12-07'
    },
    {
      id: 'BRG-004',
      kode: 'BRG-004',
      nama: 'Keyboard Mechanical Wireless',
      kategori: 'Aksesoris',
      satuan: 'Pcs',
      stokAwal: 15,
      stok: 17,
      stokMin: 8,
      hargaBeli: 380000,
      hargaJual: 520000,
      hargaUpdatedBy: 'Rina Kusuma (Manajer Penjualan)',
      hargaUpdatedAt: '2026-11-20'
    },
    {
      id: 'BRG-005',
      kode: 'BRG-005',
      nama: 'Mouse Ergonomic Silent',
      kategori: 'Aksesoris',
      satuan: 'Pcs',
      stokAwal: 20,
      stok: 23,
      stokMin: 10,
      hargaBeli: 145000,
      hargaJual: 225000,
      hargaUpdatedBy: 'Rina Kusuma (Manajer Penjualan)',
      hargaUpdatedAt: '2026-12-08'
    },
    {
      id: 'BRG-006',
      kode: 'BRG-006',
      nama: 'Kertas HVS A4 80gr (Rim)',
      kategori: 'ATK',
      satuan: 'Rim',
      stokAwal: 30,
      stok: 0,
      stokMin: 15,
      hargaBeli: 48000,
      hargaJual: 62000,
      hargaUpdatedBy: 'Rina Kusuma (Manajer Penjualan)',
      hargaUpdatedAt: '2026-11-15'
    }
  ],
  pembelian: [
    {
      id: 'PB-2026-001',
      noFaktur: 'PB-2026-001',
      tanggal: '2026-12-02',
      supplierId: 'SUP-001',
      petugas: 'Budi Santoso',
      catatan: 'Pengadaan stok awal bulan Desember',
      items: [
        { barangId: 'BRG-001', qty: 10, harga: 7500000 },
        { barangId: 'BRG-002', qty: 12, harga: 1650000 }
      ],
      total: 94800000
    },
    {
      id: 'PB-2026-002',
      noFaktur: 'PB-2026-002',
      tanggal: '2026-12-03',
      supplierId: 'SUP-002',
      petugas: 'Budi Santoso',
      catatan: 'Restock perangkat kantor dan aksesoris',
      items: [
        { barangId: 'BRG-003', qty: 6, harga: 1850000 },
        { barangId: 'BRG-004', qty: 20, harga: 380000 }
      ],
      total: 18700000
    },
    {
      id: 'PB-2026-003',
      noFaktur: 'PB-2026-003',
      tanggal: '2026-12-06',
      supplierId: 'SUP-001',
      petugas: 'Budi Santoso',
      catatan: 'Penambahan unit laptop untuk pesanan korporat',
      items: [
        { barangId: 'BRG-001', qty: 5, harga: 7600000 }
      ],
      total: 38000000
    },
    {
      id: 'PB-2026-004',
      noFaktur: 'PB-2026-004',
      tanggal: '2026-12-07',
      supplierId: 'SUP-003',
      petugas: 'Budi Santoso',
      catatan: 'Pembelian mouse dan kertas HVS',
      items: [
        { barangId: 'BRG-005', qty: 25, harga: 145000 },
        { barangId: 'BRG-006', qty: 40, harga: 48000 }
      ],
      total: 5545000
    }
  ],
  penjualan: [
    {
      id: 'PJ-2026-001',
      noFaktur: 'PJ-2026-001',
      tanggal: '2026-12-04',
      customerId: 'CUS-001',
      petugas: 'Siti Aminah',
      rolePetugas: 'Bagian Penjualan',
      catatan: 'Pengiriman paket workstation kantor',
      items: [
        { barangId: 'BRG-001', qty: 4, harga: 9000000 },
        { barangId: 'BRG-002', qty: 6, harga: 2150000 },
        { barangId: 'BRG-005', qty: 10, harga: 210000 }
      ],
      total: 51000000
    },
    {
      id: 'PJ-2026-002',
      noFaktur: 'PJ-2026-002',
      tanggal: '2026-12-05',
      customerId: 'CUS-002',
      petugas: 'Siti Aminah',
      rolePetugas: 'Bagian Penjualan',
      catatan: 'Pesanan rutin cabang Semarang',
      items: [
        { barangId: 'BRG-002', qty: 5, harga: 2150000 },
        { barangId: 'BRG-003', qty: 4, harga: 2350000 },
        { barangId: 'BRG-006', qty: 25, harga: 62000 }
      ],
      total: 21700000
    },
    {
      id: 'PJ-2026-003',
      noFaktur: 'PJ-2026-003',
      tanggal: '2026-12-08',
      customerId: 'CUS-001',
      petugas: 'Rina Kusuma',
      rolePetugas: 'Manajer Penjualan',
      catatan: 'Repeat order CV Maju Bersama',
      items: [
        { barangId: 'BRG-001', qty: 3, harga: 9000000 },
        { barangId: 'BRG-004', qty: 10, harga: 520000 },
        { barangId: 'BRG-006', qty: 45, harga: 62000 }
      ],
      total: 34990000
    },
    {
      id: 'PJ-2026-004',
      noFaktur: 'PJ-2026-004',
      tanggal: '2026-12-09',
      customerId: 'CUS-003',
      petugas: 'Siti Aminah',
      rolePetugas: 'Bagian Penjualan',
      catatan: 'Mengikuti harga jual terbaru setelah penetapan manajer',
      items: [
        { barangId: 'BRG-003', qty: 3, harga: 2400000 },
        { barangId: 'BRG-004', qty: 8, harga: 520000 },
        { barangId: 'BRG-005', qty: 12, harga: 225000 }
      ],
      total: 14060000
    }
  ],
  penetapanHarga: [
    {
      id: 'PHJ-2026-001',
      noDokumen: 'PHJ-2026-001',
      tanggal: '2026-12-01',
      barangId: 'BRG-001',
      hargaBeliRef: 7500000,
      hargaLama: 8750000,
      hargaBaru: 9000000,
      petugas: 'Rina Kusuma',
      catatan: 'Penyesuaian harga pasar kuartal akhir 2026'
    },
    {
      id: 'PHJ-2026-002',
      noDokumen: 'PHJ-2026-002',
      tanggal: '2026-12-07',
      barangId: 'BRG-003',
      hargaBeliRef: 1850000,
      hargaLama: 2350000,
      hargaBaru: 2400000,
      petugas: 'Rina Kusuma',
      catatan: 'Penyesuaian biaya distribusi perangkat kantor'
    },
    {
      id: 'PHJ-2026-003',
      noDokumen: 'PHJ-2026-003',
      tanggal: '2026-12-08',
      barangId: 'BRG-005',
      hargaBeliRef: 145000,
      hargaLama: 210000,
      hargaBaru: 225000,
      petugas: 'Rina Kusuma',
      catatan: 'Optimasi margin produk aksesoris terlaris'
    }
  ]
};

