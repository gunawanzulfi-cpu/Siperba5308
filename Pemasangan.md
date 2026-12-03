# SIPERBA Belanja BPS Kabupaten Lembata

Paket ini memuat **Code.gs** dan **Index.html** untuk web app Google Apps Script. Saat dibuka dari URL deployment, SIPERBA mengambil data dari spreadsheet dan menentukan hak akses berdasarkan email Google pengguna di tab **Akun**. Saat **Index.html** dibuka langsung dari komputer, SIPERBA menampilkan pratinjau demo.

## Database

[Buka salinan Google Sheets](https://docs.google.com/spreadsheets/d/19gBJXFtjg0f_k5Q9syRHs-X5y9cOhoy00rpcOTenF-A/edit). **Code.gs** sudah mengarah ke ID salinan tersebut. Salinan ada di Drive Saya dengan akses privat.

- **Master_Barang** dan **Permintaan** pada salinan menyediakan katalog dan arsip lama. Arsip hanya tampil untuk pengelola.
- **Akun**, **Stok_Dashboard**, **Pengajuan_Belanja**, dan **Riwayat_Status** sudah siap dengan header. Tim kantor mengisi akun dan stok awal. Aplikasi mengisi dua tab transaksi ketika mulai digunakan.
- Catatan setiap barang tersimpan di kolom **Rincian JSON**. Format tab tetap kompatibel dengan data yang sudah tercatat.
- Login SIPERBA memakai identitas Google dan daftar **Akun**. Tab **Users** lama tidak digunakan oleh aplikasi baru. Batasi akses salinan database ke pengelola.

## Pemasangan Apps Script

1. Dari akun yang ditetapkan kantor, buat proyek Apps Script baru. Akun proyek perlu akses edit ke salinan database. Gunakan berkas **Code.gs** dan buat berkas HTML bernama **Index** dari **Index.html**.
2. Pilih fungsi **periksaDatabase_** di editor dan jalankan. Jika diminta, otorisasi akses Spreadsheet. Fungsi menyiapkan tab **Mutasi_Stok** serta kolom **Data JSON** pada tab **Riwayat_Status**, lalu menampilkan URL database pada log.
3. Isi tab **Akun** dengan satu baris aktif per akun Google kantor sesuai urutan kolom di bawah. Gunakan alamat email yang dipakai untuk membuka web app. Isi **Aktif** dengan nilai **TRUE** atau kotak centang tercentang.

   | Email | Nama | Peran | Tim | Aktif |
   |---|---|---|---|---|
   | Email Google pegawai | Nama pegawai | User | IPDS (contoh) | TRUE |
   | Email Google pengelola | Nama pengelola | Admin | | TRUE |

   | Peran | Hak akses | Tim |
   |---|---|---|
   | User | Mengirim dan melihat pengajuan sendiri | Nerwilis, Distribusi, IPDS, Produksi, atau Sosial |
   | Admin | Tim Umum termasuk Kasubag. Menyetujui, menolak, menyelesaikan, dan memperbarui stok | Kosong |

4. Isi tab **Stok_Dashboard** dengan saldo awal yang disetujui kantor. Gunakan teks untuk kode barang, angka untuk saldo, dan nilai tanggal dan jam untuk kolom **Diperbarui**. Setelah transaksi mulai dicatat, gunakan **Edit barang** di aplikasi untuk mengubah nama, satuan, atau saldo. SIPERBA menghitung saldo terkini dari saldo awal dan riwayat mutasi. Gunakan **Koreksi** pada baris mutasi manual untuk membetulkan transaksi lama.
5. Untuk Google Workspace satu domain, buat deployment **Web app** di Apps Script, jalankan sebagai pemilik proyek, dan pilih akses organisasi bila tersedia. Uji URL dengan dua akun satu domain yang sudah terdaftar, yaitu satu Pemohon dan satu Admin. Jika Apps Script tidak dapat mengenali email pengguna pada konfigurasi akun kantor, akses aplikasi akan ditolak. [Opsi deployment dan identitas](https://developers.google.com/apps-script/guides/web#permissions).

## Repositori GitHub

Simpan kode kantor di repositori privat. Berkas `Index.html` operasional memuat gambar tanda tangan untuk surat persediaan dan panduan ini memuat tautan database internal. Batasi akses ke pengelola yang ditugaskan.

Unggah `Code.gs`, `Index.html`, dan panduan ini ke repositori privat. Aplikasi operasional tetap diakses melalui URL `/exec` dari deployment Apps Script. GitHub Pages menyajikan halaman statis, sedangkan login dan akses database SIPERBA memakai `google.script.run` dari halaman Apps Script. Jika diperlukan halaman GitHub Pages untuk pengunjung, gunakan halaman pengantar tersendiri yang mengarah ke URL resmi SIPERBA.

## Alur operasional

Pengajuan baru berstatus **Belum Diproses**. Admin mengisi jumlah yang disetujui per barang hingga batas jumlah yang diajukan. Persetujuan mengubah status menjadi **Sedang Diproses**. Penolakan membutuhkan alasan. Saat Admin menandai **Sudah Diproses**, jumlah disetujui dicatat satu kali sebagai stok masuk. Update saldo manual mencatat selisih sebagai stok masuk atau keluar.

**Surat Permintaan Barang ATK/Cetakan/DLL** dicetak dari detail pengajuan. Kolom **Banyaknya Disetujui** pada surat terisi hanya setelah pengajuan selesai dan jumlahnya tercatat. Gunakan pengaturan cetak browser tanpa header dan footer untuk menghilangkan tanggal, URL, dan nomor halaman bawaan browser. Notifikasi muncul di samping profil dan diperbarui otomatis sekitar setiap menit saat halaman aktif.

Admin juga bisa membuka **Cetak laporan** dari toolbar **Pengajuan Belanja**, memilih bulan dan status, lalu mencentang pengajuan yang akan dicetak dalam satu tabel. Isi **Nomor surat** dan **Tanggal surat** sebelum mencetak. Judul kolom diulang pada halaman berikutnya, dan bagian akhir surat menyediakan tempat tanda tangan untuk Administrator Gudang dan Penanggung Jawab.
