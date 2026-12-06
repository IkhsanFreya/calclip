import React, { useState, useEffect, useCallback } from 'react';
import {
  Check,
  FolderOpen,
  Wrench,
  Sun,
  Moon,
  Monitor,
  Loader2,
  RefreshCw,
  Film,
  BarChart3,
  Bot,
  Settings,
  Scissors,
  PlaySquare,
  X,
  Key,
  Download,
  Terminal,
  ExternalLink,
  BookOpen,
  Plus,
  FileUp,
  Lock,
  Trash2,
  Pencil,
  Copy,
} from 'lucide-react';

interface LayarPengaturanProps {
  onOpenWizard?: () => void;
}

type TabPengaturan = 'klip' | 'motion' | 'skill' | 'render' | 'alat' | 'pemakaian' | 'umum';

interface SkillItem {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  locked?: boolean;
  body: string;
  raw: string;
}

interface PengaturanStudioData {
  bahasa: 'id' | 'en';
  tema: 'otomatis' | 'gelap' | 'terang';
  agent_default: string;
  model_default: string;
  ollama_url?: string;
  ollama_model?: string;
  mode_otomatis: boolean;
  cek_frame: boolean;
  bg_service: boolean;
  auto_start: boolean;
  folder_kerja: string;
  tempat_render: 'komputer_ini';
  encoding_video: 'gpu' | 'cpu';
  suara_narator: string;
  klip_face_tracking: 'yunnet' | 'opencv_dnn' | 'dual_cam';
  klip_kalman_filter: boolean;
  klip_kalman_deadzone: 'adaptif' | 'agresif' | 'responsif';
  klip_framing: 'close_up' | 'medium' | 'wide';
  klip_layout: 'split' | 'center';
  klip_durasi_min: number;
  klip_durasi_max: number;
  klip_subtitle_karaoke: boolean;
  klip_ai?: 'lokal' | 'gemini' | 'claude-code' | 'opencode' | 'openai';
  motion_gaya?: 'piksel' | 'minimalis' | 'neon' | 'edukasi';
}

interface AlatDiagnostikItem {
  terpasang: boolean;
  versi: string;
  kebutuhan: string;
}

interface AlatDiagnostikData {
  node?: AlatDiagnostikItem;
  ffmpeg?: AlatDiagnostikItem;
  chrome?: AlatDiagnostikItem;
  ytdlp?: AlatDiagnostikItem;
  python?: AlatDiagnostikItem;
  opencode?: AlatDiagnostikItem;
  edgetts?: AlatDiagnostikItem;
}

interface PemakaianData {
  agent: string;
  hari_ini_token: string;
  hari_ini_biaya: string;
  tujuh_hari_token: string;
  tujuh_hari_biaya: string;
  status_kuota: string;
}

interface StatusAIData {
  gemini?: { kunci: boolean };
  openai?: { ollama: boolean; hidup: boolean; model: string[] };
  cli?: {
    claude?: { terpasang: boolean; login: boolean; lewat_gemini: boolean; email?: string; auth_method?: string };
    codex?: { terpasang: boolean; login: boolean; lewat_gemini: boolean; email?: string; auth_method?: string };
    opencode?: { terpasang: boolean; login: boolean; lewat_gemini: boolean; email?: string; auth_method?: string };
  };
  node?: boolean;
}

const translations = {
  id: {
    title: 'Pengaturan',
    subtitle: 'Konfigurasi sistem Clip.in AI, integrasi agen lokal, parameter framing 9:16, dan mesin render.',
    badge_edition: 'v2.1.0 · Studio Lokal',
    tab_klip: 'Klip Video',
    tab_klip_desc: 'YuNet, Kalman 2D & kurasi klip',
    tab_motion: 'Motion Video',
    tab_motion_desc: 'Agen AI, model sutradara & narasi',
    tab_skill: 'Skill',
    tab_skill_desc: 'Pengetahuan & SKILL.md agen',
    tab_render: 'Render & GPU',
    tab_render_desc: 'Akselerasi GPU & folder kerja',
    tab_alat: 'Alat Sistem',
    tab_alat_desc: 'Status FFmpeg, Node, Python, Chrome',
    tab_pemakaian: 'Pemakaian Token',
    tab_pemakaian_desc: 'Statistik kuota & riwayat token',
    tab_umum: 'Umum',
    tab_umum_desc: 'Bahasa, tema visual, dan startup',
    
    // Umum
    umum_title: 'Umum',
    umum_subtitle: 'Pengaturan dasar tampilan antarmuka dan pembaruan aplikasi Clip.in.',
    bahasa: 'Bahasa',
    bahasa_desc: 'Bahasa tampilan Clip.in dan balasan agenmu. Bahasa video diatur terpisah pada pembuatan klip.',
    tema: 'Tema Visual',
    tema_desc: 'Pilih skema warna antarmuka: gelap (dark mode), terang, atau otomatis mengikuti OS.',
    tema_otomatis: 'Otomatis',
    tema_gelap: 'Gelap',
    tema_terang: 'Terang',
    pembaruan: 'Pembaruan',
    pembaruan_desc: 'Versi 2.1.0 • Clip.in AI Studio (Pipeline Motion & Klip Otomatis)',
    pembaruan_uptodate: 'Sudah versi terbaru',
    btn_cek_pembaruan: 'Cek pembaruan',
    startup: 'Buka saat login',
    startup_desc: 'Menjalankan Clip.in saat kamu masuk ke komputer ini. Mempermudah ekspor latar belakang.',
    
    // Motion Video & Agen AI
    motion_title: 'Motion Video & Agen AI (Autonomous Motion Director)',
    motion_subtitle: 'Konfigurasi agen AI otonom pembuat video animasi vertikal 9:16 dari teks (seperti Tayang Studio), model sutradara, dan suara narator Edge-TTS.',
    motion_agent_title: 'Agen AI Sutradara Utama',
    motion_agent_desc: 'Agen ini bertugas meriset fakta topik, menyusun storyboard adegan (Hook, Poin Inti, CTA), merancang grafik kanvas, dan merespons revisi di kolom chat.',
    motion_suara_title: 'Sumber Suara Narasi Voice-Over (Edge-TTS)',
    motion_suara_desc: 'Pilihan model suara alami untuk mengisi voice-over naskah bahasa Indonesia atau Inggris.',
    motion_gaya_title: 'Gaya Visual Animasi Bawaan',
    motion_gaya_desc: 'Pilihan template visual default untuk adegan motion video vertikal 9:16.',
    motion_check_frame: 'Cek setiap frame sebelum ditampilkan',
    motion_check_frame_desc: 'Agen merender cuplikan frame, mencari elemen yang bertumpuk dan teks terpotong, lalu membetulkannya otomatis.',
    motion_auto_mode: 'Mode otomatis untuk chat',
    motion_auto_mode_desc: 'Agenmu menjalankan perintah tanpa minta izin. Claude Code menilai langkah berisiko sebelum mengeksekusi.',
    motion_bg_service: 'Tetap jalankan Clip.in di latar belakang',
    motion_bg_service_desc: 'Menutup jendela menyembunyikan Clip.in ke tray, jadi pengingat dan render tetap berjalan.',
    btn_test_notification: 'Kirim notifikasi percobaan',

    // Klip
    klip_title: 'Klip Video & Pelacakan Wajah',
    klip_subtitle: 'Parameter algoritma deteksi wajah YuNet, filter peredam Kalman Linear 2D, auto-reframing 9:16, dan AI kurasi momen klip.',
    klip_model_title: 'Model Deteksi & Tracking Wajah',
    klip_model_desc: 'Memilih model pengenalan wajah untuk framing kamera otomatis pada video podcast/wawancara.',
    klip_kalman_title: 'Linear 2D Kalman Filter',
    klip_kalman_badge: 'Peredam Jitter',
    klip_kalman_desc: 'Mengestimasi lintasan trajektori kamera kontinu dengan vektor keadaan [x, y, vx, vy] agar kamera vertikal 9:16 tidak bergetar.',
    klip_deadzone_title: 'Dynamic Deadzone Hysteresis',
    klip_deadzone_desc: 'Ambang toleransi gerak kepala sebelum kamera bergerak: mencegah goyangan saat pembicara hanya mengangguk.',
    klip_deadzone_adaptif: 'Adaptif (Bawaan)',
    klip_deadzone_agresif: 'Agresif (Tenang)',
    klip_deadzone_responsif: 'Responsif (Gesit)',
    klip_framing_title: 'Framing & Safe Area Wajah',
    klip_framing_desc: 'Jarak margin aman wajah dari tepi atas dan teks subtitle bawah.',
    klip_framing_close: 'Ketat (Close)',
    klip_framing_medium: 'Proporsional',
    klip_framing_wide: 'Lebar (Wide)',
    klip_ai_title: 'AI Kurator Momen Klip (Podcast & Game)',
    klip_ai_desc: 'Kecerdasan buatan untuk membaca transkrip teks video panjang, menemukan 3–5 menit momen viral terbaik, dan merumuskan judul banner otomatis.',
    klip_durasi_title: 'Rentang Durasi Klip Viral',
    klip_durasi_desc: 'Batasan durasi otomatis untuk potongan video pendek TikTok, YouTube Shorts, dan IG Reels.',
    klip_karaoke_title: 'Animasi Subtitle Karaoke Kinetik',
    klip_karaoke_desc: 'Sorotan warna aktif kata demi kata (word-by-word active glow) secara presisi mengikuti vokal narasi.',
    
    // Render
    render_title: 'Render',
    render_subtitle: 'Pengaturan direktori proyek, akselerasi GPU, dan mesin rendering MP4.',
    render_folder_title: 'Folder kerja',
    render_folder_desc: 'Proyekmu disimpan di sini, dan agenmu hanya bekerja di dalamnya. Proyek yang sudah ada tetap di tempatnya.',
    btn_buka: 'Buka',
    btn_ubah: 'Ubah',
    render_place_title: 'Tempat render',
    render_place_desc: 'Render dijalankan 100% lokal di komputer ini tanpa bergantung pada cloud, offline & bebas kuota.',
    render_place_local_badge: 'Komputer ini (100% Offline & Bebas Kuota)',
    render_encoding_title: 'Encoding video',
    render_encoding_desc: 'GPU lebih cepat. Kalau GPU tidak bisa dipakai, render otomatis pindah ke CPU. Berlaku untuk render CalClip dan render agen.',
    
    // Alat
    alat_title: 'Alat',
    alat_subtitle: 'Semua alat rendering dan AI dijalankan langsung di komputer ini.',
    btn_cek_lagi: 'Cek lagi',
    suara_title: 'Suara',
    suara_subtitle: 'Sumber suara narasi',
    suara_desc: 'Pilihan model suara alami untuk mengisi voice-over naskah bahasa Indonesia.',
    
    // Pemakaian
    pemakaian_title: 'Pemakaian',
    pemakaian_subtitle: 'Statistik konsumsi token AI dan status lisensi Clip.in Studio.',
    pemakaian_paket_title: 'Paket Clip.in',
    pemakaian_paket_desc: 'Clip.in Studio berjalan dalam Edisi Peneliti / Skripsi. Seluruh render video dan deteksi klip berjalan 100% lokal di komputermu tanpa batas.',
    pemakaian_badge: 'Lokal Bebas & Gratis',
    pemakaian_hari_ini: 'HARI INI',
    pemakaian_7_hari: '7 HARI TERAKHIR',
    pemakaian_note: 'Tanpa batas paket: biaya dari model yang kamu pakai',
    
    // Modals
    modal_pasang_title: 'Pasang Agen CLI',
    modal_pasang_desc: 'Agen ini belum terpasang di komputer Anda. Silakan pasang menggunakan perintah resmi berikut:',
    btn_pasang_auto: 'Pasang Otomatis',
    btn_buka_terminal: 'Buka Terminal Login',
    btn_tutup: 'Tutup',
    modal_kunci_title: 'Atur Kunci API',
    modal_kunci_desc: 'Masukkan kunci API untuk mengaktifkan model tanpa batas kuota lokal.',
    btn_simpan_kunci: 'Simpan Kunci',
    btn_uji_koneksi: 'Uji Koneksi',

    // Skill
    skill_title: 'Skill',
    skill_subtitle: 'Pengetahuan tambahan yang dipakai agenmu di setiap chat',
    skill_btn_impor: 'Impor',
    skill_btn_baru: 'Skill baru',
    skill_kamu: 'Skill kamu',
    skill_empty_title: 'Belum ada skill buatanmu',
    skill_empty_desc: 'Skill memberi tahu agenmu cara yang kamu suka, misalnya gaya hook atau aturan caption. Tulis sendiri, atau impor SKILL.md.',
    skill_bawaan: 'Bawaan',
    skill_selalu_aktif: 'Selalu aktif',
    skill_lihat: 'Lihat',
  },
  en: {
    title: 'Settings',
    subtitle: 'CalClip AI system configuration, ACP agent integration, thesis framing parameters, and local render engine.',
    badge_edition: 'v2.1.0 • Thesis Edition',
    tab_klip: 'Video Clip',
    tab_klip_desc: 'Thesis: YuNet, Kalman 2D & clip curation',
    tab_motion: 'Motion Video',
    tab_motion_desc: 'Agent AI, director model & voice',
    tab_skill: 'Skill',
    tab_skill_desc: 'Agent knowledge & SKILL.md',
    tab_render: 'Render & GPU',
    tab_render_desc: 'GPU acceleration & working folder',
    tab_alat: 'System Tools',
    tab_alat_desc: 'FFmpeg, Node, Python, Chrome status',
    tab_pemakaian: 'Token Usage',
    tab_pemakaian_desc: 'Quota stats & token history',
    tab_umum: 'General',
    tab_umum_desc: 'Language, visual theme, and startup',
    
    // Umum
    umum_title: 'General',
    umum_subtitle: 'Basic interface appearance and CalClip application update settings.',
    bahasa: 'Language',
    bahasa_desc: 'Display language for CalClip and your agent replies. Video language is set separately during clip creation.',
    tema: 'Visual Theme',
    tema_desc: 'Select interface color scheme: dark mode, light, or automatic system default.',
    tema_otomatis: 'Automatic',
    tema_gelap: 'Dark',
    tema_terang: 'Light',
    pembaruan: 'Updates',
    pembaruan_desc: 'Version 2.1.0 • CalClip AI Studio (Motion Pipeline & Auto Clipper)',
    pembaruan_uptodate: 'Up to date',
    btn_cek_pembaruan: 'Check for updates',
    startup: 'Launch at login',
    startup_desc: 'Run CalClip when you sign in to this computer. Facilitates background rendering.',
    
    // Motion Video & Agent AI
    motion_title: 'Motion Video & Agent AI (Autonomous Motion Director)',
    motion_subtitle: 'Configuration for autonomous AI agents creating vertical 9:16 animated videos from text (like Tayang Studio), director models, and Edge-TTS voice narrators.',
    motion_agent_title: 'Primary AI Director Agent',
    motion_agent_desc: 'This agent researches topic facts, structures scene storyboards (Hook, Point 1, Point 2, CTA), generates canvas graphics, and handles chat revisions.',
    motion_suara_title: 'Narration Voice-Over Source (Edge-TTS)',
    motion_suara_desc: 'Natural voice models to narrate scripts in Indonesian or English.',
    motion_gaya_title: 'Default Visual Style',
    motion_gaya_desc: 'Default style template for 9:16 vertical motion video scenes.',
    motion_check_frame: 'Inspect each frame before previewing',
    motion_check_frame_desc: 'The agent renders preview frames, inspects overlapping elements and clipped text, and fixes them automatically.',
    motion_auto_mode: 'Auto-pilot mode for chat',
    motion_auto_mode_desc: 'Your agent executes safe commands without asking for permission. Claude Code self-approves safe steps.',
    motion_bg_service: 'Keep CalClip running in the background',
    motion_bg_service_desc: 'Closing the window minimizes CalClip to the system tray, keeping reminders and video rendering active.',
    btn_test_notification: 'Send test notification',

    // Klip
    klip_title: 'Video Clip & Face Tracking (Thesis)',
    klip_subtitle: 'YuNet face detection parameters, 2D Linear Kalman Filter damping, 9:16 auto-reframing, and clip curation AI.',
    klip_model_title: 'Face Detection & Tracking Model',
    klip_model_desc: 'Select the face detection model for automated camera reframing on podcast and interview videos.',
    klip_kalman_title: 'Linear 2D Kalman Filter',
    klip_kalman_badge: 'Thesis Jitter Damper',
    klip_kalman_desc: 'Estimates continuous camera trajectory with state vector [x, y, vx, vy] to prevent 9:16 vertical camera shaking.',
    klip_deadzone_title: 'Dynamic Deadzone Hysteresis',
    klip_deadzone_desc: 'Head motion tolerance threshold before camera pans: prevents jitter when the speaker only nods or makes subtle moves.',
    klip_deadzone_adaptif: 'Adaptive (Thesis)',
    klip_deadzone_agresif: 'Aggressive (Steady)',
    klip_deadzone_responsif: 'Responsive (Fast)',
    klip_framing_title: 'Face Framing & Safe Area',
    klip_framing_desc: 'Safe margin distance of the face from the top boundary and bottom subtitle text.',
    klip_framing_close: 'Tight (Close)',
    klip_framing_medium: 'Proportional',
    klip_framing_wide: 'Wide',
    klip_ai_title: 'Clip Moment Curator AI (Podcast & Gameplay)',
    klip_ai_desc: 'Artificial intelligence model that reads long Whisper transcripts, selects the top 3–5 viral moments, and generates banner headlines automatically.',
    klip_durasi_title: 'Viral Clip Duration Range',
    klip_durasi_desc: 'Automatic duration boundary for short-form video exports (TikTok, YouTube Shorts, IG Reels).',
    klip_karaoke_title: 'Kinetic Karaoke Subtitle Animation',
    klip_karaoke_desc: 'Word-by-word active glow color highlight precisely synchronized with speech audio.',
    
    // Render
    render_title: 'Render',
    render_subtitle: 'Project directory, GPU hardware acceleration, and MP4 rendering engine settings.',
    render_folder_title: 'Working folder',
    render_folder_desc: 'Your projects are stored here, and your agent operates solely within this directory. Existing projects remain in place.',
    btn_buka: 'Open',
    btn_ubah: 'Change',
    render_place_title: 'Render location',
    render_place_desc: 'Rendering runs 100% locally on this computer without cloud dependency, offline & quota-free.',
    render_place_local_badge: 'This Computer (100% Offline & Free)',
    render_encoding_title: 'Video encoding',
    render_encoding_desc: 'GPU is significantly faster. If GPU is unavailable, rendering automatically falls back to CPU.',
    
    // Alat
    alat_title: 'Tools',
    alat_subtitle: 'All rendering and AI toolchains run directly on this computer.',
    btn_cek_lagi: 'Check again',
    suara_title: 'Voice',
    suara_subtitle: 'Narrator voice source',
    suara_desc: 'Natural voice model selection for synthesized narration voice-overs.',
    
    // Pemakaian
    pemakaian_title: 'Usage',
    pemakaian_subtitle: 'AI token consumption statistics and CalClip Studio license status.',
    pemakaian_paket_title: 'CalClip Plan',
    pemakaian_paket_desc: 'CalClip Studio runs in Researcher / Thesis Edition. All video rendering and clip detection runs 100% locally with no quota limits.',
    pemakaian_badge: 'Local Free & Unlimited',
    pemakaian_hari_ini: 'TODAY',
    pemakaian_7_hari: 'LAST 7 DAYS',
    pemakaian_note: 'No subscription tier: costs depend solely on your chosen AI model',
    
    // Modals
    modal_pasang_title: 'Install CLI Agent',
    modal_pasang_desc: 'This agent is not yet installed on your computer. Please install it using the official command below:',
    btn_pasang_auto: 'Install Automatically',
    btn_buka_terminal: 'Open Login Terminal',
    btn_tutup: 'Close',
    modal_kunci_title: 'Configure API Key',
    modal_kunci_desc: 'Enter your API key to activate the model without local quota limits.',
    btn_simpan_kunci: 'Save Key',
    btn_uji_koneksi: 'Test Connection',

    // Skill
    skill_title: 'Skill',
    skill_subtitle: 'Extra knowledge your agent uses in every chat',
    skill_btn_impor: 'Import',
    skill_btn_baru: 'New skill',
    skill_kamu: 'Your skills',
    skill_empty_title: 'No custom skills yet',
    skill_empty_desc: 'Skills tell your agent how you like things done, such as hook style or caption rules. Write your own, or import a SKILL.md.',
    skill_bawaan: 'Built-in',
    skill_selalu_aktif: 'Always active',
    skill_lihat: 'View',
  }
};

export const LayarPengaturan: React.FC<LayarPengaturanProps> = () => {
  const [activeTab, setActiveTab] = useState<TabPengaturan>('klip');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');

  // 1. Data Pengaturan Studio
  const [config, setConfig] = useState<PengaturanStudioData>(() => {
    const bawaan: PengaturanStudioData = {
      bahasa: 'id',
      tema: 'otomatis',
      agent_default: 'opencode',
      model_default: 'opencode/deepseek-v4.1-flash-free',
      ollama_url: 'http://localhost:11434/v1',
      ollama_model: 'gemma3:4b',
      mode_otomatis: true,
      cek_frame: true,
      bg_service: true,
      auto_start: false,
      folder_kerja: 'C:\\Users\\Asus ROG\\Desktop\\callclip\\data',
      tempat_render: 'komputer_ini',
      encoding_video: 'gpu',
      suara_narator: 'id-ID-ArdiNeural',
      klip_face_tracking: 'yunnet',
      klip_kalman_filter: true,
      klip_kalman_deadzone: 'adaptif',
      klip_framing: 'medium',
      klip_layout: 'split',
      klip_durasi_min: 15,
      klip_durasi_max: 60,
      klip_subtitle_karaoke: true,
      klip_ai: 'lokal',
      motion_gaya: 'piksel',
    };
    try {
      const saved = localStorage.getItem('calclip-studio-config');
      if (saved) {
        return { ...bawaan, ...JSON.parse(saved) };
      }
    } catch {}
    return bawaan;
  });

  // 2. Data Diagnostik Alat Nyata
  const [alatData, setAlatData] = useState<AlatDiagnostikData>({});
  const [isAlatLoading, setIsAlatLoading] = useState(false);

  // 3. Status AI Nyata (Deteksi apakah CLI terpasang dan login)
  const [statusAI, setStatusAI] = useState<StatusAIData | null>(null);

  // 4. Data Pemakaian Token Nyata
  const [pemakaian, setPemakaian] = useState<PemakaianData>({
    agent: 'opencode',
    hari_ini_token: '204.9 rb token',
    hari_ini_biaya: 'US$0.0019',
    tujuh_hari_token: '235.6 rb token',
    tujuh_hari_biaya: 'US$0.02',
    status_kuota: 'Tanpa batas paket: biaya dari model yang kamu pakai',
  });

  // 5. Hardware info
  const [hardwareInfo, setHardwareInfo] = useState<{ encoder: string; label: string; is_gpu: boolean }>({
    encoder: 'h264_nvenc',
    label: 'NVIDIA NVENC (GPU Super Cepat)',
    is_gpu: true,
  });

  // 6. State Modal Pasang Agen
  const [modalPasang, setModalPasang] = useState<{
    open: boolean;
    id: string;
    name: string;
    paket: string;
    perintah: string;
  } | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [installMsg, setInstallMsg] = useState('');

  // 7. State Modal Atur Kunci API
  const [modalKunci, setModalKunci] = useState<{
    open: boolean;
    penyedia: 'gemini' | 'api_sendiri';
    kunci: string;
    url?: string;
  } | null>(null);
  const [isTestingKey, setIsTestingKey] = useState(false);
  const [keyFeedback, setKeyFeedback] = useState<{ text: string; isError?: boolean } | null>(null);

  // 8. State Manajemen Skill (Bawaan clip-in-studio + Kustom Pengguna)
  const [skillsBawaan, setSkillsBawaan] = useState<SkillItem[]>([
    {
      id: 'clip-in-studio',
      name: 'clip-in-studio',
      description: 'Use whenever you are running inside Clip.in Studio (CLIP_IN_STUDIO=1) to make motion videos for an Indonesian creator.',
      enabled: true,
      locked: true,
      body: '# Clip.in Studio\nMemuat SKILL.md...',
      raw: '---\nname: clip-in-studio\n---\n# Clip.in Studio',
    },
  ]);
  const [skillsKustom, setSkillsKustom] = useState<SkillItem[]>([]);
  const [modalLihatSkill, setModalLihatSkill] = useState<SkillItem | null>(null);
  const [modalFormSkill, setModalFormSkill] = useState<{
    open: boolean;
    old_id?: string;
    name: string;
    description: string;
    body: string;
    enabled: boolean;
  } | null>(null);
  const [isSavingSkill, setIsSavingSkill] = useState(false);
  const [skillErrorMsg, setSkillErrorMsg] = useState('');
  const skillFileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [storageInfo, setStorageInfo] = useState<{
    folder: string;
    unggahan: { bytes: number; berkas: number };
    klip: { bytes: number; berkas: number };
    motion: { bytes: number; berkas: number };
    total_bytes: number;
  } | null>(null);
  const [isCleaningUploads, setIsCleaningUploads] = useState(false);

  // Internationalization helper
  const lang = config.bahasa || 'id';
  const t = (k: keyof typeof translations['id']) => translations[lang]?.[k] || translations['id'][k] || k;

  // Muat data dari backend
  const muatPengaturan = useCallback(async () => {
    try {
      const res = await fetch('/api/pengaturan-studio');
      if (res.ok) {
        const d = await res.json();
        const data = d?.pengaturan || d;
        if (data && typeof data === 'object') {
          setConfig((prev) => {
            const next = { ...prev, ...data };
            try {
              localStorage.setItem('calclip-studio-config', JSON.stringify(next));
            } catch {}
            return next;
          });
        }
      }
    } catch {}
  }, []);

  const muatStatusAI = useCallback(async () => {
    try {
      const res = await fetch('/api/status-ai');
      if (res.ok) {
        const d = await res.json();
        setStatusAI(d);
      }
    } catch {}
  }, []);

  const muatAlatDiagnostik = useCallback(async () => {
    setIsAlatLoading(true);
    try {
      const res = await fetch('/api/alat-diagnostik');
      if (res.ok) {
        const d = await res.json();
        setAlatData(d);
      }
      const hwRes = await fetch('/api/info-hardware');
      if (hwRes.ok) {
        const hw = await hwRes.json();
        setHardwareInfo(hw);
      }
    } catch {} finally {
      setIsAlatLoading(false);
    }
  }, []);

  const muatPenyimpanan = useCallback(async () => {
    try {
      const res = await fetch('/api/penyimpanan');
      if (res.ok) {
        setStorageInfo(await res.json());
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (activeTab === 'render') {
      muatPenyimpanan();
    }
  }, [activeTab, muatPenyimpanan]);

  const formatMb = (bytes: number = 0) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  const handleBersihkanUnggahan = async () => {
    setIsCleaningUploads(true);
    try {
      const res = await fetch('/api/bersihkan-unggahan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      if (res.ok) {
        const d = await res.json();
        if (d.penyimpanan) setStorageInfo(d.penyimpanan);
        const freedMb = ((d.dibebaskan_bytes || 0) / (1024 * 1024)).toFixed(1);
        setSaveSuccessMsg(
          lang === 'en'
            ? `Cleaned ${d.dihapus || 0} temp uploads (${freedMb} MB freed)`
            : `Membersihkan ${d.dihapus || 0} unggahan sementara (${freedMb} MB bebas)`
        );
        setTimeout(() => setSaveSuccessMsg(''), 3500);
      }
    } catch {}
    setIsCleaningUploads(false);
  };

  const muatPemakaian = useCallback(async () => {
    try {
      const res = await fetch('/api/pemakaian-agen');
      if (res.ok) {
        const d = await res.json();
        setPemakaian(d);
      }
    } catch {}
  }, []);

  const muatSkills = useCallback(async () => {
    try {
      const res = await fetch('/api/skills');
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.bawaan) && d.bawaan.length > 0) setSkillsBawaan(d.bawaan);
        if (Array.isArray(d.kustom)) setSkillsKustom(d.kustom);
      }
    } catch {}
  }, []);

  useEffect(() => {
    muatPengaturan();
    muatStatusAI();
    muatAlatDiagnostik();
    muatPemakaian();
    muatSkills();
  }, [muatPengaturan, muatStatusAI, muatAlatDiagnostik, muatPemakaian, muatSkills]);

  // Handler Simpan Skill Baru / Edit
  const handleSimpanSkill = async () => {
    if (!modalFormSkill) return;
    setSkillErrorMsg('');
    if (!modalFormSkill.name.trim()) {
      setSkillErrorMsg('Nama skill wajib diisi (contoh: gaya-hook-viral).');
      return;
    }
    if (!modalFormSkill.body.trim()) {
      setSkillErrorMsg('Isi instruksi skill wajib diisi.');
      return;
    }
    setIsSavingSkill(true);
    try {
      const res = await fetch('/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          old_id: modalFormSkill.old_id || '',
          name: modalFormSkill.name,
          description: modalFormSkill.description,
          body: modalFormSkill.body,
          enabled: modalFormSkill.enabled,
        }),
      });
      const d = await res.json();
      if (!res.ok || d.galat) {
        setSkillErrorMsg(d.galat || 'Gagal menyimpan skill.');
      } else {
        if (Array.isArray(d.bawaan)) setSkillsBawaan(d.bawaan);
        if (Array.isArray(d.kustom)) setSkillsKustom(d.kustom);
        setModalFormSkill(null);
        setSaveSuccessMsg(lang === 'en' ? 'Skill saved & active!' : 'Skill berhasil disimpan & diaktifkan!');
        setTimeout(() => setSaveSuccessMsg(''), 2500);
      }
    } catch {
      setSkillErrorMsg('Gagal terhubung ke server CalClip.');
    } finally {
      setIsSavingSkill(false);
    }
  };

  // Handler Impor Berkas SKILL.md
  const handleImportSkillFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const baseName = file.name.replace(/\.(md|markdown|txt)$/i, '').toLowerCase();
      const fallbackSlug = baseName === 'skill' ? `skill-${Date.now().toString().slice(-4)}` : baseName;
      const res = await fetch('/api/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: fallbackSlug,
          raw: text,
          body: text,
          enabled: true,
        }),
      });
      const d = await res.json();
      if (res.ok && !d.galat) {
        if (Array.isArray(d.bawaan)) setSkillsBawaan(d.bawaan);
        if (Array.isArray(d.kustom)) setSkillsKustom(d.kustom);
        setSaveSuccessMsg(lang === 'en' ? 'SKILL.md imported!' : 'SKILL.md berhasil diimpor!');
        setTimeout(() => setSaveSuccessMsg(''), 2500);
      }
    } catch {}
  };

  const handleToggleSkill = async (id: string, enabled: boolean) => {
    try {
      const res = await fetch('/api/skills/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, enabled }),
      });
      const d = await res.json();
      if (res.ok && Array.isArray(d.kustom)) {
        setSkillsKustom(d.kustom);
      }
    } catch {}
  };

  const handleHapusSkill = async (id: string) => {
    try {
      const res = await fetch('/api/skills/hapus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      const d = await res.json();
      if (res.ok && Array.isArray(d.kustom)) {
        setSkillsKustom(d.kustom);
        setSaveSuccessMsg(lang === 'en' ? 'Skill deleted' : 'Skill dihapus');
        setTimeout(() => setSaveSuccessMsg(''), 2000);
      }
    } catch {}
  };

  // Simpan perubahan ke backend
  const updateConfig = async (patch: Partial<PengaturanStudioData>) => {
    const updated = { ...config, ...patch };
    setConfig(updated);
    try {
      localStorage.setItem('calclip-studio-config', JSON.stringify(updated));
    } catch {}
    setIsSaving(true);
    try {
      const res = await fetch('/api/pengaturan-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const resData = await res.json();
        const saved = resData?.pengaturan || resData;
        if (saved && typeof saved === 'object') {
          setConfig((prev) => {
            const next = { ...prev, ...saved };
            try {
              localStorage.setItem('calclip-studio-config', JSON.stringify(next));
            } catch {}
            return next;
          });
        }
        setSaveSuccessMsg(lang === 'en' ? 'Settings saved!' : 'Pengaturan tersimpan!');
        setTimeout(() => setSaveSuccessMsg(''), 2500);
        window.dispatchEvent(new CustomEvent('pengaturan-berubah'));
      }
    } catch {} finally {
      setIsSaving(false);
    }
  };

  // Handler buka folder Windows Explorer
  const handleBukaFolder = async () => {
    try {
      await fetch('/api/buka-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jenis: 'klip', nama: '' }),
      });
    } catch {}
  };

  // Handler kirim notifikasi percobaan
  const handleKirimNotifikasi = async () => {
    try {
      await fetch('/api/uji-notifikasi', { method: 'POST' });
      setSaveSuccessMsg(lang === 'en' ? 'Desktop test notification sent!' : 'Notifikasi desktop percobaan berhasil dikirim!');
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    } catch {}
  };

  // Ganti tema
  const handleGantiTema = (themeName: 'otomatis' | 'gelap' | 'terang') => {
    updateConfig({ tema: themeName });
    localStorage.setItem('calclip-theme', themeName);
    window.dispatchEvent(new CustomEvent('ganti-tema', { detail: themeName }));
    if (themeName === 'gelap') {
      document.documentElement.classList.add('dark');
    } else if (themeName === 'terang') {
      document.documentElement.classList.remove('dark');
    } else {
      if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    }
  };

  // Handler Pasang CLI
  const handlePasangCLI = async (id: string) => {
    setIsInstalling(true);
    setInstallMsg(lang === 'en' ? `Installing ${id} via npm...` : `Memasang ${id} via npm...`);
    try {
      const res = await fetch('/api/pasang-cli', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama: id }),
      });
      if (res.ok) {
        setInstallMsg(lang === 'en' ? 'Installation initiated! Check terminal progress.' : 'Pemasangan dimulai! Periksa jendela progres.');
        setTimeout(() => {
          muatStatusAI();
          muatAlatDiagnostik();
          setIsInstalling(false);
          setModalPasang(null);
        }, 2000);
      } else {
        setInstallMsg(lang === 'en' ? 'Failed to launch installation.' : 'Gagal memulai pemasangan.');
        setIsInstalling(false);
      }
    } catch {
      setInstallMsg(lang === 'en' ? 'Network error during installation.' : 'Kesalahan jaringan saat memasang.');
      setIsInstalling(false);
    }
  };

  // Handler Login CLI
  const handleLoginCLI = async (id: string) => {
    try {
      await fetch('/api/login-cli', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nama: id }),
      });
      setSaveSuccessMsg(lang === 'en' ? 'Login terminal opened!' : 'Terminal login dibuka di desktop!');
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    } catch {}
  };

  // Handler Simpan API Key
  const handleSimpanKey = async () => {
    if (!modalKunci) return;
    setIsTestingKey(true);
    setKeyFeedback({ text: lang === 'en' ? 'Testing connection...' : 'Menguji koneksi...' });
    try {
      const payload: Record<string, string> = {};
      if (modalKunci.penyedia === 'gemini') {
        payload['GEMINI_API_KEY'] = modalKunci.kunci;
      } else {
        payload['DEEPSEEK_API_KEY'] = modalKunci.kunci;
        if (modalKunci.url) payload['NINEROUTER_BASE_URL'] = modalKunci.url;
      }
      const res = await fetch('/api/pengaturan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        // Uji AI
        const testRes = await fetch('/api/uji-ai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ penyedia: modalKunci.penyedia === 'gemini' ? 'gemini' : 'lokal' }),
        });
        const testData = await testRes.json();
        if (testData.ok) {
          setKeyFeedback({ text: lang === 'en' ? 'Connection successful & key saved!' : 'Koneksi berhasil & kunci tersimpan!' });
          setTimeout(() => {
            setModalKunci(null);
            muatStatusAI();
          }, 1200);
        } else {
          setKeyFeedback({ text: testData.pesan || (lang === 'en' ? 'Key saved, but test call failed.' : 'Kunci tersimpan, namun uji panggilan gagal.'), isError: true });
        }
      }
    } catch {
      setKeyFeedback({ text: lang === 'en' ? 'Failed to save key.' : 'Gagal menyimpan kunci.', isError: true });
    } finally {
      setIsTestingKey(false);
    }
  };

  // Daftar Tab Vertikal
  const tabs: { id: TabPengaturan; label: string; desc: string; icon: any }[] = [
    { id: 'klip', label: t('tab_klip'), desc: t('tab_klip_desc'), icon: Scissors },
    { id: 'motion', label: t('tab_motion'), desc: t('tab_motion_desc'), icon: PlaySquare },
    { id: 'skill', label: t('tab_skill'), desc: t('tab_skill_desc'), icon: BookOpen },
    { id: 'render', label: t('tab_render'), desc: t('tab_render_desc'), icon: Film },
    { id: 'alat', label: t('tab_alat'), desc: t('tab_alat_desc'), icon: Wrench },
    { id: 'pemakaian', label: t('tab_pemakaian'), desc: t('tab_pemakaian_desc'), icon: BarChart3 },
    { id: 'umum', label: t('tab_umum'), desc: t('tab_umum_desc'), icon: Settings },
  ];

  // Hitung status agen nyata dari statusAI
  const isClaudeInstalled = Boolean(statusAI?.cli?.claude?.terpasang);
  const isCodexInstalled = Boolean(statusAI?.cli?.codex?.terpasang);
  const isOpenCodeInstalled = Boolean(alatData?.opencode?.terpasang || statusAI?.cli?.opencode?.terpasang);
  const isGeminiKeyReady = Boolean(statusAI?.gemini?.kunci);

  return (
    <div className="w-full h-full flex flex-col bg-zinc-50 dark:bg-[#0f0f10] text-zinc-800 dark:text-zinc-200 select-none overflow-hidden">
      {/* ── HEADER ──────────────────────────────────────────────────────── */}
      <div className="px-6 py-4 border-b border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111113] flex items-center justify-between shrink-0">
        <div>
          <h1 className="font-display text-2xl sm:text-[1.75rem] font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2 leading-tight">
            <span>{t('title')}</span>
            {isSaving && <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />}
            {saveSuccessMsg && (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 px-2.5 py-0.5 rounded-lg flex items-center gap-1 font-sans">
                <Check className="w-3 h-3" /> {saveSuccessMsg}
              </span>
            )}
          </h1>
          <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">{t('subtitle')}</p>
        </div>

        <span className="studio-kbd shrink-0">
          {t('badge_edition')}
        </span>
      </div>

      {/* ── KONTEN DUA KOLOM (Tab Vertikal Kiri + Form Kanan) ─────────── */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Kolom Kiri: Tab Vertikal */}
        <div className="w-60 lg:w-64 shrink-0 border-r border-zinc-200 dark:border-white/[0.08] bg-white dark:bg-[#111113] p-4 space-y-1 overflow-y-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-full text-left px-3 py-2.5 rounded-lg text-xs transition-colors flex items-center gap-3 cursor-pointer ${
                  isActive
                    ? 'studio-seg-active font-medium'
                    : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/[0.04] hover:text-zinc-900 dark:hover:text-zinc-100 border border-transparent font-normal'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-zinc-900 dark:text-zinc-100' : 'text-zinc-500 dark:text-zinc-400'}`} />
                <div className="truncate">
                  <div>{tab.label}</div>
                  <div className="text-[11px] font-normal text-zinc-500 dark:text-zinc-400 mt-0.5 truncate">{tab.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Kolom Kanan: Detail Tab (Kompak & Rata Tengah, tidak lebar berlebihan) */}
        <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:px-8">
          <div className="w-full max-w-[720px] mx-auto space-y-5">
          {/* ══════════════════════════════════════════════════
              TAB SKILL: SKILL BAWAAN (calclip-studio) & SKILL KAMU
              ══════════════════════════════════════════════════ */}
          {activeTab === 'skill' && (
            <div className="space-y-6">
              {/* Header Bar sesuai referensi gambar */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                    {t('skill_title')}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {t('skill_subtitle')}
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <input
                    ref={skillFileInputRef}
                    type="file"
                    accept=".md,.markdown,.txt"
                    onChange={handleImportSkillFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => skillFileInputRef.current?.click()}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#191c24] dark:hover:bg-[#232733] border border-slate-300 dark:border-slate-700/80 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <FileUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>{t('skill_btn_impor')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSkillErrorMsg('');
                      setModalFormSkill({
                        open: true,
                        name: '',
                        description: '',
                        body: '',
                        enabled: true,
                      });
                    }}
                    className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>{t('skill_btn_baru')}</span>
                  </button>
                </div>
              </div>

              {/* Bagian 1: Skill kamu */}
              <div className="space-y-2.5">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('skill_kamu')}
                </div>

                {skillsKustom.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/60 dark:bg-[#0b0d13]/80 px-6 py-12 flex flex-col items-center justify-center text-center">
                    {/* Logo Resmi Clip.in menggantikan maskot Tayang */}
                    <div className="mb-3.5 flex items-center justify-center">
                      <img
                        src="/logo.png"
                        alt="Clip.in"
                        className="dark-logo w-12 h-12 object-contain"
                      />
                      <img
                        src="/logo-light.png"
                        alt="Clip.in"
                        className="light-logo w-12 h-12 object-contain drop-shadow-sm"
                      />
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                      {t('skill_empty_title')}
                    </h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 max-w-md leading-relaxed">
                      {t('skill_empty_desc')}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {skillsKustom.map((sk) => (
                      <div
                        key={sk.id}
                        className="p-4 rounded-2xl bg-white dark:bg-[#0d1017] border border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2.5">
                            <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                              {sk.name}
                            </span>
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-full font-medium border ${
                                sk.enabled
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                  : 'bg-slate-200/60 dark:bg-slate-800 text-slate-500 border-slate-300 dark:border-slate-700'
                              }`}
                            >
                              {sk.enabled ? 'Aktif' : 'Nonaktif'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
                            {sk.description}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {/* Switch Aktif/Nonaktif */}
                          <button
                            type="button"
                            role="switch"
                            aria-checked={sk.enabled}
                            onClick={() => handleToggleSkill(sk.id, !sk.enabled)}
                            className={`w-9 h-5 rounded-full transition-colors p-0.5 cursor-pointer ${
                              sk.enabled ? 'bg-cyan-500' : 'bg-slate-300 dark:bg-slate-700'
                            }`}
                            title={sk.enabled ? 'Nonaktifkan skill' : 'Aktifkan skill'}
                          >
                            <div
                              className={`w-4 h-4 rounded-full bg-white shadow-xs transition-transform ${
                                sk.enabled ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>

                          <button
                            type="button"
                            onClick={() => setModalLihatSkill(sk)}
                            className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            {t('skill_lihat')}
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSkillErrorMsg('');
                              setModalFormSkill({
                                open: true,
                                old_id: sk.id,
                                name: sk.name,
                                description: sk.description,
                                body: sk.body,
                                enabled: sk.enabled,
                              });
                            }}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            title="Edit skill"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleHapusSkill(sk.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-500 dark:text-slate-400 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                            title="Hapus skill"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Bagian 2: Bawaan (calclip-studio — Selalu aktif) */}
              <div className="space-y-2.5">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {t('skill_bawaan')}
                </div>

                <div className="space-y-2">
                  {skillsBawaan.map((sb) => (
                    <div
                      key={sb.id}
                      className="px-4 py-3.5 rounded-2xl bg-white dark:bg-[#0d1017] border border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="font-mono text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                          {sb.name}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#191d27] border border-slate-200 dark:border-slate-700/70 text-[11px] font-medium text-slate-600 dark:text-slate-400 shrink-0">
                          <Lock className="w-2.5 h-2.5" />
                          <span>{t('skill_selalu_aktif')}</span>
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setModalLihatSkill(sb)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                      >
                        {t('skill_lihat')}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              TAB 1: UMUM
              ══════════════════════════════════════════════════ */}
          {activeTab === 'umum' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">{t('umum_title')}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('umum_subtitle')}</p>
              </div>

              {/* Grup 1: Bahasa & Tema Visual */}
              <div className="p-4 rounded-xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 space-y-3.5">
                {/* Baris Bahasa */}
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('bahasa')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 max-w-md leading-relaxed">{t('bahasa_desc')}</p>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 shrink-0 ml-3">
                    <button
                      onClick={() => updateConfig({ bahasa: 'en' })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        config.bahasa === 'en'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      English
                    </button>
                    <button
                      onClick={() => updateConfig({ bahasa: 'id' })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        config.bahasa === 'id'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Bahasa Indonesia
                    </button>
                  </div>
                </div>

                {/* Baris Tema Visual */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('tema')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 max-w-md leading-relaxed">{t('tema_desc')}</p>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 shrink-0 ml-3">
                    {[
                      { id: 'otomatis', label: t('tema_otomatis'), icon: Monitor },
                      { id: 'gelap', label: t('tema_gelap'), icon: Moon },
                      { id: 'terang', label: t('tema_terang'), icon: Sun },
                    ].map((tm) => {
                      const TIcon = tm.icon;
                      return (
                        <button
                          key={tm.id}
                          onClick={() => handleGantiTema(tm.id as any)}
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer ${
                            config.tema === tm.id
                              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <TIcon className="w-3 h-3" />
                          <span>{tm.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Grup 2: Pembaruan & Startup */}
              <div className="p-4 rounded-xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 space-y-3.5">
                {/* Baris Pembaruan */}
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('pembaruan')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('pembaruan_desc')}</p>
                    <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-mono mt-0.5 inline-block">{t('pembaruan_uptodate')}</span>
                  </div>
                  <button
                    onClick={async () => {
                      setSaveSuccessMsg(lang === 'en' ? 'Checking for updates...' : 'Memeriksa pembaruan...');
                      await fetch('/api/cek-pembaruan');
                      setTimeout(() => setSaveSuccessMsg(lang === 'en' ? 'Up to date!' : 'CalClip sudah versi paling mutakhir!'), 800);
                      setTimeout(() => setSaveSuccessMsg(''), 3000);
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all cursor-pointer shrink-0 ml-3"
                  >
                    {t('btn_cek_pembaruan')}
                  </button>
                </div>

                {/* Baris Buka saat Login */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('startup')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('startup_desc')}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                    <input
                      type="checkbox"
                      checked={config.auto_start}
                      onChange={(e) => updateConfig({ auto_start: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-800 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              TAB 2: MOTION VIDEO & AGEN AI (Autonomous Director)
              ══════════════════════════════════════════════════ */}
          {activeTab === 'motion' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">{t('motion_title')}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('motion_subtitle')}</p>
              </div>

              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white mb-1">
                  {t('motion_agent_title')}
                </h4>
                <p className="text-[11px] text-slate-600 dark:text-slate-400">{t('motion_agent_desc')}</p>
              </div>

              {/* Daftar Pilihan Agen Default (Grid 2 Kolom Kompak agar tidak jadi banner panjang) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    id: 'lokal',
                    name: 'AI Lokal (Heuristik Skripsi)',
                    status: lang === 'en' ? '100% Offline • No Key' : '100% Offline • Tanpa Kunci',
                    desc: lang === 'en'
                      ? 'Visual scene heatmap, audio decibel hook spikes, and highlight detection without external LLMs. Quota-free.'
                      : 'Analisis visual scene heatmap, desibel audio hook, dan deteksi highlight tanpa model LLM eksternal. Gratis selamanya.',
                    terpasang: true,
                    actionLabel: lang === 'en' ? 'Activate' : 'Aktifkan',
                    actionType: 'select',
                  },
                  {
                    id: 'ollama',
                    name: 'AI Lokal (Ollama LLM)',
                    status: lang === 'en' ? 'Local Model on Machine' : 'Model Lokal di Komputer',
                    desc: lang === 'en'
                      ? 'Runs local open-source models (Gemma, Llama, Qwen, DeepSeek) via local Ollama server. 100% private.'
                      : 'Menjalankan model open-source (Gemma, Llama, Qwen, DeepSeek) via server Ollama lokal. Privasi 100% aman.',
                    terpasang: true,
                    actionLabel: lang === 'en' ? 'Configure Model' : 'Atur Model',
                    actionType: 'select',
                  },
                  {
                    id: 'opencode',
                    name: 'opencode CLI (ACP)',
                    status: isOpenCodeInstalled
                      ? (lang === 'en' ? 'Connected • 1.19.5' : 'Terhubung • 1.19.5')
                      : (lang === 'en' ? 'Not installed' : 'Belum terpasang'),
                    desc: lang === 'en'
                      ? 'Autonomous multi-step agent via ACP protocol on this machine for script generation & kinetic Remotion.'
                      : 'Agen otonom multi-langkah di laptop ini via ACP protocol (DeepSeek-V3, Gemini Flash, Claude Sonnet).',
                    terpasang: isOpenCodeInstalled,
                    actionLabel: isOpenCodeInstalled ? (lang === 'en' ? 'Reconnect' : 'Hubungkan ulang') : (lang === 'en' ? 'Install' : 'Cara memasang'),
                    actionType: isOpenCodeInstalled ? 'select' : 'install',
                    pkg: 'opencode-ai',
                    cmd: 'npm install -g opencode-ai',
                  },
                  {
                    id: 'claude',
                    name: 'Claude Code',
                    status: isClaudeInstalled
                      ? `Terhubung • ${statusAI?.cli?.claude?.email || 'rexxustokyo@gmail.com'}`
                      : (lang === 'en' ? 'Not installed' : 'Belum terpasang'),
                    desc: lang === 'en'
                      ? 'Official Anthropic CLI agent for deep TypeScript and Remotion scripting.'
                      : 'Agen Anthropic CLI resmi untuk proyek TypeScript dan Remotion mendalam.',
                    terpasang: isClaudeInstalled,
                    actionLabel: isClaudeInstalled ? (lang === 'en' ? 'Switch Account' : 'Ganti Akun') : (lang === 'en' ? 'Install' : 'Cara memasang'),
                    actionType: isClaudeInstalled ? 'login' : 'install',
                    pkg: '@anthropic-ai/claude-code',
                    cmd: 'npm install -g @anthropic-ai/claude-code',
                  },
                  {
                    id: 'gemini',
                    name: 'Gemini CLI / API Studio',
                    status: isGeminiKeyReady
                      ? (lang === 'en' ? 'Ready via API Key' : 'Tersedia lewat API Key')
                      : (lang === 'en' ? 'Key not configured' : 'Kunci belum diatur'),
                    desc: lang === 'en'
                      ? 'Google Gemini 2.5 Flash / Pro model direct execution without local subscription limits.'
                      : 'Model Google Gemini 2.5 Flash / Pro langsung tanpa kuota token langganan.',
                    terpasang: isGeminiKeyReady,
                    actionLabel: lang === 'en' ? 'Set Key' : 'Atur Kunci',
                    actionType: 'key_gemini',
                  },
                  {
                    id: 'codex',
                    name: 'Codex / OpenAI',
                    status: isCodexInstalled
                      ? (lang === 'en' ? 'Connected' : 'Terhubung')
                      : (lang === 'en' ? 'Not installed' : 'Belum terpasang'),
                    desc: lang === 'en'
                      ? 'Execute instruction workflows via OpenAI Codex CLI.'
                      : 'Eksekusi instruksi via OpenAI Codex CLI.',
                    terpasang: isCodexInstalled,
                    actionLabel: isCodexInstalled ? (lang === 'en' ? 'Login' : 'Masuk') : (lang === 'en' ? 'Install' : 'Cara memasang'),
                    actionType: isCodexInstalled ? 'login' : 'install',
                    pkg: '@openai/codex',
                    cmd: 'npm install -g @openai/codex',
                  },
                  {
                    id: 'api_sendiri',
                    name: 'API Sendiri (BYOK)',
                    status: lang === 'en' ? 'Custom Key' : 'Kunci Mandiri',
                    desc: lang === 'en'
                      ? 'Bring your own DeepSeek, 9router, or OpenRouter key. No CLI setup required.'
                      : 'Punya key DeepSeek, 9router atau OpenRouter? Nggak perlu install CLI apa-apa.',
                    terpasang: true,
                    actionLabel: lang === 'en' ? 'Configure' : 'Atur',
                    actionType: 'key_custom',
                  },
                ].map((ag) => {
                  const isSelected = config.agent_default === ag.id;
                  const canSelect = ag.terpasang;

                  const handleCardClick = () => {
                    if (!canSelect) {
                      // Buka modal cara pasang jika belum terpasang
                      if (ag.actionType === 'install') {
                        setModalPasang({
                          open: true,
                          id: ag.id,
                          name: ag.name,
                          paket: ag.pkg || ag.id,
                          perintah: ag.cmd || `npm install -g ${ag.pkg || ag.id}`,
                        });
                      } else if (ag.actionType === 'key_gemini') {
                        setModalKunci({ open: true, penyedia: 'gemini', kunci: '' });
                      }
                      return;
                    }
                    updateConfig({ agent_default: ag.id });
                  };

                  const handleActionClick = (e: React.MouseEvent) => {
                    e.stopPropagation();
                    if (ag.actionType === 'install') {
                      setModalPasang({
                        open: true,
                        id: ag.id,
                        name: ag.name,
                        paket: ag.pkg || ag.id,
                        perintah: ag.cmd || `npm install -g ${ag.pkg || ag.id}`,
                      });
                    } else if (ag.actionType === 'login') {
                      handleLoginCLI(ag.id);
                    } else if (ag.actionType === 'key_gemini') {
                      setModalKunci({ open: true, penyedia: 'gemini', kunci: '' });
                    } else if (ag.actionType === 'key_custom') {
                      setModalKunci({ open: true, penyedia: 'api_sendiri', kunci: '' });
                    } else {
                      updateConfig({ agent_default: ag.id });
                    }
                  };

                  return (
                    <div
                      key={ag.id}
                      onClick={handleCardClick}
                      className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                        isSelected && (ag.id === 'opencode' || ag.id === 'ollama') ? 'sm:col-span-2' : ''
                      } ${
                        !canSelect ? 'opacity-70 border-dashed cursor-not-allowed bg-slate-50/50 dark:bg-[#0a0d14]/50' : 'cursor-pointer'
                      } ${
                        isSelected && canSelect
                          ? 'bg-cyan-500/10 dark:bg-cyan-950/20 border-cyan-500/40 ring-1 ring-cyan-500/30'
                          : 'bg-white dark:bg-[#0f172a] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-1.5">
                          <div className="flex items-center gap-2 truncate">
                            <input
                              type="radio"
                              name="agent_default"
                              checked={isSelected}
                              disabled={!canSelect}
                              onChange={() => {
                                if (canSelect) updateConfig({ agent_default: ag.id });
                              }}
                              className="w-3.5 h-3.5 text-cyan-500 accent-cyan-400 cursor-pointer disabled:cursor-not-allowed shrink-0"
                            />
                            <h4 className="text-xs font-bold text-slate-900 dark:text-white font-mono truncate">{ag.name}</h4>
                          </div>
                          <span
                            className={`text-[9px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                              ag.terpasang
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700'
                            }`}
                          >
                            {ag.status}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">{ag.desc}</p>
                      </div>

                      <div className="flex items-center justify-end pt-2 border-t border-slate-100 dark:border-slate-800/60 mt-2">
                        <button
                          onClick={handleActionClick}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10 transition-colors cursor-pointer"
                        >
                          {ag.actionLabel}
                        </button>
                      </div>

                      {/* Subpanel khusus jika Ollama dipilih */}
                      {isSelected && ag.id === 'ollama' && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2 pt-3 border-t border-slate-200 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3"
                        >
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                              URL Server Ollama
                            </label>
                            <input
                              type="text"
                              value={config.ollama_url || 'http://localhost:11434/v1'}
                              onChange={(e) => updateConfig({ ollama_url: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-xs text-slate-800 dark:text-slate-200"
                              placeholder="http://localhost:11434/v1"
                            />
                          </div>
                          <div>
                            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                              Model LLM Lokal
                            </label>
                            <select
                              value={config.ollama_model || 'gemma3:4b'}
                              onChange={(e) => updateConfig({ ollama_model: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <option value="gemma3:4b">gemma3:4b (Cepat & Ringan)</option>
                              <option value="llama3.2:3b">llama3.2:3b (Presisi Meta)</option>
                              <option value="qwen2.5:7b">qwen2.5:7b (Bahasa Indonesia Kuat)</option>
                              <option value="deepseek-r1:8b">deepseek-r1:8b (Penalaran Mendalam)</option>
                              <option value="mistral:7b">mistral:7b (Standar Instruksi)</option>
                            </select>
                          </div>
                        </div>
                      )}

                      {/* Subpanel khusus jika OpenCode dipilih */}
                      {isSelected && ag.id === 'opencode' && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-4"
                        >
                          <div className="flex-1">
                            <label className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block mb-1">
                              Model Pilihan OpenCode ACP
                            </label>
                            <select
                              value={config.model_default || 'opencode/deepseek-v4.1-flash-free'}
                              onChange={(e) => updateConfig({ model_default: e.target.value })}
                              className="w-full px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono text-xs text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <option value="opencode/deepseek-v4.1-flash-free">opencode/deepseek-v4.1-flash-free (Gratis & Kuat)</option>
                              <option value="opencode/beam-free">opencode/beam-free (Gratis & Cepat)</option>
                              <option value="opencode/nemotron-3.5-lightning-free">opencode/nemotron-3.5-lightning-free (Gratis)</option>
                              <option value="opencode/mimo-v2.6-flash-free">opencode/mimo-v2.6-flash-free (Gratis)</option>
                              <option value="google/gemini-2.5-flash-lite">google/gemini-2.5-flash-lite (Ultra Cepat ~2s)</option>
                              <option value="google/gemini-2.5-flash">google/gemini-2.5-flash (Presisi & Faktual)</option>
                              <option value="opencode/qwen3.5-plus">opencode/qwen3.5-plus (Berbayar / Butuh Akun)</option>
                            </select>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Pilihan Suara Narator Voice-Over (Edge-TTS) */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 space-y-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{t('motion_suara_title')}</span>
                    <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 font-semibold">
                      Edge-TTS 7.3.1
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('motion_suara_desc')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    { id: 'id-ID-ArdiNeural', label: 'id-ID-ArdiNeural (Pria Alami)', desc: 'Hangat, jernih & stabil untuk explainer' },
                    { id: 'id-ID-GadisNeural', label: 'id-ID-GadisNeural (Wanita Ceria)', desc: 'Ramah, energik & ekspresif' },
                    { id: 'en-US-GuyNeural', label: 'en-US-GuyNeural (English Male)', desc: 'Professional clear English narrator' },
                    { id: 'en-US-JennyNeural', label: 'en-US-JennyNeural (English Female)', desc: 'Natural fluent English voice' },
                  ].map((s) => (
                    <div
                      key={s.id}
                      onClick={() => updateConfig({ suara_narator: s.id })}
                      className={`p-3 rounded-xl border cursor-pointer transition-all ${
                        config.suara_narator === s.id
                          ? 'bg-cyan-500/10 dark:bg-cyan-950/20 border-cyan-500/40 text-cyan-900 dark:text-cyan-200'
                          : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold">{s.label}</div>
                      <div className="text-[10px] opacity-75 mt-0.5">{s.desc}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Gaya Visual Default */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 space-y-3">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>{t('motion_gaya_title')}</span>
                    <span className="text-[9px] font-mono px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-600 dark:text-purple-400 font-semibold">
                      Live Canvas 9:16
                    </span>
                  </h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('motion_gaya_desc')}</p>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'piksel', label: 'Piksel', desc: 'Gaya visual retro & playful' },
                    { id: 'minimalis', label: 'Minimalis', desc: 'Gaya bersih, modern & elegan' },
                    { id: 'neon', label: 'Neon Kinetik', desc: 'Kontras tinggi, aksen tajam' },
                    { id: 'edukasi', label: 'Edukasi Sains', desc: 'Infografis & penjelasan data' },
                  ].map((g) => (
                    <div
                      key={g.id}
                      onClick={() => updateConfig({ motion_gaya: g.id as any })}
                      className={`p-2.5 rounded-xl border text-center cursor-pointer transition-all ${
                        (config.motion_gaya || 'piksel') === g.id
                          ? 'bg-purple-500/10 dark:bg-purple-950/20 border-purple-500/40 text-purple-900 dark:text-purple-200'
                          : 'bg-slate-50 dark:bg-slate-900/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold">{g.label}</div>
                      <div className="text-[10px] opacity-75 mt-0.5">{g.desc}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Opsi Toggles Tambahan Agen */}
              <div className="space-y-3 pt-2">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('motion_check_frame')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('motion_check_frame_desc')}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.cek_frame}
                      onChange={(e) => updateConfig({ cek_frame: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-800 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                  </label>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('motion_auto_mode')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('motion_auto_mode_desc')}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.mode_otomatis}
                      onChange={(e) => updateConfig({ mode_otomatis: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-800 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                  </label>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('motion_bg_service')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('motion_bg_service_desc')}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={config.bg_service}
                      onChange={(e) => updateConfig({ bg_service: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-800 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                  </label>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    onClick={handleKirimNotifikasi}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all cursor-pointer active:scale-98"
                  >
                    {t('btn_test_notification')}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              TAB 3: KLIP VIDEO (Selaras Usulan Judul Skripsi)
              ══════════════════════════════════════════════════ */}
          {activeTab === 'klip' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 mb-1">{t('klip_title')}</h2>
                <p className="text-xs text-zinc-600 dark:text-zinc-400">{t('klip_subtitle')}</p>
              </div>

              {/* Algoritma Face Tracking */}
              <div className="studio-card p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('klip_model_title')}</h3>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">{t('klip_model_desc')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {[
                    {
                      id: 'yunnet',
                      label: 'YuNet (FaceDetectorYN)',
                      badge: lang === 'en' ? 'Recommended' : 'Rekomendasi',
                      desc: lang === 'en'
                        ? 'Ultra-fast ONNX deep learning in OpenCV (<10ms). High precision 5-point facial landmarks.'
                        : 'Deep learning ONNX ultra-cepat di OpenCV (<10ms). Landmark 5-titik wajah presisi tinggi.',
                    },
                    {
                      id: 'opencv_dnn',
                      label: 'OpenCV Haar / DNN',
                      badge: lang === 'en' ? 'Baseline' : 'Pembanding',
                      desc: lang === 'en'
                        ? 'Classic bounding box detector based on Haar features & Caffe model for baseline comparison.'
                        : 'Model bounding box klasik berbasis Haar feature & Caffe model sebagai opsi pembanding.',
                    },
                    {
                      id: 'dual_cam',
                      label: 'Dual-Cam Speaker',
                      badge: lang === 'en' ? '2-Speaker Podcast' : 'Podcast 2 Orang',
                      desc: lang === 'en'
                        ? 'Alternating active speaker tracking & dynamic top-bottom split-screen framing.'
                        : 'Deteksi pembicara bergantian & framing split-screen atas-bawah secara dinamis.',
                    },
                  ].map((fm) => (
                    <div
                      key={fm.id}
                      onClick={() => updateConfig({ klip_face_tracking: fm.id as any })}
                      className={`p-3 rounded-lg border text-left cursor-pointer transition-colors flex flex-col justify-between ${
                        config.klip_face_tracking === fm.id
                          ? 'studio-seg-active'
                          : 'bg-zinc-50 dark:bg-[#0f0f10] border-zinc-200 dark:border-white/[0.07] text-zinc-600 dark:text-zinc-400 hover:border-zinc-300 dark:hover:border-white/[0.16]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1">
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">{fm.label}</span>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 border border-zinc-300/60 dark:border-white/[0.08]">
                          {fm.badge}
                        </span>
                        <div className="text-[11px] mt-2 text-zinc-600 dark:text-zinc-400 leading-relaxed">{fm.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Penstabil Kamera & Framing (Grouped Card Kompak) */}
              <div className="studio-card p-4 space-y-4">
                {/* Baris 1: Kalman Filter */}
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                      <span>{t('klip_kalman_title')}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                        {t('klip_kalman_badge')}
                      </span>
                    </h3>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">{t('klip_kalman_desc')}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                    <input
                      type="checkbox"
                      checked={config.klip_kalman_filter}
                      onChange={(e) => updateConfig({ klip_kalman_filter: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-zinc-300 peer-focus:outline-hidden rounded-full peer dark:bg-zinc-800 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:bg-cyan-500"></div>
                  </label>
                </div>

                {/* Baris 2: Deadzone Hysteresis */}
                <div className="pt-3 border-t border-zinc-200 dark:border-white/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('klip_deadzone_title')}</h4>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">{t('klip_deadzone_desc')}</p>
                  </div>
                  <div className="flex items-center gap-1 bg-zinc-100 dark:bg-[#0f0f10] p-1 rounded-lg border border-zinc-200 dark:border-white/[0.06] shrink-0">
                    {[
                      { id: 'adaptif', label: t('klip_deadzone_adaptif') },
                      { id: 'agresif', label: t('klip_deadzone_agresif') },
                      { id: 'responsif', label: t('klip_deadzone_responsif') },
                    ].map((dz) => (
                      <button
                        key={dz.id}
                        onClick={() => updateConfig({ klip_kalman_deadzone: dz.id as any })}
                        className={`px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                          config.klip_kalman_deadzone === dz.id
                            ? 'studio-seg-active font-medium'
                            : 'border border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        {dz.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Baris 3: Framing Safe Area */}
                <div className="pt-3 border-t border-zinc-200 dark:border-white/[0.06] flex items-center justify-between gap-3">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('klip_framing_title')}</h4>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">{t('klip_framing_desc')}</p>
                  </div>
                  <div className="flex items-center gap-1 bg-zinc-100 dark:bg-[#0f0f10] p-1 rounded-lg border border-zinc-200 dark:border-white/[0.06] shrink-0">
                    {[
                      { id: 'close_up', label: t('klip_framing_close') },
                      { id: 'medium', label: t('klip_framing_medium') },
                      { id: 'wide', label: t('klip_framing_wide') },
                    ].map((fr) => (
                      <button
                        key={fr.id}
                        onClick={() => updateConfig({ klip_framing: fr.id as any })}
                        className={`px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                          config.klip_framing === fr.id
                            ? 'studio-seg-active font-medium'
                            : 'border border-transparent text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        {fr.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* AI Kurator Momen Klip */}
              <div className="studio-card p-4 space-y-3">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {t('klip_ai_title')}
                  </h3>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">{t('klip_ai_desc')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    {
                      id: 'lokal',
                      name: lang === 'en' ? 'Local AI (Default)' : 'AI Lokal (Bawaan)',
                      badge: lang === 'en' ? 'Offline · Free' : 'Offline · Gratis',
                      desc: lang === 'en'
                        ? 'Audio energy spikes & hook keywords detection without external models.'
                        : 'Analisis lonjakan energi audio dan kata kunci hook tanpa model eksternal.',
                    },
                    {
                      id: 'gemini',
                      name: 'Google Gemini 2.5 Flash',
                      badge: isGeminiKeyReady ? (lang === 'en' ? 'Ready' : 'Aktif') : (lang === 'en' ? 'Key Needed' : 'Butuh Kunci'),
                      desc: lang === 'en'
                        ? 'Deep semantic transcript reasoning for viral moments via Gemini API.'
                        : 'Penalaran semantik transkrip mendalam untuk momen paling viral via Gemini API.',
                    },
                    {
                      id: 'opencode',
                      name: 'OpenCode CLI (ACP)',
                      badge: isOpenCodeInstalled ? (lang === 'en' ? 'Connected' : 'Terhubung') : (lang === 'en' ? 'Not Installed' : 'Belum Terpasang'),
                      desc: lang === 'en'
                        ? 'Multi-step autonomous curation via OpenCode agent CLI on this laptop.'
                        : 'Kurasi naskah multi-langkah via agen OpenCode yang terpasang di laptop.',
                    },
                    {
                      id: 'claude-code',
                      name: 'Claude Code',
                      badge: isClaudeInstalled ? 'Claude CLI' : (lang === 'en' ? 'Not Installed' : 'Belum Terpasang'),
                      desc: lang === 'en'
                        ? 'High-reasoning transcript analysis using official Anthropic CLI.'
                        : 'Analisis transkrip dengan penalaran mendalam dari CLI resmi Anthropic.',
                    },
                  ].map((item) => (
                    <div
                      key={item.id}
                      onClick={() => updateConfig({ klip_ai: item.id as any })}
                      className={`p-3 rounded-lg border text-left cursor-pointer transition-colors flex flex-col justify-between ${
                        (config.klip_ai || 'lokal') === item.id
                          ? 'studio-seg-active'
                          : 'bg-zinc-50 dark:bg-[#0f0f10] border-zinc-200 dark:border-white/[0.07] text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-white/[0.16]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">{item.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-zinc-200/70 dark:bg-white/[0.06] text-zinc-700 dark:text-zinc-300 shrink-0">
                            {item.badge}
                          </span>
                        </div>
                        <div className="text-[11px] text-zinc-600 dark:text-zinc-400 leading-relaxed">{item.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Durasi & Subtitle (Grouped Card Kompak) */}
              <div className="studio-card p-4 space-y-4">
                {/* Baris Durasi */}
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{t('klip_durasi_title')}</h4>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">{t('klip_durasi_desc')}</p>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-xs shrink-0 ml-3">
                    <input
                      type="number"
                      min={10}
                      max={30}
                      value={config.klip_durasi_min}
                      onChange={(e) => updateConfig({ klip_durasi_min: parseInt(e.target.value) || 15 })}
                      className="w-14 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-center font-bold"
                    />
                    <span className="text-slate-400 text-[11px]">s/d</span>
                    <input
                      type="number"
                      min={30}
                      max={120}
                      value={config.klip_durasi_max}
                      onChange={(e) => updateConfig({ klip_durasi_max: parseInt(e.target.value) || 60 })}
                      className="w-14 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-center font-bold"
                    />
                    <span className="text-slate-400 text-[11px]">detik</span>
                  </div>
                </div>

                {/* Baris Subtitle Karaoke */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('klip_karaoke_title')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('klip_karaoke_desc')}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer shrink-0 ml-3">
                    <input
                      type="checkbox"
                      checked={config.klip_subtitle_karaoke}
                      onChange={(e) => updateConfig({ klip_subtitle_karaoke: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-slate-300 peer-focus:outline-hidden rounded-full peer dark:bg-slate-800 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-500"></div>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              TAB 4: RENDER (100% Komputer Ini — Tanpa Cloud)
              ══════════════════════════════════════════════════ */}
          {activeTab === 'render' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">{t('render_title')}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('render_subtitle')}</p>
              </div>

              {/* Folder Kerja */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('render_folder_title')}</h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{t('render_folder_desc')}</p>
                  <div className="mt-2 font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate bg-slate-100 dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800">
                    {config.folder_kerja}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={handleBukaFolder}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer active:scale-98"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                    <span>{t('btn_buka')}</span>
                  </button>
                  <button
                    onClick={async () => {
                      const p = prompt(lang === 'en' ? 'Enter working folder directory:' : 'Masukkan path folder kerja baru:', config.folder_kerja);
                      if (p && p.trim()) {
                        updateConfig({ folder_kerja: p.trim() });
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all cursor-pointer active:scale-98"
                  >
                    {t('btn_ubah')}
                  </button>
                </div>
              </div>

              {/* Mesin Render & Akselerasi GPU (Grouped Card Kompak) */}
              <div className="p-4 rounded-xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 space-y-3.5">
                {/* Baris Tempat Render */}
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('render_place_title')}</h4>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 max-w-md leading-relaxed">{t('render_place_desc')}</p>
                  </div>
                  <div className="px-3 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-400 font-mono text-xs font-bold shrink-0 ml-3">
                    {t('render_place_local_badge')}
                  </div>
                </div>

                {/* Baris Encoding Video */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('render_encoding_title')}</h4>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
                        {hardwareInfo.label}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 max-w-md leading-relaxed">{t('render_encoding_desc')}</p>
                  </div>
                  <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-900 p-1 rounded-lg border border-slate-200 dark:border-slate-800 shrink-0 ml-3">
                    <button
                      onClick={() => updateConfig({ encoding_video: 'gpu' })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        config.encoding_video === 'gpu'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      GPU
                    </button>
                    <button
                      onClick={() => updateConfig({ encoding_video: 'cpu' })}
                      className={`px-3 py-1 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                        config.encoding_video === 'cpu'
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      CPU
                    </button>
                  </div>
                </div>
              </div>

              {/* Manajemen Penyimpanan Lokal */}
              <div className="studio-card p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {lang === 'en' ? 'Local Storage Manager' : 'Manajemen Penyimpanan Lokal'}
                    </h4>
                    <p className="text-[11px] text-zinc-600 dark:text-zinc-400 mt-0.5">
                      {lang === 'en'
                        ? 'Clear temporary uploaded raw videos without touching saved clip or motion projects.'
                        : 'Bersihkan berkas video mentah unggahan sementara tanpa menghapus proyek klip maupun motion.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleBersihkanUnggahan}
                    disabled={isCleaningUploads || !storageInfo || storageInfo.unggahan.berkas === 0}
                    className="px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-[#19191b] dark:hover:bg-[#232325] text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-white/[0.1] text-xs font-medium transition-colors cursor-pointer disabled:opacity-45 shrink-0 self-start sm:self-center"
                  >
                    {isCleaningUploads
                      ? (lang === 'en' ? 'Cleaning...' : 'Membersihkan...')
                      : (lang === 'en' ? 'Clear temp uploads' : 'Bersihkan unggahan')}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs font-mono tabular-nums">
                  <div className="p-3 rounded-lg bg-zinc-50 dark:bg-[#0f0f10] border border-zinc-200 dark:border-white/[0.06]">
                    <div className="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
                      {lang === 'en' ? 'Temp Uploads' : 'Unggahan Sementara'}
                    </div>
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mt-1">
                      {storageInfo ? formatMb(storageInfo.unggahan.bytes) : '—'}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {storageInfo ? `${storageInfo.unggahan.berkas} berkas` : 'Memuat...'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-zinc-50 dark:bg-[#0f0f10] border border-zinc-200 dark:border-white/[0.06]">
                    <div className="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
                      {lang === 'en' ? 'Clip Projects' : 'Proyek Klip'}
                    </div>
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mt-1">
                      {storageInfo ? formatMb(storageInfo.klip.bytes) : '—'}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {storageInfo ? `${storageInfo.klip.berkas} berkas` : 'Memuat...'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-zinc-50 dark:bg-[#0f0f10] border border-zinc-200 dark:border-white/[0.06]">
                    <div className="text-[11px] font-sans text-zinc-500 dark:text-zinc-400">
                      {lang === 'en' ? 'Motion Projects' : 'Proyek Motion'}
                    </div>
                    <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100 mt-1">
                      {storageInfo ? formatMb(storageInfo.motion.bytes) : '—'}
                    </div>
                    <div className="text-[10px] text-zinc-500 mt-0.5">
                      {storageInfo ? `${storageInfo.motion.berkas} berkas` : 'Memuat...'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              TAB 5: ALAT (Status Toolchain Nyata di Komputer)
              ══════════════════════════════════════════════════ */}
          {activeTab === 'alat' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">{t('alat_title')}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{t('alat_subtitle')}</p>
                </div>
                <button
                  onClick={muatAlatDiagnostik}
                  disabled={isAlatLoading}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 transition-all flex items-center gap-1.5 cursor-pointer active:scale-98"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isAlatLoading ? 'animate-spin text-cyan-400' : ''}`} />
                  <span>{t('btn_cek_lagi')}</span>
                </button>
              </div>

              {/* Daftar 7 Toolchain Komputer (Grouped Card Bersatu) */}
              <div className="rounded-xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
                {[
                  {
                    key: 'node',
                    name: 'Node.js',
                    desc: lang === 'en' ? 'Runs video engine • requires v20 or newer' : 'Menjalankan mesin video • butuh versi 20 atau lebih baru',
                    data: alatData.node,
                  },
                  {
                    key: 'ffmpeg',
                    name: 'FFmpeg',
                    desc: lang === 'en' ? 'Encodes final MP4 and decodes video frames' : 'Meng-encode MP4 akhir dan membaca frame video',
                    data: alatData.ffmpeg,
                  },
                  {
                    key: 'chrome',
                    name: 'Google Chrome',
                    desc: lang === 'en' ? 'Renders preview frames prior to encoding' : 'Menggambar setiap frame sebelum di-encode',
                    data: alatData.chrome,
                  },
                  {
                    key: 'ytdlp',
                    name: 'yt-dlp',
                    desc: lang === 'en' ? 'Required for video link parsing (TikTok, Reels, YouTube)' : 'Dibutuhkan untuk meniru gaya dari link TikTok, Reels, atau YouTube',
                    data: alatData.ytdlp,
                  },
                  {
                    key: 'python',
                    name: 'Python',
                    desc: lang === 'en' ? 'Runs YuNet OpenCV face detector & backend server' : 'Eksekusi model deteksi wajah YuNet OpenCV & backend studio',
                    data: alatData.python,
                  },
                  {
                    key: 'opencode',
                    name: 'opencode CLI',
                    desc: lang === 'en' ? 'Autonomous AI agent for script synthesis & kinetic video rendering' : 'Agen AI otonom untuk riset skrip & pembuatan video kinetik',
                    data: alatData.opencode,
                  },
                  {
                    key: 'edgetts',
                    name: 'Edge-TTS',
                    desc: lang === 'en' ? 'High-definition neural narrator voice synthesis with zero quota limits' : 'Sintesis suara narator beresolusi tinggi tanpa batas kuota',
                    data: alatData.edgetts,
                  },
                ].map((tool) => {
                  const terpasang = Boolean(tool.data?.terpasang);
                  return (
                    <div
                      key={tool.key}
                      className="p-3.5 flex items-center justify-between"
                    >
                      <div>
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white font-mono">{tool.name}</h4>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{tool.desc}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {terpasang ? (
                          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-900/40">
                            <Check className="w-3.5 h-3.5" />
                            <span>{tool.data?.versi || 'Terpasang'}</span>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              alert(lang === 'en'
                                ? `Please install ${tool.name} on your system or run the installer wizard.`
                                : `Silakan pasang ${tool.name} pada komputer Anda atau jalankan wizard pemasangan.`);
                            }}
                            className="px-3 py-1 rounded-lg text-xs font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 hover:bg-amber-100 transition-colors"
                          >
                            {lang === 'en' ? 'Install' : 'Pasang'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          )}

          {/* ══════════════════════════════════════════════════
              TAB 6: PEMAKAIAN (Token & Status Lisensi)
              ══════════════════════════════════════════════════ */}
          {activeTab === 'pemakaian' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1">{t('pemakaian_title')}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{t('pemakaian_subtitle')}</p>
              </div>

              {/* Status Lisensi */}
              <div className="p-4 rounded-2xl bg-white dark:bg-[#0c101a] border border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white">{t('pemakaian_paket_title')}</h4>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 max-w-lg leading-relaxed">{t('pemakaian_paket_desc')}</p>
                </div>
                <span className="text-[11px] font-mono font-semibold text-cyan-700 dark:text-cyan-300 bg-cyan-500/10 px-3 py-1.5 rounded-lg border border-cyan-500/20 shrink-0">
                  {t('pemakaian_badge')}
                </span>
              </div>

              {/* Statistik Token Nyata */}
              <div className="p-5 rounded-xl bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <Bot className="w-4 h-4 text-cyan-400" />
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white font-mono">{pemakaian.agent}</h4>
                  </div>
                  <button
                    onClick={muatPemakaian}
                    className="text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider font-semibold">{t('pemakaian_hari_ini')}</div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">{pemakaian.hari_ini_biaya}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">• {pemakaian.hari_ini_token}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800">
                    <div className="text-[10px] text-slate-600 dark:text-slate-400 uppercase tracking-wider font-semibold">{t('pemakaian_7_hari')}</div>
                    <div className="text-base font-extrabold text-slate-900 dark:text-white mt-1">{pemakaian.tujuh_hari_biaya}</div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">• {pemakaian.tujuh_hari_token}</div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-400 italic">
                  {t('pemakaian_note')}
                </p>
              </div>
            </div>
          )}
          </div>
        </div>
      </div>

      {/* ── MODAL 1: CARA PASANG AGEN CLI ────────────────────────────── */}
      {modalPasang && modalPasang.open && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#0d1527] border border-slate-700 rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Terminal className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">{t('modal_pasang_title')} ({modalPasang.name})</h3>
              </div>
              <button
                onClick={() => setModalPasang(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{t('modal_pasang_desc')}</p>

            <div className="bg-[#060a12] border border-slate-800 rounded-xl p-3 flex items-center justify-between font-mono text-xs text-emerald-400">
              <code>{modalPasang.perintah}</code>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(modalPasang.perintah);
                  setSaveSuccessMsg('Perintah disalin ke clipboard!');
                  setTimeout(() => setSaveSuccessMsg(''), 2500);
                }}
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] cursor-pointer"
              >
                Salin
              </button>
            </div>

            {installMsg && (
              <div className="p-3 rounded-lg bg-cyan-950/40 border border-cyan-500/30 text-xs text-cyan-300 font-mono">
                {installMsg}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                onClick={() => setModalPasang(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                {t('btn_tutup')}
              </button>
              <button
                onClick={() => handleLoginCLI(modalPasang.id)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>{t('btn_buka_terminal')}</span>
              </button>
              <button
                onClick={() => handlePasangCLI(modalPasang.id)}
                disabled={isInstalling}
                className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-xs font-semibold text-slate-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isInstalling ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                <span>{t('btn_pasang_auto')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: ATUR KUNCI API ──────────────────────────────────── */}
      {modalKunci && modalKunci.open && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#0d1527] border border-slate-700 rounded-2xl shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">
                  {t('modal_kunci_title')} ({modalKunci.penyedia === 'gemini' ? 'Google Gemini' : 'API Sendiri'})
                </h3>
              </div>
              <button
                onClick={() => setModalKunci(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">{t('modal_kunci_desc')}</p>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-slate-300">
                    {modalKunci.penyedia === 'gemini' ? 'Google AI Studio API Key' : 'API Key (DeepSeek / 9Router / OpenRouter)'}
                  </label>
                  {modalKunci.penyedia === 'gemini' && (
                    <a
                      href="https://aistudio.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-cyan-400 hover:underline flex items-center gap-0.5"
                    >
                      <span>Ambil Kunci Gratis</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
                <input
                  type="password"
                  value={modalKunci.kunci}
                  onChange={(e) => setModalKunci({ ...modalKunci, kunci: e.target.value })}
                  placeholder={modalKunci.penyedia === 'gemini' ? 'AIzaSy...' : 'sk-...'}
                  className="w-full px-3.5 py-2 rounded-lg bg-[#060a12] border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              {modalKunci.penyedia === 'api_sendiri' && (
                <div>
                  <label className="text-[11px] font-bold text-slate-300 block mb-1">
                    Base URL (Opsional / Default: 9router atau OpenRouter)
                  </label>
                  <input
                    type="text"
                    value={modalKunci.url || ''}
                    onChange={(e) => setModalKunci({ ...modalKunci, url: e.target.value })}
                    placeholder="https://api.deepseek.com/v1"
                    className="w-full px-3.5 py-2 rounded-lg bg-[#060a12] border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
              )}
            </div>

            {keyFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs font-mono ${
                  keyFeedback.isError
                    ? 'bg-rose-950/40 border-rose-500/30 text-rose-300'
                    : 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {keyFeedback.text}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
              <button
                onClick={() => setModalKunci(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                {t('btn_tutup')}
              </button>
              <button
                onClick={handleSimpanKey}
                disabled={isTestingKey || !modalKunci.kunci.trim()}
                className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-xs font-semibold text-slate-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isTestingKey && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{t('btn_simpan_kunci')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: LIHAT ISI SKILL (calclip-studio / Kustom SKILL.md) ── */}
      {modalLihatSkill && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] bg-white dark:bg-[#0d111a] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BookOpen className="w-4 h-4 text-cyan-400 shrink-0" />
                <span className="font-mono text-sm font-bold text-slate-900 dark:text-white truncate">
                  {modalLihatSkill.name}
                </span>
                {modalLihatSkill.locked && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 dark:bg-[#191d27] border border-slate-200 dark:border-slate-700 text-[10px] font-medium text-slate-600 dark:text-slate-400">
                    <Lock className="w-2.5 h-2.5" />
                    <span>{t('skill_selalu_aktif')}</span>
                  </span>
                )}
              </div>
              <button
                onClick={() => setModalLihatSkill(null)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-5 py-3 bg-slate-50 dark:bg-[#090c13] border-b border-slate-200 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400 shrink-0">
              {modalLihatSkill.description}
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              <pre className="whitespace-pre-wrap font-mono text-[11px] leading-relaxed text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-[#07090f] p-4 rounded-xl border border-slate-200 dark:border-slate-800/80 select-text">
                {modalLihatSkill.raw || modalLihatSkill.body}
              </pre>
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(modalLihatSkill.raw || modalLihatSkill.body);
                  setSaveSuccessMsg('SKILL.md disalin ke clipboard!');
                  setTimeout(() => setSaveSuccessMsg(''), 2000);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin SKILL.md</span>
              </button>

              <div className="flex items-center gap-2">
                {!modalLihatSkill.locked && (
                  <button
                    type="button"
                    onClick={() => {
                      const sk = modalLihatSkill;
                      setModalLihatSkill(null);
                      setSkillErrorMsg('');
                      setModalFormSkill({
                        open: true,
                        old_id: sk.id,
                        name: sk.name,
                        description: sk.description,
                        body: sk.body,
                        enabled: sk.enabled,
                      });
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-xs font-semibold text-slate-950 cursor-pointer"
                  >
                    Edit Skill
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setModalLihatSkill(null)}
                  className="px-4 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  {t('btn_tutup')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 4: TAMBAH / EDIT SKILL BARU (+ Skill baru) ──────────── */}
      {modalFormSkill && modalFormSkill.open && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-xl max-h-[88vh] bg-white dark:bg-[#0d111a] border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {modalFormSkill.old_id ? `Edit Skill: ${modalFormSkill.old_id}` : 'Buat Skill Baru'}
                </h3>
              </div>
              <button
                onClick={() => setModalFormSkill(null)}
                className="text-slate-400 hover:text-slate-900 dark:hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Preset Contoh Cepat */}
              <div>
                <label className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1.5">
                  Isi Cepat dari Contoh (Opsional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    {
                      label: 'Gaya Hook 3 Detik',
                      name: 'gaya-hook-tajam',
                      desc: 'Aturan pembuka adegan pertama agar penonton tidak skip dalam 3 detik awal.',
                      body: '# Gaya Hook 3 Detik\n- Adegan 1 WAJIB dibuka dengan fakta mengejutkan atau pertanyaan paradoks singkat maksimal 10 kata.\n- Hindari sapaan basa-basi seperti "Halo teman-teman" atau "Tahukah kamu".\n- Gunakan kata kerja aktif dan kontras angka nyata.',
                    },
                    {
                      label: 'Aturan Caption Padat',
                      name: 'aturan-caption-padat',
                      desc: 'Format narasi dan teks subtitle yang ramah baca di layar vertikal 9:16.',
                      body: '# Aturan Caption Padat\n- Setiap adegan maksimal 12 kata dengan bahasa Indonesia sehari-hari yang mengalir.\n- Sorot tepat 2 kata kunci terpenting pada tiap adegan.\n- Akhiri adegan terakhir dengan kesimpulan tajam, bukan ajakan generik.',
                    },
                    {
                      label: 'Storytelling Sejarah & Riset',
                      name: 'dokumenter-faktual',
                      desc: 'Gaya penceritaan dokumenter kronologis ala Vox dengan tahun dan lokasi akurat.',
                      body: '# Dokumenter Faktual\n- Selalu cantumkan tanggal/tahun dan nama tempat spesifik pada badge dan angka adegan.\n- Susun alur secara kronologis dari pemicu masalah, titik balik kritis, hingga dampak nyata.',
                    },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() =>
                        setModalFormSkill({
                          ...modalFormSkill,
                          name: modalFormSkill.old_id ? modalFormSkill.name : preset.name,
                          description: preset.desc,
                          body: preset.body,
                        })
                      }
                      className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-[#171c28] dark:hover:bg-[#202738] border border-slate-200 dark:border-slate-700/80 text-[11px] font-medium text-slate-700 dark:text-slate-300 cursor-pointer"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Nama Skill (ID)
                </label>
                <input
                  type="text"
                  value={modalFormSkill.name}
                  onChange={(e) => setModalFormSkill({ ...modalFormSkill, name: e.target.value })}
                  placeholder="misal: gaya-hook-favorit"
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-[#070a11] border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Deskripsi Singkat
                </label>
                <input
                  type="text"
                  value={modalFormSkill.description}
                  onChange={(e) => setModalFormSkill({ ...modalFormSkill, description: e.target.value })}
                  placeholder="Kapan atau untuk apa agen memakai skill ini..."
                  className="w-full px-3.5 py-2 rounded-lg bg-slate-50 dark:bg-[#070a11] border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 block mb-1">
                  Instruksi Agen (`SKILL.md`)
                </label>
                <textarea
                  rows={8}
                  value={modalFormSkill.body}
                  onChange={(e) => setModalFormSkill({ ...modalFormSkill, body: e.target.value })}
                  placeholder="# Aturan Gaya Videoku&#10;- Tulis aturan hook, gaya bahasa, warna aksen favorit, atau format caption yang kamu inginkan..."
                  className="w-full px-3.5 py-2.5 rounded-lg bg-slate-50 dark:bg-[#070a11] border border-slate-300 dark:border-slate-700 text-xs font-mono leading-relaxed text-slate-900 dark:text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              {skillErrorMsg && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/30 text-xs text-rose-400 font-mono">
                  {skillErrorMsg}
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setModalFormSkill(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSimpanSkill}
                disabled={isSavingSkill}
                className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-xs font-semibold text-slate-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSavingSkill && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Simpan Skill</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
