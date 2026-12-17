# Changelog

Semua perubahan penting pada proyek ini dicatat di file ini.
Format mengikuti [Keep a Changelog](https://keepachangelog.com/id/1.1.0/) dan [Semantic Versioning](https://semver.org/lang/id/).

## [1.0.1] - 2026-12-17

### Security
- Memperbarui `express` dari `4.18.2` ke `4.22.3` (tetap versi exact) untuk menutup 7 kerentanan hasil `npm audit`:
  - High: `express`, `body-parser`, `path-to-regexp`
  - Moderate: `qs`
  - Low: `cookie`, `send`, `serve-static`
- Menyesuaikan `package.json` dan `package-lock.json`; `npm audit` kembali bersih (0 vulnerabilities).
- `npm run lint`, `npm test`, dan `npm run build` lulus setelah pembaruan.

## [1.0.0] - 2026-12-17

### Added
- Starter proyek latihan dependensi & build: `package.json` (express 4.18.2 exact), `.nvmrc` (20.11.1), `.gitignore`, `index.js`, `index.test.js`, `Dockerfile` multi-stage, `.dockerignore`, dan README.
- `package-lock.json` di-commit untuk instalasi yang reproducible.
