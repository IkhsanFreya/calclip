# Design System — Neutral Graphite Editing Suite (`CalClip.IN / Clip.in`)

## 5-Line Direction (`unslop` by Damir Sokolovsky `@heydamir`, CC BY 4.0)
- **Product:** Aplikasi desktop editor klip vertikal 9:16 dan motion video berbasis lokal (*offline-first*) untuk kreator podcast, gaming, dan edukasi.
- **Character:** Tenang, presisi, teknis, hemat suara, fokus pada bingkai video.
- **World:** Ruang *color grading* dan monitor referensi gelap — bingkai alat netral agar gambar video, gelombang audio, dan teks subtitle jadi satu-satunya hal yang mencolok.
- **Moments:** (1) Pratinjau bingkai 9:16 hidup dengan *safe-zone guide* & *subtitle preview* di Editor/Motion; (2) Kartu proyek terbaru di Beranda yang menampilkan thumbnail nyata + durasi/jumlah klip & aksi cepat *Lanjut edit*.
- **Signature:** *Timecode* monospace `tabular-nums` (`00:00:00`) dan *keycap* pintasan editor (`Space`, `←`, `→`) yang rapi di area pemutar serta penanda klip.

## Color Tokens
- **Canvas (`--studio-canvas`):** Dark `#0f0f10` | Light `#f4f4f5`
- **Primary Surface (`--studio-surface`):** Dark `#141415` | Light `#ffffff`
- **Elevated Core (`--studio-elevated`):** Dark `#19191b` | Light `#f4f4f5`
- **Raised Control (`--studio-raised`):** Dark `#232325` | Light `#ffffff` (selected segmented options)
- **Hairline Border (`--studio-border`):** Dark `rgba(255, 255, 255, 0.08)` | Light `#d4d4d8`
- **Text Primary:** Dark `#f5f5f5` | Light `#18181b`
- **Text Secondary:** Dark `#a1a1aa` | Light `#52525b`
- **Primary Accent (`--studio-accent`):** Dark `#22d3ee` (hover `#67e8f9`, ink `#09090b`) | Light `#0284c7` — reserved strictly for the primary CTA (`Cari momen`, `Render video`, `Buka Auto-Clipper`) and active progress/slider indicators.
- **Semantic Status:** Ready `#10b981` (Light `#047857`), Warning `#f59e0b`, Error `#f43f5e`

## Typography
- **Display / Section Headings (`font-display`):** `Space Grotesk`, weight `600` (not heavy `700`/`800`), `-0.025em` tracking on `h1` (`>= 24px`) only, `-0.01em` on `h2`/`h3`.
- **UI & Body (`font-sans`):** `'Plus Jakarta Sans', 'Segoe UI', system-ui, sans-serif`, weights `400` and `500` (`600` for primary labels/buttons).
- **Telemetry & Timecodes (`font-mono`):** `'JetBrains Mono', ui-monospace, monospace` with `tabular-nums` exclusively for timecodes, percentages, and keycaps.

## Layout & Component Grammar
- **4px Spacing Grid & Concentric Radii:** Outer `.studio-bezel` (`16px` radius, `4px` padding) wraps `.studio-core` (`12px` radius). Desktop sidebar is `240px`.
- **Quiet Segmented Controls (`.studio-seg-active`):** Selected configuration options use raised graphite surface + top hairline highlight so they never compete with the primary CTA.
- **Icons:** Always inherit secondary/muted text color (`text-zinc-400`), never carrying arbitrary accent colors.
- **Motion:** Specific property transitions (`transition-colors`), `150ms–200ms`, zero `transition-all`, zero ambient pulses.
