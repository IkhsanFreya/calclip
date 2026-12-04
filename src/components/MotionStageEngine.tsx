import React from 'react';

export interface MotionStyleSpec {
  id: string;
  name: string;
  category: '3D & Cerita' | 'Peta & Data' | 'Ilustrasi & Kertas' | 'Tipografi & Retro';
  engineLabel: 'HyperFrames' | 'Remotion 3D';
  tagline: string;
  cameraRule: string;
  pacingRule: string;
  accent: string;
  bgPreview: string;
  bestFor: string[];
  source?: 'builtin' | 'custom';
  sourceUrl?: string;
}

export const BUILTIN_MOTION_STYLES: MotionStyleSpec[] = [
  {
    id: 'atlas-journey',
    name: 'Atlas Journey',
    category: 'Peta & Data',
    engineLabel: 'Remotion 3D',
    tagline: 'Penerbangan kamera kontinu di atas peta atlas klasik bertekstur kertas hangat.',
    cameraRule: 'Satu penerbangan mulus tanpa hard-cut: zoom ke lokasi, ikuti rute kapal/pesawat, tarik mundur untuk skala.',
    pacingRule: '45–60 dtk, 1 fakta mengejutkan di awal, kartu angka di kiri atas, kata per kata tebal di bawah.',
    accent: '#d95f3b',
    bgPreview: 'linear-gradient(155deg, #6aa3a8 0%, #86b6b7 50%, #ead8bd 100%)',
    bestFor: ['Geografi & Pulau', 'Jalur Sejarah', 'Perbandingan Negara', 'Geopolitik'],
    source: 'builtin',
  },
  {
    id: 'blocky-world',
    name: 'Blocky 3D World',
    category: '3D & Cerita',
    engineLabel: 'Remotion 3D',
    tagline: 'Dunia balok 3D warna-warni di atas air dengan karakter avatar ekspresif & kamera sinematik.',
    cameraRule: 'Game follow, side-tracking, close-up ekspresi wajah avatar, hingga selebrasi konfeti di garis akhir.',
    pacingRule: 'Kisah nyata & tokoh sejarah yang diceritakan lewat rintangan level balok 3D yang hidup.',
    accent: '#3b82f6',
    bgPreview: 'linear-gradient(165deg, #f3c69f 0%, #7bb4f7 48%, #2563eb 100%)',
    bestFor: ['Kisah Tokoh & Biografi', 'Cerita Sejarah Seru', 'Petualangan Edukasi'],
    source: 'builtin',
  },
  {
    id: 'cartoon-3d-what-if',
    name: 'Cartoon What-If',
    category: '3D & Cerita',
    engineLabel: 'Remotion 3D',
    tagline: 'Eksperimen "Bagaimana jika…" dengan eskalasi Hari ke-1 hingga Hari ke-100 yang dramatis.',
    cameraRule: 'Gerak meluncur halus, efek getar saat benturan fakta ekstrem, transisi antar-fase waktu.',
    pacingRule: 'Hook hipotesis 1 kalimat, diikuti eskalasi bertahap berbasis fakta sains nyata.',
    accent: '#f97316',
    bgPreview: 'linear-gradient(165deg, #431407 0%, #c2410c 52%, #fb923c 100%)',
    bestFor: ['Sains Bagaimana-Jika', 'Eksperimen Ekstrem', 'Simulasi Masa Depan'],
    source: 'builtin',
  },
  {
    id: 'whiteboard',
    name: 'Whiteboard Explainer',
    category: 'Ilustrasi & Kertas',
    engineLabel: 'HyperFrames',
    tagline: 'Satu kanvas papan tulis putih besar tempat garis tinta menggambar ide demi ide secara langsung.',
    cameraRule: 'Tanpa potongan kasar: kamera mengikuti ujung pena menggambar diagram lalu zoom-out melihat utuh.',
    pacingRule: 'Satu kalimat = satu gambar sketsa bermakna dengan sorotan stabilo kuning/merah.',
    accent: '#e11d48',
    bgPreview: 'linear-gradient(160deg, #faf7f0 0%, #ede7d9 100%)',
    bestFor: ['Penjelasan Konsep', 'Psikologi & Bisnis', 'Cara Kerja Sesuatu'],
    source: 'builtin',
  },
  {
    id: 'dataviz',
    name: 'Data Storytelling',
    category: 'Peta & Data',
    engineLabel: 'HyperFrames',
    tagline: 'Grafik adalah kameranya: sorot satu batang kecil lalu tarik mundur menyingkap perbandingan raksasa.',
    cameraRule: 'Push-in ke satu angka kunci, lalu rescale sumbu grafik secara dramatis mengikuti irama.',
    pacingRule: 'Setiap klaim wajib menampilkan angka terukur yang menghitung naik secara real-time.',
    accent: '#10b981',
    bgPreview: 'linear-gradient(160deg, #04130f 0%, #062c22 60%, #064e3b 100%)',
    bestFor: ['Ekonomi & Uang', 'Statistik Mengejutkan', 'Ranking & Perbandingan'],
    source: 'builtin',
  },
  {
    id: 'swiss-motion',
    name: 'Swiss Motion Grid',
    category: 'Tipografi & Retro',
    engineLabel: 'HyperFrames',
    tagline: 'Tipografi editorial tegas di atas kisi 12 kolom bergaya desain poster Swiss internasional.',
    cameraRule: '2D datar presisi: tata letak berekomposisi cepat tepat mengikuti ketukan narasi.',
    pacingRule: 'Kontras warna berani (krem/hitam/merah vermilion), angka raksasa, lugas & modern.',
    accent: '#ef4444',
    bgPreview: 'linear-gradient(160deg, #111111 0%, #1f1f1f 65%, #7f1d1d 100%)',
    bestFor: ['Opini Faktual', 'Desain & Teknologi', 'Manifesto & Tips Cepat'],
    source: 'builtin',
  },
  {
    id: 'chalkboard',
    name: 'Chalkboard Kelas',
    category: 'Ilustrasi & Kertas',
    engineLabel: 'HyperFrames',
    tagline: 'Papan tulis hijau tua klasik dengan goresan kapur putih, kuning, dan biru berdebu halus.',
    cameraRule: 'Panning halus antar-rumus dan diagram kapur layaknya kuliah terbaik yang hidup.',
    pacingRule: 'Hangat, edukatif, cocok untuk rumus cepat, bahasa, dan sejarah.',
    accent: '#facc15',
    bgPreview: 'linear-gradient(160deg, #1d3528 0%, #274736 100%)',
    bestFor: ['Matematika & Fisika', 'Tips Belajar', 'Fakta Sejarah'],
    source: 'builtin',
  },
  {
    id: 'iso-infographic',
    name: 'Isometric 3D',
    category: 'Peta & Data',
    engineLabel: 'Remotion 3D',
    tagline: 'Diagram kota & mesin dalam sudut isometrik 30° yang terangkat dan saling terhubung.',
    cameraRule: 'Geser ortografis di atas bidang isometrik menelusuri aliran sistem dari hulu ke hilir.',
    pacingRule: 'Terstruktur, bersih, ideal untuk arsitektur sistem & cara kerja teknologi.',
    accent: '#06b6d4',
    bgPreview: 'linear-gradient(160deg, #0b132b 0%, #1c2541 60%, #0e7490 100%)',
    bestFor: ['Cara Kerja Mesin/AI', 'Infrastruktur', 'Alur Industri'],
    source: 'builtin',
  },
  {
    id: 'paper-world',
    name: 'Paper Pop-Up',
    category: 'Ilustrasi & Kertas',
    engineLabel: 'HyperFrames',
    tagline: 'Buku cerita pop-up dari potongan kertas berlapis dengan bayangan lipatan nyata.',
    cameraRule: 'Parallax lembut antar-lapisan kertas depan, tengah, dan latar belakang.',
    pacingRule: 'Hangat, artistik, cocok untuk dongeng sejarah, budaya, dan biografi.',
    accent: '#d97706',
    bgPreview: 'linear-gradient(160deg, #f5ebe0 0%, #e3d5ca 55%, #d5bdaf 100%)',
    bestFor: ['Budaya Nusantara', 'Cerita Rakyat & Asal-usul', 'Gaya Hidup'],
    source: 'builtin',
  },
  {
    id: 'shadow-puppet',
    name: 'Wayang Siluet',
    category: 'Ilustrasi & Kertas',
    engineLabel: 'HyperFrames',
    tagline: 'Siluet panggung wayang & teater bayangan di depan layar kelir bercahaya lampu minyak hangat.',
    cameraRule: 'Sorot cahaya kelir bernapas lembut, siluet tokoh bergerak dramatis dari sisi layar.',
    pacingRule: 'Atmosferik, epik, sangat kuat untuk kisah Nusantara, mitologi, & sejarah klasik.',
    accent: '#f59e0b',
    bgPreview: 'radial-gradient(circle at 50% 45%, #fbbf24 0%, #92400e 55%, #1c0f05 100%)',
    bestFor: ['Sejarah Kerajaan Nusantara', 'Filosofi & Legenda', 'Kisah Epik'],
    source: 'builtin',
  },
  {
    id: 'psx-3d',
    name: 'PSX Retro 3D',
    category: 'Tipografi & Retro',
    engineLabel: 'Remotion 3D',
    tagline: 'Estetika konsol 32-bit akhir 90-an dengan poligon tegas, dither halus, & kotak dialog RPG.',
    cameraRule: 'Kamera sudut tetap sinematik ala cutscene klasik dengan teks dialog berbunyi ketikan.',
    pacingRule: 'Nostalgia kuat, cocok untuk cerita gaming, misteri internet, & sejarah teknologi.',
    accent: '#a855f7',
    bgPreview: 'linear-gradient(160deg, #1e1b4b 0%, #4c1d95 60%, #7c2d12 100%)',
    bestFor: ['Sejarah Game & Tekno', 'Misteri & Urban Legend', 'Nostalgia 90-an'],
    source: 'builtin',
  },
  {
    id: 'piksel',
    name: 'Pixel 16-Bit',
    category: 'Tipografi & Retro',
    engineLabel: 'HyperFrames',
    tagline: 'Seni piksel 16-bit tajam dengan palet arcade retro, scanline CRT tipis, dan bar HUD.',
    cameraRule: 'Side-scrolling bertingkat dengan sprite ikon melompat tepat di kata kunci.',
    pacingRule: 'Cepat, enerjik, penuh warna kontras di atas latar arcade gelap.',
    accent: '#22d3ee',
    bgPreview: 'linear-gradient(160deg, #090d16 0%, #172554 65%, #0891b2 100%)',
    bestFor: ['Fakta Unik Cepat', 'Sains Populer', 'Komputer & Internet'],
    source: 'builtin',
  },
];

export const TAYANG_STYLE_IDS = new Set(BUILTIN_MOTION_STYLES.map((s) => s.id));

export interface StageSceneData {
  judul: string;
  teks: string;
  kunci?: string[];
  ikon?: string;
  gambar?: string;
  badge?: string;
  layout?: string;
  angka?: string;
  poin?: string[];
  aksen?: string;
  durasi?: number;
}

interface StageProps {
  scene: StageSceneData;
  sceneIndex: number;
  totalScenes: number;
  currentTime: number;
  isPlaying: boolean;
  projectTitle: string;
  styleId: string;
  playbackSpeed?: number;
  fontScale?: number;
  colorThemeIdx?: number;
  /** Digunakan saat dirender presisi per-frame di Remotion MP4 maupun timeline sinkron */
  sceneProgressOverride?: number;
  frameOverride?: number;
}

/**
 * Mesin visual panggung 9:16 murni inline-style + SVG (bebas ketergantungan CSS eksternal)
 * sehingga hasil Live Preview di browser dan hasil Render MP4 di Remotion 100% identik piksel demi piksel.
 */
export const MotionStageEngine: React.FC<StageProps> = ({
  scene,
  sceneIndex,
  totalScenes,
  currentTime,
  isPlaying,
  projectTitle,
  styleId,
  playbackSpeed = 1.0,
  fontScale = 1.0,
  colorThemeIdx = 0,
  sceneProgressOverride,
  frameOverride,
}) => {
  const durScene = Math.max(2, scene.durasi || 6);
  const frame = frameOverride !== undefined ? frameOverride : Math.floor(currentTime * 30 * playbackSpeed);
  const sceneProgress =
    sceneProgressOverride !== undefined
      ? Math.max(0, Math.min(1, sceneProgressOverride))
      : Math.max(0, Math.min(1, ((currentTime * playbackSpeed) % durScene) / durScene));

  const words = (scene.teks || 'Narasi adegan sedang disiapkan').split(/\s+/).filter(Boolean);
  const activeWordIdx = Math.min(words.length - 1, Math.floor(sceneProgress * words.length));
  const activeWord = words[activeWordIdx] || '';

  const sceneBadge = (
    scene.badge ||
    (scene.kunci && scene.kunci[0]) ||
    (scene.judul || projectTitle || '').split(' ').slice(0, 2).join(' ') ||
    `SHOT 0${sceneIndex + 1}`
  ).toUpperCase();

  const extractedMatch = ((scene.teks || '') + ' ' + (scene.judul || '')).match(
    /\b(\d{1,2}\s*Agustus\s*\d{4}|\d[\d.,]*\s*(?:ribu|juta|miliar|pulau|meter|km|tahun|hari|%|orang|tokoh|lempeng)|\d{4}|\d{1,2}:\d{2})\b/i
  );
  const sceneAngka = (
    scene.angka ||
    (extractedMatch ? extractedMatch[1] : `0${sceneIndex + 1} / 0${totalScenes}`)
  ).toUpperCase();

  const poinList: string[] =
    scene.poin && scene.poin.length >= 2
      ? scene.poin.slice(0, 3)
      : [
          scene.kunci?.[0] || (scene.judul || '').split(' ')[0] || 'Fakta 1',
          scene.kunci?.[1] || (scene.judul || '').split(' ')[1] || 'Konteks',
          sceneBadge,
        ];

  const themePalette = ['#38bdf8', '#d95f3b', '#10b981', '#f59e0b', '#a855f7', '#ef4444'];
  const accent =
    scene.aksen && scene.aksen.startsWith('#')
      ? scene.aksen
      : themePalette[(sceneIndex + colorThemeIdx) % themePalette.length];

  const FONT_SANS = 'Inter, Montserrat, system-ui, -apple-system, sans-serif';
  const FONT_MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  // Deterministic cubic easing & smooth scene entrance/exit envelope (no jarring cuts)
  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
  const easeOutCubic = (t: number) => 1 - Math.pow(1 - clamp01(t), 3);
  const enterT = easeOutCubic(sceneProgress / 0.18);
  const exitT = totalScenes > 1 && sceneProgress > 0.92 ? clamp01((1 - sceneProgress) / 0.08) : 1;
  const sceneOpacity = Math.min(clamp01(sceneProgress / 0.07), exitT);

  const TopProgressStrip = ({ darkText = false }: { darkText?: boolean }) => (
    <div
      data-playing={isPlaying ? '1' : '0'}
      style={{
        position: 'absolute',
        top: 10,
        left: 12,
        right: 12,
        zIndex: 40,
        display: 'flex',
        alignItems: 'center',
        gap: 4,
      }}
    >
      {Array.from({ length: totalScenes }).map((_, idx) => {
        const fill = idx < sceneIndex ? '100%' : idx === sceneIndex ? `${sceneProgress * 100}%` : '0%';
        return (
          <div
            key={idx}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 999,
              overflow: 'hidden',
              backgroundColor: darkText ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.26)',
            }}
          >
            <div
              style={{
                width: fill,
                height: '100%',
                borderRadius: 999,
                backgroundColor: darkText ? '#111827' : '#ffffff',
              }}
            />
          </div>
        );
      })}
    </div>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // 1. ATLAS JOURNEY (Warm Illustrated Map + Smooth Camera Flight + Pin + Stat)
  // ══════════════════════════════════════════════════════════════════════════
  if (styleId === 'atlas-journey') {
    const waypoints: [number, number, number][] = [
      [0, 0, 1.06],
      [-28, -14, 1.38],
      [24, -18, 1.46],
      [-12, 16, 1.32],
      [32, 12, 1.5],
      [0, -4, 1.15],
    ];
    const wpPrev = waypoints[sceneIndex % waypoints.length];
    const wpNext = waypoints[(sceneIndex + 1) % waypoints.length];
    const ease = sceneProgress * sceneProgress * (3 - 2 * sceneProgress);
    const panX = wpPrev[0] + (wpNext[0] - wpPrev[0]) * ease;
    const panY = wpPrev[1] + (wpNext[1] - wpPrev[1]) * ease;
    const zoom = wpPrev[2] + (wpNext[2] - wpPrev[2]) * ease;
    // Posisi pesawat/penanda bergerak mulus di sepanjang kurva bezier rute
    const rt = clamp01(sceneProgress);
    const craftX = (1 - rt) * (1 - rt) * 65 + 2 * (1 - rt) * rt * 135 + rt * rt * 282;
    const craftY = (1 - rt) * (1 - rt) * 272 + 2 * (1 - rt) * rt * 318 + rt * rt * 302;

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'hidden',
          userSelect: 'none',
          backgroundColor: '#7eb2b4',
          fontFamily: FONT_SANS,
          opacity: sceneOpacity,
        }}
      >
        <TopProgressStrip darkText />

        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            transform: `scale(${zoom}) translate(${panX}px, ${panY}px)`,
          }}
        >
          <svg width="360" height="640" viewBox="0 0 360 640" style={{ width: '100%', height: '100%', objectFit: 'cover' }}>
            {[80, 160, 240, 320, 400, 480, 560].map((gy) => (
              <line key={'lat' + gy} x1="0" y1={gy} x2="360" y2={gy} stroke="#5d9396" strokeWidth="0.7" opacity="0.45" />
            ))}
            {[60, 120, 180, 240, 300].map((gx) => (
              <line key={'lon' + gx} x1={gx} y1="0" x2={gx} y2="640" stroke="#5d9396" strokeWidth="0.7" opacity="0.45" />
            ))}

            <path d="M-10,40 L140,30 L175,95 L135,165 L95,195 L70,150 L20,130 Z" fill="#ead9bc" stroke="#8b775c" strokeWidth="1.2" />
            <path d="M205,35 L370,20 L370,165 L285,180 L245,125 Z" fill="#ead9bc" stroke="#8b775c" strokeWidth="1.2" />
            <path d="M175,410 L315,395 L345,485 L295,555 L195,530 L165,465 Z" fill="#ead9bc" stroke="#8b775c" strokeWidth="1.2" />

            <ellipse cx="145" cy="295" rx="95" ry="52" fill="#99c8c7" opacity="0.55" />

            <g filter="drop-shadow(0 3px 6px rgba(0,0,0,0.18))">
              <path d="M42,242 L88,288 L78,304 L32,256 Z" fill="#d6603b" stroke="#6e2b16" strokeWidth="1.2" />
              <path d="M88,316 L156,322 L154,334 L86,327 Z" fill="#d6603b" stroke="#6e2b16" strokeWidth="1.2" />
              <path d="M162,325 L196,328 L195,335 L161,332 Z" fill="#d6603b" stroke="#6e2b16" strokeWidth="1" />
              <path d="M112,244 L162,238 L172,278 L138,295 L108,276 Z" fill="#d6603b" stroke="#6e2b16" strokeWidth="1.2" />
              <path d="M186,256 L214,252 L202,276 L218,288 L204,298 L188,282 Z" fill="#d6603b" stroke="#6e2b16" strokeWidth="1.2" />
              <path d="M242,272 L308,282 L318,324 L276,332 L246,298 Z" fill="#d6603b" stroke="#6e2b16" strokeWidth="1.2" />
            </g>

            <path
              d="M65,272 Q135,318 205,282 T282,302"
              fill="none"
              stroke="#fff8eb"
              strokeWidth="2.4"
              strokeDasharray="5 4"
              strokeDashoffset={-frame * 0.8}
            />
            <g transform={`translate(${craftX}, ${craftY})`}>
              <circle cx="0" cy="0" r="6" fill="#fef08a" opacity="0.4" />
              <circle cx="0" cy="0" r="3" fill="#ffffff" stroke="#d6603b" strokeWidth="1.5" />
            </g>

            <g
              transform={`translate(${[122, 162, 198, 82, 268, 148][sceneIndex % 6]}, ${
                [318, 268, 326, 272, 298, 285][sceneIndex % 6]
              })`}
            >
              <circle cx="0" cy="0" r={8 + Math.sin(frame / 5) * 3} fill="#d6603b" opacity="0.35" />
              <path d="M0,0 C-7,-9 -10,-16 0,-22 C10,-16 7,-9 0,0 Z" fill="#d6603b" stroke="#ffffff" strokeWidth="2" />
              <circle cx="0" cy="-14" r="3" fill="#ffffff" />
              <g transform="translate(0, -28)">
                <rect x="-60" y="-14" width="120" height="16" rx="4" fill="rgba(20,20,20,0.85)" />
                <text
                  x="0"
                  y="-3"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="8.5"
                  fontWeight="800"
                  fontFamily={FONT_SANS}
                  letterSpacing="0.5"
                >
                  {sceneBadge.slice(0, 18)}
                </text>
              </g>
            </g>
          </svg>
        </div>

        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            boxShadow: 'inset 0 0 55px rgba(45, 35, 20, 0.38)',
          }}
        />

        <div
          style={{
            position: 'absolute',
            top: 28,
            left: 14,
            right: 14,
            zIndex: 30,
            textAlign: 'left',
            opacity: enterT,
            transform: `translateY(${(1 - enterT) * 10}px)`,
          }}
        >
          <div
            style={{
              fontSize: 9.5,
              fontWeight: 900,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
              color: '#fcd34d',
              WebkitTextStroke: '2.5px #1c1917',
              paintOrder: 'stroke fill',
            }}
          >
            {poinList[0]}
          </div>
          <div
            style={{
              fontSize: 21,
              fontWeight: 900,
              letterSpacing: '-0.02em',
              color: '#ffffff',
              lineHeight: 1.05,
              marginTop: 2,
              WebkitTextStroke: '4px #1c1917',
              paintOrder: 'stroke fill',
              filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.35))',
            }}
          >
            {sceneAngka}
          </div>
          <div
            style={{
              marginTop: 6,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: '3px 8px',
              borderRadius: 6,
              backgroundColor: 'rgba(0,0,0,0.62)',
              fontSize: 9.5,
              fontWeight: 700,
              color: '#fef3c7',
            }}
          >
            <span>📍</span>
            <span>{scene.judul}</span>
          </div>
        </div>

        <div style={{ position: 'absolute', bottom: 24, left: 12, right: 12, zIndex: 30, textAlign: 'center' }}>
          <div
            style={{
              fontSize: `${22 * fontScale}px`,
              fontWeight: 900,
              letterSpacing: '-0.02em',
              color: '#ffffff',
              lineHeight: 1.15,
              WebkitTextStroke: '5px #18181b',
              paintOrder: 'stroke fill',
              filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.45))',
              transform: `scale(${1 + Math.sin((frame % 10) / 3) * 0.035})`,
            }}
          >
            {words.slice(Math.floor(activeWordIdx / 2) * 2, Math.floor(activeWordIdx / 2) * 2 + 2).join(' ') || activeWord}
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 2. BLOCKY 3D WORLD & CARTOON WHAT-IF
  // ══════════════════════════════════════════════════════════════════════════
  if (styleId === 'blocky-world' || styleId === 'cartoon-3d-what-if') {
    const walkSwing = Math.sin(frame / 3.5) * 18;
    const bobY = Math.abs(Math.sin(frame / 3.5)) * 6;
    const isWhatIf = styleId === 'cartoon-3d-what-if';
    const isCelebration = sceneIndex === totalScenes - 1;

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'hidden',
          userSelect: 'none',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          fontFamily: FONT_SANS,
          background: isWhatIf
            ? 'linear-gradient(180deg, #451a03 0%, #ea580c 52%, #1e1b4b 100%)'
            : 'linear-gradient(180deg, #f6cba0 0%, #93c5fd 42%, #2563eb 100%)',
        }}
      >
        <TopProgressStrip />

        <div
          style={{
            position: 'relative',
            zIndex: 30,
            paddingTop: 24,
            paddingLeft: 14,
            paddingRight: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span
            style={{
              padding: '3px 10px',
              borderRadius: 999,
              backgroundColor: 'rgba(0,0,0,0.58)',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: 9.5,
              letterSpacing: '0.05em',
              textTransform: 'uppercase',
              border: '1px solid rgba(255,255,255,0.25)',
            }}
          >
            {isWhatIf ? `ESKALASI // HARI ${Math.pow(10, sceneIndex)}` : sceneBadge.slice(0, 18)}
          </span>
          <span
            style={{
              padding: '3px 9px',
              borderRadius: 999,
              backgroundColor: '#fbbf24',
              color: '#090d16',
              fontWeight: 900,
              fontSize: 9.5,
            }}
          >
            ★ {sceneAngka}
          </span>
        </div>

        <div style={{ position: 'relative', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <svg width="300" height="360" viewBox="0 0 300 360" style={{ width: '100%', height: '100%' }}>
            {/* Awan balok melayang */}
            <g transform={`translate(${((frame * 0.4) % 340) - 40}, 28)`} opacity="0.75">
              <rect x="0" y="10" width="46" height="16" rx="6" fill="#ffffff" />
              <rect x="10" y="2" width="24" height="14" rx="5" fill="#ffffff" />
            </g>
            {/* Ombak air animasi di kaki platform */}
            <path
              d={`M0,242 Q75,${235 + Math.sin(frame / 6) * 4} 150,242 T300,242 L300,256 L0,256 Z`}
              fill="rgba(56,189,248,0.45)"
            />
            <g transform={`translate(${Math.sin(frame / 25) * 6}, 0)`}>
              {/* Balok 3D Merah dengan sisi samping */}
              <polygon points="90,65 100,58 100,106 90,113" fill="#b91c1c" />
              <rect x="14" y="65" width="76" height="48" rx="6" fill="#ef4444" />
              <rect x="14" y="65" width="76" height="10" rx="4" fill="#f87171" />
              {/* Balok 3D Hijau dengan sisi samping */}
              <polygon points="210,82 200,88 200,178 210,172" fill="#15803d" />
              <rect x="210" y="82" width="78" height="90" rx="6" fill="#22c55e" />
              <rect x="210" y="82" width="78" height="12" rx="4" fill="#4ade80" />
              {isCelebration && (
                <g>
                  <rect x="52" y="40" width="20" height="165" fill="#ffffff" />
                  <rect x="228" y="40" width="20" height="165" fill="#ffffff" />
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((ck) => (
                    <rect
                      key={ck}
                      x={52 + ck * 24.5}
                      y="32"
                      width="24.5"
                      height="18"
                      fill={ck % 2 === 0 ? '#111827' : '#ffffff'}
                    />
                  ))}
                </g>
              )}
            </g>

            <polygon points="15,245 285,245 300,340 0,340" fill="#f5e6c8" />
            <rect x="0" y="325" width="300" height="35" fill="#d9c39b" />

            {[42, 245].map((bx, i) => (
              <g key={i} transform={`translate(${bx}, ${255 + Math.sin(frame / 8 + i) * 3})`}>
                <rect x="-18" y="0" width="36" height="24" rx="5" fill="#eab308" />
                <rect x="-18" y="0" width="36" height="7" rx="3" fill="#fde047" />
              </g>
            ))}

            <ellipse cx="150" cy="268" rx={34 - bobY} ry="9" fill="rgba(0,0,0,0.22)" />

            <g transform={`translate(150, ${178 - bobY})`}>
              <text
                x="0"
                y="-86"
                textAnchor="middle"
                fill="#ffffff"
                fontSize="11"
                fontWeight="900"
                style={{ WebkitTextStroke: '2.5px #0f172a', paintOrder: 'stroke fill' }}
              >
                {poinList[0].toUpperCase()}
              </text>

              <rect x="-22" y="36" width="19" height="44" rx="3" fill="#1d4ed8" transform={`rotate(${walkSwing * 0.5} -12 36)`} />
              <rect x="3" y="36" width="19" height="44" rx="3" fill="#1e40af" transform={`rotate(${-walkSwing * 0.5} 12 36)`} />
              <rect x="-23" y="74" width="20" height="8" rx="2" fill="#0f172a" />
              <rect x="3" y="74" width="20" height="8" rx="2" fill="#0f172a" />

              <g transform={`rotate(${isCelebration ? -145 : -walkSwing} -32 -14)`}>
                <rect x="-42" y="-16" width="16" height="44" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
                <rect x="-42" y="22" width="16" height="11" rx="3" fill="#f1b889" />
              </g>

              <rect x="-25" y="-18" width="50" height="56" rx="4" fill="#ffffff" stroke="#e2e8f0" strokeWidth="1.5" />
              <circle cx="0" cy="8" r="9" fill={accent} />

              <g transform={`rotate(${isCelebration ? 145 : walkSwing} 32 -14)`}>
                <rect x="26" y="-16" width="16" height="44" rx="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
                <rect x="26" y="22" width="16" height="11" rx="3" fill="#f1b889" />
              </g>

              <rect x="-20" y="-62" width="40" height="42" rx="10" fill="#f1b889" />
              <rect x="-22" y="-72" width="44" height="14" rx="4" fill="#0f172a" />
              <ellipse cx="-7" cy="-43" rx="3" ry={frame % 90 > 85 ? 0.5 : 3} fill="#0f172a" />
              <ellipse cx="8" cy="-43" rx="3" ry={frame % 90 > 85 ? 0.5 : 3} fill="#0f172a" />
              <circle cx="-6" cy="-44" r="1" fill="#ffffff" />
              <circle cx="9" cy="-44" r="1" fill="#ffffff" />
              <path
                d={frame % 16 < 8 ? 'M-5,-32 Q1,-26 7,-32 Z' : 'M-4,-32 Q1,-29 6,-32'}
                fill="#ef4444"
                stroke="#0f172a"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </g>

            {Array.from({ length: 12 }).map((_, cIdx) => {
              const cx = (cIdx * 37 + frame * 1.5) % 290;
              const cy = (cIdx * 53 + frame * 3.2) % 300;
              const colors = ['#ef4444', '#facc15', '#3b82f6', '#22c55e'];
              return (
                <rect
                  key={cIdx}
                  x={cx}
                  y={cy}
                  width="6"
                  height="10"
                  rx="1"
                  fill={colors[cIdx % 4]}
                  opacity={isCelebration ? 0.95 : 0.35}
                  transform={`rotate(${frame * 5 + cIdx * 30} ${cx} ${cy})`}
                />
              );
            })}
          </svg>
        </div>

        <div style={{ position: 'relative', zIndex: 30, paddingBottom: 16, paddingLeft: 12, paddingRight: 12, textAlign: 'center' }}>
          <div
            style={{
              fontSize: `${17 * fontScale}px`,
              fontWeight: 900,
              textTransform: 'uppercase',
              letterSpacing: '0.02em',
              color: '#ffffff',
              lineHeight: 1.15,
              marginBottom: 6,
              WebkitTextStroke: '4px #0f172a',
              paintOrder: 'stroke fill',
              filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.4))',
            }}
          >
            {scene.judul}
          </div>
          <div
            style={{
              display: 'inline-block',
              padding: '6px 10px',
              borderRadius: 12,
              backgroundColor: 'rgba(0,0,0,0.74)',
              color: '#ffffff',
              fontSize: `${11 * fontScale}px`,
              fontWeight: 700,
              lineHeight: 1.35,
            }}
          >
            {words.map((w, i) => (
              <span
                key={i}
                style={{
                  margin: '0 2px',
                  color: i === activeWordIdx ? '#fde047' : '#ffffff',
                  textDecoration: i === activeWordIdx ? 'underline' : 'none',
                }}
              >
                {w}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 3. WHITEBOARD EXPLAINER & CHALKBOARD
  // ══════════════════════════════════════════════════════════════════════════
  if (styleId === 'whiteboard' || styleId === 'chalkboard') {
    const isChalk = styleId === 'chalkboard';
    const bgCol = isChalk ? '#21382b' : '#faf6ee';
    const inkCol = isChalk ? '#f4f1e6' : '#18181b';
    const highlightCol = isChalk ? '#fde047' : '#fbbf24';
    const drawLen = Math.round(sceneProgress * 450);

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 16,
          boxSizing: 'border-box',
          userSelect: 'none',
          backgroundColor: bgCol,
          color: inkCol,
          fontFamily: FONT_SANS,
        }}
      >
        <TopProgressStrip darkText={!isChalk} />

        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            opacity: 0.25,
            backgroundImage: `radial-gradient(${inkCol} 0.75px, transparent 0.75px)`,
            backgroundSize: '18px 18px',
          }}
        />

        <div
          style={{
            position: 'relative',
            zIndex: 20,
            paddingTop: 14,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 10,
            fontFamily: FONT_MONO,
            fontWeight: 700,
          }}
        >
          <span
            style={{
              padding: '2px 8px',
              borderRadius: 6,
              border: `1.5px solid ${inkCol}`,
              backgroundColor: isChalk ? 'rgba(255,255,255,0.08)' : '#ffffff',
            }}
          >
            ✎ {sceneBadge}
          </span>
          <span>{sceneAngka}</span>
        </div>

        <div style={{ position: 'relative', zIndex: 20, margin: 'auto 0', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <svg width="240" height="210" viewBox="0 0 240 210" fill="none">
            <path
              d="M32,42 Q120,36 208,44"
              stroke={highlightCol}
              strokeWidth="18"
              strokeLinecap="round"
              opacity={isChalk ? 0.28 : 0.55}
              strokeDasharray="200"
              strokeDashoffset={Math.max(0, 200 - sceneProgress * 320)}
            />
            <text x="120" y="47" textAnchor="middle" fill={inkCol} fontSize="13" fontWeight="900">
              {scene.judul.slice(0, 22)}
            </text>

            <rect
              x="24"
              y="76"
              width="82"
              height="42"
              rx="8"
              stroke={inkCol}
              strokeWidth="2.6"
              strokeDasharray="260"
              strokeDashoffset={Math.max(0, 260 - drawLen * 1.2)}
            />
            <text x="65" y="101" textAnchor="middle" fill={inkCol} fontSize="9.5" fontWeight="800">
              {poinList[0].slice(0, 12)}
            </text>

            <path
              d="M108,97 Q125,82 136,97"
              stroke={accent}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="60"
              strokeDashoffset={Math.max(0, 60 - Math.max(0, drawLen - 100))}
            />

            <rect
              x="138"
              y="76"
              width="82"
              height="42"
              rx="8"
              stroke={inkCol}
              strokeWidth="2.6"
              strokeDasharray="260"
              strokeDashoffset={Math.max(0, 260 - Math.max(0, drawLen - 120) * 1.3)}
            />
            <text x="179" y="101" textAnchor="middle" fill={inkCol} fontSize="9.5" fontWeight="800">
              {poinList[1].slice(0, 12)}
            </text>

            <ellipse
              cx="120"
              cy="166"
              rx="78"
              ry="24"
              stroke={accent}
              strokeWidth="3"
              strokeDasharray="340"
              strokeDashoffset={Math.max(0, 340 - Math.max(0, drawLen - 210) * 1.6)}
            />
            <text x="120" y="170" textAnchor="middle" fill={inkCol} fontSize="10" fontWeight="900">
              ★ {poinList[2].slice(0, 16)}
            </text>
            {/* Ujung pena / kapur bergerak mengikuti proses gambar */}
            {sceneProgress < 0.94 && (
              <g
                transform={`translate(${40 + ((sceneProgress * 220) % 160)}, ${
                  sceneProgress < 0.35 ? 96 : sceneProgress < 0.65 ? 96 : 164
                })`}
              >
                <polygon points="0,0 5,-14 10,-10" fill={accent} stroke={inkCol} strokeWidth="1.2" />
              </g>
            )}
          </svg>
        </div>

        <div
          style={{
            position: 'relative',
            zIndex: 20,
            padding: 10,
            borderRadius: 12,
            border: `2px solid ${inkCol}`,
            backgroundColor: isChalk ? 'rgba(0,0,0,0.38)' : '#ffffff',
            textAlign: 'center',
            fontSize: `${11 * fontScale}px`,
            fontWeight: 700,
            lineHeight: 1.35,
          }}
        >
          {words.map((w, i) => (
            <span
              key={i}
              style={{
                backgroundColor: i === activeWordIdx ? highlightCol : 'transparent',
                color: i === activeWordIdx ? '#111111' : inkCol,
                padding: '0 2px',
                borderRadius: 3,
                margin: '0 2px',
              }}
            >
              {w}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 4. DATA STORYTELLING (Chart-as-Camera + Live Counting Bars)
  // ══════════════════════════════════════════════════════════════════════════
  if (styleId === 'dataviz') {
    const bars = [
      { label: poinList[0], val: 34, col: '#475569' },
      { label: poinList[1], val: 62, col: '#0ea5e9' },
      { label: poinList[2], val: 96, col: '#10b981' },
    ];
    const camScale = 1.26 - sceneProgress * 0.26;

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 16,
          boxSizing: 'border-box',
          backgroundColor: '#04130f',
          color: '#ffffff',
          userSelect: 'none',
          fontFamily: FONT_SANS,
        }}
      >
        <TopProgressStrip />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.2,
            pointerEvents: 'none',
            backgroundImage: 'linear-gradient(#10b98133 1px, transparent 1px), linear-gradient(90deg, #10b98133 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <div style={{ position: 'relative', zIndex: 20, paddingTop: 14, textAlign: 'left' }}>
          <div style={{ fontSize: 9, fontFamily: FONT_MONO, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#34d399', fontWeight: 700 }}>
            DATA STORY // {sceneBadge}
          </div>
          <div style={{ fontSize: 22, fontWeight: 900, color: '#ffffff', marginTop: 2 }}>{sceneAngka}</div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1', lineHeight: 1.25 }}>{scene.judul}</div>
        </div>

        <div
          style={{
            position: 'relative',
            zIndex: 20,
            margin: 'auto 0',
            height: 176,
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-around',
            gap: 12,
            padding: '24px 12px 0 12px',
            borderBottom: '2px solid rgba(16,185,129,0.45)',
            transform: `scale(${camScale})`,
          }}
        >
          {/* Garis referensi horizontal */}
          <div style={{ position: 'absolute', left: 8, right: 8, top: '35%', borderTop: '1px dashed rgba(16,185,129,0.22)', pointerEvents: 'none' }} />
          <div style={{ position: 'absolute', left: 8, right: 8, top: '68%', borderTop: '1px dashed rgba(16,185,129,0.18)', pointerEvents: 'none' }} />
          {bars.map((b, idx) => {
            const grow = Math.min(1, Math.max(0.12, (sceneProgress - idx * 0.18) * 1.8));
            const hPct = Math.round(b.val * grow);
            return (
              <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%', justifyContent: 'flex-end' }}>
                <span style={{ fontSize: 10, fontFamily: FONT_MONO, fontWeight: 900, color: '#6ee7b7', marginBottom: 4 }}>{hPct}%</span>
                <div
                  style={{
                    width: '100%',
                    height: `${hPct}%`,
                    backgroundColor: b.col,
                    borderTopLeftRadius: 8,
                    borderTopRightRadius: 8,
                    boxShadow: idx === 2 ? '0 0 20px rgba(16,185,129,0.5)' : 'none',
                  }}
                />
                <span
                  style={{
                    fontSize: 8.5,
                    fontFamily: FONT_MONO,
                    color: '#cbd5e1',
                    marginTop: 6,
                    maxWidth: 72,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {b.label}
                </span>
              </div>
            );
          })}
        </div>

        <div
          style={{
            position: 'relative',
            zIndex: 20,
            backgroundColor: 'rgba(0,0,0,0.78)',
            border: '1px solid rgba(16,185,129,0.35)',
            borderRadius: 12,
            padding: 10,
            textAlign: 'center',
            fontSize: `${11 * fontScale}px`,
            fontWeight: 700,
          }}
        >
          {words.map((w, i) => (
            <span
              key={i}
              style={{
                margin: '0 2px',
                color: i === activeWordIdx ? '#6ee7b7' : 'rgba(255,255,255,0.88)',
                textDecoration: i === activeWordIdx ? 'underline' : 'none',
              }}
            >
              {w}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 5. SWISS MOTION GRID (12-Column Editorial Poster Typography)
  // ══════════════════════════════════════════════════════════════════════════
  if (styleId === 'swiss-motion') {
    const lightSlide = sceneIndex % 2 === 0;
    const fg = lightSlide ? '#111111' : '#f4f0e8';
    const bg = lightSlide ? '#f4f0e8' : '#111111';

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          position: 'relative',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 16,
          boxSizing: 'border-box',
          userSelect: 'none',
          backgroundColor: bg,
          color: fg,
          fontFamily: FONT_SANS,
        }}
      >
        <TopProgressStrip darkText={lightSlide} />

        <div
          style={{
            paddingTop: 18,
            borderBottom: `2px solid ${fg}`,
            paddingBottom: 8,
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
          }}
        >
          <span style={{ fontSize: 28, fontWeight: 900, letterSpacing: '-0.04em' }}>0{sceneIndex + 1}</span>
          <span
            style={{
              fontSize: 9,
              fontFamily: FONT_MONO,
              fontWeight: 700,
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              padding: '2px 8px',
              backgroundColor: '#ef4444',
              color: '#ffffff',
            }}
          >
            {sceneBadge}
          </span>
        </div>

        <div style={{ margin: 'auto 0', textAlign: 'left' }}>
          <div style={{ fontSize: 10, fontFamily: FONT_MONO, textTransform: 'uppercase', letterSpacing: '0.08em', color: '#ef4444', fontWeight: 900 }}>
            {sceneAngka}
          </div>
          <h2 style={{ fontSize: 23, fontWeight: 900, textTransform: 'uppercase', lineHeight: 0.98, margin: '8px 0 12px 0' }}>
            {scene.judul}
          </h2>
          <div style={{ paddingTop: 8, borderTop: `1px solid ${lightSlide ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.2)'}` }}>
            {poinList.map((p, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: 10,
                  fontFamily: FONT_MONO,
                  fontWeight: 700,
                  padding: '3px 0',
                }}
              >
                <span>0{idx + 1} — {p.toUpperCase()}</span>
                <span style={{ color: '#ef4444' }}>↗</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ borderTop: `2px solid ${fg}`, paddingTop: 8, textAlign: 'left', fontSize: `${12 * fontScale}px`, fontWeight: 800, lineHeight: 1.35 }}>
          {words.map((w, i) => (
            <span
              key={i}
              style={{
                display: 'inline-block',
                marginRight: 4,
                padding: i === activeWordIdx ? '0 4px' : 0,
                backgroundColor: i === activeWordIdx ? '#ef4444' : 'transparent',
                color: i === activeWordIdx ? '#ffffff' : fg,
              }}
            >
              {w}
            </span>
          ))}
        </div>
      </div>
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 6. WAYANG SHADOW PUPPET / PAPER POP-UP / PSX 3D / ISOMETRIC / PIXEL
  // ══════════════════════════════════════════════════════════════════════════
  const isPaper = styleId === 'paper-world';
  const isWayang = styleId === 'shadow-puppet';
  const isPsx = styleId === 'psx-3d';

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: 14,
        boxSizing: 'border-box',
        userSelect: 'none',
        fontFamily: FONT_SANS,
        background: isWayang
          ? 'radial-gradient(circle at 50% 42%, #fef08a 0%, #d97706 52%, #291205 100%)'
          : isPaper
          ? 'linear-gradient(180deg, #f6ead4 0%, #e4cfa9 100%)'
          : isPsx
          ? 'linear-gradient(180deg, #1e1b4b 0%, #581c87 55%, #c2410c 100%)'
          : 'linear-gradient(180deg, #0b132b 0%, #1c2541 55%, #060913 100%)',
        color: isPaper || isWayang ? '#1c1917' : '#ffffff',
      }}
    >
      <TopProgressStrip darkText={isPaper || isWayang} />

      {(isPsx || styleId === 'piksel') && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            opacity: 0.25,
            zIndex: 10,
            background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.5) 0 2px, transparent 2px 4px)',
          }}
        />
      )}

      <div
        style={{
          position: 'relative',
          zIndex: 20,
          paddingTop: 14,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          fontSize: 9,
          fontFamily: FONT_MONO,
          fontWeight: 700,
        }}
      >
        <span
          style={{
            padding: '2px 8px',
            borderRadius: 6,
            color: '#ffffff',
            backgroundColor: isWayang ? '#451a03' : accent,
          }}
        >
          {sceneBadge}
        </span>
        <span
          style={{
            padding: '2px 8px',
            borderRadius: 6,
            border: isPaper || isWayang ? '1px solid rgba(28,25,23,0.22)' : '1px solid rgba(255,255,255,0.18)',
            backgroundColor: isPaper || isWayang ? 'rgba(255,255,255,0.72)' : 'rgba(0,0,0,0.52)',
            color: isPaper || isWayang ? '#1c1917' : '#fcd34d',
          }}
        >
          {sceneAngka}
        </span>
      </div>

      <div style={{ position: 'relative', zIndex: 20, margin: 'auto 0', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div
          style={{
            padding: 12,
            borderRadius: 16,
            marginBottom: 10,
            backgroundColor: isPaper ? '#fffbf2' : isWayang ? 'transparent' : 'rgba(255,255,255,0.06)',
            border: isPaper ? '2px solid rgba(41,37,36,0.15)' : isWayang ? 'none' : '1px solid rgba(255,255,255,0.16)',
            boxShadow: isPaper ? '0 10px 0 rgba(120,85,40,0.22)' : 'none',
            filter: isWayang ? 'drop-shadow(0 10px 18px rgba(0,0,0,0.7)) brightness(0)' : 'none',
            transform: `translateY(${Math.sin(frame / 10) * 4}px) rotate(${isPaper ? Math.sin(frame / 18) * 2 : 0}deg)`,
          }}
        >
          {scene.gambar && scene.gambar.includes('<svg') ? (
            <div style={{ width: 110, height: 110 }} dangerouslySetInnerHTML={{ __html: scene.gambar }} />
          ) : (
            <svg width="110" height="110" viewBox="0 0 200 200" fill="none">
              <circle cx="100" cy="100" r="68" stroke={accent} strokeWidth="4" strokeDasharray="10 6" transform={`rotate(${frame * 1.4} 100 100)`} />
              <polygon points="100,32 162,148 38,148" fill={accent} opacity="0.25" />
              <circle cx="100" cy="104" r="34" fill={accent} />
              <text x="100" y="114" textAnchor="middle" fill="#fff" fontSize="28" fontWeight="900">
                {scene.ikon || `0${sceneIndex + 1}`}
              </text>
            </svg>
          )}
        </div>

        <h3 style={{ fontSize: 15, fontWeight: 900, margin: '0 0 8px 0', lineHeight: 1.2 }}>{scene.judul}</h3>

        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
          {poinList.map((pt, i) => (
            <span
              key={i}
              style={{
                padding: '2px 7px',
                borderRadius: 6,
                fontSize: 8.5,
                fontFamily: FONT_MONO,
                fontWeight: 700,
                backgroundColor: isPaper || isWayang ? '#1c1917' : 'rgba(0,0,0,0.58)',
                color: isPaper || isWayang ? '#fef3c7' : '#ffffff',
                border: '1px solid rgba(255,255,255,0.2)',
              }}
            >
              ✦ {pt}
            </span>
          ))}
        </div>
      </div>

      <div
        style={{
          position: 'relative',
          zIndex: 20,
          borderRadius: 12,
          padding: 10,
          textAlign: 'center',
          fontSize: `${11 * fontScale}px`,
          fontWeight: 700,
          lineHeight: 1.35,
          backgroundColor: isPsx ? 'rgba(9,13,42,0.95)' : isPaper || isWayang ? 'rgba(12,10,9,0.9)' : 'rgba(0,0,0,0.82)',
          color: isPaper || isWayang ? '#fffbeb' : '#ffffff',
          border: isPsx ? '2px solid #cbd5e1' : '1px solid rgba(255,255,255,0.2)',
          fontFamily: isPsx ? FONT_MONO : FONT_SANS,
        }}
      >
        {words.map((w, i) => (
          <span
            key={i}
            style={{
              margin: '0 2px',
              color: i === activeWordIdx ? '#fcd34d' : 'inherit',
              textDecoration: i === activeWordIdx ? 'underline' : 'none',
            }}
          >
            {w}
          </span>
        ))}
      </div>
    </div>
  );
};
