const CONFIG = {
  sumber: 'AKfycbzMMqc28WngHeP2GAUCD2z6VsoQSuoJcMyi1RiorsN2OLo6zI2HkDEwXSvmetbAJ2RD2w',
  database: '1Uhj60K4Z1WE0f4cTX6JlmF7bFR6Rl42n1_VDFQOTCys',
  tim: ['Nerwilis', 'Distribusi', 'IPDS', 'Produksi', 'Sosial'],
  status: ['Belum Diproses', 'Sedang Diproses', 'Sudah Diproses', 'Ditolak'],
  tabel: {
    Akun: ['Email', 'Nama', 'Peran', 'Tim', 'Aktif'],
    Stok_Dashboard: ['Kode Barang', 'Nama Barang', 'Satuan', 'Saldo', 'Diperbarui'],
    Pengajuan_Belanja: ['ID', 'Dibuat', 'Email Pemohon', 'Pemohon', 'Tim', 'Keperluan', 'Rincian JSON'],
    Riwayat_Status: ['ID Pengajuan', 'Waktu', 'Status', 'Email Petugas', 'Nama Petugas', 'Peran', 'Catatan', 'Data JSON'],
    Mutasi_Stok: ['ID Mutasi', 'Waktu', 'Email Petugas', 'Nama Petugas', 'Data JSON']
  }
};

// Jalankan dari editor Apps Script untuk memeriksa salinan sebelum deployment.
// Akhiran garis bawah menjaga fungsi ini tetap di luar API google.script.run.
function periksaDatabase_() {
  const db = database_();
  for (const nama of ['Master_Barang', 'Permintaan']) {
    const tab = db.getSheetByName(nama);
    if (!tab || !tab.getLastRow()) throw new Error('Tab sumber tidak tersedia pada salinan: ' + nama);
  }
  Object.entries(CONFIG.tabel).forEach(([nama, header]) => {
    const tab = db.getSheetByName(nama) || (nama === 'Mutasi_Stok' ? db.insertSheet(nama) : null);
    if (!tab) throw new Error('Tab operasional tidak tersedia: ' + nama);
    if (nama === 'Mutasi_Stok' && !tab.getLastRow()) tab.getRange(1, 1, 1, header.length).setValues([header]);
    if (nama === 'Riwayat_Status' && !tab.getRange('H1').getValue()) tab.getRange('H1').setValue('Data JSON');
    const nilai = tab.getRange(1, 1, 1, header.length).getDisplayValues()[0];
    if (header.some((judul, index) => nilai[index] !== judul)) {
      throw new Error('Header tab tidak sesuai: ' + nama);
    }
  });
  console.log(db.getUrl());
  return db.getUrl();
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('SIPERBA | BPS Kabupaten Lembata')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function ambilData() {
  const db = database_();
  const pengguna = identitas_(db);
  const pengelola = pengguna.peran === 'Admin';
  const riwayat = new Map();
  baris_(db, 'Riwayat_Status').forEach(([id, waktu, status, email, nama, peran, catatan, meta]) => {
    if (!riwayat.has(id)) riwayat.set(id, []);
    riwayat.get(id).push({waktu: tanggal_(waktu), status, nama, peran, catatan, disetujui: (meta ? JSON.parse(meta).disetujui : null) ?? null});
  });
  const pengajuan = baris_(db, 'Pengajuan_Belanja')
    .filter(baris => pengelola || baris[2] === pengguna.email)
    .map(([id, dibuat, email, nama, tim, keperluan, rincian]) => {
      const log = riwayat.get(id) || [];
      const terakhir = log[log.length - 1] || {waktu: tanggal_(dibuat), status: CONFIG.status[0]};
      const disetujui = terakhir.disetujui ?? log.find(event => event.status === CONFIG.status[1])?.disetujui;
      return {id, dibuat: tanggal_(dibuat), nama, tim, keperluan, rincian: JSON.parse(rincian).map((item, index) =>
        ({...item, disetujui: disetujui?.[index] ?? null})), log, terakhir};
    }).reverse();
  const {stok, mutasi} = stokTerkini_(db);
  const katalog = baris_(db, 'Master_Barang').filter(baris => baris[1])
    .map(([kode, nama, satuan]) => {
      const item = stok.find(row => row.kunci === kunciStok_(nama,satuan));
      return {kode:String(kode),nama:item?.nama ?? nama,satuan:item?.satuan ?? satuan};
    });
  const dibaca = PropertiesService.getScriptProperties().getProperty('baca:' + pengguna.email) || '';
  const notifikasi = pengajuan.flatMap(item => item.log.flatMap((event, index) => {
    if (pengelola ? event.status !== CONFIG.status[0] : event.status === CONFIG.status[0]) return [];
    return [{id: item.id + ':' + index, pengajuan: item.id, waktu: event.waktu, baru: event.waktu > dibaca,
      teks: pengelola ? 'Permintaan baru dari ' + item.nama + ' · ' + item.tim : 'Pengajuan Anda berstatus ' + event.status}];
  })).sort((a,b) => b.waktu.localeCompare(a.waktu));
  return {pengguna, pengelola, tim: CONFIG.tim, status: CONFIG.status, pengajuan, stok, katalog, notifikasi,
    mutasi: pengelola ? mutasi : [],
    arsip: pengelola ? arsip_(db) : []};
}

function ajukan(data) {
  const db = database_();
  const pengguna = identitas_(db);
  if (pengguna.peran !== 'User' || !CONFIG.tim.includes(pengguna.tim)) {
    throw new Error('Pengajuan dibuat oleh akun pemohon tim teknis.');
  }
  const keperluan = teks_(data.keperluan, 1500);
  const token = String(data.token || '');
  if (!/^[a-f0-9-]{36}$/.test(token)) throw new Error('Identitas pengajuan tidak valid.');
  if (!Array.isArray(data.rincian) || data.rincian.length < 1 || data.rincian.length > 30) {
    throw new Error('Isi 1–30 rincian barang.');
  }
  const rincian = data.rincian.map(item => {
    const nama = teks_(item.nama, 180);
    const satuan = teks_(item.satuan, 40);
    const jumlah = Number(item.jumlah);
    if (!nama || !satuan || !Number.isFinite(jumlah) || jumlah <= 0) {
      throw new Error('Lengkapi nama, jumlah positif, dan satuan untuk setiap barang.');
    }
    const catatan = teks_(item.catatan, 500);
    return {nama, satuan, jumlah, catatan};
  });
  return terkunci_(() => {
    const id = 'BLJ-' + token;
    const ada = baris_(db, 'Pengajuan_Belanja').find(baris => baris[0] === id);
    if (ada && ada[2] !== pengguna.email) throw new Error('Identitas pengajuan telah dipakai.');
    const dibuat = ada ? ada[1] : new Date();
    if (!ada) {
      tambah_(db, 'Pengajuan_Belanja', [id, dibuat, pengguna.email, pengguna.nama,
        pengguna.tim, keperluan, JSON.stringify(rincian)]);
    }
    if (!baris_(db, 'Riwayat_Status').some(baris => baris[0] === id)) {
      catat_(db, id, dibuat, CONFIG.status[0], pengguna, 'Pengajuan dikirim');
    }
    return id;
  });
}

function ubahStatus(id, tujuan, catatan, jumlahDisetujui) {
  const db = database_();
  const pengguna = identitas_(db);
  if (pengguna.peran !== 'Admin') throw new Error('Akses perubahan status ditolak.');
  const alasan = teks_(catatan, 1500);
  return terkunci_(() => {
    const pengajuan = baris_(db, 'Pengajuan_Belanja').find(baris => baris[0] === id);
    if (!pengajuan) throw new Error('Pengajuan tidak ditemukan.');
    const log = baris_(db, 'Riwayat_Status').filter(baris => baris[0] === id);
    const dari = log.length ? log[log.length - 1][2] : CONFIG.status[0];
    if (dari === tujuan) return true;
    const keputusan = dari === CONFIG.status[0] && [CONFIG.status[1], CONFIG.status[3]].includes(tujuan);
    const penyerahan = dari === CONFIG.status[1] && tujuan === CONFIG.status[2];
    if (!keputusan && !penyerahan) throw new Error('Status telah berubah atau tindakan tidak tersedia.');
    if (tujuan === CONFIG.status[3] && !alasan) throw new Error('Masukkan alasan penolakan.');
    if (!log.length) {
      catat_(db, id, pengajuan[1], CONFIG.status[0],
        {email: pengajuan[2], nama: pengajuan[3], peran: 'Pemohon'}, 'Pengajuan dikirim');
    }
    const rincian = JSON.parse(pengajuan[6]);
    let meta = {};
    if (tujuan === CONFIG.status[1]) meta = {disetujui: validasiJumlah_(rincian, jumlahDisetujui)};
    if (penyerahan) {
      const persetujuan = log.find(row => row[2] === CONFIG.status[1]);
      const lama = persetujuan?.[7] ? JSON.parse(persetujuan[7]).disetujui : null;
      const disetujui = validasiJumlah_(rincian, lama ?? jumlahDisetujui);
      meta = {disetujui, mutasi: rincian.map((item,i) => ({nama:item.nama,satuan:item.satuan,delta:disetujui[i]})).filter(item => item.delta > 0)};
    }
    catat_(db, id, new Date(), tujuan, pengguna, alasan || (penyerahan ? 'Pengajuan selesai. Stok masuk dicatat.' : 'Pengajuan disetujui'), meta);
    return true;
  });
}

function validasiJumlah_(rincian, jumlah) {
  if (!Array.isArray(jumlah) || jumlah.length !== rincian.length ||
      jumlah.some((nilai,i) => typeof nilai !== 'number' || !Number.isFinite(nilai) || nilai < 0 || nilai > rincian[i].jumlah) ||
      !jumlah.some(nilai => nilai > 0)) throw new Error('Isi jumlah disetujui per barang. Maksimum sesuai permintaan dan minimal satu barang di atas nol.');
  return jumlah;
}

function tandaiNotifikasi(waktu) {
  const pengguna = identitas_(database_());
  if (typeof waktu !== 'string' || !Number.isFinite(Date.parse(waktu)) || Date.parse(waktu) > Date.now()) return;
  return terkunci_(() => {
    const properti = PropertiesService.getScriptProperties();
    const kunci = 'baca:' + pengguna.email;
    if (waktu > (properti.getProperty(kunci) || '')) properti.setProperty(kunci, waktu);
  });
}

function kunciStok_(nama, satuan) {
  return JSON.stringify([nama,satuan].map(nilai => String(nilai).trim().toLowerCase().replace(/\s+/g,' ')));
}

function stokTerkini_(db) {
  const stok = new Map();
  baris_(db, 'Stok_Dashboard').filter(row => row[0] && row[1]).forEach(([kode,nama,satuan,saldo,waktu]) => {
    const kunci = kunciStok_(nama,satuan);
    if (stok.has(kunci)) throw new Error('Nama dan satuan stok ganda: ' + nama);
    stok.set(kunci,{kunci,kode:String(kode),nama,satuan,saldo,waktu:tanggal_(waktu)});
  });
  const otomatis = baris_(db, 'Riwayat_Status').flatMap(([id,waktu,status,email,nama,peran,catatan,meta]) =>
    status === CONFIG.status[2] && meta ? (JSON.parse(meta).mutasi || []).map(item =>
      ({...item,id,waktu:tanggal_(waktu),petugas:nama,sumber:'Pengajuan selesai'})) : []);
  const manual = baris_(db, 'Mutasi_Stok').filter(row => row[0] && row[4]).map(([id,waktu,email,nama,meta]) =>
    ({...JSON.parse(meta),id,waktu:tanggal_(waktu),petugas:nama,sumber:'Update stok'}));
  const aliases = new Map();
  manual.filter(event => event.identitas).forEach(event => aliases.set(kunciStok_(event.identitas.nama,event.identitas.satuan),event.kunci));
  const mutasi = [...otomatis,...manual].sort((a,b) => a.waktu.localeCompare(b.waktu)).map(event => {
    const label = kunciStok_(event.nama,event.satuan);
    const kunci = event.kunci || aliases.get(label) || label;
    const barang = stok.get(kunci) || {kunci,kode:'—',nama:event.nama,satuan:event.satuan,saldo:0};
    const sebelum = Number(barang.saldo) || 0;
    const saldo = Number((sebelum + event.delta).toPrecision(15));
    stok.set(kunci,{...barang,...event.identitas,saldo:event.hanyaIdentitas ? barang.saldo : saldo,waktu:event.waktu});
    return {...event,kunci,sebelum,sesudah:saldo};
  });
  return {stok:[...stok.values()],mutasi:mutasi.filter(row => !row.hanyaIdentitas).reverse(),aliases};
}

function updateStok(kunci, saldoBaru, saldoSebelum, token, edit) {
  const db = database_();
  const pengguna = identitas_(db);
  if (pengguna.peran !== 'Admin') throw new Error('Hanya Admin yang dapat memperbarui stok.');
  if (!(edit && saldoSebelum === '' && saldoBaru === '') && (!Number.isFinite(saldoBaru) || saldoBaru < 0) || !/^[a-f0-9-]{36}$/.test(token)) throw new Error('Masukkan saldo yang valid.');
  return terkunci_(() => {
    if (baris_(db,'Mutasi_Stok').some(row => row[0] === token)) return true;
    const {stok,aliases} = stokTerkini_(db);
    const barang = stok.find(item => item.kunci === kunci);
    if (!barang || barang.saldo !== saldoSebelum) throw new Error('Saldo sudah berubah. Tutup dan buka ulang dialog update.');
    const delta = Number((saldoBaru - (Number(barang.saldo) || 0)).toPrecision(15));
    const meta = {kunci,nama:barang.nama,satuan:barang.satuan,delta};
    if (edit) {
      if (edit.namaAwal !== barang.nama || edit.satuanAwal !== barang.satuan) throw new Error('Data barang berubah. Buka ulang formulir.');
      const nama = teks_(edit.nama,180), satuan = teks_(edit.satuan,40);
      if (!nama || !satuan) throw new Error('Nama dan satuan wajib diisi.');
      const tujuan = kunciStok_(nama,satuan);
      if (tujuan !== kunci && (stok.some(row => row.kunci === tujuan) || (aliases.has(tujuan) && aliases.get(tujuan) !== kunci) || baris_(db,'Master_Barang').some(row => kunciStok_(row[1],row[2]) === tujuan))) throw new Error('Nama dan satuan sudah digunakan barang lain.');
      if (nama !== barang.nama || satuan !== barang.satuan) meta.identitas = {nama,satuan};
    }
    if (!meta.identitas && saldoBaru === saldoSebelum) return true;
    meta.hanyaIdentitas = saldoBaru === saldoSebelum;
    tambah_(db,'Mutasi_Stok',[token,new Date(),pengguna.email,pengguna.nama,JSON.stringify(meta)]);
    return true;
  });
}

function koreksiMutasi(id, sebelum, sesudah, saldoBaru) {
  const db = database_();
  const pengguna = identitas_(db);
  if (pengguna.peran !== 'Admin') throw new Error('Hanya Admin yang dapat mengoreksi mutasi.');
  if (!Number.isFinite(saldoBaru) || saldoBaru < 0) throw new Error('Saldo akhir tidak valid.');
  return terkunci_(() => {
    const riwayat = stokTerkini_(db).mutasi;
    const posisi = riwayat.findIndex(item => item.sumber === 'Update stok' && item.id === id);
    const item = riwayat[posisi];
    if (!item || item.sebelum !== sebelum || item.sesudah !== sesudah)
      throw new Error('Riwayat telah berubah. Muat ulang sebelum mengoreksi.');
    if (saldoBaru === sesudah) return true;
    if (riwayat.slice(0,posisi).some(row => row.kunci === item.kunci && row.sesudah + (saldoBaru - sesudah) < 0))
      throw new Error('Koreksi ini membuat saldo pada transaksi berikutnya negatif.');
    const rows = baris_(db,'Mutasi_Stok');
    const index = rows.findIndex(row => row[0] === id);
    const meta = JSON.parse(rows[index][4]);
    meta.koreksi = [...(meta.koreksi || []),{waktu:new Date().toISOString(),petugas:pengguna.nama,deltaLama:meta.delta}];
    meta.delta = Number((saldoBaru - sebelum).toPrecision(15));
    db.getSheetByName('Mutasi_Stok').getRange(index + 2,5).setValue(JSON.stringify(meta));
    return true;
  });
}

function arsip_(db) {
  const zona = db.getSpreadsheetTimeZone();
  const transaksi = new Map();
  baris_(db, 'Permintaan').forEach(([id, dibuat, nama, tim, kode, barang, jumlah, satuan, status, keperluan, catatan, waktu]) => {
    if (!id) return;
    if (!transaksi.has(id)) transaksi.set(id, {id, dibuat: tanggalArsip_(dibuat, zona), nama, tim: timArsip_(tim), keperluan, rincian: []});
    transaksi.get(id).rincian.push({kode: String(kode), nama: barang, jumlah, satuan, status, catatan, waktu: tanggalArsip_(waktu, zona)});
  });
  return Array.from(transaksi.values()).reverse();
}

function timArsip_(tim) {
  const label = String(tim).toLowerCase();
  const cocok = {nerwilis: /nerwilis/, distribusi: /distribusi|distrubusi/, ipds: /ipds/, produksi: /produksi/, sosial: /sosial/};
  return CONFIG.tim.find(nama => cocok[nama.toLowerCase()].test(label)) || String(tim);
}

function identitas_(db) {
  const email = Session.getActiveUser().getEmail().trim().toLowerCase();
  if (!email) throw new Error('Identitas Google belum tersedia. Hubungi pengelola aplikasi.');
  const akun = baris_(db, 'Akun').filter(baris => String(baris[0]).trim().toLowerCase() === email && String(baris[4]).toLowerCase() === 'true');
  if (akun.length !== 1 || !['User', 'Pemohon', 'Admin', 'Kasubbag', 'Tim Umum'].includes(akun[0][2])) {
    throw new Error('Akun belum memiliki akses SIPERBA.');
  }
  const [, nama, peran, tim] = akun[0];
  return {email, nama, peran:['User','Pemohon'].includes(peran) ? 'User' : 'Admin', tim};
}

function database_() {
  if (!CONFIG.database || CONFIG.database === CONFIG.sumber) throw new Error('Gunakan salinan database SIPERBA.');
  return SpreadsheetApp.openById(CONFIG.database);
}

function baris_(db, nama) {
  return db.getSheetByName(nama).getDataRange().getValues().slice(1);
}

function tambah_(db, nama, nilai) {
  db.getSheetByName(nama).appendRow(lindungi_(nilai));
}

function lindungi_(baris) {
  return baris.map(nilai => typeof nilai === 'string' && /^[\s]*[=+\-@]/.test(nilai) ? "'" + nilai : nilai);
}

function catat_(db, id, waktu, status, pengguna, catatan, meta = {}) {
  tambah_(db, 'Riwayat_Status', [id, waktu, status, pengguna.email, pengguna.nama, pengguna.peran, catatan, JSON.stringify(meta)]);
}

function teks_(nilai, batas) {
  const hasil = typeof nilai === 'string' ? nilai.trim() : '';
  if (hasil.length > batas) throw new Error('Teks melebihi batas ' + batas + ' karakter.');
  return hasil;
}

function tanggal_(nilai) {
  return nilai instanceof Date ? nilai.toISOString() : String(nilai || '');
}

function tanggalArsip_(nilai, zona) {
  return nilai instanceof Date ? Utilities.formatDate(nilai, zona, 'yyyy-MM-dd HH:mm:ss') : String(nilai || '');
}

function terkunci_(aksi) {
  const kunci = LockService.getScriptLock();
  kunci.waitLock(15000);
  try {
    const hasil = aksi();
    SpreadsheetApp.flush();
    return hasil;
  } finally {
    kunci.releaseLock();
  }
}
