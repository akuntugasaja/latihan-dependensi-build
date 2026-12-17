# Laporan Diagnosis: Build Tidak Reproducible (Studi Kasus 2)

## Skenario

Build di laptop developer sukses, tetapi di CI gagal dengan error `module not found`.
Tim tidak tahu penyebabnya.

## 1. Diagnosis 5 Langkah (Berurutan)

| No | Langkah | Perintah Pemeriksaan | Temuan pada Repo Ini | Status |
|---|---|---|---|---|
| 1 | Cek lockfile — apakah `package-lock.json` di-commit? | `git ls-files \| grep lock` | `package-lock.json` ada di Git; `.gitignore` hanya berisi `node_modules/`, `dist/`, `.env`, `*.log`, `.DS_Store` | Aman |
| 2 | Cek perintah install — CI pakai `npm install` atau `npm ci`? | `grep -n "npm" .github/workflows/ci.yml` | Semua langkah install memakai `npm ci`; tidak ada `npm install` | Aman |
| 3 | Cek versi Node — apakah ada `.nvmrc`? Apakah CI membacanya? | `cat .nvmrc` dan `grep -n "nvmrc" .github/workflows/ci.yml` | `.nvmrc` berisi `20.11.1`; CI memakai `node-version-file: '.nvmrc'` | Aman |
| 4 | Cek cache — apakah cache CI memakai key berdasarkan lockfile? | `grep -n "cache" .github/workflows/ci.yml` | `cache: 'npm'` pada `actions/setup-node`; key cache otomatis memakai hash `package-lock.json` | Aman |
| 5 | Cek environment — variabel env yang memengaruhi build? | `cat .env.example` dan `grep -n "PORT" index.js` | `PORT` terdokumentasi di `.env.example`; kode memakai `process.env.PORT \|\| 3000` sehingga punya nilai default | Aman |

## 2. Akar Masalah pada Skenario

Error `module not found` di CI padahal sukses di laptop biasanya bersumber dari salah
satu hal berikut:

1. **Lockfile tidak di-commit** → CI meng-install ulang dari range `package.json`
   sehingga transitive dependency yang terpasang bisa berbeda (versi lebih baru, atau
   paket sudah dihapus/di-rename). Di laptop, `node_modules` lama masih menyimpan paket.
2. **Perintah install berbeda** — `npm install` dapat memperbarui lockfile/versi,
   sedangkan `npm ci` selalu mengikuti `package-lock.json` dan gagal cepat jika tidak
   sinkron.
3. **Versi Node berbeda** — laptop memakai Node 20.x, runner CI default bisa memakai versi
   lain sehingga paket dengan native binding atau fitur ESM tertentu gagal dimuat.
4. **Cache CI basi** — key cache tidak berdasarkan lockfile sehingga paket lama dipakai
   ulang, atau paket yang dibutuhkan tidak ada di cache.
5. **Environment tidak terdokumentasi** — variabel yang memengaruhi build tidak ada di CI.

## 3. Perbaikan Standar (Diff)

```diff
 # .github/workflows/ci.yml
       - name: Checkout repository
         uses: actions/checkout@v4

-      - name: Setup Node.js
-        uses: actions/setup-node@v4
-        with:
-          node-version: '20'
-
-      - name: Install dependencies
-        run: npm install
+      - name: Setup Node.js (dari .nvmrc)
+        uses: actions/setup-node@v4
+        with:
+          node-version-file: '.nvmrc'
+          cache: 'npm'
+
+      - name: Install dependencies (reproducible)
+        run: npm ci
```

Ditambah: pastikan `package-lock.json` ter-commit (`git add package-lock.json`) dan
`.nvmrc` berisi `20.11.1`. Di repo ini seluruh perbaikan tersebut sudah diterapkan sejak
awal:

- `package-lock.json` ter-commit di commit awal (`chore: starter proyek latihan dependensi dan build`).
- `.nvmrc` berisi `20.11.1`.
- CI memakai `actions/setup-node@v4` dengan `node-version-file: '.nvmrc'` dan `cache: 'npm'`.
- Semua langkah install memakai `npm ci`.
- `PORT` terdokumentasi di `.env.example` dan punya default `3000` di `index.js`.

## 4. Bukti Pipeline Hijau

- Workflow `CI Pipeline` pada commit `feat: add CI pipeline` selesai dengan status
  **Success**: 4 job lulus (`build`, `security-audit`, `docker-build`,
  `reproducible-check`).
- Job `reproducible-check` menjalankan `npm ci` dua kali lalu membandingkan checksum
  SHA-256 seluruh berkas `node_modules` dan mencetak
  `Reproducible: kedua instalasi identik`.
- Job `security-audit` lulus `npm audit --audit-level=high` dengan 0 vulnerability.
- Job `docker-build` berhasil mem-build image multi-stage di runner Ubuntu GitHub Actions.

## 5. Pencegahan agar Tidak Terulang

1. Commit lockfile untuk setiap proyek aplikasi; jangan pernah menaruhnya di `.gitignore`.
2. Gunakan `npm ci` di CI dan Dockerfile, bukan `npm install`.
3. Simpan versi runtime di `.nvmrc` dan bacakan ke CI dengan `node-version-file`.
4. Gunakan cache resmi berbasis lockfile (`cache: 'npm'`), jangan cache manual tanpa key.
5. Dokumentasikan environment di `.env.example` dan beri nilai default yang aman di kode.
6. Biarkan CI berjalan di setiap push/PR agar selisih cepat ketahuan.
