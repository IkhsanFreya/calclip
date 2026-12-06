import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Scissors,
  PlaySquare,
  History,
  Settings,
  Loader2,
  X,
  Moon,
  Power,
  Sun,
} from 'lucide-react';

export type MainView = 'beranda' | 'klip' | 'motion' | 'riwayat' | 'pengaturan';

interface SidebarProps {
  currentView: MainView;
  onSelectView: (view: MainView) => void;
  onOpenSettings: () => void;
  isAnalyzing?: boolean;
  analysisTimeStr?: string;
  analysisStepLabel?: string;
  statusTitle?: string;
  onCancelAnalysis?: () => void;
  tema?: 'otomatis' | 'gelap' | 'terang';
  onGantiTema?: (tema: 'otomatis' | 'gelap' | 'terang') => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  onOpenSettings,
  isAnalyzing = false,
  analysisTimeStr = '00:00',
  analysisStepLabel = '',
  statusTitle,
  onCancelAnalysis,
  tema = 'otomatis',
  onGantiTema,
}) => {
  const [activeAi, setActiveAi] = useState<{ label: string; desc: string }>({
    label: 'AI: lokal',
    desc: 'Gratis, tanpa kunci. Ganti di Pengaturan AI.',
  });
  const [localNotice, setLocalNotice] = useState<string>('');

  useEffect(() => {
    const muatAi = async () => {
      try {
        const res = await fetch('/api/pengaturan');
        if (res.ok) {
          const data = await res.json();
          const p = data.pengaturan || {};
          const aiMode = (p.AI || 'lokal').toLowerCase();
          if (aiMode === 'gemini') {
            setActiveAi({
              label: 'AI: Google Gemini',
              desc: p.GEMINI_MODEL ? `Model: ${p.GEMINI_MODEL}` : 'Terhubung via AI Studio.',
            });
          } else if (aiMode === 'langganan') {
            const cli = (p.LANGGANAN || 'claude-code').toUpperCase();
            setActiveAi({
              label: `AI: Langganan (${cli})`,
              desc: 'Memotong kuota langganan akunmu.',
            });
          } else if (aiMode === 'openai') {
            setActiveAi({
              label: 'AI: Ollama / OpenAI',
              desc: p.OPENAI_MODEL ? `Model: ${p.OPENAI_MODEL}` : 'Model lokal / API endpoint.',
            });
          } else {
            setActiveAi({
              label: 'AI: lokal',
              desc: 'Gratis, tanpa kunci. Ganti di Pengaturan AI.',
            });
          }
        }
      } catch {}
    };

    muatAi();
    window.addEventListener('pengaturan-berubah', muatAi);
    return () => window.removeEventListener('pengaturan-berubah', muatAi);
  }, []);
  const mobileItems: { id: MainView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'beranda', label: 'Beranda', icon: LayoutDashboard },
    { id: 'klip', label: 'Klip', icon: Scissors },
    { id: 'motion', label: 'Motion', icon: PlaySquare },
    { id: 'riwayat', label: 'Riwayat', icon: History },
    { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
  ];

  return (
    <>
      <aside className="hidden md:flex w-[240px] bg-[#111113] border-r border-white/[0.08] flex-col justify-between shrink-0 select-none min-h-screen">
      {/* Brand & Navigation */}
      <div className="p-4 space-y-5">
        {/* App Brand Header */}
        <button
          type="button"
          className="w-full flex items-center gap-3 px-2 py-2 cursor-pointer rounded-lg hover:bg-white/[0.04] transition-colors text-left"
          onClick={() => onSelectView('beranda')}
        >
          <img
            src="/logo.png"
            alt="Clip.in"
            className="dark-logo h-9 w-9 object-contain shrink-0"
          />
          <img
            src="/logo-light.png"
            alt="Clip.in"
            className="light-logo h-9 w-9 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display font-semibold text-base text-zinc-100 tracking-tight brand-text leading-none">
              Clip<span className="text-cyan-400">.in</span>
            </div>
            <div className="text-[11px] font-mono tabular-nums text-zinc-400 mt-1 leading-none">
              Studio v2.1
            </div>
          </div>
        </button>

        {/* Main Nav Items */}
        <nav aria-label="Menu utama" className="space-y-1">
          {[
            { id: 'beranda' as MainView, label: 'Beranda', icon: LayoutDashboard },
            { id: 'klip' as MainView, label: 'Klip', icon: Scissors },
            { id: 'motion' as MainView, label: 'Motion', icon: PlaySquare },
          ].map((nav) => {
            const NavIcon = nav.icon;
            const active = currentView === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => onSelectView(nav.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors duration-150 ${
                  active
                    ? 'studio-seg-active font-medium'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent font-normal'
                }`}
              >
                <NavIcon className={`w-4 h-4 shrink-0 ${active ? 'text-zinc-100' : 'text-zinc-400'}`} />
                <span>{nav.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Pustaka Section */}
        <div className="space-y-1 pt-3 border-t border-white/[0.06]">
          <div className="px-3 py-1 text-[11px] font-medium text-zinc-500">
            Pustaka &amp; Sistem
          </div>

          {[
            { id: 'riwayat' as MainView, label: 'Riwayat', icon: History },
            { id: 'pengaturan' as MainView, label: 'Pengaturan AI', icon: Settings },
          ].map((nav) => {
            const NavIcon = nav.icon;
            const active = currentView === nav.id;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => onSelectView(nav.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors duration-150 ${
                  active
                    ? 'studio-seg-active font-medium'
                    : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] border border-transparent font-normal'
                }`}
              >
                <NavIcon className={`w-4 h-4 shrink-0 ${active ? 'text-zinc-100' : 'text-zinc-400'}`} />
                <span>{nav.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Analysis or Render Task Widget */}
        {isAnalyzing && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (statusTitle?.toLowerCase().includes('motion')) onSelectView('motion');
              else if (statusTitle?.toLowerCase().includes('komponen') || statusTitle?.toLowerCase().includes('suara')) onSelectView('pengaturan');
              else onSelectView('klip');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelectView('klip');
            }}
            className="studio-card border-cyan-500/40 p-3 space-y-2 mt-3 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <Loader2 className="w-3.5 h-3.5 text-cyan-400 animate-spin shrink-0" />
                <span className="text-xs font-semibold text-slate-100 truncate">
                  {statusTitle || 'Menganalisis video'}
                </span>
              </div>
              {onCancelAnalysis && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCancelAnalysis();
                  }}
                  className="text-slate-400 hover:text-rose-400 p-0.5 rounded hover:bg-white/[0.06] transition-colors"
                  title="Batalkan proses"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="text-[11px] font-mono tabular-nums text-cyan-300 truncate">
              {analysisTimeStr} • {analysisStepLabel}
            </div>
            <div className="w-full bg-slate-800 h-1 rounded-full overflow-hidden">
              <div className="bg-cyan-400 h-full w-4/5 rounded-full" />
            </div>
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="p-4 space-y-3 border-t border-white/[0.06]">
        {/* AI Mode Info */}
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full text-left p-3 rounded-lg bg-[#141415] border border-white/[0.08] hover:border-white/[0.16] transition-colors space-y-1 cursor-pointer"
          title="Buka Wizard Pemasangan AI"
        >
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 shrink-0" aria-hidden="true" />
            <span className="text-xs font-medium text-zinc-100 truncate">{activeAi.label}</span>
          </div>
          <div className="text-[11px] text-zinc-400 leading-snug line-clamp-2">
            {activeAi.desc}
          </div>
        </button>

        {/* Action icons */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              const next = tema === 'otomatis' ? 'gelap' : tema === 'gelap' ? 'terang' : 'otomatis';
              onGantiTema?.(next);
            }}
            className="w-full flex items-center justify-between text-xs text-zinc-300 hover:text-zinc-100 transition-colors py-1.5 px-2 rounded-lg hover:bg-white/[0.04]"
          >
            <div className="flex items-center gap-2">
              {tema === 'terang' ? <Sun className="w-3.5 h-3.5 text-zinc-400" /> : <Moon className="w-3.5 h-3.5 text-zinc-400" />}
              <span className="capitalize">Tampilan: {tema || 'otomatis'}</span>
            </div>
            <span className="text-[11px] text-zinc-400 font-medium px-1.5 py-0.5 rounded bg-[#19191b] border border-white/[0.08]">Ganti</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLocalNotice('Clip.in berjalan lokal. Tutup jendela untuk berhenti.');
              window.setTimeout(() => setLocalNotice(''), 3500);
            }}
            className="w-full flex items-center gap-2 text-xs text-zinc-400 hover:text-rose-400 transition-colors py-1.5 px-2 rounded-lg hover:bg-white/[0.04]"
          >
            <Power className="w-3.5 h-3.5" />
            <span>Matikan Clip.in</span>
          </button>
        </div>

        {localNotice && (
          <div className="px-2.5 py-2 rounded-lg bg-[#19191b] border border-white/[0.1] text-[11px] text-zinc-300 leading-snug">
            {localNotice}
          </div>
        )}

        <div className="px-2 text-[11px] text-zinc-500">
          Clip.in Studio Lokal
        </div>
      </div>
    </aside>

      {/* Mobile Compact Header (<768px, placed after aside so desktop selectors stay primary) */}
      <header className="md:hidden order-first w-full bg-[#111113] border-b border-white/[0.08] px-3 py-2 flex items-center justify-between gap-2 shrink-0 select-none">
        <button
          type="button"
          onClick={() => onSelectView('beranda')}
          className="flex items-center gap-2 shrink-0 cursor-pointer rounded px-1 py-0.5"
        >
          <img src="/logo.png" alt="Clip.in" className="dark-logo h-6 w-6 object-contain" />
          <img src="/logo-light.png" alt="Clip.in" className="light-logo h-6 w-6 object-contain" />
          <span className="font-semibold text-sm text-zinc-100 brand-text">
            Clip<span className="text-cyan-400">.in</span>
          </span>
        </button>

        <nav className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {mobileItems.map((item) => {
            const Icon = item.icon;
            const active = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'studio-seg-active font-medium'
                    : 'text-zinc-400 hover:text-zinc-100 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>
    </>
  );
};
