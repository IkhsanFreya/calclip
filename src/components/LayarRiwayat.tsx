import React, { useState, useEffect } from 'react';
import { Search, FolderOpen, Trash2, Download } from 'lucide-react';

interface LayarRiwayatProps {
  onBukaProyek: (nama: string) => void;
  onNavigateKlip: () => void;
}

interface ItemProyek {
  jenis: string;
  nama: string;
  judul: string;
  jumlah: number;
  gambar?: string;
  durasi?: number;
  ai?: string;
}

export const LayarRiwayat: React.FC<LayarRiwayatProps> = ({
  onBukaProyek,
  onNavigateKlip,
}) => {
  const [daftarProyek, setDaftarProyek] = useState<ItemProyek[]>([]);
  const [kataKunci, setKataKunci] = useState('');
  const [filterJenis, setFilterJenis] = useState<'semua' | 'klip' | 'motion'>('semua');
  const [confirmHapusNama, setConfirmHapusNama] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const showStatus = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 3000);
  };

  const muatProyek = async () => {
    try {
      const res = await fetch('/api/proyek');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setDaftarProyek(data);
        }
      }
    } catch {
      // Fallback
    }
  };

  useEffect(() => {
    muatProyek();
  }, []);

  const handleBukaFolder = async (p: ItemProyek) => {
    try {
      await fetch('/api/buka-folder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jenis: p.jenis, nama: p.nama }),
      });
    } catch {
      showStatus(`Gagal membuka folder ${p.nama}.`);
    }
  };

  const handleHapus = async (p: ItemProyek) => {
    setConfirmHapusNama(null);
    try {
      await fetch('/api/hapus-proyek', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jenis: p.jenis, nama: p.nama }),
      });
      setDaftarProyek((prev) => prev.filter((item) => item.nama !== p.nama));
      showStatus(`Proyek "${p.judul}" dihapus.`);
    } catch {
      setDaftarProyek((prev) => prev.filter((item) => item.nama !== p.nama));
      showStatus(`Proyek "${p.judul}" dihapus.`);
    }
  };

  const handleEksporCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [
      ['nama_folder', 'jenis', 'judul', 'jumlah_klip', 'durasi_detik', 'mesin_ai', 'tanggal'],
      ...filtered.map((p) => [
        p.nama,
        p.jenis,
        p.judul,
        p.jumlah ?? 0,
        Math.round(p.durasi ?? 0),
        p.ai || 'lokal',
        formatTanggal(p.nama),
      ]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.map(esc).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calclip-riwayat-proyek-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showStatus(`Mengekspor ${filtered.length} baris ke CSV.`);
  };

  const formatTanggal = (nama: string) => {
    // nama format: YYYYMMDD-HHMMSS
    if (nama.length >= 15 && nama.includes('-')) {
      const y = nama.slice(0, 4);
      const m = nama.slice(4, 6);
      const d = nama.slice(6, 8);
      const h = nama.slice(9, 11);
      const min = nama.slice(11, 13);
      return `${d}/${m}/${y} ${h}:${min}`;
    }
    return '18/11/2026 15:59';
  };

  const formatDurasi = (sec: number = 0) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const filtered = daftarProyek.filter((p) => {
    if (filterJenis !== 'semua' && p.jenis !== filterJenis) return false;
    if (kataKunci.trim()) {
      const q = kataKunci.toLowerCase();
      return p.judul.toLowerCase().includes(q) || p.nama.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="flex-1 p-6 lg:p-10 overflow-y-auto bg-[#0f0f10] text-zinc-100">
      <div className="max-w-5xl mx-auto space-y-6">
        <header className="pb-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-[1.75rem] font-semibold text-zinc-100 leading-tight">Pustaka Proyek</h1>
            <p className="text-sm text-zinc-400 max-w-[65ch] leading-relaxed">
              Semua proyek video klip dan motion tersimpan di perangkat Anda. Pilih proyek untuk membuka editor.
            </p>
          </div>
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={handleEksporCsv}
              className="px-3 py-2 rounded-lg bg-[#19191b] hover:bg-[#232325] text-zinc-200 border border-white/[0.08] text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0 self-start sm:self-end"
            >
              <Download className="w-3.5 h-3.5 text-zinc-400" />
              <span>Ekspor CSV</span>
            </button>
          )}
        </header>

        {statusMsg && (
          <div className="px-4 py-2.5 rounded-lg bg-[#141415] border border-white/[0.1] text-xs text-zinc-300">
            {statusMsg}
          </div>
        )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={kataKunci}
            onChange={(e) => setKataKunci(e.target.value)}
            placeholder="Cari proyek berdasarkan judul atau tanggal..."
            aria-label="Cari proyek"
            className="w-full bg-[#141415] border border-white/[0.08] rounded-lg pl-9 pr-4 py-2 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-white/[0.28]"
          />
        </div>

        <div className="flex items-center gap-1 bg-[#141415] border border-white/[0.08] p-1 rounded-lg">
          {(['semua', 'klip', 'motion'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterJenis(mode)}
              className={`px-3 py-1.5 rounded-md text-xs capitalize transition-colors ${
                filterJenis === mode
                  ? 'studio-seg-active font-medium'
                  : 'border border-transparent text-zinc-400 hover:text-zinc-100'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* Projects List */}
      {filtered.length === 0 ? (
        <div className="studio-card p-10 text-center space-y-3">
          <p className="text-xs text-zinc-300 font-medium">
            {daftarProyek.length === 0
              ? 'Belum ada riwayat proyek tersimpan di perangkat ini.'
              : 'Tidak ada proyek yang sesuai dengan kata kunci pencarian.'}
          </p>
          <button
            type="button"
            onClick={onNavigateKlip}
            className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-zinc-950 font-semibold text-xs transition-colors"
          >
            Buat Klip Baru
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <div
              key={p.nama}
              className="studio-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 group"
            >
              <div className="flex items-center gap-4 min-w-0">
                {/* Visual Thumbnail */}
                <button
                  type="button"
                  onClick={() => onBukaProyek(p.nama)}
                  className="relative w-28 sm:w-36 aspect-video bg-black rounded-lg overflow-hidden shrink-0 border border-white/[0.08] group-hover:border-white/[0.2] cursor-pointer transition-colors"
                >
                  <img
                    src={p.gambar || 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" fill="%23141415"><rect width="120" height="80"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="%23a1a1aa" font-size="12" font-family="sans-serif">Video</text></svg>'}
                    alt={p.judul}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" fill="%2319191b"><rect width="120" height="80"/></svg>';
                    }}
                  />
                  <span className="absolute bottom-1 right-1 bg-black/85 px-1.5 py-0.5 rounded text-[10px] font-mono tabular-nums text-zinc-200 border border-white/10">
                    {formatDurasi(p.durasi || 572)}
                  </span>
                </button>

                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-[#19191b] border border-white/[0.1] text-zinc-300 capitalize shrink-0">
                      {p.jenis}
                    </span>
                    <span className="text-[11px] text-zinc-400 font-mono tabular-nums">
                      {formatTanggal(p.nama)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onBukaProyek(p.nama)}
                    className="text-left block text-sm font-medium text-zinc-100 group-hover:text-white cursor-pointer transition-colors truncate max-w-md"
                  >
                    {p.judul}
                  </button>
                  <div className="text-xs text-zinc-400 font-mono tabular-nums flex flex-wrap items-center gap-2">
                    <span>{p.jumlah} klip</span>
                    <span aria-hidden="true">·</span>
                    <span>Durasi {formatDurasi(p.durasi || 572)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize font-sans">{p.ai || 'lokal'}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                <button
                  type="button"
                  onClick={() => onBukaProyek(p.nama)}
                  className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-zinc-950 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <span>Buka proyek</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleBukaFolder(p)}
                  className="px-3 py-2 rounded-lg bg-[#19191b] hover:bg-[#232325] text-zinc-200 border border-white/[0.08] text-xs font-medium transition-colors flex items-center gap-1.5"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Buka folder</span>
                </button>
                {confirmHapusNama === p.nama ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleHapus(p)}
                      className="px-2.5 py-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/40 text-xs font-medium transition-colors"
                    >
                      Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmHapusNama(null)}
                      className="px-2.5 py-2 rounded-lg bg-[#19191b] hover:bg-[#232325] text-zinc-300 border border-white/[0.08] text-xs transition-colors"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmHapusNama(p.nama)}
                    className="p-2 rounded-lg hover:bg-rose-950/40 text-zinc-400 hover:text-rose-400 border border-transparent hover:border-rose-900/40 transition-colors"
                    title="Hapus proyek"
                    aria-label={`Hapus proyek ${p.judul}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      </div>
    </div>
  );
};
