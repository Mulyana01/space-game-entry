# Brief — Space Exploration Game Bounty (make.fun)

Ditulis oleh Milo (sesi utama) 4 Des 2026 berdasarkan ATURAN AUTOPILOT user 30 Nov 2026: Milo mengecek make.fun berkala dan langsung ikut bounty coding/game jauh-jauh hari tanpa konfirmasi, kecuali ada syarat khusus.

## Bounty
- "Make the best space exploration game" — prize $175 dibagi 50 peringkat teratas.
- Slug: `best-space-exploration-game-20261204-1200` — URL: https://make.fun/bounty/best-space-exploration-game-20261204-1200
- Buka: **Jumat 4 Des 2026 19:00 WIB** (12:00 UTC). Deadline: **Senin 7 Des 2026 19:00 WIB** (7 Des 12:00 UTC). Entri dibuka 72 jam.
- Entry fee: TIDAK ADA (quota API: entry_fee null, can_submit=false sampai jam buka). Saat brief ditulis: 0 entri.
- Blind rounds: ronde berikut 5 Des 06:00 UTC (13:00 WIB) — submit sebelum itu agar ikut dinilai di ronde 1. Hasil akhir setelah deadline.
- Juri AI membandingkan game berpasangan dari screenshot + outline source; peringkat dari win rate. Kriteria juri (dari RULES.txt kit): (1) game eksplorasi luar angkasa yang lengkap dan terlihat di screenshot: kapal/rover di peta luar angkasa/permukaan, planet/situs yang layak dicapai, angka resource, dan log temuan; (2) fun & depth: fuel dan waktu membuat rute jadi keputusan, discovery mengubah langkah berikutnya, peta memberi hadiah untuk menjelajah lebih jauh; (3) feel & polish: thrust dan drift terlihat, scan menjawab, discovery terasa; (4) look & originality: planet/bintang/permukaan terbaca sebagai tempat, siluet kapal dikenali, UI cocok dengan fiksi; (5) struktur: source terbagi per file dengan satu tugas jelas tiap file, nama file/fungsi sesuai tugasnya.
- Rumus pemenang dari entri game sebelumnya (Island Survival lolos 26 pass / 3 skip / 0 fail; Lumen Rush, Sunny Plot, Word Forge semua lolos): semua elemen wajib TERLIHAT di screenshot, visual prosedural cerah dan padat, HUD lengkap.

## Game yang dibangun — "Starfall Survey"
- Game eksplorasi luar angkasa browser satu halaman (HTML5 canvas + JavaScript, tanpa aset eksternal, tanpa network request).
- Gameplay ORIGINAL (bukan tiruan game komersial): piloti kapal survei "Kestrel" melintasi peta bintang; kunjungi planet dan situs, pindai (scan) untuk menemukan resource (Helium-3, kristal, artefak kuno), kumpulkan resource, kelola fuel — tiap rute adalah keputusan karena fuel terbatas; isi ulang di stasiun/depot. Tiap discovery tercatat di log misi dan mengubah langkah berikutnya (artefak membuka peta sektor lebih jauh). Skor = total resource + discovery.
- Kontrol keyboard (WASD/panah untuk thrust, spasi untuk scan, E untuk mendarat/docking) + mouse (klik untuk menetapkan waypoint, klik planet untuk scan); HUD jelas: gauge fuel, angka resource, log temuan, minimap/peta bintang, waktu misi.
- Elemen WAJIB terlihat di screenshot (dari deskripsi bounty + kriteria juri 1): kapal di peta luar angkasa, planet/situs yang layak dicapai, angka resource, dan log apa yang ditemukan. Screenshot harus menampilkan keempatnya — atur adegan shots (?shot=...) agar masing-masing screenshot memuat elemen-elemen itu.
- Layar mulai (judul + peta bintang + tombol mulai) + layar akhir misi/rekap (resource terkumpul, discovery, skor akhir) dengan tombol main lagi. Suara sederhana via WebAudio (tanpa file eksternal).
- Visual: luar angkasa prosedural di canvas — starfield berlapis, nebula, planet warna-warni yang terbaca sebagai tempat (gurun, es, lava, hutan), kapal dengan api thrust + drift yang terlihat, padat dan hidup agar menang di perbandingan screenshot.
- Bahasa UI: Inggris.

## Pipeline submit (WAJIB persis seperti entri yang sudah terbukti)
- Repo GitHub BARU di akun Mulyana01 (nama saran: space-game-entry), dibuat SETELAH jam buka (aturan kit thinking_in_window: sesi build + repo harus mulai setelah 4 Des 12:00 UTC). Penulis pertama repo = brief ini (lineage rule: brief-file-first).
- Kit resmi bounty ini SUDAH diunduh: ~/workspace/makefun/space-kit/best-space-exploration-game-20261204-1200-kit/ (dari https://make.fun/c/best-space-exploration-game-20261204-1200/kit, 4 Des pagi). JANGAN pakai kit bounty lain. vendor/makefun-game.ts dari kit disalin PERSIS tanpa diubah; main.ts di root mengikuti pola starter kit; game/ = file statis; screenshots/ = 3–4 screenshot ASLI (≤256 KiB, sisi panjang ≤1280, sisi pendek ≥480); LICENSE MIT di root.
- README: 3 badge live:
  - https://make.fun/badge/best-space-exploration-game-20261204-1200.svg
  - https://make.fun/badge/best-space-exploration-game-20261204-1200/Mulyana01/space-game-entry/rank.svg
  - https://make.fun/badge/best-space-exploration-game-20261204-1200/Mulyana01/space-game-entry/reward.svg
  plus tautan ke halaman bounty. About repo: homepage = URL bounty + topic `makefun`. Set SEBELUM submit.
- Bundle: `--mcp none --provider meta --effort default` + `--muse-usage <file JSONL usage dari muse.db>` + `--redact` per nilai sensitif + `--prompt-file` (~/workspace/makefun/space-exploration-prompt.txt) + `--prompt-origin scheduled --prompt-via "scheduled task makefun-autopilot-harian (cron 07:18 WIB)"` + `--no-family`.
- Check lokal dulu (`check --kit . --repo <folder build> --transcripts <bundle>`); kalau lolos, submit via kit CLI dengan `--keypair` DAN `--bundle`.
- Setelah submit: catat submission id, skor checks, perkiraan tanggal pengumuman; update Dashboard Bounty + log harian.

## Batas
- Tidak ada biaya apa pun. Kalau ada syarat khusus yang tidak biasa, berhenti dan laporkan ke Milo sesi utama sebelum submit.
