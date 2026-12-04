import React, { useState, useEffect, useRef } from 'react';
import {
  Play,
  Pause,
  Download,
  Loader2,
  Film,
  FolderOpen,
  MessageSquare,
  ChevronDown,
  RefreshCw,
  ArrowUp,
  Volume2,
  VolumeX,
  Paperclip,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  X,
  Bot,
  Cpu,
  Search,
  Settings,
  Check,
  Filter,
  Trash2,
  PanelLeft,
  Palette,
  Calendar,
  Layers,
  Share2,
  Copy,
} from 'lucide-react';
import {
  MotionStageEngine,
  BUILTIN_MOTION_STYLES,
  MotionStyleSpec,
} from './MotionStageEngine';

export interface MotionScene {
  judul: string;
  teks: string;
  kunci: string[];
  ikon?: string;
  badge?: string;
  layout?: string;
  angka?: string;
  poin?: string[];
  aksen?: string;
  gambar?: string;
  durasi?: number;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  agent?: string;
  model?: string;
  timestamp: string;
  steps?: string[];
  commandsRun?: string;
  assets?: string[];
  naskah?: {
    judul: string;
    handle: string;
    adegan: MotionScene[];
  };
  topicChoices?: { judul: string; gaya: string; alasan: string }[];
  suggestions?: string[];
}

export interface MotionSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  agentId: string;
  model: string;
  styleId?: string;
  messages: ChatMessage[];
  scenes: MotionScene[];
  audioPreviewUrl?: string | null;
  renderedVideoUrl?: string | null;
  previewMode?: 'live' | 'mp4';
}

export interface AgentOption {
  id: string;
  name: string;
  isInstalled: boolean;
  statusLabel: string;
  defaultModel: string;
  models: string[];
}

const DEFAULT_AGENTS: AgentOption[] = [
  {
    id: 'gemini',
    name: 'Gemini API Studio',
    isInstalled: true,
    statusLabel: 'Terhubung',
    defaultModel: 'google/gemini-2.5-flash-lite',
    models: [
      'google/gemini-2.5-flash-lite',
      'google/gemini-2.5-flash',
    ],
  },
  {
    id: 'opencode',
    name: 'opencode',
    isInstalled: true,
    statusLabel: 'Terpasang',
    defaultModel: 'opencode/deepseek-v4.1-flash-free',
    models: [
      'opencode/deepseek-v4.1-flash-free',
      'opencode/beam-free',
      'opencode/nemotron-3.5-lightning-free',
      'opencode/mimo-v2.6-flash-free',
      'google/gemini-2.5-flash-lite',
      'opencode/qwen3.5-plus',
      'opencode/claude-sonnet-4-5',
    ],
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    isInstalled: true,
    statusLabel: 'Terpasang',
    defaultModel: 'anthropic/claude-3-7-sonnet',
    models: [
      'anthropic/claude-3-7-sonnet',
      'anthropic/claude-3-5-haiku',
    ],
  },
  {
    id: 'ollama',
    name: 'Ollama LLM',
    isInstalled: true,
    statusLabel: 'Model Lokal',
    defaultModel: 'gemma3:4b',
    models: [
      'gemma3:4b',
      'llama3.2:3b',
      'qwen2.5:7b',
      'deepseek-r1:8b',
    ],
  },
  {
    id: 'lokal',
    name: 'AI Lokal (Heuristik)',
    isInstalled: true,
    statusLabel: 'Offline',
    defaultModel: 'Clip.in Heuristik Skripsi',
    models: [
      'Clip.in Heuristik Skripsi',
    ],
  },
  {
    id: 'codex',
    name: 'Codex',
    isInstalled: false,
    statusLabel: 'Belum terpasang',
    defaultModel: 'openai/gpt-4o',
    models: [
      'openai/gpt-4o',
      'openai/gpt-4o-mini',
    ],
  },
  {
    id: 'api-sendiri',
    name: 'API sendiri',
    isInstalled: true,
    statusLabel: 'Terhubung',
    defaultModel: 'deepseek/deepseek-chat',
    models: [
      'deepseek/deepseek-chat',
      'deepseek/deepseek-reasoner',
      'openai/gpt-4o',
    ],
  },
];

// Waveform amplitude distribution bars
const WAVEFORM_BARS = [
  25, 40, 70, 50, 85, 95, 60, 45, 80, 100, 75, 40, 55, 90, 85, 30, 65, 90, 95, 70,
  50, 80, 100, 85, 60, 45, 75, 90, 100, 65, 40, 70, 85, 95, 50, 35, 60, 80, 75, 45,
  60, 85, 55, 30, 20
];


export const LayarMotion: React.FC = () => {
  // Navigation Tabs: 01 Chat, 02 Video, 03 Gaya, 04 Jadwal (Tayang Studio Overpowered Suite)
  const [activeTab, setActiveTab] = useState<'chat' | 'videos' | 'styles' | 'schedule'>('chat');
  const [activeProjectTitle, setActiveProjectTitle] = useState('Video Baru');
  const [selectedStyleId, setSelectedStyleId] = useState<string>('atlas-journey');
  const [isStyleMenuOpen, setIsStyleMenuOpen] = useState<boolean>(false);
  const [styleCategoryFilter, setStyleCategoryFilter] = useState<string>('Semua');
  const [customStyles, setCustomStyles] = useState<MotionStyleSpec[]>([]);
  const [isCopyStyleModalOpen, setIsCopyStyleModalOpen] = useState<boolean>(false);
  const [copyStyleForm, setCopyStyleForm] = useState({
    name: '',
    sourceUrl: '',
    basedOn: 'atlas-journey',
    tagline: '',
    cameraRule: '',
    accent: '#06b6d4',
  });

  // Attached Frame Chip (+ Send frame) & Layers Toggle
  const [attachedFrame, setAttachedFrame] = useState<{
    frame: number;
    timeStr: string;
    sceneIndex: number;
    sceneTitle: string;
  } | null>(null);
  const [showLayersTrack, setShowLayersTrack] = useState<boolean>(true);

  // Schedule & Post Dialog State
  const [scheduleItems, setScheduleItems] = useState<any[]>([]);
  const [isPostModalOpen, setIsPostModalOpen] = useState<boolean>(false);
  const [postForm, setPostForm] = useState({
    title: '',
    description: '',
    hashtags: 'clipin, edukasi, shorts, faktaunik',
    at: '',
  });

  // Session History State (Gemini & Tayang Studio Style)
  const [sessions, setSessions] = useState<MotionSession[]>(() => {
    try {
      const saved = localStorage.getItem('calclip_motion_sessions_v1');
      if (saved !== null) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          // Bersihkan riwayat dummy lawas (sess-1 s/d sess-5) secara permanen
          const cleaned = parsed.filter(
            (s: any) =>
              s &&
              s.id !== 'sess-1' &&
              s.id !== 'sess-2' &&
              s.id !== 'sess-3' &&
              s.id !== 'sess-4' &&
              s.id !== 'sess-5'
          );
          if (cleaned.length !== parsed.length) {
            try {
              localStorage.setItem('calclip_motion_sessions_v1', JSON.stringify(cleaned));
            } catch {}
          }
          return cleaned;
        }
      }
    } catch {}
    return [];
  });
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = useState(true);
  const [historyFilter, setHistoryFilter] = useState<'semua' | 'hari-ini' | '7-hari' | '30-hari'>('semua');
  const [isFilterMenuOpen, setIsFilterMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchInputOpen, setIsSearchInputOpen] = useState(false);

  // Agent & Model Selector State (Matching Tayang Studio)
  const [agents, setAgents] = useState<AgentOption[]>(DEFAULT_AGENTS);
  const [selectedAgentId, setSelectedAgentId] = useState<string>('opencode');
  const [selectedModel, setSelectedModel] = useState<string>('opencode/deepseek-v4.1-flash-free');
  const [isAgentMenuOpen, setIsAgentMenuOpen] = useState(false);
  const [isModelMenuOpen, setIsModelMenuOpen] = useState(false);
  const [modelSearchQuery, setModelSearchQuery] = useState('');

  // Connect Token Modal State
  const [isConnectModalOpen, setIsConnectModalOpen] = useState(false);
  const [connectingProvider, setConnectingProvider] = useState<string>('gemini');
  const [tokenInput, setTokenInput] = useState('');
  const [modelCustomInput, setModelCustomInput] = useState('');
  const [baseUrlInput, setBaseUrlInput] = useState('');
  const [connectMessage, setConnectMessage] = useState<{ text: string; ok: boolean } | null>(null);

  // Visual Scene State (Fresh session: empty until prompt sent)
  const [scenes, setScenes] = useState<MotionScene[]>([]);

  // Conversational CUI State (Fresh session: empty until prompt sent)
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [promptInput, setPromptInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Video Player & Preview State
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSceneIdx, setCurrentSceneIdx] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPreviewOpen, setIsPreviewOpen] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [fontScale, setFontScale] = useState<number>(1.0);
  const [colorThemeIdx, setColorThemeIdx] = useState<number>(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isSpeechEnabled, setIsSpeechEnabled] = useState(true);
  const [selectedVoice, setSelectedVoice] = useState<'id-ID-GadisNeural' | 'id-ID-ArdiNeural'>('id-ID-ArdiNeural');
  const [previewMode, setPreviewMode] = useState<'live' | 'mp4'>('live');
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);

  // Video Render & Export State
  const [isRendering, setIsRendering] = useState(false);
  const [renderProgressTeks, setRenderProgressTeks] = useState('');
  const [renderedVideoUrl, setRenderedVideoUrl] = useState<string | null>(null);
  const [lastProyekNama, setLastProyekNama] = useState<string | null>(null);

  // Saved Projects List State
  const [motionProjects, setMotionProjects] = useState<any[]>([]);
  const [isLoadingProjects, setIsLoadingProjects] = useState(false);

  // Raw JSON Modal Toggle
  const [isJsonModalOpen, setIsJsonModalOpen] = useState(false);
  const [jsonInput, setJsonInput] = useState('');

  // Active Skills Summary (clip-in-studio selalu aktif + kustom) & Load Custom Styles + Schedule
  const [activeSkillNames, setActiveSkillNames] = useState<string[]>(['clip-in-studio']);
  const muatStylesDanJadwal = () => {
    fetch('/api/motion/styles')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.kustom)) setCustomStyles(d.kustom);
      })
      .catch(() => {});
    fetch('/api/motion/schedule')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.items)) setScheduleItems(d.items);
      })
      .catch(() => {});
  };
  useEffect(() => {
    fetch('/api/skills')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          const names: string[] = ['clip-in-studio'];
          if (Array.isArray(d.kustom)) {
            d.kustom.forEach((k: any) => {
              if (k && k.enabled && k.name) names.push(k.name);
            });
          }
          setActiveSkillNames(names);
        }
      })
      .catch(() => {});
    muatStylesDanJadwal();
  }, []);

  const allStyles: MotionStyleSpec[] = [...customStyles, ...BUILTIN_MOTION_STYLES];
  const activeStyleSpec =
    allStyles.find((st) => st.id === selectedStyleId) ||
    BUILTIN_MOTION_STYLES.find((st) => st.id === (customStyles.find((c) => c.id === selectedStyleId) as any)?.basedOn) ||
    BUILTIN_MOTION_STYLES[0];
  const effectiveRenderStyleId =
    BUILTIN_MOTION_STYLES.some((b) => b.id === selectedStyleId)
      ? selectedStyleId
      : (customStyles.find((c) => c.id === selectedStyleId) as any)?.basedOn || 'atlas-journey';

  const activeAgent = agents.find((a) => a.id === selectedAgentId) || agents[0];

  const [mp4RealDuration, setMp4RealDuration] = useState<number>(0);

  // Per-scene cumulative timings synchronized with spoken word count / MP4 duration
  const rawTimings = (() => {
    let cursor = 0;
    return scenes.map((sc) => {
      const wordsCount = (sc.teks || '').split(/\s+/).filter(Boolean).length;
      const dur = Math.max(2.8, sc.durasi || Number((wordsCount / 2.35 + 0.35).toFixed(2)));
      const start = cursor;
      cursor += dur;
      return { start, end: cursor, dur };
    });
  })();
  const rawSum = rawTimings.length > 0 ? rawTimings[rawTimings.length - 1].end : 0;
  const scaleFactor =
    previewMode === 'mp4' && mp4RealDuration > 1 && rawSum > 0 ? mp4RealDuration / rawSum : 1;
  const sceneTimings = rawTimings.map((t) => ({
    start: t.start * scaleFactor,
    end: t.end * scaleFactor,
    dur: t.dur * scaleFactor,
  }));
  const totalDurasi = sceneTimings.length > 0 ? sceneTimings[sceneTimings.length - 1].end : 0;
  const findSceneIndexAt = (sec: number) => {
    for (let i = 0; i < sceneTimings.length; i++) {
      if (sec < sceneTimings[i].end - 0.01) return i;
    }
    return Math.max(0, sceneTimings.length - 1);
  };
  const activeTiming = sceneTimings[currentSceneIdx] || { start: 0, end: 5, dur: 5 };
  const activeSceneProgress = Math.max(
    0,
    Math.min(1, (currentTime - activeTiming.start) / Math.max(0.5, activeTiming.dur))
  );
  const currentFrameNumber = Math.floor(currentTime * 30);

  // Timecode formatting helper: 0:10.56 / 0:54.36
  const formatTimecode = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = Math.floor(sec % 60);
    const hundredths = Math.floor((sec % 1) * 100);
    return `${mins}:${secs.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
  };

  // Load Models from OpenCode API
  const muatModelOpencode = async () => {
    try {
      const res = await fetch('/api/model-opencode');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.model) && data.model.length > 0) {
          setAgents((prev) =>
            prev.map((ag) => {
              if (ag.id === 'opencode') {
                return {
                  ...ag,
                  models: Array.from(new Set([...ag.models, ...data.model.slice(0, 50)])),
                };
              }
              return ag;
            })
          );
        }
      }
    } catch {}
  };

  // Load Projects from Backend
  const muatProyekMotion = async () => {
    setIsLoadingProjects(true);
    try {
      const res = await fetch('/api/proyek');
      if (res.ok) {
        const data = await res.json();
        const list = (data || []).filter((p: any) => p.jenis === 'motion');
        setMotionProjects(list);
      }
    } catch {
    } finally {
      setIsLoadingProjects(false);
    }
  };

  // Load Studio Settings (Sync with Pengaturan)
  const muatPengaturanStudio = async () => {
    try {
      const res = await fetch('/api/studio/pengaturan');
      if (res.ok) {
        const data = await res.json();
        const p = data?.pengaturan;
        if (p) {
          if (p.agent_default) {
            const mappedAgent = p.agent_default === 'claude' ? 'claude-code' : p.agent_default === 'api_sendiri' ? 'api-sendiri' : p.agent_default;
            setSelectedAgentId(mappedAgent);
          }
          if (p.model_default) {
            setSelectedModel(p.model_default);
          }
          if (p.suara_narator) {
            setSelectedVoice(p.suara_narator);
          }
        }
      }
    } catch {}
  };

  useEffect(() => {
    muatPengaturanStudio();
    muatModelOpencode();
    muatProyekMotion();
  }, []);

  // Save sessions to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('calclip_motion_sessions_v1', JSON.stringify(sessions));
    } catch {}
  }, [sessions]);

  // Filtered session list matching Gemini filter & search
  const now = Date.now();
  const filteredSessions = sessions.filter((s) => {
    if (historyFilter === 'hari-ini') {
      if (now - s.createdAt > 24 * 60 * 60 * 1000) return false;
    } else if (historyFilter === '7-hari') {
      if (now - s.createdAt > 7 * 24 * 60 * 60 * 1000) return false;
    } else if (historyFilter === '30-hari') {
      if (now - s.createdAt > 30 * 24 * 60 * 60 * 1000) return false;
    }
    if (searchQuery.trim()) {
      return s.title.toLowerCase().includes(searchQuery.toLowerCase().trim());
    }
    return true;
  });

  const handleSelectSession = (sess: MotionSession) => {
    setActiveSessionId(sess.id);
    setMessages(sess.messages || []);
    setScenes(sess.scenes || []);
    setActiveProjectTitle(sess.title || 'Video Baru');
    if (sess.agentId) setSelectedAgentId(sess.agentId);
    if (sess.model) setSelectedModel(sess.model);
    setAudioPreviewUrl(sess.audioPreviewUrl || null);
    setRenderedVideoUrl(sess.renderedVideoUrl || null);
    setPreviewMode(sess.renderedVideoUrl ? 'mp4' : 'live');
    handleResetPlayer();
  };

  const handleNewChat = () => {
    setActiveSessionId(null);
    setMessages([]);
    setScenes([]);
    setActiveProjectTitle('Video Baru');
    setAudioPreviewUrl(null);
    setRenderedVideoUrl(null);
    setPreviewMode('live');
    handleResetPlayer();
  };

  const handleDeleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSessions((prev) => {
      const updated = prev.filter((s) => s.id !== id);
      try {
        localStorage.setItem('calclip_motion_sessions_v1', JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (activeSessionId === id) {
      handleNewChat();
    }
  };

  // Filtered model list for selected agent
  const currentAgentModels = activeAgent.models || [];
  const filteredModels = currentAgentModels.filter((m) =>
    m.toLowerCase().includes(modelSearchQuery.toLowerCase())
  );

  // Auto-scroll chat to bottom
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isChatLoading]);

  // Sync JSON string whenever scenes change
  useEffect(() => {
    if (scenes.length > 0) {
      setJsonInput(
        JSON.stringify(
          {
            judul: activeProjectTitle,
            handle: 'calclip.in',
            adegan: scenes,
          },
          null,
          2
        )
      );
    }
  }, [scenes, activeProjectTitle]);

  // Live Player Timer Loop (fallback timer when voice audio element is muted or absent)
  useEffect(() => {
    let interval: ReturnType<typeof setInterval> | null = null;
    const usingAudioClock =
      previewMode === 'live' && Boolean(audioPreviewUrl) && isSpeechEnabled && audioPreviewRef.current && !audioPreviewRef.current.paused;
    if (isPlaying && previewMode === 'live' && totalDurasi > 0 && !usingAudioClock) {
      interval = setInterval(() => {
        setCurrentTime((prev) => {
          const next = prev + 0.05 * playbackSpeed;
          if (next >= totalDurasi) {
            setIsPlaying(false);
            return 0;
          }
          setCurrentSceneIdx(findSceneIndexAt(next));
          return next;
        });
      }, 50);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isPlaying, scenes.length, totalDurasi, previewMode, audioPreviewUrl, isSpeechEnabled, playbackSpeed]);

  // Seek handler
  const handleSeek = (targetSec: number) => {
    if (totalDurasi <= 0) return;
    const clamped = Math.max(0, Math.min(totalDurasi, targetSec));
    setCurrentTime(clamped);
    setCurrentSceneIdx(findSceneIndexAt(clamped));
    if (videoRef.current) {
      videoRef.current.currentTime = clamped;
    }
    if (audioPreviewRef.current && previewMode === 'live') {
      audioPreviewRef.current.currentTime = Math.min(clamped, audioPreviewRef.current.duration || clamped);
    }
  };

  const stepFrame = (deltaFrames: number) => {
    handleSeek(currentTime + deltaFrames / 30);
  };

  const stepSecond = (deltaSec: number) => {
    handleSeek(currentTime + deltaSec);
  };

  const handleSendFrame = () => {
    const sc = scenes[currentSceneIdx] || scenes[0];
    setAttachedFrame({
      frame: currentFrameNumber,
      timeStr: formatTimecode(currentTime),
      sceneIndex: currentSceneIdx,
      sceneTitle: sc?.judul || `Adegan #${currentSceneIdx + 1}`,
    });
  };

  const handlePlayToggle = () => {
    if (isPlaying) {
      setIsPlaying(false);
      if (videoRef.current) videoRef.current.pause();
      if (audioPreviewRef.current) audioPreviewRef.current.pause();
    } else {
      if (currentTime >= totalDurasi - 0.2) {
        handleSeek(0);
      }
      setIsPlaying(true);
      if (videoRef.current) videoRef.current.play().catch(() => {});
      if (audioPreviewRef.current && previewMode === 'live' && isSpeechEnabled) {
        audioPreviewRef.current.play().catch(() => {});
      }
    }
  };

  const handleResetPlayer = () => {
    setIsPlaying(false);
    setCurrentSceneIdx(0);
    setCurrentTime(0);
    if (videoRef.current) videoRef.current.currentTime = 0;
  };

  // Kirim Pesan CUI ke Backend Agent
  const handleSendPrompt = async (teksManual?: string, overrideStyleId?: string) => {
    const teks = (teksManual || promptInput).trim();
    if (!teks || isChatLoading) return;

    // Shortcut instan ganti gaya dari saran cepat tanpa menunggu API jika adegan sudah ada
    const lowCmd = teks.toLowerCase();
    if (scenes.length > 0 && lowCmd.startsWith('ganti gaya ke ')) {
      if (lowCmd.includes('atlas')) setSelectedStyleId('atlas-journey');
      else if (lowCmd.includes('blocky')) setSelectedStyleId('blocky-world');
      else if (lowCmd.includes('whiteboard')) setSelectedStyleId('whiteboard');
      else if (lowCmd.includes('data')) setSelectedStyleId('dataviz');
      else if (lowCmd.includes('swiss')) setSelectedStyleId('swiss-motion');
      setPromptInput('');
      return;
    }

    const styleToUse = overrideStyleId || selectedStyleId;
    if (overrideStyleId) setSelectedStyleId(overrideStyleId);
    const frameSnap = attachedFrame;
    setAttachedFrame(null);

    let targetSessionId = activeSessionId;
    let targetTitle = activeProjectTitle;

    // Create session if starting a new chat
    if (!targetSessionId) {
      targetSessionId = 'sess-' + Date.now();
      targetTitle = teks.length > 40 ? teks.slice(0, 37) + '...' : teks;
      setActiveSessionId(targetSessionId);
      setActiveProjectTitle(targetTitle);

      const newSession: MotionSession = {
        id: targetSessionId,
        title: targetTitle,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        agentId: selectedAgentId,
        model: selectedModel,
        styleId: styleToUse,
        messages: [],
        scenes: [],
        previewMode: 'live',
      };
      setSessions((prev) => [newSession, ...prev]);
    }

    const userMsg: ChatMessage = {
      id: 'u-' + Date.now(),
      sender: 'user',
      text: frameSnap
        ? `[🎯 Frame #${frameSnap.frame} · Adegan #${frameSnap.sceneIndex + 1}: ${frameSnap.sceneTitle}]\n${teks}`
        : teks,
      agent: activeAgent.name,
      model: selectedModel,
      timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setPromptInput('');
    setIsChatLoading(true);

    // Update userMsg in session
    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? { ...s, messages: [...s.messages, userMsg], updatedAt: Date.now() }
          : s
      )
    );

    try {
      const res = await fetch('/api/motion/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pesan: teks,
          model: selectedAgentId,
          model_name: selectedModel,
          suara_id: selectedVoice,
          gaya: styleToUse,
          frame_konteks: frameSnap,
          naskah_lama: {
            judul: activeProjectTitle,
            adegan: scenes,
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        if (data.needs_auth) {
          const agentMsg: ChatMessage = {
            id: 'a-' + Date.now(),
            sender: 'agent',
            text: data.pesan || `Agen ${activeAgent.name} membutuhkan token atau kunci API terhubung.`,
            agent: activeAgent.name,
            timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
            suggestions: ['Hubungkan Token Sekarang', 'Gunakan Gemini CLI', 'Gunakan API Sendiri'],
          };
          setMessages((prev) => [...prev, agentMsg]);
        } else {
          throw new Error(data.pesan || data.galat || 'Gagal memproses prompt');
        }
      } else {
        if (data.tipe === 'video' && data.naskah?.adegan && Array.isArray(data.naskah.adegan)) {
          setJsonInput(JSON.stringify(data.naskah, null, 2));
          setScenes(data.naskah.adegan);
          if (data.naskah.judul) setActiveProjectTitle(data.naskah.judul);
          if (data.audio_preview) setAudioPreviewUrl(data.audio_preview);
          if (data.rendered_video) {
            setRenderedVideoUrl(data.rendered_video);
            setPreviewMode('mp4');
          } else {
            setPreviewMode('live');
          }
          setIsPreviewOpen(true);
          handleResetPlayer();
        } else if (data.tipe === 'chat') {
          // Tangani aksi cepat tanpa merusak adegan yang sudah ada
          const lowT = teks.toLowerCase();
          if (lowT.includes('tempo lebih cepat') || lowT.includes('percepat')) {
            setPlaybackSpeed((prev) => (prev >= 1.5 ? 1.0 : prev + 0.25));
          } else if (lowT.includes('teks lebih besar') || lowT.includes('perbesar teks')) {
            setFontScale((prev) => (prev >= 1.3 ? 1.0 : prev + 0.15));
          } else if (lowT.includes('ganti warna') || lowT.includes('ubah warna')) {
            setColorThemeIdx((prev) => (prev + 1) % 4);
          }
        }

        if (data.gaya && BUILTIN_MOTION_STYLES.some((b) => b.id === data.gaya)) {
          setSelectedStyleId(data.gaya);
        }
        const agentMsg: ChatMessage = {
          id: 'a-' + Date.now(),
          sender: 'agent',
          text: data.penjelasan || 'Rencana konsep video dan adegan telah disiapkan.',
          agent: activeAgent.name,
          model: selectedModel,
          timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          steps: data.eksekusi_langkah,
          commandsRun: data.perintah_info || `Ran 3 commands · generated ${data.naskah?.adegan?.length || 6} scenes · audio ready`,
          assets: data.assets || [],
          naskah: data.naskah,
          topicChoices: Array.isArray(data.pilihan_topik) ? data.pilihan_topik : undefined,
          suggestions: data.saran_cepat || [
            'Ganti gaya ke Atlas Journey',
            'Ganti gaya ke Blocky 3D',
            'Tempo lebih cepat',
            'Render video',
          ],
        };
        setMessages((prev) => [...prev, agentMsg]);

        // Update session in list with final title & scenes
        const finalTitle = data.naskah?.judul || targetTitle;
        setActiveProjectTitle(finalTitle);

        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  title: finalTitle,
                  messages: [...s.messages, agentMsg],
                  scenes: data.naskah?.adegan || s.scenes,
                  audioPreviewUrl: data.audio_preview || s.audioPreviewUrl,
                  renderedVideoUrl: data.rendered_video || s.renderedVideoUrl,
                  previewMode: data.rendered_video ? 'mp4' : 'live',
                  updatedAt: Date.now(),
                }
              : s
          )
        );
      }
    } catch (err: any) {
      const errAgentMsg: ChatMessage = {
        id: 'err-' + Date.now(),
        sender: 'agent',
        text: `Terjadi kendala eksekusi: ${err.message}. Silakan periksa koneksi atau pilih agen lain.`,
        agent: activeAgent.name,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
        suggestions: ['Gunakan Gemini CLI', 'Gunakan API Sendiri'],
      };
      setMessages((prev) => [...prev, errAgentMsg]);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Simpan Token Kunci API
  const handleSaveToken = async () => {
    try {
      const res = await fetch('/api/motion/connect-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: connectingProvider,
          token: tokenInput,
          model: modelCustomInput,
          base_url: baseUrlInput,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setConnectMessage({ text: '✓ Token berhasil disimpan & terhubung!', ok: true });
        setTimeout(() => {
          setIsConnectModalOpen(false);
          setConnectMessage(null);
        }, 1200);
      } else {
        setConnectMessage({ text: data.galat || 'Gagal menyimpan token', ok: false });
      }
    } catch (err: any) {
      setConnectMessage({ text: err.message, ok: false });
    }
  };

  // Render Video Motion ke Remotion MP4
  const handleBuatVideo = async () => {
    if (scenes.length === 0) return;
    setIsRendering(true);
    setRenderProgressTeks('Menyiapkan render video motion 9:16...');
    try {
      const payload = {
        topik: activeProjectTitle,
        gaya: effectiveRenderStyleId,
        naskah: JSON.stringify({
          judul: activeProjectTitle,
          handle: '@clip.in',
          adegan: scenes,
        }),
        suara_id: selectedVoice,
        ai: selectedAgentId,
      };

      const res = await fetch('/api/motion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error('Gagal memulai render');
      const data = await res.json();
      setLastProyekNama(data.proyek);

      // Polling status
      const timer = setInterval(async () => {
        try {
          const sRes = await fetch('/api/status');
          const s = await sRes.json();
          if (s.status === 'selesai' || s.status === 'siap') {
            clearInterval(timer);
            setIsRendering(false);
            setRenderedVideoUrl(`/stream/motion/${data.proyek}/video`);
            setPreviewMode('mp4');
            setRenderProgressTeks('Video Selesai Dirender!');
            muatProyekMotion();
          } else if (s.status === 'gagal') {
            clearInterval(timer);
            setIsRendering(false);
            setRenderProgressTeks('Render Gagal');
          } else {
            const logTerakhir = s.log?.slice(-1)[0] || 'Sedang merender video...';
            setRenderProgressTeks(logTerakhir);
          }
        } catch {
          clearInterval(timer);
          setIsRendering(false);
        }
      }, 1500);
    } catch (err: any) {
      setIsRendering(false);
      setRenderProgressTeks(`Gagal: ${err.message}`);
    }
  };

  const handleBukaFolder = () => {
    if (!lastProyekNama) return;
    fetch('/api/buka-folder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jenis: 'motion', nama: lastProyekNama }),
    }).catch(() => {});
  };

  return (
    <div className="flex-1 min-h-screen motion-studio-root bg-slate-50 dark:bg-[#070b14] text-slate-800 dark:text-slate-100 flex flex-col font-sans select-none overflow-x-hidden">
      
      {/* ── TOP HEADER BAR ── */}
      <header className="h-14 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090e1a] motion-header px-3 sm:px-4 flex items-center justify-between gap-2 shrink-0">
        
        {/* Left: Project Title & Format Subtitle & Panel Toggle */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setIsHistoryOpen(!isHistoryOpen)}
            className={`p-1.5 rounded-xl border transition-colors cursor-pointer shrink-0 ${
              isHistoryOpen
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-700 shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white border-slate-200 dark:border-slate-700/60'
            }`}
            title={isHistoryOpen ? "Sembunyikan Riwayat Sesi" : "Tampilkan Riwayat Sesi"}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-extrabold text-sm text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5 min-w-0">
              <span className="truncate max-w-[115px] xl:max-w-[180px]" title={activeProjectTitle || 'Chat Baru'}>
                {activeProjectTitle || 'Chat Baru'}
              </span>
            </span>
          </div>
          <div className="hidden 2xl:flex items-center gap-1.5 text-[11px] font-mono text-slate-500 dark:text-slate-400 border-l border-slate-300 dark:border-slate-700/60 pl-3 whitespace-nowrap">
            {scenes.length > 0 ? (
              <>
                <span>Explainer</span>
                <span className="text-slate-600">•</span>
                <span className="text-cyan-600 dark:text-cyan-400 font-semibold">9:16</span>
                <span className="text-slate-600">•</span>
                <span className="text-slate-400 font-medium font-mono">{activeAgent.name}</span>
              </>
            ) : (
              <span className="text-slate-400 dark:text-slate-500 italic">Belum ada video terlampir</span>
            )}
          </div>
        </div>

        {/* Center: Tabs matching Tayang Studio (01 Chat, 02 Video, 03 Gaya, 04 Jadwal) */}
        <div className="flex items-center motion-tabs-container bg-slate-100 dark:bg-[#05080e] p-1 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0 whitespace-nowrap">
          <button
            onClick={() => setActiveTab('chat')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'chat'
                ? 'motion-tab-btn-active bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-xs'
                : 'motion-tab-btn-inactive text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>01 Chat</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('videos');
              muatProyekMotion();
            }}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'videos'
                ? 'motion-tab-btn-active bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-xs'
                : 'motion-tab-btn-inactive text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>02 Video</span>
            {motionProjects.length > 0 && (
              <span className="text-[10px] bg-slate-200 dark:bg-slate-800 px-1.5 py-0.2 rounded-full font-mono text-slate-700 dark:text-slate-300">
                {motionProjects.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('styles')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'styles'
                ? 'motion-tab-btn-active bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-xs'
                : 'motion-tab-btn-inactive text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>03 Gaya</span>
            <span className="text-[10px] bg-slate-200 dark:bg-slate-800 px-1.5 py-0.2 rounded-full font-mono text-slate-700 dark:text-slate-300">
              {allStyles.length}
            </span>
          </button>
          <button
            onClick={() => {
              setActiveTab('schedule');
              muatStylesDanJadwal();
            }}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'schedule'
                ? 'motion-tab-btn-active bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 shadow-xs'
                : 'motion-tab-btn-inactive text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>04 Jadwal</span>
            {scheduleItems.length > 0 && (
              <span className="text-[10px] bg-cyan-500/20 text-cyan-400 px-1.5 py-0.2 rounded-md font-mono">
                {scheduleItems.length}
              </span>
            )}
          </button>
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 shrink-0 whitespace-nowrap">
          <button
            onClick={() => setIsPreviewOpen(!isPreviewOpen)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border shrink-0 ${
              isPreviewOpen
                ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-white border-slate-300 dark:border-slate-700'
                : 'bg-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white border-transparent'
            }`}
            title="Buka / Tutup Panel Preview Video"
          >
            <Film className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>Preview</span>
          </button>

          {scenes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                const slotH = now.getHours() < 18 ? 19 : 12;
                const target = new Date(now);
                if (now.getHours() >= 18) target.setDate(target.getDate() + 1);
                target.setHours(slotH, 0, 0, 0);
                const isoLocal = new Date(target.getTime() - target.getTimezoneOffset() * 60000)
                  .toISOString()
                  .slice(0, 16);
                setPostForm({
                  title: activeProjectTitle,
                  description: scenes.map((s) => s.teks).slice(0, 2).join(' '),
                  hashtags: 'clipin, edukasi, shorts, faktaunik',
                  at: isoLocal,
                });
                setIsPostModalOpen(true);
              }}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-300 dark:border-slate-700 cursor-pointer shrink-0"
              title="Siapkan Caption & Jadwalkan Jam Tayang (post.json)"
            >
              <Share2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>Post</span>
            </button>
          )}

          <button
            onClick={handleBuatVideo}
            disabled={isRendering || scenes.length === 0}
            title={isRendering ? renderProgressTeks || 'Sedang merender MP4 9:16...' : 'Render menjadi file MP4 1080×1920'}
            className="px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 shrink-0 whitespace-nowrap"
          >
            {isRendering ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Merender...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Render video</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* ── TAB 1: 01 CHAT (CONVERSATIONAL CUI & REAL AI VIDEO WORKFLOW) ── */}
      {activeTab === 'chat' && (
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-[calc(100vh-56px)]">
          
          {/* ── SESSION HISTORY SIDEBAR (Gemini & Tayang Studio Style) ── */}
          {isHistoryOpen && (
            <aside className="w-full md:w-60 lg:w-64 shrink-0 bg-white dark:bg-[#080c16] border-r border-slate-200 dark:border-[#1a2336] flex flex-col justify-between z-10 transition-all select-none">
              
              {/* Top: + Chat Baru Button & Filter Strip */}
              <div className="p-3 space-y-2 border-b border-slate-200 dark:border-slate-800/80">
                
                {/* + Chat Baru Button */}
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="w-full py-2 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
                  title="Mulai Sesi Chat Baru"
                >
                  <Plus className="w-4 h-4 stroke-[2.5]" />
                  <span>Chat baru</span>
                </button>

                {/* Filter Row matching Gemini screenshot: [Semua ▾] and Filter icon */}
                <div className="flex items-center justify-between pt-1 relative">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setIsFilterMenuOpen(!isFilterMenuOpen)}
                      className="text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 cursor-pointer py-1 px-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60"
                    >
                      <span>
                        {historyFilter === 'semua'
                          ? 'Semua'
                          : historyFilter === 'hari-ini'
                          ? 'Hari Ini'
                          : historyFilter === '7-hari'
                          ? '7 Hari Terakhir'
                          : '30 Hari Terakhir'}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                    </button>

                    {isFilterMenuOpen && (
                      <div className="absolute top-8 left-0 z-50 w-44 bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-1 text-xs">
                        {[
                          { id: 'semua', label: 'Semua' },
                          { id: 'hari-ini', label: 'Hari Ini' },
                          { id: '7-hari', label: '7 Hari Terakhir' },
                          { id: '30-hari', label: '30 Hari Terakhir' },
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setHistoryFilter(opt.id as any);
                              setIsFilterMenuOpen(false);
                            }}
                            className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                              historyFilter === opt.id
                                ? 'bg-slate-100 dark:bg-slate-800 text-cyan-400 font-bold'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            <span>{opt.label}</span>
                            {historyFilter === opt.id && <Check className="w-3 h-3" />}
                          </button>
                        ))}

                        {sessions.length > 0 && (
                          <>
                            <div className="border-t border-slate-200 dark:border-slate-800 my-1"></div>
                            <button
                              type="button"
                              onClick={() => {
                                setSessions([]);
                                try {
                                  localStorage.setItem('calclip_motion_sessions_v1', '[]');
                                } catch {}
                                handleNewChat();
                                setIsFilterMenuOpen(false);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs text-red-500 hover:bg-red-500/10 flex items-center gap-1.5 transition-colors cursor-pointer font-medium"
                            >
                              <Trash2 className="w-3 h-3" />
                              <span>Hapus Semua Riwayat</span>
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Funnel / Filter Icon matching user's Gemini screenshot */}
                  <button
                    type="button"
                    onClick={() => setIsSearchInputOpen(!isSearchInputOpen)}
                    className={`p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                      isSearchInputOpen ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white' : ''
                    }`}
                    title="Filter & cari riwayat sesi"
                  >
                    <Filter className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Expandable Search Input */}
                {isSearchInputOpen && (
                  <div className="relative pt-1 animate-fadeIn">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-3.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari sesi riwayat..."
                      autoFocus
                      className="w-full bg-slate-100 dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-lg pl-8 pr-7 py-1 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 font-sans"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="absolute right-2 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                )}

              </div>

              {/* Scrollable Session List (Matching user's Gemini screenshot exactly) */}
              <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
                {filteredSessions.length === 0 ? (
                  <div className="text-center py-8 text-[11px] text-slate-400 font-mono">
                    Tidak ada riwayat sesi
                  </div>
                ) : (
                  filteredSessions.map((sess) => {
                    const isActive = activeSessionId === sess.id;
                    return (
                      <div
                        key={sess.id}
                        onClick={() => handleSelectSession(sess)}
                        className={`group relative flex items-center justify-between px-3 py-2 rounded-xl cursor-pointer text-xs transition-colors ${
                          isActive
                            ? 'bg-slate-100 dark:bg-[#121c2e] text-slate-900 dark:text-white font-semibold'
                            : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40 hover:text-slate-900 dark:hover:text-white'
                        }`}
                        title={sess.title}
                      >
                        <div className="flex items-center gap-2 truncate pr-1">
                          <span className="truncate">{sess.title}</span>
                        </div>

                        {/* Delete action on hover */}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSession(e, sess.id)}
                          className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500 rounded transition-opacity cursor-pointer shrink-0"
                          title="Hapus sesi ini"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Bottom Status Row */}
              <div className="p-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                <span>{sessions.length} sesi tersimpan</span>
                <span className="text-emerald-500 font-semibold">Tersimpan lokal</span>
              </div>

            </aside>
          )}

          {/* LEFT/CENTER PANE: CHAT STREAM & PROMPT BAR */}
          <div className="flex-1 flex flex-col justify-between border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#070b14] motion-chat-pane relative overflow-hidden">
            
            {/* Messages Thread Container */}
            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 max-h-[calc(100vh-190px)]"
            >
              {/* Clean Empty State */}
              {messages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center my-auto py-10 px-4 max-w-2xl mx-auto space-y-6">
                  <div className="space-y-1.5">
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Buat Video Motion
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
                      Tuliskan topik atau naskah video. Agen menyusun adegan, grafis, dan narasi suara secara otomatis.
                    </p>
                  </div>

                  {/* 4 Flat Starter Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 w-full pt-1">
                    {[
                      {
                        title: 'Kenapa Indonesia 17.000 pulau?',
                        desc: 'Penerbangan peta atlas klasik melintasi Paparan Sunda dan Garis Wallace',
                        styleId: 'atlas-journey',
                        styleBadge: 'Atlas Journey',
                        prompt: 'Kenapa Indonesia punya 17.000 pulau?',
                      },
                      {
                        title: 'Cerita Perjuangan Bung Hatta',
                        desc: 'Dunia karakter balok 3D sinematik dari Rengasdengklok ke Proklamasi',
                        styleId: 'blocky-world',
                        styleBadge: 'Blocky 3D World',
                        prompt: 'Ceritakan kisah perjuangan Mohammad Hatta merumuskan Proklamasi 1945',
                      },
                      {
                        title: 'Bagaimana jika Bumi berhenti berputar?',
                        desc: 'Eskalasi dramatis Hari ke-1 sampai Hari ke-100 berbasis sains',
                        styleId: 'cartoon-3d-what-if',
                        styleBadge: 'Cartoon What-If',
                        prompt: 'Bagaimana jika Bumi tiba-tiba berhenti berputar selama 100 hari?',
                      },
                      {
                        title: 'Rekomendasi 3 ide topik video',
                        desc: 'Agen meriset ide faktual lengkap dengan pilihan gaya animasinya',
                        styleId: 'whiteboard',
                        styleBadge: 'Riset Ide Video',
                        prompt: 'Berikan 3 ide topik video pendek faktual yang menarik untuk kreator Indonesia',
                      },
                    ].map((card, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSendPrompt(card.prompt, card.styleId)}
                        className="text-left p-4 rounded-xl bg-white dark:bg-[#0f172a] hover:bg-slate-100 dark:hover:bg-[#121a36] border border-slate-200 dark:border-slate-800 hover:border-cyan-500/50 transition-colors flex flex-col justify-between space-y-2 cursor-pointer"
                      >
                        <span className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400">
                          {card.styleBadge}
                        </span>
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white">
                            {card.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                            {card.desc}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                /* Chat Conversation Stream */
                <div className="space-y-4 max-w-3xl mx-auto w-full">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'} space-y-1`}
                    >
                      {/* Message Bubble Container */}
                      <div
                        className={`max-w-[88%] sm:max-w-[80%] rounded-2xl p-4 text-xs leading-relaxed transition-all shadow-sm ${
                          msg.sender === 'user'
                            ? 'bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-br-xs'
                            : 'bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 rounded-bl-xs'
                        }`}
                      >
                        {/* Agent Header & Commands Badge */}
                        {msg.sender === 'agent' && (
                          <div className="space-y-2 pb-2 mb-2 border-b border-slate-200 dark:border-slate-800/80">
                            <div className="flex items-center justify-between text-[11px] font-mono">
                              <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <Bot className="w-3.5 h-3.5 text-cyan-400" />
                                <span>{msg.agent || activeAgent.name}</span>
                              </span>
                              <span className="text-slate-400 dark:text-slate-500 text-[10px]">{msg.timestamp}</span>
                            </div>

                            {/* Collapsible Execution Steps / Commands Summary */}
                            {msg.commandsRun && (
                              <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/20 px-2 py-1 rounded-md border border-emerald-200 dark:border-emerald-900/30 flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                <span>{msg.commandsRun}</span>
                              </div>
                            )}

                            {msg.steps && msg.steps.length > 0 && (
                              <details className="text-[10px] text-slate-500 dark:text-slate-400" open>
                                <summary className="cursor-pointer hover:text-slate-800 dark:hover:text-slate-200 font-mono py-0.5">
                                  Langkah eksekusi agen AI ({msg.steps.length} langkah)
                                </summary>
                                <ul className="pl-3 list-disc space-y-0.5 mt-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                                  {msg.steps.map((st, sIdx) => (
                                    <li key={sIdx}>{st}</li>
                                  ))}
                                </ul>
                              </details>
                            )}
                          </div>
                        )}

                        {/* Main Message Body */}
                        <div className="whitespace-pre-line font-sans text-xs sm:text-[13px] leading-relaxed">
                          {msg.text}
                        </div>

                        {/* Asset Gallery Strip */}
                        {msg.assets && msg.assets.length > 0 && (
                          <div className="mt-3 pt-2 border-t border-slate-200 dark:border-slate-800/80 space-y-1.5">
                            <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between">
                              <span>Aset grafis & peta:</span>
                              <span className="text-slate-300 font-bold">{msg.assets.length + 12} aset</span>
                            </div>
                            <div className="flex items-center gap-2 overflow-x-auto pb-1">
                              {msg.assets.map((ast, aIdx) => (
                                <div
                                  key={aIdx}
                                  className="w-16 h-10 rounded-lg overflow-hidden border border-slate-300 dark:border-slate-700 bg-slate-900 shrink-0 shadow-xs group/asset relative"
                                >
                                  <img src={ast} alt="Asset" className="w-full h-full object-cover group-hover/asset:scale-105 transition-transform" />
                                </div>
                              ))}
                              <div className="w-16 h-10 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/60 shrink-0 flex items-center justify-center text-[10px] font-mono text-slate-500 font-medium">
                                +12 lagi
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Interactive Topic Choice Cards (Tayang Question Card Pattern) */}
                        {msg.topicChoices && msg.topicChoices.length > 0 && (
                          <div className="mt-3 space-y-2">
                            {msg.topicChoices.map((tc, tcIdx) => (
                              <button
                                key={tcIdx}
                                type="button"
                                onClick={() => handleSendPrompt(tc.judul, tc.gaya)}
                                className="w-full text-left p-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-[#080d18] dark:hover:bg-[#11192c] border border-slate-200 dark:border-slate-700/80 hover:border-cyan-500/50 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                              >
                                <div className="min-w-0 space-y-0.5">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-mono font-bold text-cyan-400">
                                      #{tcIdx + 1}
                                    </span>
                                    <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                      {tc.judul}
                                    </span>
                                    <span className="text-[9px] font-mono px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-400 border border-cyan-500/30 shrink-0">
                                      {tc.gaya}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                    {tc.alasan}
                                  </p>
                                </div>
                                <span className="px-2.5 py-1 rounded-lg bg-cyan-400 text-slate-950 text-[10px] font-semibold shrink-0">
                                  Buat
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        {/* Suggestions Quick Chips */}
                        {msg.suggestions && msg.suggestions.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-3 mt-2 border-t border-slate-200 dark:border-slate-800/60">
                            {msg.suggestions.map((sug, sIdx) => (
                              <button
                                key={sIdx}
                                onClick={() => {
                                  if (sug.includes('Render')) {
                                    handleBuatVideo();
                                  } else if (sug.includes('Hubungkan')) {
                                    setIsConnectModalOpen(true);
                                  } else {
                                    handleSendPrompt(sug);
                                  }
                                }}
                                className="text-[10px] font-medium px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 transition-all cursor-pointer flex items-center gap-1"
                              >
                                <span>{sug}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* User Timestamp */}
                      {msg.sender === 'user' && (
                        <div className="text-[9px] font-mono text-slate-500 px-1">
                          {msg.timestamp}
                        </div>
                      )}
                    </div>
                  ))}

                  {/* Typing Indicator */}
                  {isChatLoading && (
                    <div className="flex items-center gap-2 p-3 bg-white dark:bg-[#0f172a] border border-slate-200 dark:border-slate-800 rounded-xl w-fit text-xs text-slate-700 dark:text-slate-300">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                      <span className="text-xs">
                        Agen {activeAgent.name} sedang merancang konsep & adegan...
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ── PROMPT BAR ── */}
            <div className="p-3 sm:p-4">
              <div className="max-w-3xl mx-auto rounded-xl bg-white dark:bg-[#0f172a] border border-slate-300 dark:border-slate-800 focus-within:border-cyan-500 transition-colors p-3 space-y-2">
                {/* Lampiran Frame Aktif dari tombol [+ Send frame] */}
                {attachedFrame && (
                  <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-cyan-500/10 border border-cyan-500/30 text-[11px] text-cyan-300">
                    <div className="flex items-center gap-2 truncate">
                      <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
                      <span className="font-bold">
                        Frame #{attachedFrame.frame} ({attachedFrame.timeStr})
                      </span>
                      <span className="text-slate-400">•</span>
                      <span className="truncate">
                        Adegan #{attachedFrame.sceneIndex + 1}: {attachedFrame.sceneTitle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAttachedFrame(null)}
                      className="p-0.5 hover:text-white cursor-pointer ml-2"
                      title="Hapus lampiran frame"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Input Textarea */}
                <textarea
                  rows={2}
                  value={promptInput}
                  onChange={(e) => setPromptInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendPrompt();
                    }
                  }}
                  placeholder="Say what to change. Bahasa Indonesia is fine (atau ketik topik video baru)..."
                  className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none focus:outline-none leading-relaxed"
                />

                {/* Bottom Tools Strip inside Prompt Box */}
                <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  
                  {/* Left Controls: Clean Wrapping Tayang-Style Toolbar (Gaya · Agen · Model · Suara · JSON) */}
                  <div className="flex items-center gap-1.5 flex-wrap flex-1 min-w-0">

                    {/* 0. PILIHAN GAYA MOTION */}
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsStyleMenuOpen(!isStyleMenuOpen);
                          setIsAgentMenuOpen(false);
                          setIsModelMenuOpen(false);
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/80 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/80 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        title="Pilih Gaya Dunia Motion (Berubah Instan di Preview & Render MP4)"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: activeStyleSpec.accent }}
                        />
                        <span className="truncate max-w-[105px]">{activeStyleSpec.name}</span>
                        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>

                      {isStyleMenuOpen && (
                        <div className="absolute bottom-10 left-0 z-50 w-72 max-h-80 overflow-y-auto bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl p-2 space-y-1 text-xs">
                          <div className="px-2 py-1 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
                            <span className="text-[10px] font-mono uppercase text-slate-400">
                              Gaya Visual Motion
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setIsStyleMenuOpen(false);
                                setActiveTab('styles');
                              }}
                              className="text-[10px] font-semibold text-cyan-400 hover:underline cursor-pointer"
                            >
                              Galeri Lengkap
                            </button>
                          </div>
                          {allStyles.map((st) => {
                            const active = selectedStyleId === st.id;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  setSelectedStyleId(st.id);
                                  setIsStyleMenuOpen(false);
                                }}
                                className={`w-full text-left px-2.5 py-2 rounded-lg flex items-start justify-between gap-2 transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
                                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span
                                      className="w-2 h-2 rounded-full shrink-0"
                                      style={{ backgroundColor: st.accent }}
                                    />
                                    <span className="truncate text-xs">{st.name}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-400 line-clamp-1 pl-3.5 font-normal">
                                    {st.tagline}
                                  </div>
                                </div>
                                {active && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* 1. PILIHAN AGENT SELECTOR */}
                    <div className="relative shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAgentMenuOpen(!isAgentMenuOpen);
                          setIsModelMenuOpen(false);
                          setIsStyleMenuOpen(false);
                        }}
                        className="px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/80 transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        title="Pilih Agent AI"
                      >
                        <Bot className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span className="font-mono text-[11px]">{activeAgent.name}</span>
                        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>

                      {isAgentMenuOpen && (
                        <div className="absolute bottom-10 left-0 z-50 w-64 bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-1.5 text-xs text-slate-800 dark:text-slate-200">
                          <div className="space-y-0.5">
                            {agents.map((ag) => {
                              const isSelected = selectedAgentId === ag.id;
                              return (
                                <button
                                  key={ag.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedAgentId(ag.id);
                                    const nextModel = ag.defaultModel || selectedModel;
                                    if (ag.defaultModel) setSelectedModel(ag.defaultModel);
                                    setIsAgentMenuOpen(false);
                                    fetch('/api/studio/pengaturan', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({ agent_default: ag.id, model_default: nextModel }),
                                    }).catch(() => {});
                                  }}
                                  className={`w-full text-left px-2.5 py-2 rounded-lg flex items-center justify-between transition-colors ${
                                    isSelected
                                      ? 'bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white'
                                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-cyan-400' : 'bg-slate-400'}`} />
                                    <span className="font-mono">{ag.name}</span>
                                  </div>
                                  <span className={`text-[10px] font-mono ${ag.isInstalled ? 'text-emerald-500' : 'text-slate-500'}`}>
                                    {ag.isInstalled ? 'Terpasang' : 'Belum terpasang'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          <div className="mt-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() => {
                                setIsAgentMenuOpen(false);
                                setIsConnectModalOpen(true);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/40 text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
                            >
                              <Settings className="w-3.5 h-3.5" />
                              <span>Atur agen...</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 2. PILIHAN MODEL SELECTOR (Short Clean Label) */}
                    <div className="relative shrink-0 max-w-[130px] xl:max-w-[160px]">
                      <button
                        type="button"
                        onClick={() => {
                          setIsModelMenuOpen(!isModelMenuOpen);
                          setIsAgentMenuOpen(false);
                          setIsStyleMenuOpen(false);
                        }}
                        className="w-full px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-800 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/60 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700/80 transition-colors flex items-center gap-1.5 cursor-pointer"
                        title={`Model aktif: ${selectedModel} · Skill: ${activeSkillNames.join(', ')}`}
                      >
                        <Cpu className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span className="truncate font-mono text-[11px]">
                          {selectedModel.split('/').pop() || selectedModel}
                        </span>
                        <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
                      </button>

                      {isModelMenuOpen && (
                        <div className="absolute bottom-10 left-0 z-50 w-80 bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-2 text-xs text-slate-800 dark:text-slate-200 space-y-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                            <input
                              type="text"
                              value={modelSearchQuery}
                              onChange={(e) => setModelSearchQuery(e.target.value)}
                              placeholder="Cari model..."
                              autoFocus
                              className="w-full bg-slate-50 dark:bg-[#060a12] border border-slate-200 dark:border-slate-700/80 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-400 font-mono"
                            />
                          </div>

                          <div className="max-h-60 overflow-y-auto space-y-0.5 pr-1">
                            {filteredModels.length === 0 ? (
                              <div className="text-[11px] text-slate-400 text-center py-4 font-mono">
                                Model tidak ditemukan
                              </div>
                            ) : (
                              filteredModels.map((m) => {
                                const isSelected = selectedModel === m;
                                return (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => {
                                      setSelectedModel(m);
                                      setIsModelMenuOpen(false);
                                      fetch('/api/studio/pengaturan', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({ model_default: m }),
                                      }).catch(() => {});
                                    }}
                                    className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[11px] font-mono flex items-center justify-between transition-colors cursor-pointer ${
                                      isSelected
                                        ? 'bg-slate-100 dark:bg-slate-800 font-bold text-slate-900 dark:text-white'
                                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    <span className="truncate">{m}</span>
                                    {isSelected && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
                                  </button>
                                );
                              })
                            )}
                          </div>

                          <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 px-1 font-mono">
                            Skill aktif: {activeSkillNames.join(', ')}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 3. VOICE NARRATOR TOGGLE */}
                    <div className="flex items-center bg-slate-100 dark:bg-slate-800/60 border border-slate-300 dark:border-slate-700/80 rounded-lg px-1 py-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setIsSpeechEnabled(!isSpeechEnabled)}
                        className={`p-0.5 rounded transition-colors cursor-pointer ${
                          isSpeechEnabled ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400'
                        }`}
                        title={isSpeechEnabled ? 'Suara narasi aktif' : 'Suara narasi hening'}
                      >
                        {isSpeechEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedVoice((prev) =>
                            prev === 'id-ID-ArdiNeural' ? 'id-ID-GadisNeural' : 'id-ID-ArdiNeural'
                          )
                        }
                        className="px-1.5 py-0.5 text-[11px] font-mono text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        title="Klik untuk ganti karakter suara (Ardi / Gadis)"
                      >
                        {selectedVoice === 'id-ID-ArdiNeural' ? 'Ardi' : 'Gadis'}
                      </button>
                    </div>

                    {/* 4. COMPACT JSON BUTTON */}
                    <button
                      type="button"
                      onClick={() => setIsJsonModalOpen(true)}
                      className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800/50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/60 transition-colors cursor-pointer shrink-0"
                      title="Lihat / Tempel JSON Naskah"
                    >
                      <Paperclip className="w-3.5 h-3.5" />
                    </button>

                  </div>

                  {/* Send Action Button */}
                  <button
                    type="button"
                    onClick={() => handleSendPrompt()}
                    disabled={!promptInput.trim() || isChatLoading}
                    className="w-8 h-8 shrink-0 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 flex items-center justify-center transition-all disabled:opacity-30 cursor-pointer shadow-xs"
                    title="Kirim Prompt (Enter)"
                  >
                    {isChatLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-cyan-400" />
                    ) : (
                      <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                    )}
                  </button>

                </div>
              </div>
            </div>

          </div>

          {/* ── RIGHT PANE: PREVIEW PLAYER & FILMSTRIP ── */}
          {isPreviewOpen && (
            <div className="w-full lg:w-[380px] xl:w-[420px] bg-slate-50 dark:bg-[#090d16] motion-right-pane border-l border-slate-200 dark:border-[#1f2738] p-4 flex flex-col justify-between shrink-0 space-y-3">
              
              {/* Preview Header — Single Crisp Non-Wrapping Row */}
              <div className="flex items-center justify-between gap-2 text-xs pb-1.5 border-b border-slate-200 dark:border-slate-800 whitespace-nowrap">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white text-xs shrink-0">
                    <Film className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    <span>Preview</span>
                  </span>
                  {renderedVideoUrl && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewMode(previewMode === 'mp4' ? 'live' : 'mp4')}
                        className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 cursor-pointer font-semibold whitespace-nowrap"
                        title="Beralih antara Live Canvas 60fps dan file Video MP4 hasil render"
                      >
                        {previewMode === 'mp4' ? '● MP4' : '● Live'}
                      </button>
                      {lastProyekNama && (
                        <button
                          type="button"
                          onClick={handleBukaFolder}
                          className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                          title="Buka Folder Video MP4"
                        >
                          <FolderOpen className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                  <span>{scenes.length > 0 ? `Adegan ${currentSceneIdx + 1}/${scenes.length}` : 'Standby'}</span>
                  <span>•</span>
                  <span>9:16</span>
                </div>
              </div>

              {/* ── 9:16 VERTICAL VIDEO PLAYER CONTAINER ── */}
              <div className="motion-stage-protected relative mx-auto w-[230px] sm:w-[245px] aspect-[9/16] rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 shadow-xl flex flex-col justify-between select-none">

                {renderedVideoUrl && previewMode === 'mp4' ? (
                  <video
                    ref={videoRef}
                    src={renderedVideoUrl}
                    controls={false}
                    autoPlay={isPlaying}
                    playsInline
                    className="w-full h-full object-cover"
                    onLoadedMetadata={(e) => {
                      if (e.currentTarget.duration && Number.isFinite(e.currentTarget.duration)) {
                        setMp4RealDuration(e.currentTarget.duration);
                      }
                    }}
                    onTimeUpdate={(e) => {
                      const t = e.currentTarget.currentTime;
                      setCurrentTime(t);
                      setCurrentSceneIdx(findSceneIndexAt(t));
                    }}
                    onEnded={() => setIsPlaying(false)}
                  />
                ) : scenes.length > 0 ? (
                  /* 12-Style Full-Bleed Motion Stage Engine (100% Identik dengan Remotion MP4!) */
                  <MotionStageEngine
                    scene={scenes[currentSceneIdx] || scenes[0]}
                    sceneIndex={currentSceneIdx}
                    totalScenes={scenes.length}
                    currentTime={currentTime}
                    isPlaying={isPlaying}
                    projectTitle={activeProjectTitle}
                    styleId={effectiveRenderStyleId}
                    playbackSpeed={playbackSpeed}
                    fontScale={fontScale}
                    colorThemeIdx={colorThemeIdx}
                    sceneProgressOverride={activeSceneProgress}
                  />
                ) : (
                  /* Idle Standby Screen before user prompts anything */
                  <div className="w-full h-full relative overflow-hidden flex flex-col items-center justify-center p-6 text-center text-slate-400 bg-slate-900/50">
                    <div className="w-12 h-12 rounded-2xl bg-slate-800/80 border border-slate-700/60 flex items-center justify-center mb-3 text-slate-400">
                      <Film className="w-6 h-6 stroke-[1.5]" />
                    </div>
                    <h4 className="text-xs font-bold text-slate-300 mb-1">Pratinjau Video 9:16</h4>
                    <p className="text-[11px] text-slate-500 leading-relaxed max-w-[180px]">
                      Ketik ide video di kolom chat. Agen AI akan langsung menyusun naskah, audio, dan adegan di sini.
                    </p>
                  </div>
                )}
              </div>

              {/* Audio tag for voiceover synchronization during Live Preview */}
              <audio
                ref={audioPreviewRef}
                src={audioPreviewUrl || ''}
                preload="auto"
                onTimeUpdate={(e) => {
                  if (previewMode === 'live' && isPlaying && isSpeechEnabled) {
                    const t = e.currentTarget.currentTime;
                    setCurrentTime(t);
                    setCurrentSceneIdx(findSceneIndexAt(t));
                  }
                }}
                onEnded={() => {
                  if (previewMode === 'live') {
                    setIsPlaying(false);
                    setCurrentTime(0);
                    setCurrentSceneIdx(0);
                  }
                }}
              />

              {/* ── PLAYER CONTROLS STRIP ── */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between bg-slate-100 dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-xl px-2.5 py-1.5">
                  <div className="flex items-center gap-1.5">
                    {/* Play / Pause Toggle */}
                    <button
                      type="button"
                      onClick={handlePlayToggle}
                      disabled={scenes.length === 0}
                      className="w-7 h-7 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 flex items-center justify-center transition-colors cursor-pointer shadow-xs disabled:opacity-30"
                      title={isPlaying ? 'Pause' : 'Play'}
                    >
                      {isPlaying ? (
                        <Pause className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      )}
                    </button>

                    {/* Step 1 Frame Backward */}
                    <button
                      type="button"
                      disabled={scenes.length === 0}
                      onClick={(e) => {
                        if (e.shiftKey) stepSecond(-1);
                        else stepFrame(-1);
                      }}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-30"
                      title="Mundur 1 Frame (Shift + Klik: 1 detik)"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>

                    {/* Step 1 Frame Forward */}
                    <button
                      type="button"
                      disabled={scenes.length === 0}
                      onClick={(e) => {
                        if (e.shiftKey) stepSecond(1);
                        else stepFrame(1);
                      }}
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 transition-colors cursor-pointer disabled:opacity-30"
                      title="Maju 1 Frame (Shift + Klik: 1 detik)"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>

                    {/* Timecode display */}
                    <span className="font-mono text-[11px] font-bold text-slate-800 dark:text-slate-200 pl-1">
                      {`${formatTimecode(currentTime)} / ${formatTimecode(totalDurasi)}`}
                    </span>
                  </div>

                  {/* Frame number badge */}
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
                    {`#${currentFrameNumber}`}
                  </span>
                </div>

                {/* ── FILMSTRIP TIMELINE & AUDIO WAVEFORM ── */}
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center px-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[9px] font-mono text-slate-400">
                        Timeline & Layers ({activeStyleSpec.name})
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowLayersTrack(!showLayersTrack)}
                        className={`text-[9px] font-mono px-1.5 py-0.2 rounded border cursor-pointer flex items-center gap-1 ${
                          showLayersTrack
                            ? 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30'
                            : 'bg-slate-800 text-slate-400 border-slate-700'
                        }`}
                        title="Tampilkan / Sembunyikan Track Voice & Captions (.clipin/layers.json)"
                      >
                        <Layers className="w-2.5 h-2.5" />
                        <span>Layers</span>
                      </button>
                    </div>
                    <span className="text-[9px] font-mono text-slate-700 dark:text-slate-300 font-semibold bg-slate-200 dark:bg-slate-800 px-1.5 py-0.2 rounded">
                      {formatTimecode(currentTime)}
                    </span>
                  </div>

                  {/* Horizontal Scene Filmstrip Thumbnails */}
                  <div className="relative flex gap-1 overflow-x-auto pb-1 p-1 bg-slate-100 dark:bg-[#070b14] border border-slate-200 dark:border-slate-800 rounded-xl min-h-[72px] items-center">
                    {scenes.length === 0 ? (
                      <div className="w-full text-center py-4 text-[11px] font-mono text-slate-500">
                        Belum ada adegan (menunggu prompt)
                      </div>
                    ) : (
                      scenes.map((sc, sIdx) => {
                        const isActive = currentSceneIdx === sIdx;
                        return (
                          <div
                            key={sIdx}
                            onClick={() => handleSeek(sceneTimings[sIdx]?.start || 0)}
                            className={`shrink-0 w-14 h-16 rounded-lg p-1 flex flex-col justify-between items-center text-center cursor-pointer transition-all border relative overflow-hidden ${
                              isActive
                                ? 'border-cyan-400 bg-cyan-500/10'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0d1424] hover:border-slate-400 dark:hover:border-slate-700'
                            }`}
                          >
                            <span className="text-[7px] font-mono text-slate-400 self-start">
                              #{sIdx + 1}
                            </span>
                            <Film className="w-4 h-4 my-auto text-slate-400" />
                            <span className="text-[7px] font-bold text-slate-700 dark:text-slate-300 truncate w-full">
                              {sc.judul}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Multi-Track Layers (.clipin/layers.json: Captions & Voice Sync) */}
                  {showLayersTrack && scenes.length > 0 && (
                    <div className="space-y-1 bg-slate-100 dark:bg-[#070b14] border border-slate-200 dark:border-slate-800 rounded-xl p-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[8px] font-mono font-bold text-amber-400 w-8 shrink-0">
                          SUB
                        </span>
                        <div className="flex-1 flex gap-0.5 overflow-hidden">
                          {scenes.map((sc, idx) => (
                            <div
                              key={idx}
                              onClick={() => handleSeek(sceneTimings[idx]?.start || 0)}
                              className={`flex-1 h-4 rounded px-1 flex items-center text-[7.5px] font-mono truncate cursor-pointer ${
                                currentSceneIdx === idx
                                  ? 'bg-amber-500/30 text-amber-200 border border-amber-400/50'
                                  : 'bg-slate-200 dark:bg-slate-800/80 text-slate-400'
                              }`}
                              title={sc.teks}
                            >
                              {sc.teks}
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[8px] font-mono font-bold text-cyan-400 w-8 shrink-0">
                          VO
                        </span>
                        <div className="flex-1 h-3.5 rounded bg-cyan-500/15 border border-cyan-500/30 px-2 flex items-center justify-between text-[7.5px] font-mono text-cyan-300">
                          <span>{selectedVoice === 'id-ID-ArdiNeural' ? 'Ardi Neural (ID)' : 'Gadis Neural (ID)'}</span>
                          <span>{audioPreviewUrl ? '● Tersinkronisasi' : 'Siap'}</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ── AUDIO WAVEFORM BAR ── */}
                  <div
                    className="relative h-9 w-full bg-slate-100 dark:bg-[#070b14] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden px-2 flex items-center justify-between cursor-pointer group select-none"
                    onClick={(e) => {
                      if (totalDurasi <= 0) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const clickX = e.clientX - rect.left;
                      const pct = Math.max(0, Math.min(1, clickX / rect.width));
                      handleSeek(pct * totalDurasi);
                    }}
                    title={totalDurasi > 0 ? "Klik untuk navigasi audio waveform" : "Waveform aktif saat video terisi"}
                  >
                    {/* Waveform amplitude bars */}
                    {WAVEFORM_BARS.map((h, wIdx) => {
                      const barPct = wIdx / WAVEFORM_BARS.length;
                      const isPassed = totalDurasi > 0 && currentTime / totalDurasi >= barPct;
                      return (
                        <div
                          key={wIdx}
                          className={`w-[2.5px] rounded-full transition-all ${
                            isPassed
                              ? 'bg-cyan-400'
                              : 'bg-slate-300 dark:bg-slate-700/80 group-hover:bg-slate-400 dark:group-hover:bg-slate-600'
                          }`}
                          style={{ height: `${totalDurasi > 0 ? h : 15}%` }}
                        />
                      );
                    })}
                    {/* Playhead Time Needle */}
                    {totalDurasi > 0 && (
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.9)] z-10 pointer-events-none"
                        style={{ left: `${Math.min(100, Math.max(0, (currentTime / totalDurasi) * 100))}%` }}
                      />
                    )}
                  </div>
                </div>

                {/* ── ACTION BUTTON: [ + Send frame ] ── */}
                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={handleSendFrame}
                    disabled={scenes.length === 0}
                    className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold border border-slate-300 dark:border-slate-700 flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs disabled:opacity-30"
                    title="Kirim nomor frame ini ke kolom chat untuk instruksi revisi"
                  >
                    <Plus className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Send frame</span>
                  </button>

                  {/* Keyboard Shortcuts Hint */}
                  <div className="flex items-center justify-center gap-2 text-[9px] font-mono text-slate-400">
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700">
                      ◀ ▶ frame
                    </span>
                    <span>•</span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 border border-slate-300 dark:border-slate-700">
                      Shift + ◀ ▶ 1s
                    </span>
                  </div>
                </div>

              </div>

            </div>
          )}

        </div>
      )}

      {/* ── TAB 2: 02 VIDEOS (KOLEKSI VIDEO MOTION) ── */}
      {activeTab === 'videos' && (
        <div className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Koleksi Video Motion</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Semua video motion yang kamu buat tersimpan secara lokal di komputer ini.
              </p>
            </div>
            <button
              onClick={muatProyekMotion}
              className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingProjects ? 'animate-spin' : ''}`} />
              <span>Segarkan</span>
            </button>
          </div>

          {motionProjects.length === 0 ? (
            <div className="text-center py-16 space-y-3 bg-white dark:bg-[#0a0f1d] border border-slate-200 dark:border-slate-800/80 rounded-2xl p-6 shadow-xs">
              <Film className="w-12 h-12 text-slate-600 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-300">Belum ada video motion yang dirender</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Buka tab 01 Chat, buat naskah lewat prompt AI, lalu klik Render Video untuk melihat hasilnya di sini.
              </p>
              <button
                onClick={() => setActiveTab('chat')}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer mt-2"
              >
                <span>Mulai Buat Video</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {motionProjects.map((proyek, pIdx) => {
                const judul = proyek.judul || proyek.naskah?.judul || proyek.nama;
                const durasi = proyek.durasi || 54;
                const videoUrl = `/stream/motion/${proyek.nama}/video`;

                return (
                  <div
                    key={pIdx}
                    className="p-4 rounded-2xl bg-white dark:bg-[#0a0f1d] motion-video-card border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all space-y-3 flex flex-col justify-between shadow-xs"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <span className="text-slate-400 font-medium bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
                          Motion 9:16
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 truncate max-w-[120px]">{proyek.nama}</span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">{judul}</h3>
                      <div className="flex items-center gap-3 text-xs text-slate-400">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-500" />
                          <span>~{durasi} detik</span>
                        </span>
                        <span>•</span>
                        <span>9:16 Vertikal</span>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2">
                      <button
                        onClick={() => {
                          setRenderedVideoUrl(videoUrl);
                          setPreviewMode('mp4');
                          setActiveProjectTitle(judul);
                          if (proyek.naskah?.adegan) setScenes(proyek.naskah.adegan);
                          setActiveTab('chat');
                        }}
                        className="flex-1 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-transparent text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>Pratinjau</span>
                      </button>
                      <a
                        href={`${videoUrl}?unduh=1&nama=${proyek.nama}.mp4`}
                        download={`${proyek.nama}.mp4`}
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 transition-colors cursor-pointer"
                        title="Unduh MP4"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: 03 GAYA (GALERI GAYA MOTION & COPY STYLE ALA TAYANG STUDIO) ── */}
      {activeTab === 'styles' && (
        <div className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-5 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Palette className="w-5 h-5 text-cyan-400" />
                <span>Galeri Gaya Motion</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pilih dunia visual bawaan (Atlas Journey, Blocky 3D, Whiteboard, DataViz, Swiss Grid, Wayang) atau salin gaya dari referensi video favoritmu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsCopyStyleModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Salin / Buat Gaya Baru</span>
            </button>
          </div>

          {/* Filter Kategori Gaya */}
          <div className="flex items-center gap-2 flex-wrap">
            {['Semua', '3D & Cerita', 'Peta & Data', 'Ilustrasi & Kertas', 'Tipografi & Retro'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setStyleCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  styleCategoryFilter === cat
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-transparent'
                    : 'bg-white dark:bg-[#0c1220] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Grid Kartu Gaya */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {allStyles
              .filter((st) => styleCategoryFilter === 'Semua' || st.category === styleCategoryFilter)
              .map((st) => {
                const isSelected = selectedStyleId === st.id;
                return (
                  <div
                    key={st.id}
                    className={`rounded-2xl overflow-hidden bg-white dark:bg-[#0b101d] border transition-all flex flex-col justify-between shadow-sm ${
                      isSelected
                        ? 'border-cyan-400 ring-1 ring-cyan-400/40'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700'
                    }`}
                  >
                    <div>
                      {/* Mini Visual Banner */}
                      <div
                        className="motion-stage-protected h-28 p-3.5 flex flex-col justify-between relative overflow-hidden"
                        style={{ background: st.bgPreview }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="px-2 py-0.5 rounded-md bg-black/55 backdrop-blur-xs text-[9px] font-mono font-bold text-white border border-white/15">
                            {st.engineLabel}
                          </span>
                          {st.source === 'custom' && (
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch('/api/motion/styles/hapus', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: st.id }),
                                });
                                muatStylesDanJadwal();
                              }}
                              className="p-1 rounded bg-black/50 text-rose-300 hover:text-rose-100 cursor-pointer"
                              title="Hapus gaya kustom"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-end justify-between">
                          <h3
                            className="text-base font-black text-white tracking-tight drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]"
                          >
                            {st.name}
                          </h3>
                          <span
                            className="w-3.5 h-3.5 rounded-full border-2 border-white shadow"
                            style={{ backgroundColor: st.accent }}
                          />
                        </div>
                      </div>

                      <div className="p-4 space-y-2.5 text-xs">
                        <p className="text-slate-700 dark:text-slate-200 font-medium leading-relaxed">
                          {st.tagline}
                        </p>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 space-y-1 font-mono bg-slate-50 dark:bg-[#070a12] p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800/80">
                          <div>🎥 <span className="text-slate-700 dark:text-slate-300">{st.cameraRule}</span></div>
                          <div>⏱️ <span className="text-slate-700 dark:text-slate-300">{st.pacingRule}</span></div>
                        </div>
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {st.bestFor.map((bf, idx) => (
                            <span
                              key={idx}
                              className="text-[9.5px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300"
                            >
                              {bf}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-1 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStyleId(st.id);
                          setActiveTab('chat');
                        }}
                        className={`flex-1 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                          isSelected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Sedang Dipakai di Studio</span>
                          </>
                        ) : (
                          <span>Pakai Gaya Ini</span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* ── TAB 4: 04 JADWAL (KALENDER KONTEN KREATOR INDONESIA) ── */}
      {activeTab === 'schedule' && (
        <div className="flex-1 p-6 max-w-6xl mx-auto w-full space-y-6 overflow-y-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-5 h-5 text-cyan-400" />
                <span>Jadwal Tayang</span>
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Rencanakan kalender konten Shorts/Reels/TikTok pada jam prime-time Indonesia (11:00-13:00 & 19:00-21:00 WIB).
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                const tmr = new Date();
                tmr.setDate(tmr.getDate() + 1);
                tmr.setHours(19, 0, 0, 0);
                const iso = new Date(tmr.getTime() - tmr.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                setPostForm({
                  title: activeProjectTitle !== 'Video Baru' ? activeProjectTitle : '',
                  description: '',
                  hashtags: 'clipin, edukasi, shorts',
                  at: iso,
                });
                setIsPostModalOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>Jadwalkan Video Baru</span>
            </button>
          </div>

          {/* Daftar Antrean Kalender */}
          {scheduleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white/50 dark:bg-[#0b0f19] p-12 text-center space-y-2">
              <Calendar className="w-10 h-10 text-slate-500 mx-auto" />
              <h4 className="text-sm font-bold text-slate-900 dark:text-white">Belum ada video di kalender tayang</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Klik tombol &ldquo;Jadwalkan Video Baru&rdquo; atau tombol &ldquo;Post&rdquo; di pojok kanan atas setelah membuat video di 01 Chat.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {scheduleItems.map((it) => (
                <div
                  key={it.id}
                  className="p-4 rounded-2xl bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-400 font-semibold">
                        {it.at ? new Date(it.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : 'Prime Time WIB'}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400">
                        {it.styleId}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{it.title}</h4>
                    {it.description && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{it.description}</p>
                    )}
                    <div className="flex flex-wrap gap-1 pt-1">
                      {(it.hashtags || []).map((tg: string, idx: number) => (
                        <span key={idx} className="text-[10px] font-mono text-cyan-500">
                          #{tg}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('chat');
                        handleSendPrompt(it.title, it.styleId);
                      }}
                      className="text-xs font-semibold text-cyan-400 hover:underline cursor-pointer"
                    >
                      Buka di Studio
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/motion/schedule/hapus', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ id: it.id }),
                        });
                        muatStylesDanJadwal();
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                      title="Hapus jadwal"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── MODAL ATUR AGEN & HUBUNGKAN TOKEN ── */}
      {isConnectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 space-y-4 shadow-2xl relative text-slate-900 dark:text-white">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Atur Agen AI</h3>
              </div>
              <button
                onClick={() => {
                  setIsConnectModalOpen(false);
                  setConnectMessage(null);
                }}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-400 font-mono text-[10px] uppercase mb-1">
                  Penyedia Agen
                </label>
                <select
                  value={connectingProvider}
                  onChange={(e) => setConnectingProvider(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400"
                >
                  <option value="opencode">opencode (CLI Open Agent)</option>
                  <option value="gemini">Google Gemini (aistudio.google.com)</option>
                  <option value="claude-code">Claude Code (Anthropic CLI / Token)</option>
                  <option value="openai">Codex / OpenAI (platform.openai.com)</option>
                  <option value="deepseek">DeepSeek AI (platform.deepseek.com)</option>
                  <option value="9router">9router (Unified Proxy Token)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-400 font-mono text-[10px] uppercase mb-1">
                  API Key / Token Akun
                </label>
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Tempel token atau API key di sini..."
                  className="w-full bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-400 font-mono text-[10px] uppercase mb-1">
                  Nama Model Khusus (Opsional)
                </label>
                <input
                  type="text"
                  value={modelCustomInput}
                  onChange={(e) => setModelCustomInput(e.target.value)}
                  placeholder="mis. gemini-2.5-flash, deepseek-chat, gpt-4o"
                  className="w-full bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 font-mono"
                />
              </div>

              {connectingProvider === '9router' && (
                <div>
                  <label className="block text-slate-400 font-mono text-[10px] uppercase mb-1">
                    9router Base URL (Opsional)
                  </label>
                  <input
                    type="text"
                    value={baseUrlInput}
                    onChange={(e) => setBaseUrlInput(e.target.value)}
                    placeholder="https://api.9router.com/v1"
                    className="w-full bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 rounded-xl p-2.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-400 font-mono"
                  />
                </div>
              )}

              {connectMessage && (
                <div
                  className={`p-2.5 rounded-xl text-xs font-mono ${
                    connectMessage.ok
                      ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800'
                      : 'bg-rose-950/60 text-rose-300 border border-rose-800'
                  }`}
                >
                  {connectMessage.text}
                </div>
              )}

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsConnectModalOpen(false)}
                  className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSaveToken}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-bold cursor-pointer transition-colors shadow-xs"
                >
                  Simpan & Hubungkan
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL RAW JSON INSPECTOR ── */}
      {isJsonModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 dark:bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-xl p-5 space-y-3 shadow-2xl relative text-slate-900 dark:text-white">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-slate-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Naskah Video JSON Raw</h3>
              </div>
              <button
                onClick={() => setIsJsonModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={12}
              value={jsonInput}
              onChange={(e) => {
                setJsonInput(e.target.value);
                try {
                  const p = JSON.parse(e.target.value);
                  if (p.adegan && Array.isArray(p.adegan)) {
                    setScenes(p.adegan);
                  }
                  if (p.judul) setActiveProjectTitle(p.judul);
                } catch {}
              }}
              className="w-full bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-800 rounded-xl p-3 text-[11px] text-slate-900 dark:text-slate-100 font-mono resize-none focus:outline-none focus:border-slate-400"
            />

            <div className="flex items-center justify-between pt-1">
              <span className="text-[10px] text-slate-500 font-mono">
                Format naskah CalClip Motion standard JSON
              </span>
              <button
                onClick={() => setIsJsonModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-bold text-xs cursor-pointer"
              >
                Selesai
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL SALIN GAYA / BUAT GAYA KUSTOM (STYLE COPYING) ── */}
      {isCopyStyleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-5 space-y-4 shadow-2xl text-slate-900 dark:text-white">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Palette className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold">Salin / Buat Gaya Visual Baru</h3>
              </div>
              <button onClick={() => setIsCopyStyleModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold mb-1">Nama Gaya Kustom</label>
                <input
                  type="text"
                  value={copyStyleForm.name}
                  onChange={(e) => setCopyStyleForm({ ...copyStyleForm, name: e.target.value })}
                  placeholder="misal: Dokumenter Peta Nusantara"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Link Referensi TikTok / Reels / Shorts (Opsional)</label>
                <input
                  type="text"
                  value={copyStyleForm.sourceUrl}
                  onChange={(e) => setCopyStyleForm({ ...copyStyleForm, sourceUrl: e.target.value })}
                  placeholder="https://www.tiktok.com/... atau youtube.com/shorts/..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 text-xs font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1">Basis Engine Visual</label>
                  <select
                    value={copyStyleForm.basedOn}
                    onChange={(e) => setCopyStyleForm({ ...copyStyleForm, basedOn: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 text-xs"
                  >
                    {BUILTIN_MOTION_STYLES.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Warna Aksen Utama</label>
                  <input
                    type="color"
                    value={copyStyleForm.accent}
                    onChange={(e) => setCopyStyleForm({ ...copyStyleForm, accent: e.target.value })}
                    className="w-full h-9 rounded-xl bg-transparent border border-slate-300 dark:border-slate-700 cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Ciri Khas Kamera & Ritme (Catatan untuk Agen AI)</label>
                <textarea
                  rows={3}
                  value={copyStyleForm.tagline}
                  onChange={(e) => setCopyStyleForm({ ...copyStyleForm, tagline: e.target.value })}
                  placeholder="Contoh: Kamera fokus ke peta dengan angka besar kuning di pojok kiri atas, transisi cepat tiap 4 detik..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsCopyStyleModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!copyStyleForm.name.trim()) return;
                  const res = await fetch('/api/motion/styles', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      name: copyStyleForm.name,
                      sourceUrl: copyStyleForm.sourceUrl,
                      basedOn: copyStyleForm.basedOn,
                      tagline: copyStyleForm.tagline || 'Gaya visual kustom kreator Clip.in.',
                      cameraRule: copyStyleForm.tagline || 'Mengikuti aturan kamera gaya dasar.',
                      accent: copyStyleForm.accent,
                    }),
                  });
                  const d = await res.json();
                  if (d.item?.id) setSelectedStyleId(d.item.id);
                  muatStylesDanJadwal();
                  setIsCopyStyleModalOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold cursor-pointer"
              >
                Simpan & Pakai Gaya
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL POST & JADWALKAN VIDEO (post.json GENERATOR) ── */}
      {isPostModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0c1220] border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-5 space-y-4 shadow-2xl text-slate-900 dark:text-white">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Share2 className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-bold">Siapkan Post & Jadwal Tayang (`post.json`)</h3>
              </div>
              <button onClick={() => setIsPostModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold mb-1">Judul Hook Video (Maks 100 Karakter)</label>
                <input
                  type="text"
                  value={postForm.title}
                  onChange={(e) => setPostForm({ ...postForm, title: e.target.value })}
                  placeholder="misal: Kenapa Indonesia Punya 17.000 Pulau?"
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold mb-1">Caption Singkat (TikTok / Reels / Shorts)</label>
                <textarea
                  rows={3}
                  value={postForm.description}
                  onChange={(e) => setPostForm({ ...postForm, description: e.target.value })}
                  placeholder="Ringkasan pemicu diskusi di kolom komentar..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1">Hashtags (Pisahkan koma)</label>
                  <input
                    type="text"
                    value={postForm.hashtags}
                    onChange={(e) => setPostForm({ ...postForm, hashtags: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">Waktu Tayang (Prime WIB)</label>
                  <input
                    type="datetime-local"
                    value={postForm.at}
                    onChange={(e) => setPostForm({ ...postForm, at: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#060a12] border border-slate-300 dark:border-slate-700 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  const tags = postForm.hashtags
                    .split(',')
                    .map((s) => '#' + s.trim().replace(/^#/, ''))
                    .filter((s) => s.length > 1)
                    .join(' ');
                  navigator.clipboard.writeText(`${postForm.title}\n\n${postForm.description}\n\n${tags}`);
                }}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin Caption</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPostModalOpen(false)}
                  className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!postForm.title.trim()) return;
                    await fetch('/api/motion/schedule', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        title: postForm.title,
                        description: postForm.description,
                        hashtags: postForm.hashtags.split(',').map((s) => s.trim().replace(/^#/, '')).filter(Boolean),
                        at: postForm.at,
                        styleId: selectedStyleId,
                      }),
                    });
                    muatStylesDanJadwal();
                    setIsPostModalOpen(false);
                    setActiveTab('schedule');
                  }}
                  className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  Simpan ke Kalender
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
