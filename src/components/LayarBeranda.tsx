import React, { useState, useEffect } from 'react';
import {
  Scissors,
  PlaySquare,
  Cpu,
  HardDrive,
  Clock,
  Play,
  Film,
  ArrowUpRight,
} from 'lucide-react';

interface LayarBerandaProps {
  onBukaKlip: (proyekNama?: string) => void;
  onBukaMotion: () => void;
  totalKlipCount?: number;
}

interface ProyekRingkas {
  jenis: string;
  nama: string;
  judul: string;
  jumlah: number;
  gambar?: string;
  durasi?: number;
  ai?: string;
}

export const LayarBeranda: React.FC<LayarBerandaProps> = ({
  onBukaKlip,
  onBukaMotion,
  totalKlipCount = 0,
}) => {
  const [proyekList, setProyekList] = useState<ProyekRingkas[]>([]);
  const [klipCount, setKlipCount] = useState<number>(totalKlipCount);
  const [motionCount, setMotionCount] = useState<number>(0);
  const [aiProvider, setAiProvider] = useState<string>('Lokal');

  useEffect(() => {
    const fetchProyek = async () => {
      try {
        const res = await fetch('/api/proyek');
        if (res.ok) {
          const list: ProyekRingkas[] = await res.json();
          if (Array.isArray(list)) {
            const klips = list.filter((p) => p.jenis === 'klip');
            const motions = list.filter((p) => p.jenis === 'motion');
            setKlipCount(klips.length);
            setMotionCount(motions.length);
            setProyekList(klips.slice(0, 4));
          }
        }
      } catch {
        // Backend belum merespons saat inisialisasi awal
      }

      try {
        const pRes = await fetch('/api/pengaturan');
        if (pRes.ok) {
          const data = await pRes.json();
          if (data.pengaturan?.AI) {
            setAiProvider(String(data.pengaturan.AI));
          }
        }
      } catch {
        // Backend belum merespons
      }
    };
    fetchProyek();
  }, []);

  const formatTimecode = (sec: number = 0) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const featuredProject = proyekList[0] || null;

  return (
    <div className="flex-1 p-6 lg:p-10 overflow-y-auto bg-[#0f0f10] text-zinc-100">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header Workspace */}
        <header className="pb-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div className="space-y-1.5 max-w-[60ch]">
            <h1 className="font-display text-2xl sm:text-[1.75rem] font-semibold text-zinc-100 leading-tight">
              Ruang Kerja Clip.in
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Potong video horizontal menjadi klip vertikal 9:16 otomatis atau susun video penjelasan berbasis naskah secara lokal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onBukaKlip()}
              className="px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-semibold text-sm flex items-center gap-2 transition-colors duration-150"
            >
              <Scissors className="w-4 h-4" />
              <span>Buka Auto-Clipper</span>
            </button>
            <button
              type="button"
              onClick={() => onBukaMotion()}
              className="studio-card px-4 py-2.5 text-zinc-200 hover:text-zinc-100 font-medium text-sm flex items-center gap-2"
            >
              <PlaySquare className="w-4 h-4 text-zinc-400" />
              <span>Buka Studio Motion</span>
            </button>
          </div>
        </header>

        {/* Asymmetric Bento Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Primary Moment: Auto-Clipper + Latest Video Frame Preview */}
          <div className="lg:col-span-7 studio-bezel">
            <div className="studio-core p-5 h-full flex flex-col justify-between space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Scissors className="w-4 h-4 text-zinc-400" />
                    <h2 className="font-display text-base font-semibold text-zinc-100">
                      Auto-Clipper 9:16
                    </h2>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed max-w-[54ch]">
                    Terima tautan YouTube atau berkas MP4, MOV, dan MKV dengan transkripsi kata per kata serta pelacakan wajah aktif otomatis.
                  </p>
                </div>
                <span className="studio-kbd shrink-0">16:9 → 9:16</span>
              </div>

              {/* Real Video Moment: Featured Project Preview or Framing Guide */}
              {featuredProject ? (
                <button
                  type="button"
                  onClick={() => onBukaKlip(featuredProject.nama)}
                  className="w-full text-left p-3 rounded-xl bg-[#19191b] border border-white/[0.08] hover:border-white/[0.18] transition-colors group flex flex-col sm:flex-row sm:items-center gap-4"
                >
                  <div className="w-full sm:w-44 aspect-video rounded-lg bg-black border border-white/[0.1] overflow-hidden relative shrink-0 flex items-center justify-center">
                    {featuredProject.gambar ? (
                      <img
                        src={featuredProject.gambar}
                        alt={featuredProject.judul || featuredProject.nama}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Film className="w-5 h-5 text-zinc-500" />
                    )}
                    {/* Subtle 9:16 crop safe-zone frame signature */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-1.5 left-1/2 -translate-x-1/2 w-[32%] border border-cyan-400/75 rounded-[3px] shadow-[0_0_0_999px_rgba(0,0,0,0.32)]"
                    />
                    <span className="absolute bottom-1.5 right-1.5 bg-black/85 px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums text-zinc-200 border border-white/10">
                      {formatTimecode(featuredProject.durasi || 0)}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="text-[11px] font-mono tabular-nums text-zinc-400">
                      Lanjutkan sesi terakhir
                    </div>
                    <div className="text-sm font-medium text-zinc-100 truncate group-hover:text-white">
                      {featuredProject.judul || featuredProject.nama}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
                      <span className="studio-kbd">{featuredProject.jumlah || 0} klip</span>
                      <span className="studio-kbd">{formatTimecode(featuredProject.durasi || 0)}</span>
                    </div>
                  </div>
                </button>
              ) : (
                <div className="p-4 rounded-xl bg-[#19191b] border border-dashed border-white/[0.12] flex items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-xs font-medium text-zinc-200">
                      Siap memotong video pertama Anda
                    </div>
                    <div className="text-xs text-zinc-400">
                      Tempel tautan YouTube atau pilih berkas lokal MP4/MOV/MKV.
                    </div>
                  </div>
                  <span className="studio-kbd shrink-0">00:00:00</span>
                </div>
              )}

              <div className="pt-3 flex items-center justify-between border-t border-white/[0.06]">
                <div className="flex items-center gap-2 text-xs text-zinc-400">
                  <span>Pintasan editor:</span>
                  <span className="studio-kbd">Space</span>
                  <span className="studio-kbd">←</span>
                  <span className="studio-kbd">→</span>
                </div>
                <button
                  type="button"
                  onClick={() => onBukaKlip()}
                  className="text-xs font-medium text-zinc-200 hover:text-cyan-400 transition-colors flex items-center gap-1"
                >
                  <span>Potong video baru</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Secondary Module: Studio Motion */}
          <div className="lg:col-span-5 studio-card p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <PlaySquare className="w-4 h-4 text-zinc-400" />
                  <h2 className="font-display text-base font-semibold text-zinc-100">
                    Studio Motion
                  </h2>
                </div>
                <span className="studio-kbd">9:16</span>
              </div>

              <p className="text-xs text-zinc-400 leading-relaxed">
                Susun video animasi vertikal dari naskah singkat atau topik menggunakan suara neural bahasa Indonesia dan tata letak preset otomatis.
              </p>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#19191b] border border-white/[0.06] text-xs">
                  <span className="text-zinc-400">Suara Narasi</span>
                  <span className="font-medium text-zinc-200">Edge-TTS (Ardi / Gadis)</span>
                </div>
                <div className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-[#19191b] border border-white/[0.06] text-xs">
                  <span className="text-zinc-400">Renderer Adegan</span>
                  <span className="font-medium text-zinc-200">Remotion 9:16</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
              <span className="text-xs text-zinc-400 font-mono tabular-nums">
                {motionCount} proyek motion
              </span>
              <button
                type="button"
                onClick={() => onBukaMotion()}
                className="text-xs font-medium text-zinc-200 hover:text-cyan-400 transition-colors flex items-center gap-1"
              >
                <span>Buka studio</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Asymmetric Grid: Recent Projects (8 cols) + System Status (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Proyek Terbaru */}
          <section className="lg:col-span-8 studio-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-zinc-400" />
                <h2 className="font-display text-sm font-semibold text-zinc-100">Proyek Terbaru</h2>
              </div>
              <button
                type="button"
                onClick={() => onBukaKlip()}
                className="text-xs text-zinc-400 hover:text-zinc-100 transition-colors font-medium"
              >
                Buka di editor
              </button>
            </div>

            {proyekList.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {proyekList.map((p) => (
                  <button
                    key={p.nama}
                    type="button"
                    onClick={() => onBukaKlip(p.nama)}
                    className="w-full text-left p-3 rounded-lg bg-[#19191b] border border-white/[0.06] hover:border-white/[0.16] transition-colors group flex items-center gap-3"
                  >
                    <div className="w-16 h-11 rounded bg-black border border-white/[0.08] overflow-hidden relative shrink-0 flex items-center justify-center">
                      {p.gambar ? (
                        <img src={p.gambar} alt={p.judul || p.nama} className="w-full h-full object-cover" />
                      ) : (
                        <Film className="w-4 h-4 text-zinc-500" />
                      )}
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Play className="w-3.5 h-3.5 text-white" />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-zinc-100 truncate">
                        {p.judul || p.nama}
                      </div>
                      <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 mt-0.5 font-mono tabular-nums">
                        <span>{p.jumlah || 0} klip</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimecode(p.durasi || 0)}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-8 px-4 text-center space-y-2 border border-dashed border-white/[0.1] rounded-lg bg-[#19191b]/50">
                <Clock className="w-5 h-5 text-zinc-500 mx-auto" />
                <div className="text-xs font-medium text-zinc-200">
                  Belum ada proyek klip tersimpan.
                </div>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                  Seret berkas video MP4, MOV, atau MKV di Auto-Clipper untuk memulai pemotongan pertama Anda.
                </p>
                <button
                  type="button"
                  onClick={() => onBukaKlip()}
                  className="inline-block pt-1 text-xs text-cyan-400 hover:underline font-medium"
                >
                  Buat proyek klip pertama
                </button>
              </div>
            )}
          </section>

          {/* Status Sistem */}
          <section className="lg:col-span-4 studio-card p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-zinc-400" />
                <h2 className="font-display text-sm font-semibold text-zinc-100">Status Mesin Lokal</h2>
              </div>

              <div className="space-y-2">
                {[
                  { label: 'Kurator AI', val: aiProvider, ready: true, cap: true },
                  { label: 'Transkripsi', val: 'Whisper + Silero', ready: true },
                  { label: 'Framing 9:16', val: 'YuNet + Kalman', ready: true },
                  { label: 'Encoder', val: 'FFmpeg + Node', ready: true },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#19191b] border border-white/[0.06] text-xs"
                  >
                    <span className="text-zinc-400">{row.label}</span>
                    <span className={`font-medium text-zinc-200 flex items-center gap-1.5 ${row.cap ? 'capitalize' : ''}`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                      <span>{row.val}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400 font-mono tabular-nums">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-zinc-500" />
                <span>{klipCount} klip · {motionCount} motion</span>
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
