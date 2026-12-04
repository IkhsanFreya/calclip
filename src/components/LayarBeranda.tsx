import React, { useState, useEffect } from 'react';
import {
  Scissors,
  PlaySquare,
  Cpu,
  HardDrive,
  CheckCircle2,
  Clock,
  Play,
  Film,
  Mic,
  ScanFace,
  Layers,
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

  const formatDurasi = (sec: number = 0) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="flex-1 p-6 lg:p-10 overflow-y-auto bg-[#080a0f] text-slate-100">
      <div className="max-w-5xl mx-auto space-y-6 py-1">
        {/* Header Workspace */}
        <header className="pb-6 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
          <div className="space-y-1.5 max-w-[65ch]">
            <h1 className="font-display text-2xl sm:text-[1.75rem] font-bold text-white leading-tight">
              Ruang Kerja Clip.in
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Potong video horizontal menjadi klip vertikal 9:16 otomatis atau susun video penjelasan berbasis naskah secara lokal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onBukaKlip()}
              className="px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm flex items-center gap-2 transition-all duration-150 active:scale-[0.98]"
            >
              <Scissors className="w-4 h-4" />
              <span>Buka Auto-Clipper</span>
            </button>
            <button
              type="button"
              onClick={() => onBukaMotion()}
              className="studio-card px-4 py-2.5 text-slate-100 font-medium text-sm flex items-center gap-2 active:scale-[0.98]"
            >
              <PlaySquare className="w-4 h-4 text-cyan-400" />
              <span>Buka Studio Motion</span>
            </button>
          </div>
        </header>

        {/* Asymmetric Machined Bento Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Primary Double-Bezel Module: Auto-Clipper 9:16 */}
          <div className="lg:col-span-7 studio-bezel">
            <div className="studio-core p-5 h-full flex flex-col justify-between space-y-5">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-cyan-400/10 border border-cyan-400/25 flex items-center justify-center text-cyan-400">
                      <Scissors className="w-4 h-4" />
                    </div>
                    <h2 className="font-display text-base font-bold text-white">
                      Auto-Clipper 9:16
                    </h2>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-cyan-400">
                    16:9 → 9:16
                  </span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed max-w-[60ch]">
                  Terima tautan YouTube atau berkas MP4, MOV, dan MKV. Dilengkapi penyaringan suara, transkripsi kata per kata, pemilihan momen, serta pelacakan wajah aktif otomatis.
                </p>
              </div>

              {/* Pipeline Architecture Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {[
                  { icon: Mic, label: 'Silero VAD', sub: 'Saring Hening' },
                  { icon: Layers, label: 'faster-whisper', sub: 'Transkrip Kata' },
                  { icon: ScanFace, label: 'YuNet 5-LM', sub: 'Lacak Wajah' },
                  { icon: Film, label: 'Kalman 2D', sub: 'Stabilizer Crop' },
                ].map((stage) => {
                  const StageIcon = stage.icon;
                  return (
                    <div
                      key={stage.label}
                      className="p-2.5 rounded-lg bg-[#141926] border border-white/[0.06] space-y-1"
                    >
                      <StageIcon className="w-3.5 h-3.5 text-cyan-400" />
                      <div className="text-xs font-semibold text-slate-100 leading-tight">
                        {stage.label}
                      </div>
                      <div className="text-[11px] text-slate-400 leading-tight">
                        {stage.sub}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-1 flex items-center justify-between border-t border-white/[0.06]">
                <span className="text-xs text-slate-400">
                  Siap untuk video lokal maupun YouTube
                </span>
                <button
                  type="button"
                  onClick={() => onBukaKlip()}
                  className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition-colors pt-2"
                >
                  Mulai memotong
                </button>
              </div>
            </div>
          </div>

          {/* Secondary Module: Studio Motion */}
          <div className="lg:col-span-5 studio-card p-5 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-cyan-400">
                  <PlaySquare className="w-4 h-4" />
                </div>
                <h2 className="font-display text-base font-bold text-white">
                  Studio Motion
                </h2>
              </div>

              <p className="text-xs text-slate-400 leading-relaxed">
                Susun video animasi vertikal dari naskah singkat atau topik menggunakan suara neural bahasa Indonesia dan tata letak preset otomatis.
              </p>

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#141926] border border-white/[0.06] text-xs">
                  <span className="text-slate-400">Suara Narasi</span>
                  <span className="font-medium text-slate-100">Edge-TTS (Ardi / Gadis)</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#141926] border border-white/[0.06] text-xs">
                  <span className="text-slate-400">Renderer Adegan</span>
                  <span className="font-medium text-slate-100">Remotion 9:16</span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between">
              <span className="text-xs text-slate-400 tabular-nums">
                {motionCount} proyek motion tersimpan
              </span>
              <button
                type="button"
                onClick={() => onBukaMotion()}
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
              >
                Buka studio
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Asymmetric Grid: Recent Projects (8 cols) + System Telemetry (4 cols) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Proyek Terbaru */}
          <section className="lg:col-span-8 studio-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-cyan-400" />
                <h2 className="font-display text-sm font-bold text-white">Proyek Terbaru</h2>
              </div>
              <button
                type="button"
                onClick={() => onBukaKlip()}
                className="text-xs text-cyan-400 hover:underline font-medium"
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
                    className="w-full text-left p-3 rounded-lg bg-[#141926] border border-white/[0.06] hover:border-cyan-400/50 transition-colors group flex items-center gap-3"
                  >
                    <div className="w-16 h-11 rounded bg-slate-900 border border-white/[0.08] overflow-hidden relative shrink-0 flex items-center justify-center">
                      {p.gambar ? (
                        <img src={p.gambar} alt={p.judul || p.nama} className="w-full h-full object-cover" />
                      ) : (
                        <Film className="w-4 h-4 text-slate-400" />
                      )}
                      <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Play className="w-3.5 h-3.5 text-white" />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate">
                        {p.judul || p.nama}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5 font-mono tabular-nums">
                        <span>{p.jumlah || 0} klip</span>
                        <span aria-hidden="true">/</span>
                        <span>{formatDurasi(p.durasi || 0)}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-8 px-4 text-center space-y-2 border border-dashed border-white/[0.1] rounded-lg bg-[#141926]/50">
                <Clock className="w-6 h-6 text-slate-400 mx-auto" />
                <div className="text-xs font-medium text-slate-200">
                  Belum ada proyek klip tersimpan.
                </div>
                <p className="text-xs text-slate-400 max-w-sm mx-auto">
                  Seret berkas video MP4, MOV, atau MKV di Auto-Clipper untuk memulai pemotongan pertama Anda.
                </p>
                <button
                  type="button"
                  onClick={() => onBukaKlip()}
                  className="inline-block pt-1 text-xs text-cyan-400 hover:underline font-semibold"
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
                <Cpu className="w-4 h-4 text-cyan-400" />
                <h2 className="font-display text-sm font-bold text-white">Status Sistem</h2>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#141926] border border-white/[0.06] text-xs">
                  <span className="text-slate-400">Mesin AI</span>
                  <span className="font-semibold text-white capitalize">{aiProvider}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#141926] border border-white/[0.06] text-xs">
                  <span className="text-slate-400">ASR &amp; VAD</span>
                  <span className="font-medium text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Whisper + Silero</span>
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#141926] border border-white/[0.06] text-xs">
                  <span className="text-slate-400">Pelacakan</span>
                  <span className="font-medium text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>YuNet &amp; Kalman</span>
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#141926] border border-white/[0.06] text-xs">
                  <span className="text-slate-400">Encoder Video</span>
                  <span className="font-medium text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>FFmpeg &amp; Node</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-slate-400 font-mono tabular-nums">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                <span>{klipCount} klip · {motionCount} motion</span>
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
