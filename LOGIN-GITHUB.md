# Login SIPERBA melalui GitHub Pages

Semua pengguna membuka `index.html` di GitHub Pages dan masuk dengan username dan password manual. Peran dan tim berasal dari baris aktif di tab **Akun**.

1. Pastikan tab **Akun** memakai urutan kolom **Email, Nama, Peran, Tim, Aktif, Username, Salt, Password Hash**. Pakai `Akun-awal.tsv` untuk pengujian. Jika akun sudah ada, tambahkan F–H dan cocokkan data berdasarkan pengenal yang sama. Kolom Email adalah pengenal internal untuk mengaitkan pengajuan dengan pemohon. Pertahankan pengenal yang sudah digunakan supaya pengajuan lama masih terlihat.
2. Buat password unik dan kuat untuk penggunaan operasional. Jalankan `pwsh -File ./Buat-Hash-Password.ps1` dari folder paket dan salin dua kolom hasilnya ke **Salt** dan **Password Hash** pada baris akun yang sesuai. Penggantian hash membatalkan sesi lama. Simpan data akun dan TSV di tempat privat.
3. Ganti `Code.gs` dan buat skrip `GitHubAuth.gs` pada proyek Apps Script yang melayani URL `/exec`. Pastikan pemilik deployment memiliki izin edit pada Spreadsheet di `CONFIG.database`, lalu jalankan `periksaDatabase_`.
4. Dari **Deploy → Manage deployments**, edit deployment yang dituju dan rilis versi baru. Jalankan sebagai pemilik proyek dan pilih **Anyone** jika diizinkan organisasi, agar GitHub Pages dapat menghubungi endpoint. Operasi data masih memerlukan sesi login SIPERBA yang valid. Jika deployment memakai URL berbeda, sesuaikan `apiUrl` di HTML.
5. Publikasikan hanya `index.html` dari paket ini di GitHub Pages. Hasil cetak versi publik menyediakan ruang tanda tangan kosong.
6. Uji dari URL GitHub Pages. Admin mengelola pengajuan dan stok. Pegawai dengan tim **Seluruh tim** dapat memilih tim saat mengajukan dan melihat pengajuan milik akun tersebut. Selain login yang benar, uji juga password salah dan keluar.

Jika HTML lama yang berisi gambar tanda tangan sudah pernah dipublikasikan, hentikan deployment lama dan tinjau juga riwayat commit, karena mengganti file di commit terbaru tidak menghapus versi sebelumnya.
