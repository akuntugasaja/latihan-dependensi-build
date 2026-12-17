# Pengelolaan Dependensi

Dokumen ini mencatat alasan pemilihan dependensi, kebijakan pembaruan, dan keputusan
penyelesaian konflik versi (Studi Kasus 1) pada proyek `latihan-dependensi-build`.

## 1. Prinsip yang Diterapkan

1. **Lockfile wajib di-commit.** `package-lock.json` ikut masuk ke Git dan tidak pernah
   dimasukkan ke `.gitignore`.
2. **Versi di-pin (exact) untuk aplikasi.** `express` ditulis `4.22.3`, bukan `^4.22.3`
   atau `latest`.
3. **Runtime di-pin.** `.nvmrc` berisi `20.11.1` dan dipakai oleh CI (`node-version-file`).
4. **Instalasi reproducible.** `npm ci` dipakai di Dockerfile dan pipeline CI.
5. **Minimalkan dependensi.** Hanya ada satu dependensi produksi (`express`). Test memakai
   modul bawaan Node.js (`node:test`), sehingga tidak perlu menambah `jest` atau `eslint`.
6. **Audit berkala.** `npm audit --audit-level=high` berjalan otomatis di CI setiap push.

## 2. Daftar Dependensi

| Paket | Versi | Jenis | Dipakai oleh | Alasan |
|---|---|---|---|---|
| `express` | `4.22.3` | direct, production | Aplikasi utama | Framework HTTP minimalis dan stabil untuk server `index.js`. Versi awal `4.18.2` diperbarui karena memiliki 7 kerentanan (lihat `CHANGELOG.md`). |
| `uuid` | `8.3.2` | direct, demo | `studi-kasus/studi-kasus-1/service-a` | Hanya untuk demonstrasi konflik versi (libX@1.x). |
| `uuid` | `9.0.1` | direct, demo | `studi-kasus/studi-kasus-1/service-b` | Hanya untuk demonstrasi konflik versi (libX@2.x). |

Tidak ada dependensi development tambahan (`devDependencies` kosong).

## 3. Studi Kasus 1 — Dependency Hell

### 3.1 Skenario

Tim memiliki dua service yang harus berjalan di satu server:

- **Service A** butuh `libX@1.x`
- **Service B** butuh `libX@2.x` (breaking change)

Pada praktik ini `libX` dianalogikan dengan paket nyata **`uuid`**:
Service A memakai `uuid@8.3.2` (major 8) dan Service B memakai `uuid@9.0.1` (major 9).

### 3.2 Identifikasi Konflik

Perintah `npm ls uuid` dijalankan di masing-masing proyek:

```text
# service-a
service-a@1.0.0 .../studi-kasus/studi-kasus-1/service-a
`-- uuid@8.3.2

# service-b
service-b@1.0.0 .../studi-kasus/studi-kasus-1/service-b
`-- uuid@9.0.1
```

Jika keduanya dipaksa berada dalam satu `node_modules` yang sama, hanya satu versi
top-level yang bisa bertahan. Percobaan di folder sementara:

```text
$ npm install uuid@8.3.2 && npm ls uuid
`-- uuid@8.3.2

$ npm install uuid@9.0.1 && npm ls uuid
`-- uuid@9.0.1

$ node -e "console.log(require('uuid/package.json').version)"
9.0.1
```

Instalasi kedua **menimpa** instalasi pertama. Service A yang mengandalkan perilaku
major 8 akan diam-diam memakai major 9 (berisiko error atau perubahan perilaku).

### 3.3 Strategi yang Dipilih: Isolasi Container

Setiap service dibuat sebagai proyek mandiri dengan `package.json`,
`package-lock.json`, dan `Dockerfile` sendiri. Di satu server, keduanya berjalan sebagai
container terpisah sehingga masing-masing memiliki `node_modules` sendiri.

```text
                      SATU SERVER
  +---------------------------------------------+
  |  Container service-a      Container service-b|
  |  node:20.11.1-alpine      node:20.11.1-alpine|
  |  uuid@8.3.2 (8.x)         uuid@9.0.1 (9.x)   |
  |  port 3001                port 3002          |
  +---------------------------------------------+
```

### 3.4 Bukti Implementasi

- `studi-kasus/studi-kasus-1/service-a/package.json` → `"uuid": "8.3.2"` (exact)
- `studi-kasus/studi-kasus-1/service-a/package-lock.json` → lockfile ter-commit
- `studi-kasus/studi-kasus-1/service-a/Dockerfile` → `npm ci --omit=dev`, expose 3001
- `studi-kasus/studi-kasus-1/service-b/package.json` → `"uuid": "9.0.1"` (exact)
- `studi-kasus/studi-kasus-1/service-b/package-lock.json` → lockfile ter-commit
- `studi-kasus/studi-kasus-1/service-b/Dockerfile` → `npm ci --omit=dev`, expose 3002

Perintah build (dijalankan di mesin dengan Docker aktif):

```bash
docker build -t service-a:1.0.0 studi-kasus/studi-kasus-1/service-a
docker build -t service-b:1.0.0 studi-kasus/studi-kasus-1/service-b
docker run -d -p 3001:3001 --name service-a service-a:1.0.0
docker run -d -p 3002:3002 --name service-b service-b:1.0.0
```

### 3.5 Perbandingan Trade-off

| Strategi | Kelebihan | Kekurangan | Keputusan |
|---|---|---|---|
| **Isolasi container** | Konflik versi tidak mungkin terjadi; dependensi tiap service terisolasi penuh; mudah di-scale dan di-deploy terpisah. | Butuh RAM/disk untuk dua image dan dua runtime; perlu orkestrasi (Docker Compose) dan pemantauan terpisah. | **Dipilih** — paling aman dan sesuai standar reproducible build. |
| Monorepo dengan workspaces | Satu repo, satu alur CI; berbagi kode lebih mudah. | Hoisting npm workspaces dapat mengangkat satu versi ke root sehingga tetap rawan konflik; butuh konfigurasi tambahan. | Tidak dipilih untuk kasus ini. |
| Dependency resolution (`overrides`/`resolutions`) | Bisa memaksa satu versi di satu runtime. | Memaksa semua service memakai satu versi; jika salah satu service butuh API major lain, kode bisa rusak; hanya menunda masalah. | Tidak dipilih. |

### 3.6 Kesimpulan Studi Kasus 1

Isolasi container adalah solusi yang paling bersih untuk dependency hell karena setiap
service membawa lockfile dan `node_modules`-nya sendiri. Kunci utamanya: **setiap
service harus tetap meng-commit lockfile** agar versi yang terpasang di dalam container
selalu sama dan reproducible.

## 4. Kebijakan Pembaruan Dependensi

| Jenis perubahan | Kebijakan |
|---|---|
| Patch (contoh 4.22.2 → 4.22.3) | Boleh otomatis setelah CI hijau. |
| Minor (contoh 4.21.x → 4.22.x) | Review ringan, bukti test lulus di PR. |
| Major (contoh 4.x → 5.x) | Review menyeluruh, baca changelog, uji ulang seluruh fitur. |

Audit keamanan dijalankan minimal setiap bulan (atau otomatis via Dependabot/Renovate —
lihat rencana di `docs/keamanan-dependensi.md`). Setiap perubahan dependensi dicatat di
`CHANGELOG.md` dan pada pesan commit.
