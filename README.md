# Latihan Dependensi & Build

Repository praktik dan tugas mata kuliah Standarisasi Coding (Pertemuan 13) tentang standar pengelolaan dependensi dan build.

- **Nama:** Reisha Tegar Syaputra
- **NIM:** E41252599
- **Kelas:** F
- **Mata Kuliah:** Standarisasi Coding

## Prasyarat

- Node.js 20.11.1 (gunakan `nvm use` jika ada; versi tercatat di `.nvmrc`)
- npm (bundled dengan Node.js)
- Docker (opsional, untuk latihan container)

## Struktur Proyek

```text
latihan-dependensi-build/
├── .github/
│   └── workflows/
│       └── ci.yml            # Pipeline CI/CD GitHub Actions
├── docs/
│   ├── dependencies.md       # Alasan pemilihan & kebijakan dependensi
│   ├── diagnosis-build.md    # Laporan diagnosis build tidak reproducible
│   └── keamanan-dependensi.md# Laporan audit & rencana perbaikan dependensi
├── studi-kasus/
│   └── studi-kasus-1/        # Bukti isolasi container untuk dependency hell
│       ├── service-a/
│       └── service-b/
├── Dockerfile                # Multi-stage build dengan npm ci
├── .dockerignore
├── .gitignore
├── .nvmrc                    # Pin versi runtime Node.js (20.11.1)
├── CHANGELOG.md
├── index.js                  # Aplikasi Express sederhana
├── index.test.js             # Test bawaan Node.js (node:test)
├── package.json              # Manifest dependensi (express versi exact)
├── package-lock.json         # Lockfile (WAJIB di-commit)
└── README.md
```

## Setup

```bash
nvm use              # memakai Node.js 20.11.1 sesuai .nvmrc
npm ci               # instalasi reproducible dari package-lock.json
```

## Menjalankan

```bash
npm start
```

Buka `http://localhost:3000`.

## Script

| Script | Perintah | Fungsi |
|---|---|---|
| `npm start` | `node index.js` | Menjalankan server Express |
| `npm run lint` | `node --check index.js` | Pemeriksaan sintaks |
| `npm test` | `node --test index.test.js` | Menjalankan unit test |
| `npm run build` | `node --check index.js && echo Build OK` | Validasi build |

## Standar yang Diterapkan

1. **Lockfile di-commit** — `package-lock.json` tidak di-ignore.
2. **Versi di-pin** — `express` memakai versi exact `4.18.2`, bukan range.
3. **Runtime di-pin** — `.nvmrc` berisi `20.11.1` dan dibaca CI melalui `node-version-file`.
4. **Install reproducible** — `npm ci` dipakai di Dockerfile dan pipeline CI.
5. **Audit keamanan** — `npm audit --audit-level=high` dijalankan otomatis di CI.
6. **Minimalkan dependensi** — hanya `express` yang menjadi dependensi produksi.
7. **Dokumentasi** — alasan pemilihan dependensi ada di `docs/dependencies.md`.

## CI/CD

Pipeline GitHub Actions (`.github/workflows/ci.yml`) menjalankan:

1. **build** — lint, test, build
2. **security-audit** — `npm audit --audit-level=high`
3. **docker-build** — build image container multi-stage tanpa push
4. **reproducible-check** — verifikasi `npm ci` menghasilkan output identik

### Latihan CI

- Push ke branch `main` → pipeline berjalan
- Sengaja rusak `index.js` → pipeline gagal (fail fast, job lain tidak jalan)
- Kembalikan `index.js` → pipeline hijau kembali
