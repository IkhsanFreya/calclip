import { useState, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import { Sidebar, MainView } from './components/Sidebar';
import { LayarBeranda } from './components/LayarBeranda';

const LayarKlip = lazy(() =>
  import('./components/LayarKlip').then((m) => ({ default: m.LayarKlip }))
);
const LayarMotion = lazy(() =>
  import('./components/LayarMotion').then((m) => ({ default: m.LayarMotion }))
);
const LayarRiwayat = lazy(() =>
  import('./components/LayarRiwayat').then((m) => ({ default: m.LayarRiwayat }))
);
const LayarPengaturan = lazy(() =>
  import('./components/LayarPengaturan').then((m) => ({ default: m.LayarPengaturan }))
);
const ModalPengaturan = lazy(() =>
  import('./components/ModalPengaturan').then((m) => ({ default: m.ModalPengaturan }))
);

import {
  DetectedTarget,
  KineticStyleId,
  ReframingMode,
  ReframingState,
  SubtitleSegment,
  TelemetryMetrics,
  VideoSourceMeta,
  ViralMoment,
} from './types/klipflow';

import { subtitleEngine } from './engine/subtitleEngine';
import { hookScorer } from './engine/hookScorer';
import { telemetryAudit } from './engine/telemetryAudit';

export function App() {
  const [currentView, setCurrentView] = useState<MainView>('beranda');
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [activeKlipProject, setActiveKlipProject] = useState<string | null>(null);
  const [resetNonce, setResetNonce] = useState<number>(0);
  const handleClearActiveProject = useCallback(() => {
    setActiveKlipProject(null);
  }, []);

  // Real-time analysis status for sidebar widget
  const [analysisInfo, setAnalysisInfo] = useState<{
    isAnalyzing: boolean;
    timeStr: string;
    stepLabel: string;
    statusTitle?: string;
  }>({
    isAnalyzing: false,
    timeStr: '00:00',
    stepLabel: '',
    statusTitle: 'Menganalisis video',
  });

  // Deteksi pertama kali pakai (First-time onboarding wizard)
  useEffect(() => {
    fetch('/api/sistem-detail')
      .then((r) => r.json())
      .then((data) => {
        const sudah = data?.wizard_selesai || localStorage.getItem('calclip_wizard_selesai') === 'true';
        if (!sudah) {
          setIsSettingsModalOpen(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleAnalysisStateChange = useCallback(
    (isAnalyzing: boolean, timeStr: string, stepLabel: string, statusTitle?: string) => {
      setAnalysisInfo((prev) => {
        if (
          prev.isAnalyzing === isAnalyzing &&
          prev.timeStr === timeStr &&
          prev.stepLabel === stepLabel &&
          prev.statusTitle === (statusTitle || (isAnalyzing ? 'Menganalisis video' : undefined))
        ) {
          return prev;
        }
        return {
          isAnalyzing,
          timeStr,
          stepLabel,
          statusTitle: statusTitle || (isAnalyzing ? 'Menganalisis video' : undefined),
        };
      });
    },
    []
  );

  // Adaptive job monitor: 1s while active, 5s while idle, paused when tab/window is hidden
  useEffect(() => {
    let mulai = 0;
    let idLalu: number | null = null;
    let timerId: number | null = null;
    let cancelled = false;
    const formatMmss = (d: number) =>
      `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(Math.floor(d % 60)).padStart(2, '0')}`;

    const scheduleNext = (ms: number) => {
      if (cancelled) return;
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(checkJob, ms);
    };

    const checkJob = async () => {
      if (cancelled) return;
      if (document.hidden) {
        return;
      }
      let nextMs = 5000;
      try {
        const res = await fetch('/api/status');
        if (res.ok) {
          const s = await res.json();
          const jalan = s.status === 'jalan';
          if (!jalan) {
            idLalu = null;
          } else {
            nextMs = 1000;
            if (s.id !== idLalu) {
              idLalu = s.id;
              mulai = Date.now();
            }

            const JENIS: Record<string, string> = {
              klip: 'Menganalisis video',
              render: 'Merender klip',
              motion: 'Membuat video motion',
              pasang: 'Memasang komponen',
              suara: 'Menyiapkan suara',
            };
            const statusTitle = JENIS[s.jenis] || 'Bekerja';
            const akhir = (s.log || []).filter((l: string) => l.startsWith('•')).pop() || '';
            const stepLabel = akhir.replace(/^•\s*/, '').slice(0, 45) || 'Memproses...';
            const timeStr = formatMmss((Date.now() - mulai) / 1000);

            setAnalysisInfo({
              isAnalyzing: true,
              timeStr,
              stepLabel,
              statusTitle,
            });
          }
        }
      } catch {}
      scheduleNext(nextMs);
    };

    const onVisibility = () => {
      if (!document.hidden) {
        checkJob();
      } else if (timerId !== null) {
        window.clearTimeout(timerId);
        timerId = null;
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    checkJob();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(16.0);

  // Video source state
  const [currentSource, setCurrentSource] = useState<VideoSourceMeta>({
    id: 'demo-procedural',
    name: 'KlipFlow AI — Multi-Target Speech & Slide Presentation Demo',
    duration: 16.0,
    width: 1920,
    height: 1080,
    aspectRatio: 16 / 9,
    isDemo: true,
  });

  const [uploadedVideoUrl, setUploadedVideoUrl] = useState<string | null>(null);
  const videoElemRef = useRef<HTMLVideoElement | null>(null);

  // Algorithmic state
  const [activeMode, setActiveMode] = useState<ReframingMode>('SPEAKER_FOLLOW');
  const [isKalmanEnabled, setIsKalmanEnabled] = useState<boolean>(() => {
    try {
      const cfg = localStorage.getItem('calclip-studio-config');
      if (cfg) {
        const p = JSON.parse(cfg);
        if (typeof p.klip_kalman_filter === 'boolean') return p.klip_kalman_filter;
      }
    } catch {}
    return true;
  });
  const [showOverlays, setShowOverlays] = useState<boolean>(true);
  const [isSafeZoneEnabled, setIsSafeZoneEnabled] = useState<boolean>(true);

  // Sync isKalmanEnabled with calclip-studio-config when settings change or navigating views
  useEffect(() => {
    const syncKalman = () => {
      try {
        const cfg = localStorage.getItem('calclip-studio-config');
        if (cfg) {
          const p = JSON.parse(cfg);
          if (typeof p.klip_kalman_filter === 'boolean') {
            setIsKalmanEnabled(p.klip_kalman_filter);
          }
        }
      } catch {}
    };
    syncKalman();
    window.addEventListener('storage', syncKalman);
    return () => window.removeEventListener('storage', syncKalman);
  }, [currentView]);

  // Subtitle styling state
  const [activeStyle, setActiveStyle] = useState<KineticStyleId>('KotakHijau');
  const [fontSize, setFontSize] = useState<number>(32);
  const [segments, setSegments] = useState<SubtitleSegment[]>(subtitleEngine.getSegments());

  // Moments & Telemetry (static defaults; LayarKlip drives its own live video/canvas loop)
  const [viralMoments, setViralMoments] = useState<ViralMoment[]>(() =>
    hookScorer.detectViralMoments(subtitleEngine.getSegments(), 16.0)
  );
  const [selectedMoment, setSelectedMoment] = useState<ViralMoment | null>(() => {
    const initial = hookScorer.detectViralMoments(subtitleEngine.getSegments(), 16.0);
    return initial[0] || null;
  });
  const [telemetry] = useState<TelemetryMetrics>(
    telemetryAudit.getLiveTelemetry(60, 2.8, 0.42, true)
  );

  const [reframingState] = useState<ReframingState>({
    mode: 'SPEAKER_FOLLOW',
    targetMode: 'SPEAKER_FOLLOW',
    cropBox: { x: 0.34, y: 0, width: 0.3164, height: 1.0 },
    rawTargetCenter: [0.5, 0.5],
    smoothedCenter: [0.5, 0.5],
    velocity: [0, 0],
    isSplitScreenActive: false,
    splitRatio: 0.58,
    activeSpeakerId: 1,
    activeObjectId: null,
    cameraJitterRaw: 2.84,
    cameraJitterKalman: 0.42,
    panProgress: 0,
    safeZoneOffset: 1,
  });

  const [activeTargets] = useState<DetectedTarget[]>([]);

  // Legacy canvas refs kept for LayarKlip prop compatibility
  const canvas9x16Ref = useRef<HTMLCanvasElement | null>(null);
  const source16x9Ref = useRef<HTMLCanvasElement | null>(null);

  // Export State
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [exportProgress, setExportProgress] = useState<number>(0);

  const currentTimeRef = useRef<number>(0);

  // Theme Management (Otomatis / Gelap / Terang)
  const [tema, setTema] = useState<'otomatis' | 'gelap' | 'terang'>(() => {
    return (localStorage.getItem('calclip-theme') as any) || 'otomatis';
  });

  useEffect(() => {
    const terapkan = (t: 'otomatis' | 'gelap' | 'terang') => {
      localStorage.setItem('calclip-theme', t);
      const root = document.documentElement;
      const body = document.body;
      let isDark = true;
      if (t === 'terang') {
        isDark = false;
      } else if (t === 'gelap') {
        isDark = true;
      } else {
        isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      }

      if (isDark) {
        root.classList.add('dark');
        root.classList.remove('light');
        body.classList.add('dark');
        body.classList.remove('light');
      } else {
        root.classList.remove('dark');
        root.classList.add('light');
        body.classList.remove('dark');
        body.classList.add('light');
      }
    };

    terapkan(tema);

    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const listener = () => {
      if (tema === 'otomatis') terapkan('otomatis');
    };
    mq.addEventListener('change', listener);
    return () => mq.removeEventListener('change', listener);
  }, [tema]);

  useEffect(() => {
    const handler = (e: any) => {
      if (e.detail) setTema(e.detail);
    };
    window.addEventListener('ganti-tema', handler);
    return () => window.removeEventListener('ganti-tema', handler);
  }, []);

  // Handle uploaded video file
  const handleUploadFile = (file: File) => {
    const url = URL.createObjectURL(file);
    setUploadedVideoUrl(url);

    const video = document.createElement('video');
    video.src = url;
    video.crossOrigin = 'anonymous';
    video.playsInline = true;
    video.muted = false;

    video.onloadedmetadata = () => {
      setDuration(video.duration);
      setCurrentSource({
        id: `upload-${Date.now()}`,
        name: file.name,
        duration: video.duration,
        width: video.videoWidth || 1920,
        height: video.videoHeight || 1080,
        aspectRatio: (video.videoWidth || 1920) / (video.videoHeight || 1080),
        isDemo: false,
        url,
      });
      currentTimeRef.current = 0;
      setCurrentTime(0);

      const newMoments = hookScorer.detectViralMoments(segments, video.duration);
      setViralMoments(newMoments);
      if (newMoments.length > 0) {
        setSelectedMoment(newMoments[0]);
      }

      setCurrentView('klip');
      setIsPlaying(true);
    };

    videoElemRef.current = video;
  };

  const handleLoadYouTubeUrl = (url: string, title?: string, clipCount: number = 5) => {
    if (uploadedVideoUrl) {
      URL.revokeObjectURL(uploadedVideoUrl);
      setUploadedVideoUrl(null);
    }
    if (videoElemRef.current) {
      videoElemRef.current.pause();
      videoElemRef.current = null;
    }
    const cleanTitle = title || 'Video Presentasi & Wawancara KlipFlow';
    setCurrentSource({
      id: `yt-${Date.now()}`,
      name: cleanTitle,
      duration: 16.0,
      width: 1920,
      height: 1080,
      aspectRatio: 16 / 9,
      isDemo: true,
      url,
    });

    // Detect viral moments
    const allMoments = hookScorer.detectViralMoments(segments, 16.0);
    const sliced = allMoments.slice(0, Math.min(clipCount, allMoments.length));
    setViralMoments(sliced);
    if (sliced.length > 0) {
      setSelectedMoment(sliced[0]);
      currentTimeRef.current = sliced[0].startTime;
      setCurrentTime(sliced[0].startTime);
      setActiveMode(sliced[0].recommendedMode);
    }

    setCurrentView('klip');
    setIsPlaying(true);
  };

  const handleSelectMoment = (moment: ViralMoment) => {
    setSelectedMoment(moment);
    currentTimeRef.current = moment.startTime;
    setCurrentTime(moment.startTime);
    setActiveMode(moment.recommendedMode);
    setIsPlaying(true);
  };

  // Subtitle operations
  const handleUpdateWord = (
    segmentId: string,
    wordId: string,
    newText: string,
    newStart?: number,
    newEnd?: number,
    isHighlighted?: boolean
  ) => {
    subtitleEngine.updateWord(segmentId, wordId, newText, newStart, newEnd, isHighlighted);
    setSegments([...subtitleEngine.getSegments()]);
  };

  const handleExportSRT = () => {
    const srtText = subtitleEngine.exportToSRT();
    const blob = new Blob([srtText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Clip.in_Subtitles_${Date.now()}.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Note: Unused 60 FPS background procedural canvas loop removed;
  // LayarKlip and LayarMotion manage their own active playback render loops only while mounted.

  // Video Exporter
  const handleExportVideo = useCallback(() => {
    const c9x16 = canvas9x16Ref.current;
    if (!c9x16 || isExporting) return;

    setIsExporting(true);
    setExportProgress(0);

    try {
      const stream = c9x16.captureStream(60);
      const recorder = new MediaRecorder(stream, {
        mimeType: 'video/webm;codecs=vp9',
        videoBitsPerSecond: 6000000,
      });

      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = () => {
        const fullBlob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(fullBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Clip.in_9x16_Output_${Date.now()}.webm`;
        a.click();
        URL.revokeObjectURL(url);
        setIsExporting(false);
        setExportProgress(100);
      };

      recorder.start();

      const exportTotalMs = 4000;
      const exportInterval = setInterval(() => {
        setExportProgress((prev) => {
          if (prev >= 95) {
            clearInterval(exportInterval);
            recorder.stop();
            return 100;
          }
          return prev + 15;
        });
      }, exportTotalMs / 7);
    } catch (err) {
      console.error('MediaRecorder error:', err);
      setIsExporting(false);
    }
  }, [isExporting]);

  return (
    <div className="h-screen max-h-screen overflow-hidden bg-[#0f0f10] text-zinc-100 flex flex-col font-sans select-none antialiased">
      {/* Main App Layout: Left Sidebar + Right Content */}
      <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
        {/* Left Sidebar */}
        <Sidebar
          currentView={currentView}
          onSelectView={(view) => setCurrentView(view)}
          onOpenSettings={() => setIsSettingsModalOpen(true)}
          isAnalyzing={analysisInfo.isAnalyzing}
          analysisTimeStr={analysisInfo.timeStr}
          analysisStepLabel={analysisInfo.stepLabel}
          statusTitle={analysisInfo.statusTitle}
          tema={tema}
          onGantiTema={(t) => setTema(t)}
          onCancelAnalysis={async () => {
            try {
              await fetch('/api/batal', { method: 'POST' });
            } catch {}
            setAnalysisInfo({
              isAnalyzing: false,
              timeStr: '00:00',
              stepLabel: '',
              statusTitle: 'Menganalisis video',
            });
            window.dispatchEvent(new CustomEvent('reset-proyek-klip'));
          }}
        />

        {/* Right Content Area */}
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">
          {currentView === 'beranda' && (
            <LayarBeranda
              onBukaKlip={(nama) => {
                if (nama) {
                  setActiveKlipProject(nama);
                } else {
                  setActiveKlipProject(null);
                  setResetNonce((n) => n + 1);
                }
                setCurrentView('klip');
              }}
              onBukaMotion={() => setCurrentView('motion')}
              totalKlipCount={viralMoments.length}
            />
          )}

          <Suspense
            fallback={
              <div className="flex-1 flex items-center justify-center bg-[#0f0f10] text-xs font-mono text-zinc-400">
                Memuat ruang kerja...
              </div>
            }
          >
            {currentView === 'klip' && (
              <LayarKlip
                initialProjectNama={activeKlipProject}
                resetNonce={resetNonce}
                onClearActiveProject={handleClearActiveProject}
                currentSource={currentSource}
                viralMoments={viralMoments}
                selectedMoment={selectedMoment}
                onSelectMoment={handleSelectMoment}
                onUploadFile={handleUploadFile}
                onLoadYouTubeUrl={handleLoadYouTubeUrl}
                onAnalysisStateChange={handleAnalysisStateChange}
                currentTime={currentTime}
                duration={duration}
                isPlaying={isPlaying}
                onTogglePlay={() => setIsPlaying(!isPlaying)}
                onSeek={(t) => {
                  currentTimeRef.current = t;
                  setCurrentTime(t);
                  if (videoElemRef.current) videoElemRef.current.currentTime = t;
                }}
                onReset={() => {
                  currentTimeRef.current = 0;
                  setCurrentTime(0);
                  if (videoElemRef.current) videoElemRef.current.currentTime = 0;
                }}
                reframingState={reframingState}
                activeMode={activeMode}
                onSetMode={(m) => setActiveMode(m)}
                isKalmanEnabled={isKalmanEnabled}
                onToggleKalman={() => setIsKalmanEnabled(!isKalmanEnabled)}
                showOverlays={showOverlays}
                onToggleOverlays={() => setShowOverlays(!showOverlays)}
                isSafeZoneEnabled={isSafeZoneEnabled}
                onToggleSafeZone={() => setIsSafeZoneEnabled(!isSafeZoneEnabled)}
                activeStyle={activeStyle}
                onSetStyle={(st) => {
                  setActiveStyle(st);
                  subtitleEngine.setStyle(st);
                }}
                fontSize={fontSize}
                onSetFontSize={(sz) => setFontSize(sz)}
                canvas9x16Ref={canvas9x16Ref}
                source16x9Ref={source16x9Ref}
                activeTargets={activeTargets}
                currentSegment={subtitleEngine.getCurrentSegment(currentTime).segment}
                segments={segments}
                onUpdateWord={handleUpdateWord}
                onExportVideo={handleExportVideo}
                isExporting={isExporting}
                exportProgress={exportProgress}
                onExportSRT={handleExportSRT}
                telemetry={telemetry}
              />
            )}

            {currentView === 'motion' && <LayarMotion />}

            {currentView === 'riwayat' && (
              <LayarRiwayat
                onBukaProyek={(nama) => {
                  setActiveKlipProject(nama);
                  setCurrentView('klip');
                  window.dispatchEvent(new CustomEvent('buka-proyek-klip', { detail: nama }));
                }}
                onNavigateKlip={() => setCurrentView('klip')}
              />
            )}

            {currentView === 'pengaturan' && (
              <LayarPengaturan onOpenWizard={() => setIsSettingsModalOpen(true)} />
            )}
          </Suspense>
        </main>
      </div>

      {/* Setup Wizard / Settings Modal */}
      {isSettingsModalOpen && (
        <Suspense fallback={null}>
          <ModalPengaturan
            isOpen={isSettingsModalOpen}
            onClose={() => setIsSettingsModalOpen(false)}
            onNavigateKlip={() => setCurrentView('klip')}
            onNavigateMotion={() => setCurrentView('motion')}
          />
        </Suspense>
      )}
    </div>
  );
}

export default App;
