# Navigasi Multi-Tujuan

Aplikasi web navigasi dengan satu titik awal dan banyak titik tujuan, dibuat untuk
Final Project II mata kuliah Struktur Data.

Tahap saat ini: **kerangka aplikasi + peta 3D**.

## Menjalankan

```bash
python3 -m http.server 8000
```

Buka <http://localhost:8000>.

## Stack

- MapLibre GL JS + OpenFreeMap (peta 3D, gratis tanpa API key)
- Vanilla JavaScript (ES modules), HTML, CSS
- OSRM untuk rute & jarak (ditambahkan pada tahap berikutnya)
