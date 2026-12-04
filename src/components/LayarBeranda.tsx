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
        // Abaikan jika backend belum merespons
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
        // Abaikan jika backend belum merespons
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
    <div className="flex-1 p-6 lg:p-10 overflow-y-auto bg-[#070b14] text-white">
      <div className="max-w-5xl mx-auto space-y-8 py-2">
        {/* Header Ruang Kerja */}
        <header className="pb-6 border-b border-slate-800 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Ruang Kerja Clip.in
            </h1>
            <p className="text-sm text-slate-400 leading-relaxed">
              Potong video panjang menjadi format vertikal 9:16 atau susun video motion berbasis teks langsung di perangkat Anda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onBukaKlip()}
              className="px-4 py-2.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Scissors className="w-4 h-4" />
              <span>Buka Auto-Clipper</span>
            </button>
            <button
              type="button"
              onClick={() => onBukaMotion()}
              className="px-4 py-2.5 rounded-lg bg-[#0f172a] hover:bg-[#121a36] border border-slate-800 text-white font-medium text-sm flex items-center gap-2 transition-colors cursor-pointer"
            >
              <PlaySquare className="w-4 h-4 text-slate-400" />
              <span>Buka Studio Motion</span>
            </button>
          </div>
        </header>

        {/* Pintasan Alat Utama */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => onBukaKlip()}
            className="text-left p-5 rounded-xl bg-[#0f172a] border border-slate-800 hover:border-cyan-500/50 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center gap-2.5 text-white font-semibold text-sm">
              <Scissors className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Auto-Clipper 9:16</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Terima tautan YouTube atau unggah berkas MP4, MOV, maupun MKV. Dilengkapi transkripsi audio dan pelacakan wajah otomatis.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onBukaMotion()}
            className="text-left p-5 rounded-xl bg-[#0f172a] border border-slate-800 hover:border-cyan-500/50 transition-colors cursor-pointer space-y-2"
          >
            <div className="flex items-center gap-2.5 text-white font-semibold text-sm">
              <PlaySquare className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>Studio Motion</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Susun video presentasi atau cerita visual 9:16 dari naskah dan preset tata letak tanpa perlu menyusun keyframe manual.
            </p>
          </button>
        </div>

        {/* Proyek Terbaru & Status Mesin */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Proyek Terbaru */}
          <section className="lg:col-span-2 bg-[#0f172a] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white">Proyek Terbaru</h2>
              </div>
              <button
                type="button"
                onClick={() => onBukaKlip()}
                className="text-xs text-cyan-400 hover:underline font-medium cursor-pointer"
              >
                Lihat di editor
              </button>
            </div>

            {proyekList.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {proyekList.map((p) => (
                  <button
                    key={p.nama}
                    type="button"
                    onClick={() => onBukaKlip(p.nama)}
                    className="w-full text-left p-3 rounded-lg bg-[#080d1a] border border-slate-800 hover:border-cyan-500/50 transition-colors cursor-pointer group flex items-center gap-3"
                  >
                    <div className="w-16 h-11 rounded bg-slate-900 border border-slate-800 overflow-hidden relative shrink-0 flex items-center justify-center">
                      {p.gambar ? (
                        <img src={p.gambar} alt={p.judul || p.nama} className="w-full h-full object-cover" />
                      ) : (
                        <Film className="w-4 h-4 text-slate-500" />
                      )}
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                        <Play className="w-3.5 h-3.5 text-white" />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate">
                        {p.judul || p.nama}
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5 tabular-nums">
                        <span>{p.jumlah || 0} klip</span>
                        <span aria-hidden="true">/</span>
                        <span>{formatDurasi(p.durasi || 0)}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center space-y-2 border border-dashed border-slate-800 rounded-lg">
                <Clock className="w-7 h-7 text-slate-500 mx-auto" />
                <div className="text-xs text-slate-400">Belum ada proyek yang tersimpan.</div>
                <button
                  type="button"
                  onClick={() => onBukaKlip()}
                  className="text-xs text-cyan-400 hover:underline font-medium cursor-pointer"
                >
                  Buat proyek klip pertama
                </button>
              </div>
            )}
          </section>

          {/* Status Mesin */}
          <section className="bg-[#0f172a] border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white">Status Sistem</h2>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#080d1a] border border-slate-800 text-xs">
                  <span className="text-slate-400">Mesin AI</span>
                  <span className="font-medium text-white capitalize">{aiProvider}</span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#080d1a] border border-slate-800 text-xs">
                  <span className="text-slate-400">Transkripsi</span>
                  <span className="font-medium text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Whisper</span>
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#080d1a] border border-slate-800 text-xs">
                  <span className="text-slate-400">Renderer Video</span>
                  <span className="font-medium text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>FFmpeg &amp; Node</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400 tabular-nums">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                <span>{klipCount} proyek klip, {motionCount} motion</span>
              </span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
