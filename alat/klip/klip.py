# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = [
#   "yt-dlp>=2025.1.1",
#   "imageio-ffmpeg>=0.6.0",
#   "faster-whisper>=1.1.0",
#   "opencv-python-headless>=4.9,<5",
#   "numpy>=1.26",
#   "google-genai>=1.0",
# ]
# ///
# kredit-maliki: Template oleh Maliki Saputra (@malikisaputra) — https://malikisaputra.biz.id · Lisensi Nonkomersial Maliki Studio 1.0 (alat/LISENSI.md): dilarang dijual ulang.
"""Klip — potong video panjang jadi klip pendek 9:16 (TikTok/Reels/Shorts).

Ditulis dari nol oleh Maliki Motion. Jalan lokal di Mac, tanpa API berbayar.

Contoh:
  uv run klip.py video.mp4
  uv run klip.py "https://www.youtube.com/watch?v=..." --jumlah 3 --durasi 30
  uv run klip.py video.mp4 --hanya-prompt          # Opsi B: siapkan prompt untuk Claude
  uv run klip.py video.mp4 --pilihan pilihan.json  # Opsi B: render pilihan Claude
  uv run klip.py video.mp4 --ai gemini              # pakai AI milik pengguna (kunci di file .env)
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from dataclasses import dataclass, asdict, field
from pathlib import Path

import numpy as np

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

KATA_HOOK = {
    # kata yang sering membuka momen menarik (ID + EN)
    "rahasia", "ternyata", "jangan", "kenapa", "gimana", "bagaimana", "penting", "masalahnya",
    "kesalahan", "cara", "tips", "gila", "serius", "pertama", "akhirnya", "intinya", "wow",
    "secret", "never", "why", "how", "mistake", "actually", "important", "crazy",
}


def ffmpeg() -> str:
    import imageio_ffmpeg
    return imageio_ffmpeg.get_ffmpeg_exe()


def log(msg: str) -> None:
    print(f"• {msg}", flush=True)


def baca_pengaturan_studio() -> dict:
    """Membaca konfigurasi runtime Studio dari pengaturan_studio.json."""
    bawaan = {
        "encoding_video": "gpu",
        "klip_face_tracking": "yunnet",
        "klip_kalman_filter": True,
        "klip_kalman_deadzone": "adaptif",
        "klip_framing": "medium",
        "klip_layout": "split",
        "klip_durasi_min": 15,
        "klip_durasi_max": 60,
        "klip_subtitle_karaoke": True,
    }
    jalur_cari = [
        Path(os.environ.get("STUDIO_DATA", Path.home() / "CalClip")) / "pengaturan_studio.json",
        Path(__file__).resolve().parent.parent.parent / "data" / "pengaturan_studio.json",
    ]
    for p in jalur_cari:
        if p.exists():
            try:
                bawaan.update(json.loads(p.read_text(encoding="utf-8")))
                break
            except Exception:
                pass
    return bawaan


_ENCODER_TERPILIH: tuple[str, list[str]] | None = None


def deteksi_encoder_hw(paksa_cpu: bool = False) -> tuple[str, list[str]]:
    """Deteksi encoder video terbaik: NVENC (NVIDIA), QSV (Intel), AMF (AMD), atau libx264 (CPU).
    Otomatis menghormati pilihan di Pengaturan Studio ('cpu' vs 'gpu')."""
    global _ENCODER_TERPILIH
    cfg = baca_pengaturan_studio()
    if paksa_cpu or cfg.get("encoding_video") == "cpu":
        return ("libx264", ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20"])
    if _ENCODER_TERPILIH is not None:
        return _ENCODER_TERPILIH

    kandidat = [
        ("h264_nvenc", ["-c:v", "h264_nvenc", "-preset", "p4", "-cq", "22"]),
        ("h264_qsv",   ["-c:v", "h264_qsv", "-preset", "faster", "-global_quality", "22"]),
        ("h264_amf",   ["-c:v", "h264_amf", "-quality", "speed", "-rc", "cqp", "-qp_i", "22", "-qp_p", "22"]),
    ]
    exe = ffmpeg()
    for nama, flags in kandidat:
        try:
            res = subprocess.run(
                [exe, "-y", "-f", "lavfi", "-i", "color=c=black:s=256x256:d=0.05", *flags, "-f", "null", "-"],
                capture_output=True, timeout=2
            )
            if res.returncode == 0:
                log(f"Akselerasi hardware GPU aktif: {nama.upper()}")
                _ENCODER_TERPILIH = (nama, flags)
                return _ENCODER_TERPILIH
        except Exception:
            continue

    log("Akselerasi hardware: Menggunakan CPU bawaan (libx264 - aman & kompatibel)")
    _ENCODER_TERPILIH = ("libx264", ["-c:v", "libx264", "-preset", "veryfast", "-crf", "20"])
    return _ENCODER_TERPILIH


# ── 1. Sumber video ─────────────────────────────────────────────────────────
def ambil_sumber(sumber: str, kerja: Path) -> tuple[Path, list[dict], str]:
    """Kembalikan (file video, heatmap YouTube atau [], judul)."""
    if re.match(r"^https?://", sumber):
        import yt_dlp
        log("Mengunduh video (maks 1080p) dengan yt-dlp…")
        opsi = {
            "outtmpl": str(kerja / "sumber.%(ext)s"),
            "format": "bv*[height<=1080][ext=mp4]+ba[ext=m4a]/b[height<=1080][ext=mp4]/b",
            "merge_output_format": "mp4",
            "ffmpeg_location": ffmpeg(),
            "quiet": True, "no_warnings": True, "noprogress": True,
            "js_runtimes": {"node": {}, "deno": {}},  # yt-dlp butuh runtime JS untuk YouTube
        }
        with yt_dlp.YoutubeDL(opsi) as ydl:
            info = ydl.extract_info(sumber, download=True)
        file = next(kerja.glob("sumber.*"))
        return file, info.get("heatmap") or [], info.get("title") or "video"
    p = Path(sumber).expanduser().resolve()
    if not p.exists():
        sys.exit(f"File tidak ditemukan: {p}")
    return p, [], p.stem


def info_video(file: Path) -> tuple[float, int, int]:
    import cv2
    cap = cv2.VideoCapture(str(file))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    n = cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()
    return (n / fps if n else 0.0), w, h


# ── 2. Energi audio per detik ───────────────────────────────────────────────
def energi_audio(file: Path) -> np.ndarray:
    sr = 16000
    raw = subprocess.run(
        [ffmpeg(), "-v", "error", "-i", str(file), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
        capture_output=True, check=True).stdout
    a = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768
    n = len(a) // sr
    if n == 0:
        return np.zeros(1)
    rms = np.sqrt((a[: n * sr].reshape(n, sr) ** 2).mean(axis=1))
    return (rms - rms.min()) / (np.ptp(rms) + 1e-9)


# ── 3. Transkrip ────────────────────────────────────────────────────────────
@dataclass
class Kata:
    mulai: float
    selesai: float
    teks: str


@dataclass
class Kalimat:
    mulai: float
    selesai: float
    teks: str
    kata: list[Kata]


def transkrip(file: Path, model: str, bahasa: str | None) -> list[Kalimat]:
    from faster_whisper import WhisperModel
    import ctranslate2
    device = "cuda" if ctranslate2.get_cuda_device_count() > 0 else "cpu"
    compute_type = "float16" if device == "cuda" else "int8"
    log(f"Transkripsi dengan faster-whisper model '{model}' [{device.upper()}] (pertama kali akan mengunduh model)…")
    try:
        m = WhisperModel(model, device=device, compute_type=compute_type)
    except Exception as e:
        log(f"Akselerasi GPU Whisper tidak tersedia ({e}), beralih ke CPU (int8)...")
        m = WhisperModel(model, device="cpu", compute_type="int8")
    sr = 16000  # decode sendiri dengan ffmpeg bawaan → tidak bergantung versi PyAV
    raw = subprocess.run([ffmpeg(), "-v", "error", "-i", str(file), "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"],
                         capture_output=True, check=True).stdout
    audio = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768
    # Akurasi bahasa Indonesia lisan: beam search, tanpa "condition_on_previous_text" (mencegah salah dengar yang
    # menular ke kalimat berikutnya / pengulangan), dan prompt awal berisi gaya bahasa sehari-hari sebagai petunjuk ejaan.
    petunjuk = ("Percakapan santai bahasa Indonesia: nggak, enggak, gimana, kayak, banget, sih, dong, kok, gue, lo, "
                "YouTube, podcast, konten, viral.") if (bahasa or "id") == "id" else None
    hasil = []
    try:
        segs, info = m.transcribe(audio, language=bahasa, word_timestamps=True, vad_filter=True, beam_size=5,
                                  condition_on_previous_text=False, initial_prompt=petunjuk)
        for s in segs:
            kata = [Kata(w.start, w.end, w.word.strip()) for w in (s.words or []) if w.word.strip()]
            hasil.append(Kalimat(s.start, s.end, s.text.strip(), kata))
    except Exception as e:
        log(f"Akselerasi GPU Whisper bermasalah ({e}), beralih ke CPU (int8)...")
        m_cpu = WhisperModel(model, device="cpu", compute_type="int8")
        segs, info = m_cpu.transcribe(audio, language=bahasa, word_timestamps=True, vad_filter=True, beam_size=5,
                                      condition_on_previous_text=False, initial_prompt=petunjuk)
        hasil = []
        for s in segs:
            kata = [Kata(w.start, w.end, w.word.strip()) for w in (s.words or []) if w.word.strip()]
            hasil.append(Kalimat(s.start, s.end, s.text.strip(), kata))
    log(f"Bahasa terdeteksi: {info.language}, {len(hasil)} kalimat.")
    return hasil


# ── 4. Pilih momen (Opsi A, gratis) ─────────────────────────────────────────
@dataclass
class Klip:
    mulai: float
    selesai: float
    judul: str
    skor: float = 0.0
    alasan: str = ""
    caption: str = ""
    kutipan: str = ""
    kata_kunci: list = field(default_factory=list)


def nilai_heatmap(heatmap: list[dict], a: float, b: float) -> float:
    vals = [p.get("value", 0) for p in heatmap if p.get("end_time", 0) > a and p.get("start_time", 0) < b]
    return float(np.mean(vals)) if vals else 0.0


HOOK_AWAL = re.compile(r"^(rahasia|ternyata|kenapa|mengapa|gimana|bagaimana|cara|jangan|penting|gratis|pertama|intinya|tips|salah|"
                       r"wajib|harus|bayangkan|sebenarnya|fakta|stop|bahaya|jarang|kebanyakan|kunci|terbukti|nyangka|serius|asli|"
                       r"parah|gila|secret|never|why|how|mistake|actually|important|crazy)")


def bersih_kata(w: str) -> str:
    return w.strip().strip("\"'(),.?!:;…").lower()


def is_hook(w: str) -> bool:
    return bool(HOOK_AWAL.match(bersih_kata(w)))


def kalimat_utuh(kal: list[Kalimat]) -> list[Kalimat]:
    """Pecah ulang per KALIMAT dari kata-kata: titik/tanya/seru, atau jeda > 1,2 dtk = batas kalimat."""
    kata = [k for s in kal for k in s.kata]
    if not kata:
        return kal
    hasil, mulai = [], 0
    for i, k in enumerate(kata):
        akhir = k.teks.rstrip("\"')").endswith((".", "?", "!", "…"))
        jeda = i + 1 < len(kata) and kata[i + 1].mulai - k.selesai > 1.2
        if akhir or jeda or i == len(kata) - 1:
            isi = kata[mulai:i + 1]
            hasil.append(Kalimat(isi[0].mulai, isi[-1].selesai, " ".join(x.teks for x in isi), isi))
            mulai = i + 1
    return hasil


def pilih_momen(kal: list[Kalimat], energi: np.ndarray, heatmap: list[dict],
                durasi: float, jumlah: int, panjang_video: float, arahan: str = "") -> list[Klip]:
    """Momen = rangkaian kalimat utuh, diberi skor, judul, dan alasan (sama dengan aplikasi Klip HP)."""
    kata_arahan = {w for w in re.findall(r"\w+", arahan.lower()) if len(w) > 3}
    if not kal:
        # tanpa ucapan: pakai energi audio saja
        kal = [Kalimat(float(t), float(t + 1), "", []) for t in range(int(panjang_video))]
    kal = kalimat_utuh(kal)
    kandidat: list[Klip] = []
    for i, k in enumerate(kal):
        for j in range(i, len(kal)):
            a, b = k.mulai, kal[j].selesai
            pj = b - a
            if pj > durasi * 1.2:
                break
            if pj < durasi * 0.6:
                continue
            isi = kal[i:j + 1]
            kata = [x for s in isi for x in s.kata]
            teks = " ".join(s.teks for s in isi)
            semua_kata = re.findall(r"\w+", teks.lower())
            hooks = list(dict.fromkeys(bersih_kata(x.teks) for x in kata if is_hook(x.teks)))
            padat = len(semua_kata) / max(pj, 1)  # kata per detik
            tanya = sum(1 for s in isi if s.teks.rstrip().endswith("?"))
            pembuka = any(is_hook(x.teks) for x in k.kata[:6]) or ("?" in k.teks)
            e = float(energi[int(a):max(int(b), int(a) + 1)].mean()) if len(energi) > 1 else 0
            hm = nilai_heatmap(heatmap, a, b)
            skor = (padat * 14 + len(hooks) * 7 + tanya * 5 + (14 if pembuka else 0)
                    - abs(pj - durasi) / durasi * 10 + e * 10 + hm * 30)
            if kata_arahan and kata_arahan & set(semua_kata):
                skor += 20
            alasan = [x for x in ("pembuka kuat" if pembuka else "", "ada pertanyaan" if tanya else "",
                                  f"{len(hooks)} kata pemikat" if hooks else "", "bicara padat" if padat >= 2.6 else "",
                                  "sering diputar ulang" if hm > 0.5 else "", "sesuai arahan" if kata_arahan & set(semua_kata) else "") if x]
            judul = (k.teks[:70] or f"Klip {a:.0f}s").strip()
            kandidat.append(Klip(round(a, 2), round(b, 2), judul, skor, " · ".join(alasan) or "kalimat utuh"))
    if not kandidat and kal:
        b = min(kal[-1].selesai, kal[0].mulai + durasi)
        kandidat = [Klip(round(kal[0].mulai, 2), round(b, 2), (kal[0].teks[:70] or "Klip").strip(), 50, "kalimat utuh")]
    kandidat.sort(key=lambda c: c.skor, reverse=True)
    terpilih: list[Klip] = []
    for c in kandidat:
        if all(c.selesai <= t.mulai or c.mulai >= t.selesai for t in terpilih):
            terpilih.append(c)
        if len(terpilih) == jumlah:
            break
    if terpilih:  # skor tampilan 0–99 relatif terhadap momen terbaik
        top, bawah = terpilih[0].skor, terpilih[-1].skor
        for c in terpilih:
            c.skor = int(min(max(60 + 39 * (c.skor - bawah) / max(top - bawah, 1), 1), 99))
    return sorted(terpilih, key=lambda c: c.mulai)


# ── 4b. Opsi B: prompt untuk Claude ─────────────────────────────────────────
def tulis_prompt(kal: list[Kalimat], durasi: int, jumlah: int, out: Path, arahan: str = "") -> None:
    baris = "\n".join(f"[{k.mulai:.1f}-{k.selesai:.1f}] {k.teks}" for k in kal)
    out.write_text(f"""Kamu editor video pendek. Di bawah ini transkrip video dengan waktu (detik).
Pilih {jumlah} momen paling menarik untuk TikTok/Reels, masing-masing sekitar {durasi} detik.{(chr(10) + "Fokus pengguna: " + arahan) if arahan else ""}
Syarat: mulai di awal kalimat, selesai di akhir kalimat, ada hook di 3 detik pertama, tidak saling tumpang tindih.
Judul, caption, dan ringkasan HANYA boleh memakai fakta & angka yang ada di transkrip — jangan mengarang angka, waktu, atau klaim.
"hook" = detik kalimat paling memancing perhatian di dalam klip. Bahasa judul & caption mengikuti bahasa transkrip.
"kata_kunci" = 3-6 KATA TUNGGAL (bukan frasa) persis seperti di transkrip klip itu yang paling penting (angka, nama, kata emosi), untuk diberi warna di subtitle.
Balas HANYA JSON seperti ini, tanpa teks lain:
{{"ringkasan": "2 kalimat ringkasan isi video", "hashtag": ["#tagsatu", "#tagdua", "#tagtiga"],
 "klip": [{{"mulai": 12.3, "selesai": 41.0, "hook": 14.0, "judul": "judul singkat", "alasan": "kenapa menarik", "skor": 0.9, "caption": "caption siap posting + 3 hashtag", "kata_kunci": ["kata", "penting"]}}]}}

TRANSKRIP:
{baris}
""", encoding="utf-8")


# ── 4c. AI milik pengguna (Gemini / Claude / OpenAI-compatible seperti Ollama) ─
def baca_env() -> dict:
    """Baca .env di folder skrip lalu timpa dengan variabel lingkungan."""
    import os
    env = {}
    f = Path(__file__).with_name(".env")
    if f.exists():
        for baris in f.read_text(encoding="utf-8").splitlines():
            if "=" in baris and not baris.strip().startswith("#"):
                k, v = baris.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    env.update({k: v for k, v in os.environ.items() if k in env or k.endswith(("_API_KEY", "_MODEL", "_BASE_URL"))})
    return env


def tanya_ai(penyedia: str, prompt: str) -> str:
    env = baca_env()
    if penyedia == "gemini":
        from google import genai
        kunci = env.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
        if not kunci or kunci.startswith("••••"):
            kunci = os.environ.get("GOOGLE_API_KEY")
        if not kunci or kunci.startswith("••••"):
            sys.exit("Isi GEMINI_API_KEY di .env (gratis: aistudio.google.com/apikey)")
        from google.genai import errors as gerr
        # model utama dulu, lalu cadangan bertier gratis resmi Google AI Studio
        pilihan_user = env.get("GEMINI_MODEL") or "gemini-2.5-flash"
        urutan = [pilihan_user, "gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"]
        urutan = list(dict.fromkeys(urutan))
        pesan = ""
        # simpan client di variabel: kalau tidak, client ditutup sebelum permintaan dikirim
        from google.genai import types as gtypes
        # batas waktu 90 dtk per percobaan (milidetik) supaya tidak menggantung saat server Gemini penuh
        with genai.Client(api_key=kunci, http_options=gtypes.HttpOptions(timeout=90_000)) as klien:
            for model in urutan:
                for coba in range(2):
                    try:
                        r = klien.models.generate_content(model=model, contents=prompt)
                        if model != urutan[0]:
                            log(f"Memakai model cadangan {model}.")
                        return r.text or ""
                    except gerr.APIError as e:
                        pesan = f"{model}: {e.code} {getattr(e, 'message', '') or e}"
                        if e.code in (400, 401, 403):
                            sys.exit(f"Kunci Gemini ditolak ({e.code}). Cek kuncinya di Pengaturan AI.")
                        log(f"Gemini {model} sibuk/limit ({e.code}), mencoba lagi…")
                        time.sleep(3 * (coba + 1))
                    except Exception as e:  # noqa: BLE001 — batas waktu / jaringan
                        pesan = f"{model}: {type(e).__name__}"
                        log(f"Gemini {model} tidak menjawab ({type(e).__name__}), mencoba model lain…")
                        break
        sys.exit(f"Semua model Gemini sedang sibuk atau kuota habis. Coba lagi nanti, atau pakai AI Lokal.\n{pesan}")
    if penyedia in ("claude-code", "codex", "opencode"):
        return tanya_langganan(penyedia, prompt)
    if penyedia == "openai":
        import urllib.request
        url = env.get("OPENAI_BASE_URL", "http://localhost:11434/v1").rstrip("/") + "/chat/completions"
        data = json.dumps({"model": env.get("OPENAI_MODEL", "gemma3:4b"),
                           "messages": [{"role": "user", "content": prompt}]}).encode()
        req = urllib.request.Request(url, data=data, headers={
            "Content-Type": "application/json", "Authorization": f"Bearer {env.get('OPENAI_API_KEY', 'ollama')}"})
        with urllib.request.urlopen(req, timeout=600) as resp:
            return json.loads(resp.read())["choices"][0]["message"]["content"]
    sys.exit(f"Penyedia AI tidak dikenal: {penyedia} (pilih lokal, gemini, openai, claude-code, codex, opencode)")


def cari_cli(nama: str) -> str | None:
    import os
    import shutil
    studio_cli = Path.home() / ".studio-maliki" / "cli"
    for c in (shutil.which(nama), str(studio_cli / "bin" / nama), str(studio_cli / f"{nama}.cmd"),
              str(Path.home() / ".local/bin" / nama), f"/opt/homebrew/bin/{nama}",
              f"/usr/local/bin/{nama}", str(Path.home() / ".npm-global/bin" / nama)):
        if c and Path(c).exists():
            return c
    if os.name == "nt":
        return shutil.which(nama + ".cmd") or shutil.which(nama + ".exe")
    return None


def tanya_langganan(penyedia: str, prompt: str) -> str:
    """Pakai langganan pengguna lewat CLI resmi yang sudah login di laptopnya (tanpa kunci API).

    claude-code: Claude Code (Claude Pro/Max)  → `claude -p` tanpa alat, tanpa menyimpan sesi
    codex:       Codex CLI (ChatGPT Plus/Pro)  → `codex exec -` sandbox read-only bawaan
    opencode:    OpenCode (model/langganan apa pun yang sudah login di OpenCode) → `opencode run --agent plan`
    """
    import os
    import tempfile
    nama = {"claude-code": "claude", "codex": "codex", "opencode": "opencode"}[penyedia]
    label = {"claude": "Claude Code", "codex": "Codex", "opencode": "OpenCode"}[nama]
    cli = cari_cli(nama)
    if not cli:
        sys.exit(f"CLI '{nama}' belum terpasang. Pasang lalu login sekali di Terminal "
                 f"({ {'claude': 'claude', 'codex': 'codex login', 'opencode': 'opencode auth login'}[nama] }), "
                 "kemudian coba lagi.")
    env = os.environ.copy()
    # kunci API di lingkungan akan membuat CLI menagih API, bukan langganan → buang
    for kunci in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "OPENAI_API_KEY", "CODEX_API_KEY"):
        env.pop(kunci, None)
    if nama == "opencode" and env.get("GEMINI_API_KEY") and not env.get("GOOGLE_GENERATIVE_AI_API_KEY"):
        # OpenCode membaca kunci Google dari nama variabel ini; pakai kunci Gemini yang sudah disimpan pengguna
        env["GOOGLE_GENERATIVE_AI_API_KEY"] = env["GEMINI_API_KEY"]
    with tempfile.TemporaryDirectory() as tmp:
        if nama == "claude":
            cmd = [cli, "-p", "--tools", "", "--output-format", "text", "--no-session-persistence"]
            if os.environ.get("CLAUDE_CODE_MODEL"):
                cmd += ["--model", os.environ["CLAUDE_CODE_MODEL"]]
        elif nama == "codex":
            cmd = [cli, "exec", "--skip-git-repo-check", "-o", str(Path(tmp) / "jawab.txt")]
            if os.environ.get("CODEX_MODEL"):
                cmd += ["--model", os.environ["CODEX_MODEL"]]
            cmd.append("-")
        else:
            # agent "plan" = hanya membaca/menjawab, tidak mengubah berkas
            cmd = [cli, "run", "--agent", "plan"]
            if os.environ.get("OPENCODE_MODEL"):
                cmd += ["--model", os.environ["OPENCODE_MODEL"]]
        log(f"Meminta {label} (langganan) memilih/menulis…")
        try:
            r = subprocess.run(cmd, input=prompt, capture_output=True, text=True, encoding="utf-8",
                               cwd=tmp, env=env, timeout=600)
        except subprocess.TimeoutExpired:
            sys.exit(f"{nama} tidak menjawab dalam 10 menit.")
        if r.returncode != 0:
            alasan = re.sub(r"\x1b\[[0-9;]*m", "", (r.stderr or r.stdout)).strip()[-600:]
            sys.exit(f"{nama} gagal (kode {r.returncode}). Pastikan sudah login dan kuota langganan masih ada.\n{alasan}")
        f = Path(tmp) / "jawab.txt"
        return f.read_text(encoding="utf-8") if f.exists() else r.stdout


def ambil_json(teks: str):
    m = re.search(r"\[.*\]|\{.*\}", teks, re.S)
    if not m:
        sys.exit("Balasan AI tidak berisi JSON:\n" + teks[:500])
    return json.loads(m.group(0))


# ── 5. Bingkai: deteksi wajah ───────────────────────────────────────────────
_YUNET: dict = {}


def wajah_di(fr, w: int, h: int) -> list[tuple[float, float, float]]:
    """Semua wajah di satu frame: (x tengah, y tengah, lebar) dalam 0..1.
    Menghormati pilihan model deteksi wajah dari Pengaturan Studio:
    - YuNet ONNX: deep learning 5-landmark presisi tinggi (<10ms).
    - OpenCV Haar: deteksi bounding box klasik berbasis feature cascade.
    """
    import cv2
    cfg = baca_pengaturan_studio()
    mode_tracking = cfg.get("klip_face_tracking", "yunnet")
    lb = 800 if w >= 1280 else 640
    tb = int(h * lb / w)
    kecil = cv2.resize(fr, (lb, tb))

    # Jika dipilih YuNet (bawaan skripsi), gunakan ONNX deep learning dengan 5 facial landmarks
    if mode_tracking not in ("opencv_dnn", "opencv"):
        model = Path(__file__).resolve().parent / "model" / "face_detection_yunet_2023mar.onnx"
        if model.exists() and hasattr(cv2, "FaceDetectorYN"):
            det = _YUNET.get((lb, tb))
            if det is None:
                # Score threshold optimal 0.45, NMS 0.30 (Wu et al., 2023)
                det = _YUNET[(lb, tb)] = cv2.FaceDetectorYN.create(str(model), "", (lb, tb), 0.45, 0.30, 50)
            else:
                det.setInputSize((lb, tb))
            _, f = det.detect(kecil)
            # Fallback sensitif: jika tidak ada wajah di threshold 0.45, gunakan 0.30 untuk wajah miring/terhalang
            if f is None or len(f) == 0:
                det.setScoreThreshold(0.30)
                _, f = det.detect(kecil)
                det.setScoreThreshold(0.45)

            if f is not None and len(f) > 0:
                hasil = []
                for item in f:
                    x, y, fw, fh = item[:4]
                    # Hitung titik tengah kepala anatomis menggunakan landmark jika tersedia
                    if len(item) >= 14:
                        re_x, le_x = item[4], item[6]
                        nose_x = item[8]
                        cx = (re_x + le_x + 2.0 * nose_x) / (4.0 * lb)
                        cy = (y + fh * 0.42) / tb  # sedikit di atas tengah agar dahi & rambut tidak terpotong
                    else:
                        cx = (x + fw / 2.0) / lb
                        cy = (y + fh * 0.45) / tb
                    hasil.append((float(np.clip(cx, 0.05, 0.95)), float(np.clip(cy, 0.05, 0.95)), float(fw / lb)))
                return hasil

    # Mode Haar Cascade bawaan OpenCV (Metode Komparasi Skripsi)
    haar = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    g = cv2.cvtColor(kecil, cv2.COLOR_BGR2GRAY)
    return [((x + fw / 2) / lb, (y + fh / 2) / tb, fw / lb) for x, y, fw, fh in haar.detectMultiScale(g, 1.1, 4, minSize=(20, 20))]


def info_wajah(file: Path, a: float, b: float, w: int, h: int) -> dict:
    """Median posisi & ukuran wajah terbesar (0..1) di rentang klip. Tanpa wajah → tengah."""
    import cv2
    cap = cv2.VideoCapture(str(file))
    xs, ys, ss = [], [], []
    t = a
    langkah = max((b - a) / 12, 0.8)
    while t < b:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, fr = cap.read()
        if not ok:
            break
        f = wajah_di(fr, w, h)
        if f:
            x, y, s_ = max(f, key=lambda r: r[2])
            xs.append(x); ys.append(y); ss.append(s_)
        t += langkah
    cap.release()
    if not xs:
        return {"ada": False, "x": 0.5, "y": 0.35, "s": 0.18}
    return {"ada": True, "x": float(np.median(xs)), "y": float(np.median(ys)), "s": float(np.median(ss))}


def deteksi_streamer_facecam(file: Path, a: float, b: float, w: int, h: int) -> dict:
    """Deteksi posisi webcam streamer di sudut layar (kiri-bawah, kanan-bawah, kiri-atas, kanan-atas).
    Mengelompokkan wajah stabil yang selalu muncul di sudut video gameplay."""
    import cv2
    from collections import defaultdict
    cap = cv2.VideoCapture(str(file))
    t = a
    langkah = max((b - a) / 14, 0.5)
    corner_faces = []
    all_faces = []
    while t < b:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, fr = cap.read()
        if not ok:
            break
        wf = wajah_di(fr, w, h)
        for fx, fy, fs in wf:
            fx, fy, fs = float(fx), float(fy), float(fs)
            all_faces.append((fx, fy, fs))
            if (fx < 0.38 or fx > 0.62) and (fy < 0.45 or fy > 0.55):
                sudut = ("kiri" if fx < 0.5 else "kanan") + "_" + ("bawah" if fy > 0.5 else "atas")
                corner_faces.append((fx, fy, fs, sudut))
        t += langkah
    cap.release()

    if corner_faces:
        grup = defaultdict(list)
        for fx, fy, fs, sudut in corner_faces:
            grup[sudut].append((fx, fy, fs))
        def skor_sudut(s):
            bobot = 1.5 if "bawah" in s else 1.0
            return len(grup[s]) * bobot
        top_sudut = max(grup.keys(), key=skor_sudut)
        items = grup[top_sudut]
        mx = float(np.median([p[0] for p in items]))
        my = float(np.median([p[1] for p in items]))
        ms = float(np.median([p[2] for p in items]))
        zoom = 3.6 if ms < 0.07 else (3.0 if ms < 0.12 else 2.2)
        return {"ada": True, "x": mx, "y": my, "s": ms, "sudut": top_sudut, "zoom": zoom}

    if all_faces:
        mx = float(np.median([p[0] for p in all_faces]))
        my = float(np.median([p[1] for p in all_faces]))
        ms = float(np.median([p[2] for p in all_faces]))
        return {"ada": True, "x": mx, "y": my, "s": ms, "sudut": "tengah", "zoom": 1.8}

    return {"ada": False, "x": 0.10, "y": 0.86, "s": 0.05, "sudut": "kiri_bawah", "zoom": 3.4}


def dua_wajah(file: Path, a: float, b: float, w: int, h: int) -> list[dict] | None:
    """Dua orang (kiri & kanan) untuk layout Split Podcast: semua wajah dikumpulkan lalu dibelah di celah x terbesar.
    None bila hanya satu orang terlihat (layout jatuh ke tunggal)."""
    import cv2
    cap = cv2.VideoCapture(str(file))
    semua: list[tuple[float, float, float]] = []
    t, langkah = a, max((b - a) / 16, 0.6)
    while t < b:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, fr = cap.read()
        if not ok:
            break
        semua.extend(wajah_di(fr, w, h))
        t += langkah
    cap.release()
    if len(semua) < 4:
        return None
    xs = sorted(p[0] for p in semua)
    celah, belah = max((xs[i + 1] - xs[i], (xs[i + 1] + xs[i]) / 2) for i in range(len(xs) - 1))
    if celah < 0.12:
        return None
    hasil = []
    for sisi in ([p for p in semua if p[0] < belah], [p for p in semua if p[0] >= belah]):
        if len(sisi) < 2:
            return None
        hasil.append({"x": float(np.median([p[0] for p in sisi])), "y": float(np.median([p[1] for p in sisi])),
                      "s": float(np.median([p[2] for p in sisi]))})
    return hasil


def jejak_podcast_cerdas(file: Path, a: float, b: float, w: int, h: int) -> tuple[list[dict] | None, list[tuple[float, float]]]:
    """Mendeteksi posisi 2 pembicara podcast serta interval waktu di mana video asli
    menampilkan 2 orang sekaligus (wide shot / two-shot).
    Bila shot video asli hanya 1 orang, klip otomatis transisi ke 1 orang tersebut (9:16 penuh).
    """
    import cv2
    cap = cv2.VideoCapture(str(file))
    fps = 4.0
    step = 1.0 / fps
    durasi = b - a
    semua_wajah: list[tuple[float, float, float]] = []
    frame_wajah: list[tuple[float, list[tuple[float, float, float]]]] = []

    t = a
    while t < b:
        cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000)
        ok, fr = cap.read()
        if not ok:
            break
        wf = wajah_di(fr, w, h)
        semua_wajah.extend(wf)
        frame_wajah.append((t - a, wf))
        t += step
    cap.release()

    posisi_dua = None
    if len(semua_wajah) >= 4:
        xs = sorted(p[0] for p in semua_wajah)
        celah, belah = max((xs[i + 1] - xs[i], (xs[i + 1] + xs[i]) / 2) for i in range(len(xs) - 1))
        if celah >= 0.10:
            kiri = [p for p in semua_wajah if p[0] < belah]
            kanan = [p for p in semua_wajah if p[0] >= belah]
            if len(kiri) >= 2 and len(kanan) >= 2:
                posisi_dua = [
                    {"x": float(np.median([p[0] for p in kiri])), "y": float(np.median([p[1] for p in kiri])), "s": float(np.median([p[2] for p in kiri]))},
                    {"x": float(np.median([p[0] for p in kanan])), "y": float(np.median([p[1] for p in kanan])), "s": float(np.median([p[2] for p in kanan]))}
                ]

    is_two = []
    for rel_t, wf in frame_wajah:
        if posisi_dua and len(wf) >= 2:
            has_left = any(face[0] < 0.48 for face in wf)
            has_right = any(face[0] > 0.52 for face in wf)
            is_two.append(has_left and has_right)
        else:
            is_two.append(False)

    # Filter smoothing untuk stabilitas
    is_two_smooth = list(is_two)
    for i in range(1, len(is_two) - 1):
        if is_two[i - 1] == is_two[i + 1]:
            is_two_smooth[i] = is_two[i - 1]

    rentang_dua: list[tuple[float, float]] = []
    cur_start = None
    for i, active in enumerate(is_two_smooth):
        rel_t = frame_wajah[i][0]
        if active and cur_start is None:
            cur_start = rel_t
        elif not active and cur_start is not None:
            if rel_t - cur_start >= 0.75:
                rentang_dua.append((round(cur_start, 2), round(rel_t, 2)))
            cur_start = None
    if cur_start is not None and (durasi - cur_start) >= 0.75:
        rentang_dua.append((round(cur_start, 2), round(durasi, 2)))

    return posisi_dua, rentang_dua


_JEJAK_SIAP: dict[tuple[float, float], list] = {}  # jejak tersimpan di klip.json (dipakai pratinjau Studio & render)


def amplop_suara(file: Path, a: float, b: float, fps: float) -> np.ndarray:
    """Kekerasan suara (RMS) per 1/fps detik di rentang [a, b]."""
    sr = 16000
    raw = subprocess.run([ffmpeg(), "-v", "error", "-ss", f"{a:.3f}", "-t", f"{b - a:.3f}", "-i", str(file),
                          "-ac", "1", "-ar", str(sr), "-f", "s16le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768
    n = int((b - a) * fps) + 1
    per = int(sr / fps)
    out = np.zeros(n)
    for k in range(n):
        bag = x[k * per:(k + 1) * per]
        if len(bag):
            out[k] = float(np.sqrt((bag ** 2).mean()))
    return out


def _korelasi(x: np.ndarray, y: np.ndarray) -> float:
    if len(x) < 4 or x.std() < 1e-9 or y.std() < 1e-9:
        return 0.0
    return float(np.corrcoef(x, y)[0, 1])


class KalmanFilterLinear2D:
    """Filter Kalman Linear 2D untuk estimasi lintasan kamera dan peredaman jitter pada dynamic auto-reframing.

    State vector: [x, y, vx, vy]^T
    Model gerak konstan kecepatan (Constant Velocity Model) untuk pelacakan koordinat wajah
    mengacu pada arsitektur Wu dkk. (2023) dan evaluasi Camera Jitter Index (CJI).
    Dilengkapi noise pengukuran adaptif (Adaptive Measurement Noise) berbasis confidence deteksi YuNet.
    """

    def __init__(self, q_pos: float = 0.00010, q_vel: float = 0.0015, r_noise: float = 0.03):
        self.state = np.array([0.5, 0.5, 0.0, 0.0], dtype=np.float64)  # [x, y, vx, vy]
        self.P = np.eye(4, dtype=np.float64)  # Matriks kovarians error estimasi (4x4)
        self.q_pos = q_pos
        self.q_vel = q_vel
        self.r_noise = r_noise
        self.H = np.array([[1.0, 0.0, 0.0, 0.0],
                           [0.0, 1.0, 0.0, 0.0]], dtype=np.float64)

    def set_state(self, x: float, y: float = 0.5) -> None:
        self.state = np.array([x, y, 0.0, 0.0], dtype=np.float64)
        self.P = np.eye(4, dtype=np.float64) * 0.1

    def get_pos(self) -> tuple[float, float]:
        return float(self.state[0]), float(self.state[1])

    def get_vel(self) -> tuple[float, float]:
        return float(self.state[2]), float(self.state[3])

    def predict(self, dt: float) -> tuple[float, float]:
        self.state[0] += self.state[2] * dt
        self.state[1] += self.state[3] * dt
        F = np.array([[1.0, 0.0, dt, 0.0],
                      [0.0, 1.0, 0.0, dt],
                      [0.0, 0.0, 1.0, 0.0],
                      [0.0, 0.0, 0.0, 1.0]], dtype=np.float64)
        Q = np.diag([self.q_pos, self.q_pos, self.q_vel, self.q_vel])
        self.P = F @ self.P @ F.T + Q
        return float(self.state[0]), float(self.state[1])

    def update(self, meas_x: float, meas_y: float = 0.5, confidence: float = 1.0) -> tuple[float, float]:
        z = np.array([meas_x, meas_y], dtype=np.float64)
        y = z - self.H @ self.state
        conf = max(min(float(confidence), 1.0), 0.2)
        r_adapt = self.r_noise / conf
        S = self.H @ self.P @ self.H.T + np.eye(2, dtype=np.float64) * r_adapt
        K = self.P @ self.H.T @ np.linalg.inv(S)
        self.state += K @ y
        I = np.eye(4, dtype=np.float64)
        self.P = (I - K @ self.H) @ self.P
        return float(self.state[0]), float(self.state[1])


def jejak_wajah(file: Path, a: float, b: float, w: int, h: int) -> list[tuple[float, float]]:
    """Titik kunci (detik relatif klip, posisi-x 0..1) yang mengikuti PEMBICARA AKTIF.

    1) sampel 6 frame/dtk; sidik 12×12 abu-abu → pindah kamera di video sumber;
    2) tiap wajah diukur gerak mulutnya (perubahan sepertiga bawah wajah, dikurangi gerak kepala);
    3) pembicara = wajah yang gerak mulutnya paling SEIRAMA dengan suara di jendela ±1,5 dtk,
       jadi pendengar yang tertawa/mengangguk tidak dipilih;
    4) kamera diam (tidak menggeser lewat ruang kosong), pindah seketika di potongan kamera
       atau saat pembicara berganti ≥ 0,8 dtk; celah tanpa wajah memakai posisi terakhir, bukan tengah.
    """
    siap = _JEJAK_SIAP.get((round(a, 2), round(b, 2)))
    if siap:
        return [tuple(x) for x in siap]
    import cv2
    fps = 6.0
    depan = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
    profil = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_profileface.xml")
    try:
        suara = amplop_suara(file, a, b, fps)
    except Exception:  # noqa: BLE001 — video tanpa audio
        suara = np.zeros(int((b - a) * fps) + 1)
    cfg = baca_pengaturan_studio()
    mode_tracking = cfg.get("klip_face_tracking", "yunnet")
    LB = 800 if w >= 1280 else 640
    sk = LB / w
    TB = int(h * sk)
    yunet = None
    if mode_tracking not in ("opencv_dnn", "opencv"):
        model = Path(__file__).resolve().parent / "model" / "face_detection_yunet_2023mar.onnx"
        if model.exists() and hasattr(cv2, "FaceDetectorYN"):
            yunet = cv2.FaceDetectorYN.create(str(model), "", (LB, TB), 0.45, 0.30, 50)
    n = int((b - a) * fps) + 1
    cap = cv2.VideoCapture(str(file))
    cap.set(cv2.CAP_PROP_POS_MSEC, a * 1000)
    sumber_fps = cap.get(cv2.CAP_PROP_FPS) or 30
    sampel: list[list[dict]] = []
    potong = [False] * n
    sidik_lalu = None
    k, fr_i = 0, 0
    while k < n:
        ok, fr = cap.read()
        if not ok:
            break
        t_fr = a + fr_i / sumber_fps
        fr_i += 1
        if t_fr + 1e-6 < a + k / fps:
            continue
        kecil = cv2.resize(fr, (LB, TB))
        abu = cv2.cvtColor(kecil, cv2.COLOR_BGR2GRAY)
        sd = cv2.resize(abu, (12, 12), interpolation=cv2.INTER_AREA).astype(np.float32)
        if sidik_lalu is not None:
            potong[k] = float(np.abs(sd - sidik_lalu).mean()) > 28
        sidik_lalu = sd
        kotak = []
        if yunet is not None:  # YuNet ONNX: deteksi deep learning multi-pose + 5-landmark
            yunet.setInputSize((LB, TB))
            _, hasil = yunet.detect(kecil)
            if hasil is None or len(hasil) == 0:
                yunet.setScoreThreshold(0.30)
                _, hasil = yunet.detect(kecil)
                yunet.setScoreThreshold(0.45)
            for r in (hasil if hasil is not None else []):
                x, y, fw, fh = (int(max(v, 0)) for v in r[:4])
                score = float(r[14]) if len(r) >= 15 else 1.0
                if fw > 8 and fh > 8:
                    # 5-Landmark Anatomical Centering: mata kanan (r[4]), mata kiri (r[6]), hidung berbobot ganda (r[8])
                    if len(r) >= 14:
                        cx_anat = float(np.clip((r[4] + r[6] + 2.0 * r[8]) / (4.0 * LB), 0.05, 0.95))
                    else:
                        cx_anat = float(np.clip((x + fw / 2.0) / LB, 0.05, 0.95))
                    kotak.append((x, y, min(fw, LB - x), min(fh, TB - y), score, cx_anat))
        else:
            kotak = [(x, y, fw, fh, 1.0, (x + fw / 2.0) / LB)
                     for (x, y, fw, fh) in depan.detectMultiScale(abu, 1.1, 5, minSize=(24, 24))]
        if not kotak:  # profil hanya bila tidak ada wajah depan (hemat waktu)
            kotak += [(x, y, fw, fh, 0.8, (x + fw / 2.0) / LB)
                      for (x, y, fw, fh) in profil.detectMultiScale(abu, 1.1, 5, minSize=(24, 24))]
            kotak += [(LB - x - fw, y, fw, fh, 0.8, (LB - x - fw / 2.0) / LB)
                      for (x, y, fw, fh) in profil.detectMultiScale(cv2.flip(abu, 1), 1.1, 5, minSize=(24, 24))]
        wajah = []
        for (x, y, fw, fh, bobot, cx_anat) in kotak:
            mulut = cv2.resize(abu[y + int(fh * 0.62):y + fh, x + int(fw * 0.2):x + int(fw * 0.8)], (24, 12)).astype(np.float32)
            atas = cv2.resize(abu[y:y + int(fh * 0.5), x:x + fw], (24, 12)).astype(np.float32)
            wajah.append({"cx": cx_anat, "conf": bobot, "luas": fw * fh / (LB * TB) * bobot, "mulut": mulut, "atas": atas})
        # buang wajah dobel (depan & profil di tempat sama)
        unik: list[dict] = []
        for f in sorted(wajah, key=lambda f: -f["luas"]):
            if all(abs(f["cx"] - u["cx"]) > 0.06 for u in unik):
                unik.append(f)
        sampel.append(unik)
        k += 1
    cap.release()
    n = len(sampel)
    if n == 0 or all(not s for s in sampel):
        return [(0.0, 0.5)]
    suara = np.pad(suara, (0, max(0, n - len(suara))))[:n]
    potong = potong[:n]
    DEKAT = 0.09

    def cari(j: int, c: float):
        if 0 <= j < n:
            f = min(sampel[j], key=lambda f: abs(f["cx"] - c), default=None)
            if f is not None and abs(f["cx"] - c) < DEKAT:
                return f
        return None

    # gerak mulut per wajah per sampel (dibandingkan sampel sebelumnya pada wajah yang sama)
    for j in range(n):
        for f in sampel[j]:
            g = cari(j - 1, f["cx"]) if not potong[j] else None
            if g is None:
                f["gerak"] = 0.0
            else:
                gm = float(np.abs(f["mulut"] - g["mulut"]).mean())
                ga = float(np.abs(f["atas"] - g["atas"]).mean())
                f["gerak"] = max(gm - 0.6 * ga, 0.0)  # kurangi gerak kepala/kamera

    awal_shot = [j for j in range(n) if j == 0 or potong[j]]
    target = [float("nan")] * n
    conf_target = [0.35] * n
    jendela = int(1.5 * fps)
    for si, s0 in enumerate(awal_shot):
        s1 = (awal_shot[si + 1] if si + 1 < len(awal_shot) else n) - 1
        pusat: list[float] = []
        for j in range(s0, s1 + 1):
            for f in sampel[j]:
                if all(abs(c - f["cx"]) >= DEKAT for c in pusat):
                    pusat.append(f["cx"])
        if not pusat:
            continue
        if len(pusat) == 1:
            for j in range(s0, s1 + 1):
                f = cari(j, pusat[0])
                if f is not None:
                    target[j] = f["cx"]
                    conf_target[j] = float(f.get("conf", 1.0))
                else:
                    target[j] = pusat[0]
                    conf_target[j] = 0.35
            continue
        for j in range(s0, s1 + 1):
            lo, hi = max(s0, j - jendela), min(s1, j + jendela)
            terbaik, skor_terbaik = pusat[0], -9.0
            for c in pusat:
                gerak, ada, luas = [], 0, 0.0
                for q in range(lo, hi + 1):
                    f = cari(q, c)
                    if f is not None:
                        ada += 1
                        luas += f["luas"]
                    gerak.append(f["gerak"] if f is not None else 0.0)
                if not ada:
                    continue
                skor = (_korelasi(np.array(gerak), suara[lo:hi + 1]) + 0.15 * ada / len(gerak)
                        + 0.5 * luas / ada)
                if skor > skor_terbaik:
                    terbaik, skor_terbaik = c, skor
            f_aktif = cari(j, terbaik)
            if f_aktif is not None:
                target[j] = f_aktif["cx"]
                conf_target[j] = float(f_aktif.get("conf", 1.0))
            else:
                target[j] = terbaik
                conf_target[j] = 0.35
    # celah tanpa wajah → posisi terdekat sebelumnya (jangan kembali ke tengah)
    akhir = next((x for x in target if x == x), 0.5)
    for j in range(n):
        if target[j] != target[j]:
            target[j] = akhir
            conf_target[j] = 0.25
        else:
            akhir = target[j]

    # Penerapan Filter Kalman Linear 2D + Dynamic Deadzone Hysteresis untuk Dynamic Auto-Reframing stabil
    pakai_kalman = cfg.get("klip_kalman_filter", True)
    dz_mode = cfg.get("klip_kalman_deadzone", "adaptif")
    dt = 1.0 / fps
    max_vel = 0.85    # pembatasan kecepatan perpindahan kamera (L1-norm velocity clamp)

    smoothed = [target[0]] * n
    if pakai_kalman:
        kalman = KalmanFilterLinear2D()
        kalman.set_state(target[0], 0.5)

        for j in range(n):
            raw_x = target[j]
            curr_x, _ = kalman.get_pos()
            vx, _ = kalman.get_vel()
            lompat_pembicara = abs(raw_x - curr_x) >= 0.16  # perpindahan antar pembicara (kiri ⇄ kanan)

            if j == 0 or potong[j] or lompat_pembicara:
                # Shot cut atau pergantian pembicara: reset Kalman agar potong instan (jump cut) tanpa geser lambat
                kalman.set_state(raw_x, 0.5)
                smoothed[j] = raw_x
                continue

            dist = abs(raw_x - curr_x)
            # Deadzone dinamis: agresif (0.10), responsif (0.018), adaptif (0.035 saat diam, 0.012 saat bergerak)
            if dz_mode == "agresif":
                deadzone = 0.10
            elif dz_mode == "responsif":
                deadzone = 0.018
            else:
                deadzone = 0.035 if abs(vx) < 0.05 else 0.012
            meas_x = curr_x + (raw_x - curr_x) * 0.15 if dist < deadzone else raw_x

            kalman.predict(dt)
            kx, _ = kalman.update(meas_x, 0.5, confidence=conf_target[j])

            # Velocity clamping
            max_delta = max_vel * dt
            dx = float(np.clip(kx - curr_x, -max_delta, max_delta))
            smoothed[j] = curr_x + dx
            kalman.state[0] = smoothed[j]
    else:
        # Tanpa Kalman Filter: pergerakan kamera mengikuti posisi mentah dengan jitter alami per frame
        smoothed = [target[j] for j in range(n)]

    # Konstruksi titik kunci (kunci) untuk filter crop FFmpeg & payload telemetri
    kam = smoothed[0]
    kunci: list[tuple[float, float]] = [(0.0, kam)]
    for j in range(1, n):
        t = j / fps
        is_jump = potong[j] or abs(smoothed[j] - kam) >= 0.16
        if is_jump:
            # Lompat tegas di potongan kamera atau pergantian pembicara podcast
            if abs(smoothed[j] - kam) > 0.01:
                kunci.append((max(t - 0.02, kunci[-1][0] + 0.01), kam))
                kunci.append((t, smoothed[j]))
                kam = smoothed[j]
        else:
            # Mengikuti lintasan halus Kalman jika bergeser melampaui batas toleransi
            if abs(smoothed[j] - kam) >= 0.02:
                kunci.append((round(t, 2), round(smoothed[j], 3)))
                kam = smoothed[j]

    kunci.append(((n - 1) / fps + 1 / fps, kam))
    return kunci


def potong_jejak(w: int, h: int, rasio: float, kunci: list[tuple[float, float]], skala: float = 1.0, cy: float = 0.38) -> str:
    """Crop berasio tetap dengan posisi-x dinamis menurut waktu. skala<1 = zoom in.
    Menghormati preferensi framing (ketat / proporsional / lebar) dari Pengaturan Studio."""
    cfg = baca_pengaturan_studio()
    framing = cfg.get("klip_framing", "medium")
    if framing in ("close_up", "ketat"):
        cy = 0.30
        skala = skala * 0.75
    elif framing in ("wide", "lebar"):
        cy = 0.50
        skala = skala * 1.00
    else:
        cy = 0.38
        skala = skala * 0.88

    sk = min(max(float(skala), 0.35), 1.0)
    if w / h > rasio:
        ch = int(h * sk) // 2 * 2
        cw = int(ch * rasio) // 2 * 2
    else:
        cw = int(w * sk) // 2 * 2
        ch = int(cw / rasio) // 2 * 2
    cw = min(cw, w // 2 * 2)
    ch = min(ch, h // 2 * 2)
    # Gunakan cy=0.38 untuk menjaga framing kepala di sepertiga atas (golden ratio framing podcast)
    cy_offset = int(min(max(cy * h - ch / 2, 0), h - ch))
    if len(kunci) == 1 or cw >= w:
        x0 = int(min(max(kunci[0][1] * w - cw / 2, 0), w - cw))
        return f"crop={cw}:{ch}:{x0}:{cy_offset}"
    px = [(t, min(max(x * w - cw / 2, 0), w - cw)) for t, x in kunci]
    # bangun ekspresi bertingkat: if(lt(t,t1), lerp, if(lt(t,t2), …))
    expr = f"{px[-1][1]:.1f}"
    for (t0, x0), (t1, x1) in reversed(list(zip(px, px[1:]))):
        if t1 - t0 < 0.05:
            seg = f"{x1:.1f}"
        else:
            seg = f"{x0:.1f}+({x1 - x0:.1f})*(t-{t0:.2f})/{t1 - t0:.2f}"
        expr = f"if(lt(t,{t1:.2f}),{seg},{expr})"
    expr = expr.replace(",", "\\,")
    return f"crop={cw}:{ch}:{expr}:{cy_offset}"


def jejak_podcast_auto(
    file: Path,
    a: float,
    b: float,
    w: int,
    h: int,
    p1_x: float | None = None,
    p2_x: float | None = None,
) -> list[tuple[float, float]]:
    """Pelacakan Pembicara Podcast 1 Layar Penuh (Active Speaker Tracking).

    Secara otomatis membingkai (auto-frame) orang yang sedang aktif berbicara,
    tahan terhadap shot-cut multi-kamera (close up maupun wide 2-shot), dan
    melakukan pergantian kamera bersih (jump cut) seketika saat pembicara berganti.
    """
    # Gunakan jejak pelacak wajah aktif dengan jump-cut otomatis
    kunci = jejak_wajah(file, a, b, w, h)
    if not kunci:
        return [(0.0, 0.5)]

    # Bila pengguna menentukan koordinat anchor P1 & P2, snap koordinat terdekat
    x1 = float(p1_x) if (p1_x is not None and 0.05 < float(p1_x) < 0.95) else None
    x2 = float(p2_x) if (p2_x is not None and 0.05 < float(p2_x) < 0.95) else None

    if x1 is not None and x2 is not None:
        kunci_snap = []
        for t, x in kunci:
            # Jika dekat dengan anchor P1 atau P2 (selisih < 0.14), rapatkan ke anchor agar framing konsisten
            if abs(x - x1) < 0.14:
                kunci_snap.append((t, round(x1, 3)))
            elif abs(x - x2) < 0.14:
                kunci_snap.append((t, round(x2, 3)))
            else:
                kunci_snap.append((t, round(x, 3)))
        return kunci_snap

    return kunci


def potong(w: int, h: int, rasio: float, cx: float, cy: float = 0.5, skala: float = 1.0) -> str:
    """Filter crop ffmpeg berasio `rasio` (lebar/tinggi) di sekitar titik (cx, cy). skala<1 = memperbesar (zoom)."""
    if w / h > rasio:
        ch = int(h * skala) // 2 * 2
        cw = int(ch * rasio) // 2 * 2
    else:
        cw = int(w * skala) // 2 * 2
        ch = int(cw / rasio) // 2 * 2
    cw, ch = min(cw, w // 2 * 2), min(ch, h // 2 * 2)
    x = int(min(max(cx * w - cw / 2, 0), w - cw))
    y = int(min(max(cy * h - ch / 2, 0), h - ch))
    return f"crop={cw}:{ch}:{x}:{y}"


# ── 6. Subtitle & banner (ASS) ──────────────────────────────────────────────
def waktu_ass(t: float) -> str:
    t = max(t, 0)
    return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"


def warna_ass(hexa: str, alfa: str = "00") -> str:
    hexa = (hexa or "#FFFFFF").lstrip("#")
    return f"&H{alfa}{hexa[4:6]}{hexa[2:4]}{hexa[0:2]}".upper()


DAFTAR_KATA_KASAR = {
    "anjing", "anjir", "anjrit", "babi", "bangsat", "bajingan", "kontol", "memek",
    "pantek", "itil", "pepek", "peler", "jembut", "titit", "tai", "taek", "asu",
    "kampret", "bego", "tolol", "idiot", "fuck", "shit", "bitch", "asshole", "cunt", "dick",
}


def sensor_teks(t: str) -> str:
    """Sensor kata tidak pantas (Family-Friendly filter: huruf tengah diganti bintang)."""
    def _ganti(m):
        w = m.group(0)
        if len(w) <= 2:
            return "*" * len(w)
        return w[0] + "*" * (len(w) - 2) + w[-1]
    pola = r"\b(" + "|".join(re.escape(k) for k in DAFTAR_KATA_KASAR) + r")\b"
    return re.sub(pola, _ganti, t, flags=re.IGNORECASE)


def tanpa_emoji(t: str) -> str:
    # libass tidak bisa menggambar emoji berwarna (muncul kotak) → buang
    return re.sub(r"[\U0001F000-\U0001FAFF\u2600-\u27BF\uFE0F\u200D]", "", t).strip()


def ubah_huruf(t: str, mode: str) -> str:
    t = tanpa_emoji(t)
    return t.upper() if mode == "kapital" else t.lower() if mode == "kecil" else t


UKURAN = {"kecil": 0.82, "sedang": 1.0, "besar": 1.22}  # pengali ukuran preset
FONT_DIR = Path(__file__).resolve().parent / "font"  # font OFL dibundel → hasil sama di Mac & Windows

# Preset "Gaya klip" — pola dari riset dokumentasi/26 (bukan tiruan tampilan alat/kreator mana pun).
# mode: warna (kata aktif berwarna+membesar) · pop (grup memantul masuk, kata kunci berwarna) · komik (tepi tebal,
# kata kunci berwarna, kata aktif memantul) · tebal (kata aktif tipis→tebal) · karaoke (warna mengisi kata) ·
# terbaca (kotak hitam, teks kuning, kata aktif putih) · polos (tanpa sorot)
PRESET = {
    "sorot":   dict(font="Archivo Black", tebal=0, huruf="kapital", per=3, uk=78, warna="#FFD400", mode="warna", tepi=6, bayang=2),
    "pop":     dict(font="Anton", tebal=0, huruf="kapital", per=2, uk=112, warna="#FFD400", mode="pop", tepi=4, bayang=5),
    "komik":   dict(font="Bangers", tebal=0, huruf="kapital", per=3, uk=104, warna="#3BE477", mode="komik", tepi=10, bayang=0, spasi=2),
    "halus":   dict(font="Montserrat Light", font_aktif="Montserrat", tebal=0, huruf="kecil", per=4, uk=62, warna="#FFFFFF",
                    mode="tebal", tepi=1, bayang=4),
    "karaoke": dict(font="Montserrat ExtraBold", tebal=0, huruf="biasa", per=6, uk=66, warna="#FFD400", mode="karaoke", tepi=5, bayang=0),
    "terbaca": dict(font="Montserrat ExtraBold", tebal=0, huruf="kapital", per=4, uk=66, warna="#FFE600", mode="terbaca",
                    kotak="&H00000000", tepi=14, bayang=0),
    "minimal": dict(font="Montserrat Medium", tebal=0, huruf="biasa", per=6, uk=60, warna="#FFFFFF", mode="polos", tepi=2, bayang=3),
    "podcast": dict(font="Montserrat ExtraBold", tebal=0, huruf="kapital", per=3, uk=74, warna="#FFD400", mode="warna", tepi=5,
                    bayang=0, latar="blur", banner_kotak="&H00000000", progres=True),
    "maliki":  dict(font="Space Grotesk", tebal=1, huruf="biasa", per=3, uk=72, warna="#22D3EE", mode="warna",
                    kotak="&H38170F0B", tepi=16, bayang=0, banner_kotak="&H38170F0B", banner_warna="#22D3EE", progres=True),
    # 2.1 — kotak sorot mengikuti kata aktif, hook neon + coretan, judul serif elegan, judul kertas sobek
    "lime":    dict(font="Montserrat ExtraBold", tebal=0, huruf="kapital", per=3, uk=76, warna="#C6FF3D", mode="kotak", tepi=4, bayang=0),
    "neon":    dict(font="Bangers", tebal=0, huruf="kapital", per=2, uk=108, warna="#FF4FA3", mode="pop", tepi=8, bayang=0,
                    judul="neon"),
    "elegan":  dict(font="Georgia", tebal=1, huruf="biasa", per=4, uk=68, warna="#FFD400", mode="warna", tepi=3, bayang=3,
                    judul="serif"),
    "sobek":   dict(font="Archivo Black", tebal=0, huruf="kapital", per=3, uk=74, warna="#FF4FA3", mode="warna", tepi=6, bayang=2,
                    judul="sobek"),
}
GAYA_JUDUL = ("kuning", "neon", "serif", "kotak", "sobek")  # gaya judul pembuka 3 dtk
ANIM_DIR = Path(__file__).resolve().parent / "anim"  # hiasan animasi transparan (WebP 540×960, 30 fps) dari Remotion
LAMA = {"sorot": "sorot", "kotak": "terbaca", "garis": "minimal"}  # gaya_sub versi lama → preset


def gaya_akhir(g: dict) -> dict:
    """Preset sebagai dasar, lalu pilihan manual pengguna menimpanya."""
    nama = g.get("preset") or LAMA.get(g.get("gaya_sub", "sorot"), "sorot")
    c = {**PRESET.get(nama, PRESET["sorot"]), "preset": nama}
    for k in ("font", "warna", "huruf", "latar"):
        if g.get(k):
            if k == "font" and g[k] != c["font"]:
                c.pop("font_aktif", None)
                c["tebal"] = 1 if g[k] not in ("Archivo Black", "Anton", "Bangers") and "Bold" not in g[k] else 0
            c[k] = g[k]
    c.setdefault("progres", True)
    c.setdefault("zoom", False)  # ponytail: default off — zoom sering disalahpahami sebagai bug; pengguna bisa aktifkan manual
    for k in ("progres", "zoom", "akun", "emoji", "watermark"):
        if k in g:
            c[k] = g[k]
    if "progress_bar" in g:
        c["progres"] = bool(g["progress_bar"])
    if "zoom_kata_kunci" in g:
        c["zoom"] = bool(g["zoom_kata_kunci"])
    c.setdefault("emoji", True)
    c.setdefault("judul", "kuning")
    if g.get("gaya_judul") in GAYA_JUDUL:
        c["judul"] = g["gaya_judul"]
    c["uk"] = int(c["uk"] * UKURAN.get(g.get("ukuran", "sedang"), 1.0))
    return c


def lama_judul(c: dict) -> float:
    return 2.5 if c.get("judul") == "sobek" else 3.0


def baris_judul(teks: str, c: dict, panjang: float) -> str:
    """Satu baris Dialogue ASS untuk judul pembuka sesuai gaya (animasi masuk lewat tag ASS)."""
    t = waktu_ass
    j = c.get("judul", "kuning")
    sl = min(lama_judul(c), panjang)
    if j == "neon":
        uk = max(min(int(5200 / max(len(teks), 1)), 210), 120)  # boleh 2 baris
        return (f"Dialogue: 2,{t(0)},{t(sl)},JudulNeon,,0,0,0,,{{\\an5\\pos(540,840)\\frz-4\\fs{uk}\\fscx30\\fscy30"
                f"\\t(0,180,\\fscx110\\fscy110)\\t(180,320,\\fscx100\\fscy100)\\fad(0,250)}}{teks.upper()}")
    if j == "serif":
        kata = teks.split()
        if len(kata) >= 2:  # kata kedua miring, seperti majalah
            kata[1] = "{\\i1}" + kata[1] + "{\\i0}"
        uk = max(min(int(2600 / max(len(teks), 1)), 104), 58)
        return (f"Dialogue: 2,{t(0)},{t(sl)},JudulSerif,,0,0,0,,{{\\an5\\move(540,890,540,840,0,350)\\fs{uk}\\fad(250,300)}}"
                + " ".join(kata))
    if j == "kotak":
        return (f"Dialogue: 2,{t(0)},{t(sl)},JudulKotak,,0,0,0,,{{\\an5\\pos(540,840)\\fscx80\\fscy80\\t(0,150,\\fscx100\\fscy100)"
                f"\\fad(0,250)}}{teks.upper()}")
    if j == "sobek":  # teks di atas pita kertas (anim/sobek): masuk 0,3 dtk, keluar 2,1 dtk
        uk = max(min(int(1500 / max(len(teks), 1)), 92), 48)
        return (f"Dialogue: 2,{t(0.3)},{t(min(2.1, sl))},JudulSobek,,0,0,0,,{{\\an5\\pos(540,880)\\frz3\\fs{uk}\\fad(120,120)}}"
                f"{teks.upper()}")
    return f"Dialogue: 2,{t(0)},{t(sl)},Judul,,0,0,0,,{{\\fad(150,250)}}{teks}"


def _norm(t: str) -> str:
    return re.sub(r"[^\w]", "", t.lower())


KATA_UMUM = set("yang dengan untuk karena tetapi kemudian sebenarnya mereka sendiri seperti bagaimana apakah sesuatu memang begitu "
                "akhirnya ternyata pokoknya soalnya makanya sebelumnya sesudahnya biasanya because really actually something".split())


def kunci_klip(kata: list, klip: Klip) -> set:
    """Kata kunci dari AI; kalau tidak ada (mode Lokal), pilih kata panjang/angka ±1 per 6 kata."""
    if klip.kata_kunci:
        return {_norm(w) for x in klip.kata_kunci for w in str(x).split()
                if (len(_norm(w)) >= 3 or _norm(w).isdigit()) and _norm(w) not in KATA_UMUM | {"sih", "dong", "deh", "nih", "kok", "yang"}}
    hasil = set()
    for i in range(0, len(kata), 6):
        calon = [_norm(k.teks) for k in kata[i:i + 6]]
        calon = [c for c in calon if (any(ch.isdigit() for ch in c) or len(c) >= 7) and c not in KATA_UMUM]
        if calon:
            hasil.add(max(calon, key=lambda c: (any(ch.isdigit() for ch in c), len(c))))
    return hasil


HIJAU = warna_ass("#3DFF8A")
MERAH = warna_ass("#FF453A")
KUNING = warna_ass("#FFD400")
CYAN = warna_ass("#00F5FF")

def warna_sentimen_kata(teks: str, default_sorot: str) -> str:
    low = _norm(teks)
    if re.search(r"^(untung|cuan|kaya|sukses|berhasil|bisa|topup|diamond|gacor|wangi|profit|hemat)", low):
        return HIJAU
    if re.search(r"^(jangan|gagal|zonk|rugi|bahaya|awas|salah|rusak|parah|batal|boncos|rungkad|mati)", low):
        return MERAH
    if re.search(r"\d+", low) or re.search(r"^(penting|rahasia|kunci|trik|fokus)", low):
        return KUNING
    return default_sorot

EMOJI = [  # kata (awalan) → emoji, sama dengan aplikasi Klip HP; gambar Twemoji di folder emoji/
    ("uang|duit|gaji|kaya|cuan|bisnis|jual|untung|profit|investasi|hemat", "1f4b0"),
    ("cinta|sayang|hati|nikah|istri|suami|pacar", "2764"),
    ("api|panas|viral|hebat|keren|fyp|trending|meledak|populer", "1f525"),
    ("ide|pikir|otak|ilmu|belajar|paham|tips|trik|kunci|rahasia", "1f4a1"),
    ("waktu|jam|cepat|lambat|telat|detik", "23f0"),
    ("rahasia|diam|bisik", "1f92b"),
    ("penting|bahaya|awas|hati-hati|peringatan", "26a0"),
    ("salah|jangan|dilarang|gagal|zonk|rugi|boncos|rungkad", "274c"),
    ("benar|betul|berhasil|sukses|bisa|gacor|menang|hoki", "2705"),
    ("lucu|ketawa|tertawa|ngakak|kocak", "1f602"),
    ("ternyata|kaget|gila|parah|serius|syok|waduh|anjir", "1f631"),
    ("allah|tuhan|doa|sholat|salat|ibadah|quran|alquran|nabi|islam", "1f932"),
    ("makan|lapar|masak|kopi", "1f37d"),
    ("kerja|kantor|karier|karir", "1f4bc"),
    ("sehat|olahraga|kuat|otot", "1f4aa"),
    ("uji|tes|soal|sekolah|kuliah|buku", "1f4da"),
    ("rumah|keluarga|anak|ibu|ayah|bapak", "1f3e0"),
    ("hp|handphone|aplikasi|internet|ai|game|gaming|mabar|topup|diamond|skin", "1f4f1"),
    ("mati|meninggal|takut|seram|hantu|jin|setan|iblis", "1f47b"),
    ("mahal|murah|harga|diskon", "1f3f7"),
]
EMOJI_RE = [(re.compile(f"^({pola})"), kode) for pola, kode in EMOJI]
EMOJI_DIR = Path(__file__).resolve().parent / "emoji"
EMOJI_UNICODE_KE_HEX = {
    "💰": "1f4b0", "❤️": "2764", "🔥": "1f525", "💡": "1f4a1", "⏰": "23f0",
    "🤫": "1f92b", "⚠️": "26a0", "❌": "274c", "✅": "2705", "😂": "1f602",
    "😱": "1f631", "🤲": "1f932", "🍽️": "1f37d", "💼": "1f4bc", "💪": "1f4aa",
    "📚": "1f4da", "🏠": "1f3e0", "📱": "1f4f1", "👻": "1f47b", "🏷️": "1f3f7",
}


def emoji_untuk(w: str) -> str | None:
    b = re.sub(r"[^a-z\-]", "", w.lower())
    return next((kode for pola, kode in EMOJI_RE if b and pola.match(b)), None)


def rencana_emoji(kal: list[Kalimat], klip: Klip, per: int, kustom: dict | None = None) -> list[tuple[float, float, str]]:
    """(mulai, selesai, kode) relatif klip: tiap grup subtitle yang berisi kata ber-emoji."""
    kata = [k for s in kal for k in s.kata if k.selesai > klip.mulai and k.mulai < klip.selesai]
    out = []
    kustom = kustom or {}
    for i in range(0, len(kata), per):
        grup = kata[i:i + per]
        kode = None
        for x in grup:
            norm_k = _norm(x.teks)
            if norm_k in kustom and isinstance(kustom[norm_k], dict) and kustom[norm_k].get("emoji"):
                em = kustom[norm_k]["emoji"]
                kode = EMOJI_UNICODE_KE_HEX.get(em, em)
                break
        if not kode:
            kode = next((e for e in (emoji_untuk(x.teks) for x in grup) if e), None)
        if kode and (EMOJI_DIR / f"{kode}.png").exists():
            out.append((max(grup[0].mulai - klip.mulai, 0), grup[-1].selesai - klip.mulai, kode))
    return out


def tulis_ass(kal: list[Kalimat], klip: Klip, out: Path, g: dict, bar_atas: int) -> None:
    c = gaya_akhir(g)
    font, uk, mode = c["font"], c["uk"], c["mode"]
    sorot = warna_ass(c["warna"])
    putih = "&H00FFFFFF"
    # posisi_y = persen dari atas → MarginV untuk perataan bawah
    marg = int(1920 * (1 - float(g.get("posisi_y", 72)) / 100))
    spasi = c.get("spasi", 0)
    if c.get("kotak"):  # BorderStyle 3: kotak memakai OutlineColour
        utama = (f"Style: Utama,{font},{uk},{sorot if mode == 'terbaca' else putih},{putih},{c['kotak']},{c['kotak']},"
                 f"{c['tebal']},0,0,0,100,100,{spasi},0,3,{c['tepi']},0,2,90,90,{marg},1")
    elif mode == "karaoke":  # Primary = sudah terisi, Secondary = belum
        utama = f"Style: Utama,{font},{uk},{sorot},{putih},&H00000000,&H64000000,{c['tebal']},0,0,0,100,100,0,0,1,{c['tepi']},{c['bayang']},2,90,90,{marg},1"
    else:
        bayang = "&H78000000" if c["bayang"] else "&H64000000"
        utama = (f"Style: Utama,{font},{uk},{putih},{putih},&H00000000,{bayang},{c['tebal']},0,0,0,100,100,{spasi},0,1,"
                 f"{c['tepi']},{c['bayang']},2,90,90,{marg},1")
    banner_v = max(70, bar_atas // 2 - 70) if bar_atas > 160 else 150
    bw = warna_ass(c.get("banner_warna", "#FFFFFF"))
    fb, tb = (c["font_aktif"], 1) if c.get("font_aktif") else (font, c["tebal"])  # banner selalu tebal
    if c.get("banner_kotak"):
        banner = f"Style: Banner,{fb},{int(uk * 0.72)},{bw},{bw},{c['banner_kotak']},{c['banner_kotak']},{tb},0,0,0,100,100,0,0,3,18,0,8,80,80,{banner_v},1"
    else:
        banner = f"Style: Banner,{fb},{max(int(uk * 0.85), 54)},{bw},{bw},&H00000000,&H00000000,{tb},0,0,0,100,100,0,0,1,5,0,8,80,80,{banner_v},1"
    judul_style = (f"Style: Judul,{fb},54,&H000D0705,&H000D0705,{warna_ass('#FFD400')},{warna_ass('#FFD400')},1,0,0,0,100,100,0,0,3,"
                   f"20,0,8,110,110,{int(1920 * 0.14)},1")
    judul_style += (
        f"\nStyle: JudulNeon,Bangers,110,{warna_ass('#FF4FA3')},{warna_ass('#FF4FA3')},&H00111111,{warna_ass('#C6FF3D')},0,0,0,0,"
        f"100,100,2,0,1,10,8,5,70,70,0,1"
        f"\nStyle: JudulSerif,Georgia,104,&H00FFFFFF,&H00FFFFFF,&H00000000,&H78000000,1,0,0,0,100,100,0,0,1,0,4,5,90,90,0,1"
        f"\nStyle: JudulKotak,Archivo Black,72,&H00FFFFFF,&H00FFFFFF,&H00111111,&H00111111,0,0,0,0,100,100,0,0,3,22,0,5,100,100,0,1"
        f"\nStyle: JudulSobek,Archivo Black,84,&H00111111,&H00111111,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,120,120,0,1")
    tanda_style = "Style: Tanda,Montserrat,30,&H33FFFFFF,&H33FFFFFF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,1,2,3,40,40,46,1"
    akun_style = f"Style: Akun,{font},34,&H40FFFFFF,&H40FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,1,0,1,2,0,8,80,80,{banner_v + int(uk * 1.1)},1"
    kepala = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
{utama}
{banner}
{akun_style}
{judul_style}
{tanda_style}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    a, b = klip.mulai, klip.selesai
    baris = []
    sensor_aktif = bool(g.get("sensor", False) or c.get("sensor", False))
    bersih = lambda t: (sensor_teks(t) if sensor_aktif else t).replace("{", "").replace("}", "")  # noqa: E731
    if g.get("banner", False) and klip.judul:  # default OFF — pengguna aktifkan di "Banner judul hook"
        awalan = str(g.get("awalan", "")).strip()
        akhiran = str(g.get("akhiran", "")).strip()
        inti = str(klip.judul).strip()
        parts = [p for p in (awalan, inti, akhiran) if p]
        teks = bersih(" ".join(parts))
        baris.append(f"Dialogue: 1,{waktu_ass(0)},{waktu_ass(b - a)},Banner,,0,0,0,,{ubah_huruf(teks, 'kapital')}")
    elif g.get("judul_buka", True) and klip.judul:  # judul pembuka 3 dtk (bila banner tidak dipakai)
        teks = bersih(tanpa_emoji(klip.judul))
        baris.append(baris_judul(teks, c, b - a))
    if c.get("watermark"):
        baris.append(f"Dialogue: 2,{waktu_ass(0)},{waktu_ass(b - a)},Tanda,,0,0,0,,{bersih(tanpa_emoji(str(c['watermark'])))[:40]}")
    if c.get("akun"):
        baris.append(f"Dialogue: 1,{waktu_ass(0)},{waktu_ass(b - a)},Akun,,0,0,0,,{bersih(str(c['akun']))[:40]}")
    if g.get("subtitle", True):
        kata = [k for s in kal for k in s.kata if k.selesai > a and k.mulai < b]
        kunci = kunci_klip(kata, klip)
        per = c["per"]
        huruf = c.get("huruf", "kapital")
        for i in range(0, len(kata), per):
            grup = kata[i:i + per]
            teks = [bersih(ubah_huruf(x.teks, huruf)) for x in grup]
            if mode == "karaoke":
                isi = []
                for j, x in enumerate(grup):
                    dur = ((grup[j + 1].mulai if j + 1 < len(grup) else x.selesai) - x.mulai)
                    isi.append("{\\kf" + str(max(int(dur * 100), 1)) + "}" + teks[j])
                if grup[-1].selesai - grup[0].mulai >= 0.02:
                    baris.append(f"Dialogue: 0,{waktu_ass(grup[0].mulai - a)},{waktu_ass(grup[-1].selesai - a)},Utama,,0,0,0,,{' '.join(isi)}")
                continue
            for j, aktif in enumerate(grup):
                m = aktif.mulai - a
                sl = (grup[j + 1].mulai if j + 1 < len(grup) else grup[-1].selesai) - a
                if sl - m < 0.02:  # baris berdurasi nol membuat libass menghilangkan judul pembuka → lewati
                    continue
                isi = []
                custom_styles = g.get("kata_kustom") or {}
                user_sorot = warna_ass(g.get("warna_sorot", "#3DFF8A"))
                for x, t in zip(grup, teks):
                    kk = _norm(x.teks) in kunci
                    norm_k = _norm(x.teks)
                    warna_custom = custom_styles.get(norm_k, {}).get("color") if isinstance(custom_styles.get(norm_k), dict) else None
                    warna_sorot = warna_ass(warna_custom) if warna_custom else warna_sentimen_kata(x.teks, user_sorot)
                    hijau = "{\\c" + warna_sorot + "&}" + t + "{\\r}" if (kk or warna_custom) else t
                    if mode == "polos":
                        isi.append(hijau)
                    elif mode == "tebal":
                        isi.append(("{\\fn" + c["font_aktif"] + "\\b1}" if c.get("font_aktif") else "{\\b1}") + t + "{\\r}"
                                   if x is aktif else t)
                    elif mode == "terbaca":
                        isi.append("{\\c" + putih + "&}" + t + "{\\r}" if x is aktif else hijau)
                    elif mode == "kotak":  # kotak warna di belakang kata aktif (tepi tebal sewarna = blok), teks gelap
                        kotak_clr = warna_sorot if x is aktif else sorot
                        isi.append("{\\c&H00111111&\\3c" + kotak_clr + "&\\bord18\\shad0\\fscx104\\fscy104}" + t + "{\\r}"
                                   if (x is aktif or kk) else hijau)
                    elif mode in ("pop", "komik"):
                        warna = "{\\c" + warna_sorot + "&}" if (kk or warna_custom) else ""
                        if x is aktif:
                            skala = "125" if mode == "komik" else "118"
                            # Animasi Spring Bounce elastis: memantul ke skala normal
                            isi.append("{" + warna.strip("{}") + "\\fscx" + skala + "\\fscy" + skala +
                                       "\\t(0,120,\\fscx106\\fscy106)}" + t + "{\\r}")
                        else:
                            isi.append(warna + t + ("{\\r}" if warna else ""))
                    else:  # warna
                        isi.append("{\\c" + (warna_sorot if x is aktif else sorot) + "&\\fscx110\\fscy110}" + t + "{\\r}" if x is aktif else hijau)
                awal = "{\\fscx70\\fscy70\\t(0,120,\\fscx100\\fscy100)}" if mode == "pop" and j == 0 else ""
                baris.append(f"Dialogue: 0,{waktu_ass(m)},{waktu_ass(sl)},Utama,,0,0,0,,{awal}{' '.join(isi)}")
    out.write_text(kepala + "\n".join(baris) + "\n", encoding="utf-8")


def detik_kunci(kal: list[Kalimat], klip: Klip) -> list[float]:
    """Detik (relatif klip) kata pemikat (hook) untuk zoom halus. Jarak ≥ 5 dtk, maks 3."""
    kata = [k for s in kal for k in s.kata if k.selesai > klip.mulai and k.mulai < klip.selesai]
    calon = [k for k in kata if is_hook(k.teks)]
    if not calon:
        kunci = kunci_klip(kata, klip)
        calon = [k for k in kata if _norm(k.teks) in kunci]
    hasil: list[float] = []
    for k in calon:
        if not hasil or k.mulai - klip.mulai - hasil[-1] >= 5:  # jarak min 5 dtk — cegah zoom bertumpuk
            hasil.append(max(k.mulai - klip.mulai, 0))
    return hasil[:3]  # max 3 zoom per klip


# ── 6b. B-roll: file sendiri atau Pixabay (kunci API milik pengguna) ──────────
STOP_BROLL = set("""yang dan di ke dari ini itu dengan untuk pada adalah akan juga tidak nggak gak enggak kita kami kamu saya aku dia
mereka anda ada sudah udah belum bisa lagi kalau kalo karena jadi atau tapi tetapi seperti kayak banyak sangat banget sekali lebih
paling semua setiap masih harus mau ingin pernah sama begitu gitu begini gini terus lalu kemudian sih dong kok nah ya iya oke aja
saja memang emang sebenarnya mungkin kenapa gimana bagaimana apa siapa mana kapan orang hal cara waktu sesuatu namanya tadi nanti
sekarang dulu the and that this with for you""".split())

# Kamus kata benda konkret (Indonesia → kueri Inggris), sama dengan aplikasi Klip HP. Kata di luar kamus tidak diberi B-roll stok.
KAMUS_BROLL = {
    "jin": "dark smoke mystery", "setan": "dark shadow horror", "hantu": "ghost dark night", "iblis": "fire darkness",
    "malaikat": "heavenly light clouds", "masjid": "mosque", "doa": "praying hands", "sholat": "muslim prayer",
    "salat": "muslim prayer", "quran": "quran reading", "alquran": "quran reading", "allah": "sky light clouds",
    "surga": "paradise nature", "neraka": "fire flames", "langit": "sky clouds", "bintang": "night stars", "bulan": "moon night",
    "matahari": "sunrise", "hujan": "rain", "laut": "ocean waves", "gunung": "mountains", "hutan": "forest", "pantai": "beach",
    "kota": "city traffic", "jalan": "street walking", "malam": "city night", "uang": "money cash", "duit": "money cash",
    "gaji": "salary money", "bisnis": "business meeting", "kantor": "office work", "kerja": "working laptop", "toko": "small shop",
    "mobil": "car driving", "motor": "motorcycle", "pesawat": "airplane", "kereta": "train", "rumah": "house", "keluarga": "family",
    "anak": "children playing", "ibu": "mother", "ayah": "father", "istri": "wife couple", "suami": "husband couple",
    "cewek": "woman", "perempuan": "woman", "wanita": "woman", "pacar": "couple love", "cowok": "man", "laki": "man",
    "nikah": "wedding", "pernikahan": "wedding", "cinta": "love couple", "hati": "heart", "sekolah": "school",
    "kuliah": "university students", "buku": "books reading", "belajar": "studying", "guru": "teacher", "dokter": "doctor",
    "rumahsakit": "hospital", "sakit": "sick person", "makan": "eating food", "makanan": "food", "kopi": "coffee",
    "hp": "smartphone", "handphone": "smartphone", "internet": "internet technology", "komputer": "computer",
    "ai": "artificial intelligence", "robot": "robot", "olahraga": "workout", "lari": "running", "sepakbola": "football",
    "bola": "football", "musik": "music", "api": "fire", "air": "water", "waktu": "clock time", "jam": "clock",
    "tidur": "sleeping", "mimpi": "dream surreal", "takut": "fear dark", "marah": "angry", "sedih": "sad rain",
    "senang": "happy people", "tertawa": "laughing", "perang": "war", "dunia": "earth globe", "negara": "flag",
    "indonesia": "indonesia", "jakarta": "jakarta", "pasar": "market", "petani": "farmer", "sawah": "rice field",
}
GAMBAR = (".jpg", ".jpeg", ".png", ".webp")


def rencana_broll(kata: list[Kata], mulai: float, durasi: float, lama: float = 2.4, jarak: float = 7.0,
                  kamus: bool = False) -> list[tuple[float, str]]:
    """Titik sisip tiap ±8 dtk (setelah 4 dtk pertama, supaya pembicara tetap jadi pembuka) → [(detik relatif, kueri)]."""
    bersih = lambda w: re.sub(r"[^a-z]", "", w.lower())  # noqa: E731
    out, t, dipakai = [], 4.0, set()
    while t + lama < durasi - 1.5:
        jendela = [(bersih(k.teks), k.mulai - mulai) for k in kata if t - 0.5 <= k.mulai - mulai < t + lama + 2.0]
        if kamus:
            calon = next(((w, KAMUS_BROLL[w], tk) for w, tk in jendela if w in KAMUS_BROLL and w not in dipakai), None)
        else:
            cocok = [(w, tk) for w, tk in jendela if len(w) >= 4 and w not in STOP_BROLL and w not in dipakai]
            calon = (lambda x: (x[0], x[0], x[1]))(max(cocok, key=lambda x: len(x[0]))) if cocok else None
        if calon and calon[2] + lama < durasi - 0.5:
            dipakai.add(calon[0])
            out.append((max(calon[2], 0.0), calon[1]))
            t = calon[2] + lama + jarak
        else:
            t += 1.5
    return out


def cache_pixabay() -> Path:
    d = Path.home() / ".studio-maliki" / "pixabay"
    d.mkdir(parents=True, exist_ok=True)
    batas = time.time() - 24 * 3600  # aturan Pixabay: cache maksimal 24 jam
    for f in d.iterdir():
        if f.stat().st_mtime < batas:
            f.unlink(missing_ok=True)
    return d


def cari_pixabay(kunci: str, q: str, cache: Path) -> tuple[int, str] | None:
    import urllib.error
    import urllib.parse
    import urllib.request
    cj = cache / ("q_" + re.sub(r"[^0-9A-Za-z]", "", q) + ".json")
    if cj.exists():
        teks = cj.read_text(encoding="utf-8")
    else:
        url = ("https://pixabay.com/api/videos/?" + urllib.parse.urlencode(
            {"key": kunci, "q": q, "lang": "en", "video_type": "film", "safesearch": "true", "per_page": 10}))
        try:
            with urllib.request.urlopen(url, timeout=20) as r:
                teks = r.read().decode("utf-8")
        except urllib.error.HTTPError as e:
            if e.code in (400, 401, 403):
                sys.exit("API key Pixabay ditolak. Periksa lagi kuncinya di Pengaturan.")
            if e.code == 429:
                log("Batas permintaan Pixabay tercapai, B-roll dilewati.")
            return None
        except OSError:
            return None
        cj.write_text(teks, encoding="utf-8")
    for h in json.loads(teks).get("hits", []):
        if (h.get("duration") or 0) < 3 or h.get("type") == "animation":
            continue
        v = h.get("videos") or {}
        pilih = next((v[k]["url"] for k in ("medium", "small", "large") if v.get(k, {}).get("url")), None)
        if pilih:
            return int(h["id"]), pilih
    return None


def siapkan_broll(g: dict, kal: list[Kalimat], klip: Klip) -> tuple[list[dict], str]:
    """Kembalikan (sisipan, kredit). g["broll"] = "pixabay" atau "file"; g["broll_file"] = daftar path."""
    jenis = g.get("broll")
    if not jenis:
        return [], ""
    lama = float(g.get("broll_lama", 2.4))
    durasi = klip.selesai - klip.mulai
    kata = [k for s in kal for k in s.kata if k.selesai > klip.mulai and k.mulai < klip.selesai]
    if jenis == "file":
        files = [f for f in (g.get("broll_file") or []) if Path(f).exists()]
        if not files:
            return [], ""
        rencana = rencana_broll(kata, klip.mulai, durasi, lama)
        return [{"a": t, "b": t + lama, "file": str(Path(files[i % len(files)]).resolve()), "kunci": q,
                 "gambar": Path(files[i % len(files)]).suffix.lower() in GAMBAR} for i, (t, q) in enumerate(rencana)], ""
    kunci = g.get("pixabay_key") or baca_env().get("PIXABAY_API_KEY")
    if not kunci:
        log("B-roll Pixabay dilewati: isi API key Pixabay dulu (gratis di pixabay.com/api/docs).")
        return [], ""
    import urllib.request
    cache = cache_pixabay()
    hasil: list[dict] = []
    rencana = rencana_broll(kata, klip.mulai, durasi, lama, kamus=True)
    for i, (t, q) in enumerate(rencana, 1):
        log(f"Mencari B-roll “{q}” di Pixabay ({i}/{len(rencana)})…")
        ketemu = cari_pixabay(kunci, q, cache)
        if not ketemu:
            continue
        vid, link = ketemu
        f = cache / f"pixabay_{vid}.mp4"
        if not f.exists() or f.stat().st_size < 10_000:
            try:
                with urllib.request.urlopen(link, timeout=30) as r, open(f, "wb") as out:
                    out.write(r.read())
            except OSError:
                f.unlink(missing_ok=True)
                continue
        if all(h["file"] != str(f) for h in hasil):
            hasil.append({"a": t, "b": t + lama, "file": str(f), "kunci": q, "gambar": False})
    return hasil, ("Video dari Pixabay" if hasil else "")


# ── 7. Render satu klip dengan gaya ─────────────────────────────────────────
RASIO = {"9:16": 9 / 16, "1:1": 1.0, "4:3": 4 / 3, "16:9": 16 / 9}
FOKUS = {"kiri": 0.35, "tengah": 0.5, "kanan": 0.65}


def render(file: Path, klip: Klip, kal: list[Kalimat], out: Path, kerja: Path, w: int, h: int, g: dict) -> None:
    rasio = g.get("rasio", "9:16")
    layout = g.get("layout", "tunggal")
    fokus = g.get("fokus", "auto")
    wajah = deteksi_streamer_facecam(file, klip.mulai, klip.selesai, w, h) if layout in ("facecam", "atas_bawah", "pip") \
        else (info_wajah(file, klip.mulai, klip.selesai, w, h) if layout == "tunggal" and rasio != "9:16" else None)
    dua = dua_wajah(file, klip.mulai, klip.selesai, w, h) if layout == "split" else None
    cx = FOKUS.get(fokus, 0.5)
    durasi = klip.selesai - klip.mulai
    graf = []
    bar_atas = 0

    if layout == "podcast_auto":
        # Podcast 1 Layar Penuh 9:16: Kamera otomatis fokus dan mengikuti pembicara aktif (Active Speaker Tracking)
        posisi_dua, _ = jejak_podcast_cerdas(file, klip.mulai, klip.selesai, w, h)
        p1_x = float(g.get("podcast_p1_x", (posisi_dua[0]["x"] if posisi_dua and len(posisi_dua) > 0 else 0.28)))
        p2_x = float(g.get("podcast_p2_x", (posisi_dua[1]["x"] if posisi_dua and len(posisi_dua) > 1 else 0.72)))
        p_zoom = max(float(g.get("podcast_zoom", 1.30)), 1.0)
        p_skala = 1.0 / p_zoom
        jejak = jejak_podcast_auto(file, klip.mulai, klip.selesai, w, h, p1_x, p2_x)
        crop = potong_jejak(w, h, 9 / 16, jejak, skala=p_skala, cy=0.36)
        graf.append(f"[0:v]{crop},scale=1080:1920:flags=lanczos,setsar=1[vid]")
    elif layout == "split":
        # dua pembicara podcast: smart auto transition antara 1 shot penuh & 2 layar split
        posisi_dua, rentang_dua = jejak_podcast_cerdas(file, klip.mulai, klip.selesai, w, h)
        split_ratio = float(g.get("podcast_split_ratio", 50)) / 100.0
        h_atas = int(1920 * split_ratio) // 2 * 2 - 2
        h_bawah = 1920 - h_atas - 4

        swap = bool(g.get("podcast_swap", False))
        p1_x = float(g.get("podcast_p1_x", (posisi_dua[0]["x"] if posisi_dua and len(posisi_dua) > 0 else 0.28)))
        p2_x = float(g.get("podcast_p2_x", (posisi_dua[1]["x"] if posisi_dua and len(posisi_dua) > 1 else 0.72)))
        pos_atas = p2_x if swap else p1_x
        pos_bawah = p1_x if swap else p2_x
        p_zoom = 1.0 / max(float(g.get("podcast_zoom", 1.35)), 0.5)

        # Single shot crop 9:16 mengikuti pembicara aktif / fokus tunggal
        single_x = float(g.get("podcast_single_focus_x", cx))
        jejak = jejak_wajah(file, klip.mulai, klip.selesai, w, h) if fokus in ("auto", "otomatis") else [(0.0, single_x)]
        crop_single = potong_jejak(w, h, 9 / 16, jejak) if fokus in ("auto", "otomatis") else potong(w, h, 9 / 16, single_x)

        total_dua = sum(end - start for start, end in rentang_dua) if rentang_dua else 0
        auto_transisi = bool(g.get("podcast_auto_transition", False))  # default False: jika pengguna memilih Split 2 Layar, selalu berikan split 2 layar

        if not auto_transisi or not rentang_dua or total_dua >= (durasi - 1.2):
            # Pengguna memilih Split 2 Layar -> selalu tampilkan split 2 layar (Pembicara 1 atas & Pembicara 2 bawah)
            graf.append("[0:v]split=2[va][vb]")
            graf.append(f"[va]{potong(w, h, 1080 / h_atas, pos_atas, 0.38, p_zoom)},scale=1080:{h_atas}:flags=lanczos,setsar=1[atas]")
            graf.append(f"[vb]{potong(w, h, 1080 / h_bawah, pos_bawah, 0.38, p_zoom)},scale=1080:{h_bawah}:flags=lanczos,setsar=1[bawah]")
            graf.append("color=c=0x111111:s=1080x4:d=1[gp];[atas][gp][bawah]vstack=inputs=3[vid]")
        elif total_dua < 0.5:
            # Video hanya menyorot 1 orang -> otomatis 9:16 penuh
            graf.append(f"[0:v]{crop_single},scale=1080:1920:flags=lanczos,setsar=1[vid]")
        else:
            # Transisi cerdas: Shot 1 orang = 9:16 penuh; Shot 2 orang (wide) = split 2 layar
            graf.append("[0:v]split=3[vsingle][va][vb]")
            graf.append(f"[vsingle]{crop_single},scale=1080:1920:flags=lanczos,setsar=1[v_single]")
            graf.append(f"[va]{potong(w, h, 1080 / h_atas, pos_atas, 0.38, p_zoom)},scale=1080:{h_atas}:flags=lanczos,setsar=1[atas]")
            graf.append(f"[vb]{potong(w, h, 1080 / h_bawah, pos_bawah, 0.38, p_zoom)},scale=1080:{h_bawah}:flags=lanczos,setsar=1[bawah]")
            graf.append("color=c=0x111111:s=1080x4:d=1[gp];[atas][gp][bawah]vstack=inputs=3[v_split]")
            expr_dua = "+".join(f"between(t,{start:.2f},{end:.2f})" for start, end in rentang_dua)
            graf.append(f"[v_single][v_split]overlay=enable='{expr_dua}':shortest=1[vid]")
    elif layout in ("facecam", "atas_bawah"):
        # atas: wajah diperbesar · bawah: fokus aksi gameplay (bisa diatur X, Y, Zoom & Fit Blur)
        face_h_pct = float(g.get("streamer_face_height", 42)) / 100.0
        h_atas = int(1920 * face_h_pct) // 2 * 2
        h_bawah = 1920 - h_atas

        face_x = float(g.get("streamer_face_x", (wajah["x"] if wajah and wajah.get("ada") else 0.10)))
        face_y = float(g.get("streamer_face_y", (wajah["y"] if wajah and wajah.get("ada") else 0.86)))
        face_zoom = 1.0 / max(float(g.get("streamer_face_zoom", (wajah["zoom"] if wajah and wajah.get("ada") else 2.4))), 0.5)

        gp_fit = g.get("gameplay_fit_mode", "fit_blur")
        gp_x = float(g.get("gameplay_focus_x", 0.5))
        gp_y = float(g.get("gameplay_focus_y", 0.5))
        gp_zoom = float(g.get("gameplay_zoom", 1.0))

        if gp_fit == "fit_blur":
            ih_game = int(1080 / (w / h)) // 2 * 2 if w and h else 608
            y_game = (h_bawah - ih_game) // 2
            graf.append("[0:v]split=3[va][v_bg][v_game]")
            graf.append(f"[va]{potong(w, h, 1080 / h_atas, face_x, face_y, face_zoom)},scale=1080:{h_atas},setsar=1[atas]")
            graf.append(f"[v_bg]{potong(w, h, 1080 / h_bawah, 0.5, 0.5)},scale=540:{h_bawah // 2},boxblur=20:2,scale=1080:{h_bawah},eq=brightness=-0.12,setsar=1[bg_bawah]")
            if gp_zoom >= 1.0:
                graf.append(f"[v_game]{potong(w, h, 16 / 9, gp_x, gp_y, 1.0 / gp_zoom)},scale=1080:{ih_game}:flags=lanczos,setsar=1[fg_bawah]")
                graf.append(f"[bg_bawah][fg_bawah]overlay=x=0:y={y_game}[bawah]")
            else:
                gw = int(1080 * gp_zoom) // 2 * 2
                gh = int(ih_game * gp_zoom) // 2 * 2
                gx = int((1080 - gw) * gp_x) // 2 * 2
                gy = int(y_game + (ih_game - gh) * (gp_y - 0.5) * 2)
                graf.append(f"[v_game]scale={gw}:{gh}:flags=lanczos,setsar=1[fg_bawah]")
                graf.append(f"[bg_bawah][fg_bawah]overlay=x={gx}:y={gy}[bawah]")
            graf.append("[atas][bawah]vstack=inputs=2[vid]")
        else:
            graf.append("[0:v]split=2[va][vb]")
            graf.append(f"[va]{potong(w, h, 1080 / h_atas, face_x, face_y, face_zoom)},scale=1080:{h_atas},setsar=1[atas]")
            graf.append(f"[vb]{potong(w, h, 1080 / h_bawah, gp_x, gp_y, 1.0 / max(gp_zoom, 0.5))},scale=1080:{h_bawah},setsar=1[bawah]")
            graf.append("[atas][bawah]vstack=inputs=2[vid]")
    elif layout == "pip":
        face_x = float(g.get("streamer_face_x", (wajah["x"] if wajah and wajah.get("ada") else 0.10)))
        face_y = float(g.get("streamer_face_y", (wajah["y"] if wajah and wajah.get("ada") else 0.86)))
        face_zoom = 1.0 / max(float(g.get("streamer_face_zoom", (wajah["zoom"] if wajah and wajah.get("ada") else 2.4))), 0.5)

        pip_pos = g.get("pip_position", "kanan_atas")
        if pip_pos == "kiri_atas":
            pip_x_expr, pip_y_expr = "50", "180"
        elif pip_pos == "kiri_bawah":
            pip_x_expr, pip_y_expr = "50", "H-h-240"
        elif pip_pos == "kanan_bawah":
            pip_x_expr, pip_y_expr = "W-w-50", "H-h-240"
        else:
            pip_x_expr, pip_y_expr = "W-w-50", "180"

        gp_fit = g.get("gameplay_fit_mode", "fit_blur")
        gp_x = float(g.get("gameplay_focus_x", 0.5))
        gp_y = float(g.get("gameplay_focus_y", 0.5))
        gp_zoom = float(g.get("gameplay_zoom", 1.0))

        if gp_fit == "fit_blur":
            ih_game = int(1080 / (w / h)) // 2 * 2 if w and h else 608
            y_game = (1920 - ih_game) // 2
            graf.append("[0:v]split=3[v_bg][v_game][vb]")
            graf.append("[v_bg]scale=540:960,boxblur=22:2,scale=1080:1920,eq=brightness=-0.15,setsar=1[utama_bg]")
            if gp_zoom >= 1.0:
                graf.append(f"[v_game]{potong(w, h, 16 / 9, gp_x, gp_y, 1.0 / gp_zoom)},scale=1080:{ih_game}:flags=lanczos,setsar=1[utama_fg]")
                graf.append(f"[utama_bg][utama_fg]overlay=x=0:y={y_game}[utama]")
            else:
                gw = int(1080 * gp_zoom) // 2 * 2
                gh = int(ih_game * gp_zoom) // 2 * 2
                gx = int((1080 - gw) * gp_x) // 2 * 2
                gy = int(y_game + (ih_game - gh) * (gp_y - 0.5) * 2)
                graf.append(f"[v_game]scale={gw}:{gh}:flags=lanczos,setsar=1[utama_fg]")
                graf.append(f"[utama_bg][utama_fg]overlay=x={gx}:y={gy}[utama]")
        else:
            graf.append("[0:v]split=2[va][vb]")
            graf.append(f"[va]{potong(w, h, 9 / 16, gp_x, gp_y, 1.0 / max(gp_zoom, 0.5))},scale=1080:1920,setsar=1[utama]")

        graf.append(f"[vb]{potong(w, h, 1.0, face_x, face_y, face_zoom)},scale=380:380,setsar=1,"
                    f"pad=392:392:6:6:color=0x22D3EE[kecil]")
        graf.append(f"[utama][kecil]overlay=x={pip_x_expr}:y={pip_y_expr}[vid]")
    elif rasio == "9:16":
        if fokus in ("auto", "otomatis"):  # ikuti pembicara per adegan, termasuk saat kamera berganti
            crop = potong_jejak(w, h, 9 / 16, jejak_wajah(file, klip.mulai, klip.selesai, w, h))
        else:
            crop = potong(w, h, 9 / 16, cx)
        graf.append(f"[0:v]{crop},scale=1080:1920:flags=lanczos,setsar=1[vid]")
    elif g.get("kanvas_mode") == "asli":
        r = RASIO.get(rasio, 1.0)
        out_w, out_h = (1080, 1080) if rasio == "1:1" else ((1440, 1080) if rasio == "4:3" else (1920, 1080))
        crop = potong_jejak(w, h, r, jejak_wajah(file, klip.mulai, klip.selesai, w, h)) if fokus in ("auto", "otomatis") \
            else potong(w, h, r, cx)
        graf.append(f"[0:v]{crop},scale={out_w}:{out_h}:flags=lanczos,setsar=1[vid]")
    else:
        r = RASIO.get(rasio, 1.0)
        ih = int(1080 / r) // 2 * 2
        bar_atas = (1920 - ih) // 2
        graf.append("[0:v]split=2[va][vb]")
        crop = potong_jejak(w, h, r, jejak_wajah(file, klip.mulai, klip.selesai, w, h)) if fokus in ("auto", "otomatis") \
            else potong(w, h, r, cx)
        graf.append(f"[va]{crop},scale=1080:{ih}:flags=lanczos,setsar=1[isi]")
        if gaya_akhir(g).get("latar", "hitam") == "blur":
            graf.append(f"[vb]{potong(w, h, 9 / 16, 0.5)},scale=540:960,boxblur=20:2,scale=1080:1920,eq=brightness=-0.08,setsar=1[latar]")
        else:
            graf.append(f"[vb]scale=1080:1920,drawbox=c=black:t=fill,setsar=1[latar]")
        graf.append(f"[latar][isi]overlay=x=0:y={bar_atas}[vid]")

    c = gaya_akhir(g)
    v = "vid"  # label video saat ini di filtergraph
    # zoom punch-in halus pada kata kunci (default OFF — aktifkan via opsi "Zoom kata kunci")
    if c.get("zoom"):
        tt = detik_kunci(kal, klip)
        if tt:
            import cv2
            cap = cv2.VideoCapture(str(file)); fps = cap.get(cv2.CAP_PROP_FPS) or 30; cap.release()
            # naik pelan 0,4 dtk lalu turun sangat pelan 2 dtk ke 1,0 (maks 1,04 = 4% saja)
            z = "+".join(f"if(between(it,{t:.2f},{t + 0.4:.2f}),(it-{t:.2f})/0.4,"
                         f"if(between(it,{t + 0.4:.2f},{t + 2.4:.2f}),1-(it-{t + 0.4:.2f})/2.0,0))" for t in tt)
            graf.append(f"[{v}]zoompan=z='1+0.04*min({z},1)':x='iw/2-(iw/zoom/2)':y='ih*0.4-(ih/zoom*0.4)':d=1:s=1080x1920:fps={fps:.3f}[vz]")
            v = "vz"
    masukan_extra: list[str] = []
    n_in = 1  # input 0 = video sumber
    # B-roll: zoom pelan 1,00→1,08 + sedikit digelapkan, menutupi video selama ±2,4 dtk
    for i, sp in enumerate(g.get("_sisipan") or []):
        lama = sp["b"] - sp["a"]
        if sp.get("gambar"):
            masukan_extra += ["-loop", "1", "-t", f"{lama:.2f}", "-i", sp["file"]]
        else:
            masukan_extra += ["-t", f"{lama:.2f}", "-i", sp["file"]]
        fr = int(lama * 30) + 1
        graf.append(f"[{n_in}:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,"
                    f"zoompan=z='1+0.08*on/{fr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=1080x1920:fps=30,"
                    f"eq=brightness=-0.10,format=yuv420p,setpts=PTS-STARTPTS+{sp['a']:.2f}/TB[br{i}]")
        graf.append(f"[{v}][br{i}]overlay=enable='between(t,{sp['a']:.2f},{sp['b']:.2f})':eof_action=pass[vb{i}]")
        v = f"vb{i}"
        n_in += 1

    def hiasan(nama: str, mulai: float, tahan: float = 0.0) -> None:
        """Tempel animasi transparan anim/<nama>/NN.webp mulai detik `mulai` (frame terakhir ditahan `tahan` dtk)."""
        nonlocal v, n_in
        if not (ANIM_DIR / nama / "00.webp").exists():
            return
        masukan_extra.extend(["-framerate", "30", "-start_number", "0", "-i", str(ANIM_DIR / nama / "%02d.webp")])
        tpad = f",tpad=stop_mode=clone:stop_duration={tahan:.2f}" if tahan > 0 else ""
        tunda = f",tpad=start_duration={mulai:.3f}:start_mode=add:color=black@0" if mulai > 0 else ""
        graf.append(f"[{n_in}:v]format=rgba,scale=1080:1920{tpad}{tunda},setpts=PTS-STARTPTS[an{n_in}]")
        graf.append(f"[{v}][an{n_in}]overlay=eof_action=pass[va{n_in}]")
        v = f"va{n_in}"
        n_in += 1

    # transisi sapuan menutupi setiap pergantian ke/dari B-roll (penuh tepat di titik potong)
    if g.get("transisi"):
        # tiga pita (indigo, cyan, lime) digambar ffmpeg sendiri (tanpa berkas): menyapu kanan→kiri 0,6 dtk,
        # menutup penuh tepat di titik potong. Sumber `color` tak berujung → tidak ada antrean input yang bisa macet.
        n_sw = 0
        for titik in [x for sp in (g.get("_sisipan") or []) for x in (sp["a"], sp["b"])]:
            for i, warna in enumerate(("0xC6FF3D", "0x22D3EE", "0x5B5BF6")):
                t0 = titik - 0.3 + i * 0.06
                graf.append(f"color=c={warna}:s=1300x1920:r=30[sw{n_sw}]")
                graf.append(f"[{v}][sw{n_sw}]overlay=x='W-(t-{t0:.3f})/0.6*(W+1300)':y=0:"
                            f"enable='between(t,{t0:.3f},{t0 + 0.6:.3f})':eof_action=pass:shortest=1[vs{n_sw}]")
                v = f"vs{n_sw}"
                n_sw += 1
    # hiasan judul pembuka: coretan neon / pita kertas sobek
    if klip.judul and g.get("judul_buka", True) and not (g.get("banner", True) and klip.judul):
        if c.get("judul") == "neon":
            hiasan("neon", 0.0, tahan=max(lama_judul(c) - 1.5, 0))
        elif c.get("judul") == "sobek":
            hiasan("sobek", 0.0)
    # emoji otomatis (gambar Twemoji) di atas baris subtitle
    if c.get("emoji") and g.get("subtitle", True):
        rencana = rencana_emoji(kal, klip, c["per"], g.get("kata_kustom"))
        y_emoji = int(1920 * float(g.get("posisi_y", 72)) / 100 - c["uk"] * 1.4 - 150)
        for kode in dict.fromkeys(x[2] for x in rencana):
            masukan_extra += ["-loop", "1", "-t", f"{durasi:.2f}", "-i", str(EMOJI_DIR / f"{kode}.png")]
            kapan = "+".join(f"between(t,{m:.2f},{sl:.2f})" for m, sl, k in rencana if k == kode)
            graf.append(f"[{n_in}:v]scale=150:150,format=rgba[em{n_in}]")
            graf.append(f"[{v}][em{n_in}]overlay=x=(W-w)/2:y={max(y_emoji, 40)}:enable='{kapan}':eof_action=pass[ve{n_in}]")
            v = f"ve{n_in}"
            n_in += 1
    # progress bar tipis di bawah (maju sesuai durasi klip)
    if c.get("progres", True) and g.get("progress_bar", True):
        warna_pb = g.get("warna_progress", "cyan")
        kode_warna = {"kuning": "#FFD400", "hijau": "#3DFF8A", "pelangi": "#00F5FF"}.get(warna_pb, "#00F5FF")
        tebal_pb = int(g.get("tebal_progress", 10))
        graf.append(f"color=c={kode_warna}:s=1080x{tebal_pb}:r=30:d={durasi:.2f}[pb]")
        graf.append(f"[{v}][pb]overlay=x='-W+W*t/{durasi:.2f}':y=H-{tebal_pb}:eof_action=pass[vp]")
        v = "vp"
    if g.get("subtitle", True) or g.get("banner", True) or c.get("akun") or (g.get("judul_buka", True) and klip.judul) \
            or c.get("watermark"):
        ass = kerja / f"{out.stem}.ass"
        tulis_ass(kal, klip, ass, g, bar_atas)
        fdir = kerja / "font"
        if os.name == "nt" and fdir.is_symlink():
            fdir.unlink(missing_ok=True)
        if FONT_DIR.exists() and not fdir.exists():
            if os.name == "nt":
                import shutil as _sh
                _sh.copytree(FONT_DIR, fdir, dirs_exist_ok=True)
            else:
                try:
                    fdir.symlink_to(FONT_DIR, target_is_directory=True)
                except OSError:
                    import shutil as _sh
                    _sh.copytree(FONT_DIR, fdir, dirs_exist_ok=True)
        graf.append(f"[{v}]subtitles=filename='{ass.name}':fontsdir=font[vout]")
    else:
        graf.append(f"[{v}]null[vout]")

    # audio: suara asli (boost) + musik latar + SFX hook
    masukan = ["-ss", f"{klip.mulai:.2f}", "-t", f"{durasi:.2f}", "-i", str(file.resolve()), *masukan_extra]

    vol_suara = float(g.get("suara", 100)) / 100
    filter_vokal = [f"volume={vol_suara:.2f}"]

    # ── Skill: Audio Denoise & Voice Enhancement (Formula ffmpeg-skill) ──
    # Menghilangkan sub-bass rumble/angin (<80Hz), desis mic (>12kHz), dan noise kontinu (afftdn)
    if g.get("jernihkan_suara", True):
        filter_vokal.extend(["highpass=f=80", "lowpass=f=12000", "afftdn=nf=-25"])

    # ── Skill: Anti-Click Boundary Micro-Fade (Formula boundary snapping) ──
    # Mencegah letupan suara/klik di awal dan akhir potongan klip
    d_fade_out = max(durasi - 0.12, 0.0)
    filter_vokal.extend(["afade=t=in:ss=0:d=0.08", f"afade=t=out:st={d_fade_out:.2f}:d=0.12"])

    idx = n_in
    musik = g.get("musik")
    aud = []
    campur = []

    if musik and Path(musik).exists():
        masukan += ["-stream_loop", "-1", "-i", str(Path(musik).resolve())]
        vol_m = float(g.get("volume_musik", 18)) / 100
        if g.get("audio_ducking", True):
            # Split stream vokal agar sidechaincompress dan amix menerima stream independen
            aud.append(f"[0:a]{','.join(filter_vokal)},asplit=2[a0_mix][a0_sc]")
            aud.append(f"[{idx}:a]volume={vol_m:.2f},atrim=0:{durasi:.2f},"
                       f"afade=t=out:st={max(durasi - 1.5, 0):.2f}:d=1.5[am_raw]")
            aud.append("[am_raw][a0_sc]sidechaincompress=threshold=0.08:ratio=4:attack=80:release=350[am]")
            campur = ["[a0_mix]", "[am]"]
        else:
            aud.append(f"[0:a]{','.join(filter_vokal)}[a0]")
            aud.append(f"[{idx}:a]volume={vol_m:.2f},atrim=0:{durasi:.2f},"
                       f"afade=t=out:st={max(durasi - 1.5, 0):.2f}:d=1.5[am]")
            campur = ["[a0]", "[am]"]
        idx += 1
    else:
        aud.append(f"[0:a]{','.join(filter_vokal)}[a0]")
        campur = ["[a0]"]

    sfx = g.get("sfx")
    if sfx and Path(sfx).exists():
        masukan += ["-i", str(Path(sfx).resolve())]
        aud.append(f"[{idx}:a]volume=0.9[as]")
        campur.append("[as]")
        idx += 1

    # ── Skill: Broadcast Loudness Normalization EBU R128 (-14 LUFS, TP -1.0dB) ──
    # Standar emas platform TikTok/Reels/Shorts agar vokal terdengar jernih, lantang, dan bebas distorsi
    mastering_post = []
    if g.get("normalisasi_loudness", True):
        mastering_post.append("loudnorm=I=-14:TP=-1.0:LRA=11")
    mastering_post.append("alimiter=limit=0.95")
    str_post = ",".join(mastering_post)

    if len(campur) > 1:
        aud.append(f"{''.join(campur)}amix=inputs={len(campur)}:duration=first:normalize=0,{str_post}[aout]")
    else:
        aud.append(f"{campur[0]}{str_post}[aout]")

    paksa_cpu = (g.get("encoder") == "cpu")
    enc_nama, enc_flags = deteksi_encoder_hw(paksa_cpu=paksa_cpu)
    cmd_render = [
        ffmpeg(), "-y", "-v", "error", *masukan,
        "-filter_complex", ";".join(graf + aud), "-map", "[vout]", "-map", "[aout]",
        *enc_flags, "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out.resolve()),
    ]
    try:
        subprocess.run(cmd_render, check=True, cwd=kerja)
    except subprocess.CalledProcessError:
        # Fallback darurat jika encoder hardware GPU bermasalah di tengah proses
        if enc_nama != "libx264":
            log(f"Akselerasi {enc_nama} gagal, otomatis beralih ke CPU (libx264)...")
            cmd_fallback = [
                ffmpeg(), "-y", "-v", "error", *masukan,
                "-filter_complex", ";".join(graf + aud), "-map", "[vout]", "-map", "[aout]",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(out.resolve()),
            ]
            subprocess.run(cmd_fallback, check=True, cwd=kerja)
        else:
            raise


# ── 8. Subtitle dari berkas .srt & rentang ──────────────────────────────────
def detik(t: str) -> float:
    t = t.strip().replace(",", ".")
    bag = [float(x) for x in t.split(":")]
    s = 0.0
    for b in bag:
        s = s * 60 + b
    return s


def baca_srt(p: Path) -> list[Kalimat]:
    """SRT/TXT bertanda waktu → kalimat; waktu per kata dibagi rata (cukup untuk subtitle)."""
    teks = p.read_text(encoding="utf-8", errors="replace")
    hasil = []
    for blok in re.split(r"\n\s*\n", teks.strip()):
        m = re.search(r"(\d[\d:.,]*)\s*-->\s*(\d[\d:.,]*)", blok)
        if not m:
            continue
        isi = " ".join(b for b in blok[m.end():].strip().splitlines() if b.strip())
        isi = re.sub(r"<[^>]+>", "", isi).strip()
        a, b = detik(m.group(1)), detik(m.group(2))
        kata = isi.split()
        if not kata:
            continue
        lang = (b - a) / len(kata)
        hasil.append(Kalimat(a, b, isi, [Kata(a + i * lang, a + (i + 1) * lang, k) for i, k in enumerate(kata)]))
    if not hasil:
        sys.exit("Berkas subtitle tidak berisi penanda waktu (format SRT: 00:00:01,000 --> 00:00:03,000).")
    return hasil


def baca_rentang(r: str | None, panjang: float) -> tuple[float, float]:
    if not r:
        return 0.0, panjang
    a, _, b = r.partition("-")
    return detik(a) if a else 0.0, min(detik(b), panjang) if b else panjang


# ── Utama ───────────────────────────────────────────────────────────────────
def muat_transkrip(file: Path, a, kerja: Path) -> list[Kalimat]:
    if a.subtitle_file:
        log(f"Memakai subtitle dari {Path(a.subtitle_file).name}.")
        return baca_srt(Path(a.subtitle_file))
    cache = kerja / f"transkrip-{file.stem}-{a.model}.json"
    if cache.exists():
        log("Transkrip diambil dari cache.")
        return [Kalimat(k["mulai"], k["selesai"], k["teks"], [Kata(**x) for x in k["kata"]])
                for k in json.loads(cache.read_text(encoding="utf-8"))]
    kal = transkrip(file, a.model, None if a.bahasa in ("auto", "", None) else a.bahasa)
    cache.write_text(json.dumps([asdict(k) for k in kal], ensure_ascii=False), encoding="utf-8")
    return kal


def analisis(a, keluar: Path, kerja: Path) -> None:
    file, heatmap, judul = ambil_sumber(a.sumber, kerja)
    panjang, w, h = info_video(file)
    log(f"Video: {judul} — {panjang:.0f} detik, {w}x{h}. Heatmap YouTube: {'ada' if heatmap else 'tidak ada'}.")
    semua = muat_transkrip(file, a, kerja)
    ra, rb = baca_rentang(a.rentang, panjang)
    kal = [k for k in semua if k.selesai > ra and k.mulai < rb]
    if a.rentang:
        log(f"Rentang analisis: {ra:.0f}–{rb:.0f} detik ({len(kal)} kalimat).")

    if a.hanya_prompt:
        out = keluar / "prompt-claude.md"
        tulis_prompt(kal, a.durasi, a.jumlah, out, a.arahan)
        log(f"Prompt siap: {out}\n  Tempel ke Claude, simpan balasannya sebagai pilihan.json, lalu jalankan:\n"
            f"  uv run klip.py \"{a.sumber}\" --pilihan pilihan.json")
        return

    ringkasan, hashtag = "", []
    penyedia = (a.ai or baca_env().get("AI", "lokal")).lower()
    if a.pilihan or penyedia != "lokal":
        if a.pilihan:
            data = json.loads(Path(a.pilihan).read_text(encoding="utf-8"))
            sumber_ai = "pilihan.json"
        else:
            log(f"Meminta AI '{penyedia}' memilih momen…")
            tulis_prompt(kal, a.durasi, a.jumlah, kerja / "prompt.md", a.arahan)
            data = ambil_json(tanya_ai(penyedia, (kerja / "prompt.md").read_text(encoding="utf-8")))
            sumber_ai = penyedia
        if isinstance(data, dict):
            ringkasan, hashtag = data.get("ringkasan", ""), data.get("hashtag", [])
            data = data.get("klip", [])
        klips = [Klip(float(d["mulai"]), float(d["selesai"]), d.get("judul", ""), float(d.get("skor", 0) or 0),
                      d.get("alasan", ""), d.get("caption", ""), "",
                      [str(x) for x in (d.get("kata_kunci") or []) if x][:8]) for d in data]
        hooks = [d.get("hook") for d in data]
        # model kecil (mis. Ollama) kadang memilih potongan terlalu pendek → perpanjang ke akhir kalimat terdekat dari target
        for k in klips:
            if k.selesai - k.mulai < a.durasi * 0.6:
                target = k.mulai + a.durasi
                akhir = [x.selesai for x in kal if x.selesai >= target - 2]
                k.selesai = min(akhir[0] if akhir else target, panjang or target)
                log(f"Momen “{k.judul}” terlalu pendek → diperpanjang ke {k.selesai - k.mulai:.0f} dtk.")
        log(f"Memakai {len(klips)} momen dari {sumber_ai}.")
    else:
        log("Mencari momen terbaik (heatmap + energi suara + kepadatan kata + kata hook)…")
        klips = pilih_momen(kal, energi_audio(file), heatmap, a.durasi, a.jumlah, panjang, a.arahan)
        hooks = [None] * len(klips)
        sumber_ai = "lokal"

    daftar = []
    for i, (k, hk) in enumerate(zip(klips, hooks), 1):
        isi = [x for x in kal if x.selesai > k.mulai and x.mulai < k.selesai]
        k.kutipan = " ".join(x.teks for x in isi)[:400]
        if not k.caption:
            k.caption = k.judul
        if hk is None:
            kena = [x for x in isi if set(re.findall(r"\w+", x.teks.lower())) & KATA_HOOK or "?" in x.teks]
            hk = (kena[0] if kena else (isi[0] if isi else k)).mulai
        daftar.append({**asdict(k), "no": i, "hook": round(float(hk), 1), "file": ""})

    try:
        en = energi_audio(file)
        langkah = max(len(en) // 120, 1)
        energi_ringkas = [round(float(en[i:i + langkah].mean()), 3) for i in range(0, len(en), langkah)]
    except Exception:  # noqa: BLE001
        energi_ringkas = []
    # sumber untuk pratinjau di Studio + gambar kecil untuk riwayat
    # Windows: hindari NTFS SymbolicLink agar tidak memicu WinError 448 (untrusted mount point)
    tautan = keluar / f"sumber{file.suffix}"
    if os.name == "nt" and tautan.is_symlink():
        tautan.unlink(missing_ok=True)
    if not tautan.exists():
        if os.name == "nt":
            try:
                os.link(file, tautan)
            except OSError:
                import shutil
                shutil.copy2(file, tautan)
        else:
            try:
                tautan.symlink_to(file)
            except OSError:
                import shutil
                shutil.copy2(file, tautan)
    t_gambar = (klips[0].mulai + 2) if klips else min(5, panjang / 2)
    subprocess.run([ffmpeg(), "-y", "-v", "error", "-ss", f"{t_gambar:.1f}", "-i", str(file), "-frames:v", "1",
                    "-vf", "scale=320:-2", str(keluar / "gambar.jpg")], check=False)
    (keluar / "info.json").write_text(json.dumps({
        "judul": judul, "durasi": round(panjang, 1), "lebar": w, "tinggi": h, "heatmap": heatmap,
        "energi": energi_ringkas, "ai": sumber_ai, "ringkasan": ringkasan, "hashtag": hashtag,
        "sumber": str(file), "pratinjau": tautan.name, "rentang": [ra, rb],
    }, ensure_ascii=False), encoding="utf-8")
    (keluar / "klip.json").write_text(json.dumps(daftar, ensure_ascii=False, indent=2), encoding="utf-8")
    (keluar / "transkrip.json").write_text(json.dumps([asdict(k) for k in kal], ensure_ascii=False), encoding="utf-8")
    log(f"Analisis selesai: {len(daftar)} momen.")


def render_terpilih(keluar: Path, kerja: Path, pilih: str | None, gaya: dict) -> None:
    info = json.loads((keluar / "info.json").read_text(encoding="utf-8"))
    daftar = json.loads((keluar / "klip.json").read_text(encoding="utf-8"))
    kal = [Kalimat(k["mulai"], k["selesai"], k["teks"], [Kata(**x) for x in k["kata"]])
           for k in json.loads((keluar / "transkrip.json").read_text(encoding="utf-8"))]
    nomor = {int(x) for x in pilih.split(",")} if pilih else {d["no"] for d in daftar}
    file = Path(info["sumber"])
    if not file.exists():
        file = keluar / info["pratinjau"]
    w, h = info.get("lebar"), info.get("tinggi")
    if not w:
        _, w, h = info_video(file)
    target = [d for d in daftar if d["no"] in nomor]
    cfg = baca_pengaturan_studio()
    mode_tracking = cfg.get("klip_face_tracking", "yunnet")
    pakai_kalman = cfg.get("klip_kalman_filter", True)
    dz_mode = cfg.get("klip_kalman_deadzone", "adaptif")
    current_cfg_sig = f"{mode_tracking}_{pakai_kalman}_{dz_mode}"

    for d in daftar:
        if d.get("jejak") and d.get("jejak_cfg") == current_cfg_sig:
            _JEJAK_SIAP[(round(d["mulai"], 2), round(d["selesai"], 2))] = d["jejak"]
    for n, d in enumerate(target, 1):
        k = Klip(d["mulai"], d["selesai"], d.get("judul_banner") or d["judul"], d.get("skor", 0),
                 kata_kunci=d.get("kata_kunci") or [])
        out = keluar / f"klip-{d['no']:02d}.mp4"
        log(f"Render {n}/{len(target)} {out.name}: {k.mulai:.1f}–{k.selesai:.1f}s  “{d['judul']}”")
        sisipan, kredit = siapkan_broll(gaya, kal, k)
        if sisipan:
            log(f"B-roll: {len(sisipan)} sisipan ({', '.join(x['kunci'] for x in sisipan)}).")
        render(file, k, kal, out, kerja, w, h, {**gaya, "_sisipan": sisipan})
        d["file"] = out.name
        d["broll"] = [{"detik": round(x["a"], 1), "kunci": x["kunci"], "file": Path(x["file"]).name} for x in sisipan]
        if kredit:
            d["kredit"] = kredit
            if kredit not in (d.get("caption") or ""):
                d["caption"] = ((d.get("caption") or "") + f"\n{kredit}").strip()
        (keluar / "klip.json").write_text(json.dumps(daftar, ensure_ascii=False, indent=2), encoding="utf-8")
    (keluar / "gaya.json").write_text(json.dumps(gaya, ensure_ascii=False, indent=2), encoding="utf-8")
    log(f"Selesai. {len(target)} klip di {keluar}")


def main() -> None:
    p = argparse.ArgumentParser(description="Potong video panjang jadi klip pendek 9:16.")
    p.add_argument("sumber", nargs="?", help="file video atau link YouTube")
    p.add_argument("--jumlah", type=int, default=3, help="jumlah klip (default 3)")
    p.add_argument("--durasi", type=int, default=30, help="target detik per klip (default 30)")
    p.add_argument("--model", default="small", help="model whisper: tiny/base/small/medium/large-v3")
    p.add_argument("--bahasa", default="auto", help="kode bahasa, mis. id, en, atau 'auto' = deteksi otomatis (default: auto)")
    p.add_argument("--keluar", default="hasil-klip", help="folder hasil")
    p.add_argument("--tanpa-wajah", action="store_true", help="bingkai tengah, jangan ikuti wajah")
    p.add_argument("--tanpa-subtitle", action="store_true")
    p.add_argument("--warna", default=None, help="warna sorot subtitle (hex); kosong = warna preset")
    p.add_argument("--hanya-prompt", action="store_true", help="Opsi B: tulis prompt Claude lalu berhenti")
    p.add_argument("--pilihan", help="Opsi B: JSON momen dari Claude")
    p.add_argument("--arahan", default="", help="momen yang dicari, mis. 'momen lucu' atau 'tips praktis'")
    p.add_argument("--ai", default=None, help="pemilih momen: lokal (default), gemini, openai (Ollama dll.), "
                        "claude-code (langganan Claude), codex (langganan ChatGPT), opencode")
    p.add_argument("--rentang", help="bagian video yang dianalisis, mis. 10:00-25:30")
    p.add_argument("--subtitle-file", help="pakai subtitle .srt sendiri (lewati transkripsi)")
    p.add_argument("--hanya-analisis", action="store_true", help="cari momen tanpa render")
    p.add_argument("--render", action="store_true", help="render dari hasil analisis di --keluar")
    p.add_argument("--jejak", type=int, help="hitung jejak wajah klip nomor N (disimpan di klip.json, dipakai pratinjau)")
    p.add_argument("--pilih", help="nomor klip yang dirender, mis. 1,3,4 (default semua)")
    p.add_argument("--uji-ai", help="uji sambungan AI (lokal/gemini/openai/claude-code/codex/opencode)")
    p.add_argument("--broll", choices=["pixabay", "file"], help="sisipkan B-roll: pixabay (butuh PIXABAY_API_KEY) atau file sendiri")
    p.add_argument("--broll-file", nargs="*", default=[], help="video/foto milikmu untuk B-roll (dengan --broll file)")
    p.add_argument("--watermark", help="teks kecil di pojok kanan bawah, mis. @akunmu")
    p.add_argument("--gaya", help="JSON gaya render (rasio, latar, fokus, layout, banner, subtitle, musik, …)")
    a = p.parse_args()

    if a.uji_ai:
        if a.uji_ai == "lokal":
            print("SIAP (mode lokal tidak memakai AI luar)")
            return
        jawab = tanya_ai(a.uji_ai, "Ini uji sambungan. Balas persis satu kata saja: SIAP").strip()
        print(jawab[:200])
        return

    keluar = Path(a.keluar).resolve()
    kerja = keluar / ".kerja"
    kerja.mkdir(parents=True, exist_ok=True)
    gaya = {**({"warna": a.warna} if a.warna else {}), "subtitle": not a.tanpa_subtitle, "fokus": "tengah" if a.tanpa_wajah else "auto",
            "banner": False, **({"broll": a.broll, "broll_file": a.broll_file} if a.broll else {}),
            **({"watermark": a.watermark} if a.watermark else {})}
    if a.gaya:
        isi = a.gaya if a.gaya.lstrip().startswith("{") else Path(a.gaya).read_text(encoding="utf-8")
        gaya.update(json.loads(isi))

    if a.jejak:
        info = json.loads((keluar / "info.json").read_text(encoding="utf-8"))
        daftar = json.loads((keluar / "klip.json").read_text(encoding="utf-8"))
        d = next(x for x in daftar if x["no"] == a.jejak)
        file = Path(info["sumber"])
        if not file.exists():
            file = keluar / info["pratinjau"]
        w, h = info.get("lebar"), info.get("tinggi")
        if not w:
            _, w, h = info_video(file)
        cfg = baca_pengaturan_studio()
        current_cfg_sig = f"{cfg.get('klip_face_tracking', 'yunnet')}_{cfg.get('klip_kalman_filter', True)}_{cfg.get('klip_kalman_deadzone', 'adaptif')}"
        d["jejak"] = [[round(t, 2), round(x, 3)] for t, x in jejak_wajah(file, d["mulai"], d["selesai"], w, h)]
        d["jejak_cfg"] = current_cfg_sig
        (keluar / "klip.json").write_text(json.dumps(daftar, ensure_ascii=False, indent=2), encoding="utf-8")
        print(json.dumps(d["jejak"]))
        return
    if a.render:
        render_terpilih(keluar, kerja, a.pilih, gaya)
        return
    if not a.sumber:
        sys.exit("Isi file video atau link YouTube.")
    analisis(a, keluar, kerja)
    if a.hanya_analisis or a.hanya_prompt:
        return
    render_terpilih(keluar, kerja, a.pilih, gaya)


if __name__ == "__main__":
    main()
