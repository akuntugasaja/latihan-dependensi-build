# Laporan Keamanan Dependensi (Studi Kasus 3)

## Ringkasan

- Tanggal audit: 17 Desember 2026
- Lingkungan: Windows 10, Node.js 20.11.1, npm 10.2.4
- Kondisi awal: `express@4.18.2` (exact) dengan 68 paket terpasang.
- Hasil `npm audit`: **7 vulnerability** (3 low, 1 moderate, 3 high, 0 critical) yang berasal
  dari 15 advisory pada 7 paket terdampak.
- Skenario studi kasus menyebut 12 vulnerability (3 critical). Prinsip penanganannya sama:
  klasifikasi → prioritas → uji di branch terpisah → fix non-breaking → breaking change
  dengan changelog dan test → otomatiskan update → dokumentasikan.

## 1. Tabel Klasifikasi Vulnerability

| No | Paket | Hubungan | Severity | Advisory (GHSA) | Dampak | Perbaikan |
|---|---|---|---|---|---|---|
| 1 | `express` | Direct | High | GHSA-qw6h-vgh9-j6wx, GHSA-rv95-896h-c2vc | XSS melalui `response.redirect()` dan open redirect pada URL malformed; juga terdampak lewat dependensi di bawahnya | `express@4.22.3` |
| 2 | `body-parser` | Transitif (`express`) | High | GHSA-qwcr-r2fm-qrc7, GHSA-v422-hmwv-36x6, GHSA-27r3-jxmh-p828 | Denial of Service saat url encoding aktif, limit tidak valid, dan trailing bytes | `express@4.22.3` |
| 3 | `path-to-regexp` | Transitif (`express`) | High | GHSA-9wv6-86v2-598j, GHSA-rhx6-c78j-4q9w, GHSA-37ch-88jc-xwx2 | ReDoS (backtracking regex) melalui pola route | `express@4.22.3` |
| 4 | `qs` | Transitif (`express`) | Moderate | GHSA-w7fw-mjwx-w883, GHSA-6rw7-vpxm-498p, GHSA-4mjr-xmp4-gh2g, GHSA-6pq8-jhm2-2vcw | DoS melalui arrayLimit bypass / memory exhaustion | `express@4.22.3` |
| 5 | `cookie` | Transitif (`express`) | Low | GHSA-pxg6-pf52-xh8x | Menerima karakter di luar batas pada nama/path/domain cookie | `express@4.22.3` |
| 6 | `send` | Transitif (`express`) | Low | GHSA-m6fv-jmcg-4jfg | Template injection yang dapat berujung XSS | `express@4.22.3` |
| 7 | `serve-static` | Transitif (`express`) | Low | GHSA-cm22-4g7w-348p | Template injection melalui `send` | `express@4.22.3` |

Ringkasan per severity: **High 3** (`express`, `body-parser`, `path-to-regexp`),
**Moderate 1** (`qs`), **Low 3** (`cookie`, `send`, `serve-static`).

## 2. Prioritas

1. **Critical/High lebih dulu.** Tidak ada critical; prioritas utama adalah `express`,
   `body-parser`, dan `path-to-regexp`.
2. **Cek pemakaian nyata.** `express` adalah dependensi direct dan dipakai langsung di
   `index.js`. `path-to-regexp` dipakai untuk mencocokkan route dan `body-parser` untuk
   membaca body request. `qs`, `cookie`, `send`, dan `serve-static` adalah dependensi
   transitif yang tetap ikut terpasang dan terpakai di balik layar.
3. Semua paket terdampak berada dalam satu pohon dependensi `express`, sehingga satu
   pembaruan `express` ke `4.22.3` (masih major 4, `isSemVerMajor: false`) menutup seluruh
   temuan sekaligus.

## 3. Rencana dan Langkah Perbaikan Bertahap

1. **Klasifikasi** — kelompokkan per severity dan cek ketersediaan fix non-breaking
   (lihat tabel di atas). `npm audit --json` melaporkan `fixAvailable` `express@4.22.3`.
2. **Prioritas** — tangani high/critical dulu dan pastikan dampaknya nyata pada kode kita.
3. **Uji di branch terpisah** — jangan langsung ke `main`. Pada praktik Latihan 4,
   perbaikan dilakukan sebelum workflow CI dibuat sehingga verifikasinya memakai
   `npm run lint`, `npm test`, `npm run build`, dan `npm audit`; setelah CI aktif, setiap
   perubahan diverifikasi otomatis di pipeline.
4. **`npm audit fix` (non-breaking)** — dijalankan lebih dulu, hasilnya
   `up to date, audited 69 packages` tanpa perubahan. Penyebabnya: `express` di-pin exact
   `4.18.2`, sehingga versi `4.22.3` dianggap di luar range yang dideklarasikan.
5. **Perubahan breaking di luar pin** — `npm audit fix --force` dijalankan sebagai jalan
   terakhir setelah memeriksa bahwa `4.22.3` masih berada di major 4 (tidak ada breaking
   change API yang dipakai aplikasi). Hasil: `express@4.22.3` terpasang, `package.json`
   sempat berubah menjadi `^4.22.3`. Karena standar aplikasi memakai versi exact, pin
   dikembalikan menjadi `"4.22.3"` lalu `npm install` untuk menyinkronkan
   `package-lock.json`. Tidak ada perubahan kode aplikasi; `lint`, `test`, dan `build`
   lulus.
6. **Otomatisasi update** — siapkan Dependabot (atau Renovate) agar temuan tidak menumpuk
   lagi. Konfigurasi berikut disiapkan dan dapat diaktifkan dengan menempatkannya di
   `.github/dependabot.yml` (sengaja belum diaktifkan otomatis agar tidak membuka PR tanpa
   persetujuan pemilik repo):

   ```yaml
   version: 2
   updates:
     - package-ecosystem: "npm"
       directory: "/"
       schedule:
         interval: "weekly"
       open-pull-requests-limit: 5
     - package-ecosystem: "docker"
       directory: "/"
       schedule:
         interval: "weekly"
   ```
7. **Dokumentasi** — dicatat di `CHANGELOG.md` (entri `[1.0.1]`), dokumen ini, dan pesan
   commit `fix(deps): perbarui express ke 4.22.3 untuk menutup kerentanan`.

## 4. Bukti Audit Bersih dan Test Lulus

```text
$ npm audit
found 0 vulnerabilities

$ npm run lint
> node --check index.js

$ npm test
# tests 1
# pass 1
# fail 0

$ npm run build
> node --check index.js && echo Build OK && exit 0
Build OK
```

Pipeline CI juga menjalankan `npm audit --audit-level=high` pada job `security-audit` dan
lulus (lihat tab Actions pada repo GitHub).

## 5. Kesimpulan

`npm audit fix --force` tidak boleh dijadikan kebiasaan: perintah itu memang memperbaiki
temuan, tetapi memaksa perubahan di luar range yang dideklarasikan. Pada kasus ini aman
karena `4.22.3` masih major 4 dan aplikasi hanya memakai fitur dasar `express`. Untuk
studi kasus dengan 3 temuan critical, langkah yang benar tetap: klasifikasi, prioritaskan
critical/high, uji di branch terpisah, jalankan fix non-breaking dulu, baca changelog
sebelum breaking change, uji menyeluruh, lalu aktifkan bot update dan dokumentasikan.
