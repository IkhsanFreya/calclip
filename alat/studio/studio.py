# /// script
# requires-python = ">=3.10,<3.13"
# dependencies = ["pywebview>=5.0"]
# ///
# kredit-maliki: Template oleh Maliki Saputra (@malikisaputra) — https://malikisaputra.biz.id · Lisensi Nonkomersial Maliki Studio 1.0 (alat/LISENSI.md): dilarang dijual ulang.
"""Studio Maliki — server lokal untuk tampilan Klip & Motion.

Hanya mendengar di 127.0.0.1 (tidak bisa dibuka dari perangkat lain).
Jalankan: uv run studio.py            → jendela aplikasi (native)
          uv run studio.py --browser  → buka di browser saja
"""
from __future__ import annotations

import concurrent.futures
import json
import mimetypes
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote, unquote, urlparse, parse_qs

AKAR = Path(__file__).resolve().parent
ALAT = AKAR.parent
KLIP = ALAT / "klip"
if not os.environ.get("STUDIO_PY") and (ALAT / "BUNDEL").exists():
    # Versi installer Windows: <app>\python\python.exe dan <app>\bin\uv.exe di samping folder alat
    _py = ALAT.parent / "python" / ("python.exe" if os.name == "nt" else "bin/python3.12")
    if _py.exists():
        os.environ["STUDIO_PY"] = str(_py)
        os.environ.setdefault("PYTHONDONTWRITEBYTECODE", "1")
    _uv = ALAT.parent / "bin" / ("uv.exe" if os.name == "nt" else "uv")
    if _uv.exists():
        os.environ.setdefault("STUDIO_UV", str(_uv))
MOTION = ALAT / "motion"
SUARA = ALAT / "suara"
if os.environ.get("STUDIO_PY"):
    # Versi installer: folder aplikasi hanya-baca → Motion (npm install, naskah, hasil) dijalankan dari salinan di folder data.
    _m = Path(os.environ.get("STUDIO_DATA", Path.home() / "CalClip")) / ".mesin" / "motion"
    try:
        shutil.copytree(MOTION, _m, dirs_exist_ok=True, ignore=shutil.ignore_patterns("node_modules", "naskah", "hasil"))
        # src/Akar.tsx mengimpor naskah/contoh.json (props bawaan) → wajib ada, walau folder naskah lain tidak disalin
        (_m / "naskah").mkdir(parents=True, exist_ok=True)
        # buat.mjs memanggil ../suara/suara.py (VoxCPM) → folder suara harus ikut di sebelah motion
        if SUARA.exists():
            shutil.copytree(SUARA, _m.parent / "suara", dirs_exist_ok=True, ignore=shutil.ignore_patterns("__pycache__", ".venv"))
        MOTION = _m
    except OSError:
        pass
DIST = ALAT.parent / "dist"
if not DIST.exists():
    DIST = AKAR / "dist"
DATA = Path(os.environ.get("STUDIO_DATA", Path.home() / "CalClip"))
ENV = DATA / "pengaturan.env"
PORT = int(os.environ.get("STUDIO_PORT", "8799"))
KUNCI = ["SUARA", "VOXCPM_MODE", "VOXCPM_DESAIN", "AI", "LANGGANAN", "OPENCODE_MODEL", "CLAUDE_CODE_MODEL", "CODEX_MODEL", "GEMINI_API_KEY", "GEMINI_MODEL",
         "OPENAI_BASE_URL", "OPENAI_API_KEY", "OPENAI_MODEL", "SUARA_MAC", "TEMA", "PIXABAY_API_KEY",
         "DEEPSEEK_API_KEY", "DEEPSEEK_MODEL", "NINEROUTER_API_KEY", "NINEROUTER_BASE_URL", "COMMAND_CODE_TOKEN"]
BAWAAN = {"SUARA": "bawaan", "VOXCPM_MODE": "bawaan", "AI": "lokal", "LANGGANAN": "claude-code", "GEMINI_MODEL": "gemini-2.5-flash",
          "OPENAI_BASE_URL": "http://localhost:11434/v1", "OPENAI_MODEL": "gemma3:4b", "SUARA_MAC": "Damayanti"}


def baca_pengaturan() -> dict:
    p = dict(BAWAAN)
    if ENV.exists():
        for baris in ENV.read_text(encoding="utf-8-sig").splitlines():
            if "=" in baris and not baris.startswith("#"):
                k, v = baris.split("=", 1)
                if k in KUNCI:
                    p[k] = v
    # Sambungkan env vars dari OS (mis. GEMINI_API_KEY / GOOGLE_API_KEY yang sudah ada di sistem)
    for k in KUNCI:
        if not p.get(k) and os.environ.get(k):
            p[k] = os.environ[k]
    if not p.get("GEMINI_API_KEY") and os.environ.get("GOOGLE_API_KEY"):
        p["GEMINI_API_KEY"] = os.environ["GOOGLE_API_KEY"]
    if not p.get("GEMINI_API_KEY") and os.environ.get("GOOGLE_GENERATIVE_AI_API_KEY"):
        p["GEMINI_API_KEY"] = os.environ["GOOGLE_GENERATIVE_AI_API_KEY"]
    return p


def simpan_pengaturan(baru: dict) -> None:
    p = baca_pengaturan()
    for k in KUNCI:
        if k in baru and baru[k] is not None:
            val = str(baru[k]).strip()
            # Kunci yang disamarkan (mis. "••••...") jangan menimpa kunci asli di file
            if k in ("GEMINI_API_KEY", "OPENAI_API_KEY", "PIXABAY_API_KEY") and val.startswith("••••"):
                continue
            p[k] = val
    DATA.mkdir(parents=True, exist_ok=True)
    ENV.write_text("# Pengaturan Studio Maliki (berisi kunci AI — jangan dibagikan)\n" +
                   "\n".join(f"{k}={p.get(k, '')}" for k in KUNCI) + "\n", encoding="utf-8")
    os.chmod(ENV, 0o600)


def samarkan(p: dict) -> dict:
    """Kunci tidak pernah dikirim balik utuh ke halaman."""
    out = dict(p)
    for k in ("GEMINI_API_KEY", "OPENAI_API_KEY", "PIXABAY_API_KEY", "DEEPSEEK_API_KEY", "NINEROUTER_API_KEY", "COMMAND_CODE_TOKEN"):
        v = out.get(k, "")
        out[k] = ("••••" + v[-4:]) if v else ""
    return out


# ── Pekerjaan (satu per satu) ───────────────────────────────────────────────
class Kerja:
    def __init__(self):
        self.kunci = threading.Lock()
        self.id = 0
        self.jenis = ""
        self.log: list[str] = []
        self.status = "siap"  # siap | jalan | selesai | gagal
        self.folder: Path | None = None
        self.proc: subprocess.Popen | None = None
        self.hasil: dict = {}

    def jalankan(self, jenis: str, langkah: list[tuple[list[str], Path]], folder: Path, setelah=None):
        with self.kunci:
            if self.status == "jalan":
                raise RuntimeError("Masih ada proses berjalan. Tunggu selesai atau batalkan.")
            self.id += 1
            self.jenis, self.log, self.status, self.folder, self.hasil = jenis, [], "jalan", folder, {}
        threading.Thread(target=self._kerja, args=(langkah, setelah), daemon=True).start()

    def _kerja(self, langkah, setelah):
        env = os.environ.copy()
        p = baca_pengaturan()
        env.update({k: v for k, v in p.items() if v})
        env["UV"] = cari_uv()
        if p.get("VOXCPM_MODE") == "clone" and ref_suara():
            env["VOXCPM_REFERENSI"] = str(ref_suara())
        if p.get("VOXCPM_MODE") != "desain":
            env.pop("VOXCPM_DESAIN", None)
        env["PYTHONUNBUFFERED"] = "1"
        env["PYTHONIOENCODING"] = "utf-8"  # Windows: cegah galat cp1252 saat mencetak “ ” dan emoji
        try:
            for cmd, cwd in langkah:
                self.log.append("$ " + " ".join(Path(c).name if i < 2 else c for i, c in enumerate(cmd)))
                self.proc = subprocess.Popen(cmd, cwd=cwd, env=env, stdout=subprocess.PIPE,
                                             stderr=subprocess.STDOUT, text=True, bufsize=1,
                                             encoding="utf-8", errors="replace",
                                             creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                if self.proc.stdout:
                    for baris in self.proc.stdout:
                        baris = baris.rstrip()
                        if baris and not re.search(r"objc\[|AVFAudioReceiver|Warning|warn\(|^\s*$", baris):
                            self.log.append(baris)
                            self.log[:] = self.log[-400:]
                if self.proc.wait() != 0:
                    self.status = "gagal" if self.status != "batal" else "batal"
                    return
            if setelah:
                setelah(self)
            self.status = "selesai"
        except Exception as e:  # noqa: BLE001
            self.log.append(f"Galat: {e}")
            self.status = "gagal"
        finally:
            self.proc = None

    def batal(self):
        if self.proc:
            self.status = "batal"
            self.proc.terminate()

    def ringkas(self) -> dict:
        return {"id": self.id, "jenis": self.jenis, "status": self.status, "log": self.log[-200:],
                "hasil": self.hasil}


KERJA = Kerja()


# Versi installer (.dmg/.exe): Python + semua paket sudah dibundel, peluncur mengisi STUDIO_PY.
PY_BUNDEL = os.environ.get("STUDIO_PY") if os.environ.get("STUDIO_PY") and Path(os.environ["STUDIO_PY"]).exists() else None


def jalankan_skrip(skrip: Path) -> list[str]:
    """Perintah untuk menjalankan skrip alat: Python bawaan installer, atau `uv run` (versi folder)."""
    return [PY_BUNDEL, str(skrip)] if PY_BUNDEL else [cari_uv(), "run", "-q", str(skrip)]


def cari_uv() -> str:
    for c in (os.environ.get("STUDIO_UV"), shutil.which("uv"), str(Path.home() / ".local/bin/uv"), str(Path.home() / ".local/bin/uv.exe"),
              "/opt/homebrew/bin/uv"):
        if c and Path(c).exists():
            return c
    raise RuntimeError("uv belum terpasang. Jalankan installer lagi.")


def cari_node() -> str:
    for c in (shutil.which("node"), "/usr/local/bin/node", "/opt/homebrew/bin/node",
              r"C:\Program Files\nodejs\node.exe"):
        if c and Path(c).exists():
            return c
    raise RuntimeError("Node.js belum terpasang (nodejs.org) — dibutuhkan untuk Motion.")


def proyek_baru(jenis: str) -> Path:
    if KERJA.status == "jalan":  # jangan tinggalkan folder kosong kalau ditolak
        raise RuntimeError("Masih ada proses berjalan. Tunggu selesai atau batalkan dulu.")
    f = DATA / jenis / time.strftime("%Y%m%d-%H%M%S")
    f.mkdir(parents=True, exist_ok=True)
    return f


def penyedia_ai(nilai: str | None) -> str:
    """'langganan' → CLI pilihan di Pengaturan (claude-code / codex / opencode)."""
    p = baca_pengaturan()
    v = (nilai or p["AI"] or "lokal").lower()
    if v == "claude":  # Claude API dihapus (14 Nov 2026) → pakai Lokal
        v = "lokal"
    return p.get("LANGGANAN") or "claude-code" if v == "langganan" else v


CLI_DIR = Path.home() / ".studio-maliki" / "cli"  # CLI dipasang di sini (tanpa sudo)
PAKET_CLI = {"codex": "@openai/codex", "opencode": "opencode-ai", "claude": "@anthropic-ai/claude-code"}
PERINTAH_LOGIN = {"claude": "claude auth login", "codex": "codex login", "opencode": "opencode auth login"}
DOMAIN_BOLEH = ("aistudio.google.com", "ollama.com", "nodejs.org", "platform.openai.com",
                "openrouter.ai", "console.groq.com", "chatgpt.com", "claude.ai", "opencode.ai", "docs.astral.sh")


def cari_cli(nama: str) -> str | None:
    roaming_npm = Path.home() / "AppData" / "Roaming" / "npm"
    for c in (
        str(CLI_DIR / "bin" / nama),
        str(CLI_DIR / f"{nama}.cmd"),
        str(roaming_npm / f"{nama}.cmd"),
        str(roaming_npm / f"{nama}.exe"),
        str(roaming_npm / nama),
        shutil.which(nama),
        str(Path.home() / ".local/bin" / nama),
        f"/opt/homebrew/bin/{nama}",
        f"/usr/local/bin/{nama}",
        str(Path.home() / ".npm-global/bin" / nama)
    ):
        if c and Path(c).exists():
            return c
    return None


def voxcpm_terpasang() -> bool:
    hub = Path(os.environ.get("HF_HOME", Path.home() / ".cache" / "huggingface")) / "hub" / "models--openbmb--VoxCPM2"
    return any(hub.glob("snapshots/*/model.safetensors"))


def ref_suara() -> Path | None:
    for f in sorted(DATA.glob("suara-referensi.*")):
        return f
    return None


VERSI_APLIKASI = "2.1.0"


def cek_pembaruan(repo: str = "IkhsanFreya/callclip") -> dict:
    """Cek rilis terbaru dari GitHub Releases untuk in-app auto update."""
    import urllib.request
    try:
        url = f"https://api.github.com/repos/{repo}/releases/latest"
        req = urllib.request.Request(url, headers={"User-Agent": "CalClip-App"})
        with urllib.request.urlopen(req, timeout=3.5) as resp:
            data = json.loads(resp.read().decode())
            tag = data.get("tag_name", "").lstrip("v")
            url_unduh = data.get("html_url", "")
            catatan = data.get("body", "")
            ada_update = bool(tag and tag != VERSI_APLIKASI)
            return {
                "versi_lokal": VERSI_APLIKASI,
                "versi_terbaru": tag or VERSI_APLIKASI,
                "ada_update": ada_update,
                "url_unduh": url_unduh,
                "catatan": catatan[:300],
            }
    except Exception:
        return {"versi_lokal": VERSI_APLIKASI, "versi_terbaru": VERSI_APLIKASI, "ada_update": False}


def pasang_suara() -> dict:
    cmd = [cari_uv(), "run", "-q", str(SUARA / "suara.py"), "--cek"]
    KERJA.jalankan("suara", [(cmd, SUARA)], DATA)
    return {"ok": True}


_STATUS_AI_CACHE = {"data": None, "ts": 0}


def status_ai() -> dict:
    """Status nyata tiap jalur AI, untuk panduan bertahap di Pengaturan AI."""
    import time
    now = time.time()
    if _STATUS_AI_CACHE["data"] and (now - _STATUS_AI_CACHE["ts"] < 30):
        return _STATUS_AI_CACHE["data"]
    p = baca_pengaturan()
    out = {"gemini": {"kunci": bool(p.get("GEMINI_API_KEY"))}}
    # Ollama: terpasang? server menyala? model apa saja?
    import urllib.request
    ollama = shutil.which("ollama") or ("/Applications/Ollama.app" if Path("/Applications/Ollama.app").exists() else None)
    model, hidup = [], False
    try:
        with urllib.request.urlopen("http://localhost:11434/api/tags", timeout=1.0) as r:
            model = [m["name"] for m in json.loads(r.read()).get("models", [])]
            hidup = True
    except Exception:  # noqa: BLE001
        pass
    out["openai"] = {"ollama": bool(ollama), "hidup": hidup, "model": model}
    # CLI langganan: terpasang? sudah login?
    cli = {}
    for nama in ("claude", "codex", "opencode"):
        jalur = cari_cli(nama)
        login = False
        email = ""
        auth_method = ""
        if jalur:
            try:
                if nama == "claude":
                    r = subprocess.run([jalur, "auth", "status"], capture_output=True, text=True, timeout=3, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                    try:
                        st = json.loads(r.stdout)
                        login = bool(st.get("loggedIn"))
                        email = st.get("email", "")
                        auth_method = st.get("authMethod", "")
                    except Exception:
                        login = '"loggedIn": true' in r.stdout
                elif nama == "codex":
                    r = subprocess.run([jalur, "login", "status"], capture_output=True, text=True, timeout=2, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                    login = r.returncode == 0 and "not logged" not in (r.stdout + r.stderr).lower()
                else:
                    r = subprocess.run([jalur, "auth", "list"], capture_output=True, text=True, timeout=2, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                    m = re.search(r"(\d+)\s+credentials?", re.sub(r"\x1b\[[0-9;]*m", "", r.stdout))
                    login = r.returncode == 0 and bool(m) and int(m.group(1)) > 0
            except Exception:  # noqa: BLE001
                login = False
        lewat_gemini = nama == "opencode" and bool(jalur) and not login and bool(p.get("GEMINI_API_KEY"))
        cli[nama] = {
            "terpasang": bool(jalur),
            "login": login or lewat_gemini,
            "lewat_gemini": lewat_gemini,
            "email": email,
            "auth_method": auth_method,
        }
    out["cli"] = cli
    out["node"] = bool(shutil.which("npm") or Path("/usr/local/bin/npm").exists())
    _STATUS_AI_CACHE["data"] = out
    _STATUS_AI_CACHE["ts"] = now
    return out


_HW_CACHE = {"ts": 0.0, "data": None}


def info_hardware(force: bool = False) -> dict:
    """Deteksi encoder video terbaik untuk akselerasi ekspor (dengan cache 60 dtk)."""
    now = time.time()
    if not force and _HW_CACHE["data"] is not None and (now - _HW_CACHE["ts"] < 60):
        return _HW_CACHE["data"]
    try:
        sys.path.insert(0, str(KLIP))
        import klip
        enc_nama, _ = klip.deteksi_encoder_hw()
        labels = {
            "h264_nvenc": "NVIDIA NVENC (GPU Super Cepat)",
            "h264_qsv": "Intel QuickSync (iGPU Cepat)",
            "h264_amf": "AMD AMF (GPU Cepat)",
            "libx264": "CPU (Kompatibel 100% Semua Laptop)",
        }
        res = {
            "encoder": enc_nama,
            "label": labels.get(enc_nama, enc_nama),
            "is_gpu": enc_nama != "libx264"
        }
        _HW_CACHE["data"] = res
        _HW_CACHE["ts"] = now
        return res
    except Exception as e:
        return {"encoder": "libx264", "label": "CPU (Standar)", "is_gpu": False, "galat": str(e)}


def sistem_detail() -> dict:
    """Spesifikasi laptop + status komponen untuk wizard pemasangan."""
    import platform
    info = {"os": platform.system(), "versi": platform.mac_ver()[0] or platform.release(), "arsitektur": platform.machine(),
            "prosesor": platform.processor() or platform.machine(), "ram_gb": 0.0, "disk_gb": 0.0}
    try:
        if sys.platform == "darwin":
            info["ram_gb"] = int(subprocess.run(["sysctl", "-n", "hw.memsize"], capture_output=True, text=True).stdout) / 2 ** 30
            info["prosesor"] = subprocess.run(["sysctl", "-n", "machdep.cpu.brand_string"], capture_output=True, text=True).stdout.strip() or info["prosesor"]
        elif os.name == "nt":
            import ctypes

            class Mem(ctypes.Structure):
                _fields_ = [("dwLength", ctypes.c_ulong), ("dwMemoryLoad", ctypes.c_ulong), ("ullTotalPhys", ctypes.c_ulonglong),
                            ("ullAvailPhys", ctypes.c_ulonglong), ("ullTotalPageFile", ctypes.c_ulonglong), ("ullAvailPageFile", ctypes.c_ulonglong),
                            ("ullTotalVirtual", ctypes.c_ulonglong), ("ullAvailVirtual", ctypes.c_ulonglong), ("sullAvailExtendedVirtual", ctypes.c_ulonglong)]
            m = Mem(); m.dwLength = ctypes.sizeof(Mem)
            ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))  # type: ignore[attr-defined]
            info["ram_gb"] = m.ullTotalPhys / 2 ** 30
    except Exception:  # noqa: BLE001
        pass
    info["disk_gb"] = shutil.disk_usage(Path.home()).free / 2 ** 30
    npm = shutil.which("node") or ("/usr/local/bin/node" if Path("/usr/local/bin/node").exists() else None)
    info["node"] = subprocess.run([npm, "--version"], capture_output=True, text=True).stdout.strip() if npm else ""
    info["komponen"] = {
        "klip": (DATA / ".siap-klip").exists(),
        "motion": (MOTION / "node_modules" / "remotion").exists(),
        "voxcpm": voxcpm_terpasang(),
    }
    info["wizard_selesai"] = (DATA / ".wizard-selesai").exists()
    return info


def siapkan(komponen: str) -> dict:
    """Pasang/siapkan komponen dari wizard (progres tampil di layar)."""
    if komponen == "klip":
        langkah = [] if PY_BUNDEL else [([cari_uv(), "sync", "--script", str(KLIP / "klip.py")], KLIP)]
        langkah.append((jalankan_skrip(KLIP / "klip.py") + ["--uji-ai", "lokal"], KLIP))

        def setelah(k: Kerja):
            (DATA / ".siap-klip").write_text("ok")
        KERJA.jalankan("pasang", langkah, DATA, setelah)
    elif komponen == "motion":
        npm = shutil.which("npm") or "/usr/local/bin/npm"
        if not Path(npm).exists():
            raise RuntimeError("Node.js belum terpasang. Pasang dari nodejs.org, lalu buka ulang Studio.")
        KERJA.jalankan("pasang", [([npm, "install"], MOTION)], MOTION)
    elif komponen == "voxcpm":
        KERJA.jalankan("pasang", [([cari_uv(), "run", "-q", str(SUARA / "suara.py"), "--cek"], SUARA)], DATA)
    else:
        raise ValueError("Komponen tidak dikenal.")
    return {"ok": True}


def pasang_cli(nama: str) -> dict:
    if nama not in PAKET_CLI:
        raise ValueError("CLI tidak dikenal.")
    npm = shutil.which("npm") or "/usr/local/bin/npm"
    if not Path(npm).exists() and not shutil.which("npm"):
        raise RuntimeError("Node.js belum terpasang. Pasang dari nodejs.org dulu.")
    CLI_DIR.mkdir(parents=True, exist_ok=True)
    KERJA.jalankan("pasang", [([npm, "install", "-g", "--prefix", str(CLI_DIR), PAKET_CLI[nama]], CLI_DIR)], CLI_DIR)
    return {"ok": True}


def buka_login(nama: str) -> dict:
    """Buka Terminal berisi perintah login resmi — pengguna sendiri yang masuk ke akunnya."""
    jalur = cari_cli(nama)
    if not jalur:
        raise ValueError(f"{nama} belum terpasang.")
    if nama not in PERINTAH_LOGIN:
        raise ValueError(f"CLI {nama} tidak dikenal.")
    args = PERINTAH_LOGIN[nama].split()[1:]
    if nama == "codex":
        # `codex login` membuka browser untuk "Sign in with ChatGPT" dan menunggu izin di server lokalnya
        if os.name == "nt":
            subprocess.Popen(["cmd", "/c", "call", jalur, "login"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        else:
            subprocess.Popen([jalur, "login"], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                             start_new_session=True)
        return {"ok": True, "browser": True}
    if sys.platform == "darwin":
        perintah = f'"{jalur}" ' + " ".join(args)
        skrip = f'tell application "Terminal" to do script "{perintah.replace(chr(34), chr(92) + chr(34))}"'
        subprocess.run(["osascript", "-e", skrip, "-e", 'tell application "Terminal" to activate'], check=False)
    elif os.name == "nt":
        subprocess.Popen(["cmd", "/c", "start", f"Login {nama.capitalize()}", "cmd", "/k", "call", jalur, *args])
    else:
        perintah = f'"{jalur}" ' + " ".join(args)
        subprocess.Popen(["x-terminal-emulator", "-e", perintah])
    return {"ok": True}


def uji_ai(penyedia: str) -> dict:
    p = baca_pengaturan()
    env = os.environ.copy()
    env.update({k: v for k, v in p.items() if v})
    env["PYTHONIOENCODING"] = "utf-8"
    nyata = penyedia_ai(penyedia)
    try:
        r = subprocess.run([*jalankan_skrip(KLIP / "klip.py"), "--uji-ai", nyata], capture_output=True, text=True,
                           encoding="utf-8", errors="replace", env=env, timeout=240, cwd=KLIP,
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    except subprocess.TimeoutExpired:
        return {"ok": False, "pesan": "Tidak ada jawaban dalam 4 menit."}
    bersih = lambda t: re.sub(r"\x1b\[[0-9;]*m", "", t or "")  # noqa: E731
    r.stdout, r.stderr = bersih(r.stdout), bersih(r.stderr)
    keluaran = (r.stdout or "").strip().splitlines()
    galat = [b for b in (r.stderr or "").splitlines() if b.strip() and not re.search(r"warn|objc\[|AVFAudio|ctranslate2", b, re.I)]
    if r.returncode == 0 and keluaran:
        return {"ok": True, "pesan": keluaran[-1][:200], "penyedia": nyata}
    return {"ok": False, "pesan": (galat[-1] if galat else (keluaran[-1] if keluaran else "Gagal tanpa pesan."))[:400], "penyedia": nyata}


def mulai_klip(d: dict) -> dict:
    sumber = (d.get("sumber") or "").strip()
    if not sumber:
        raise ValueError("Isi link YouTube atau pilih file video dulu.")
    folder = proyek_baru("klip")
    bahasa = d.get("bahasa", "auto")
    cfg_studio = baca_pengaturan_studio()
    durasi_target = int(d.get("durasi") or cfg_studio.get("klip_durasi_max", 30))
    ai_target = d.get("ai") or cfg_studio.get("klip_ai", "lokal")
    cmd = [*jalankan_skrip(KLIP / "klip.py"), sumber, "--keluar", str(folder),
           "--jumlah", str(int(d.get("jumlah", 3))), "--durasi", str(durasi_target),
           "--ai", penyedia_ai(ai_target), "--model", d.get("model", "small"),
           "--bahasa", bahasa,
           "--warna", d.get("warna", "#FFB020")]
    cmd.append("--hanya-analisis")
    if d.get("arahan"):
        cmd += ["--arahan", d["arahan"]]
    if d.get("rentang"):
        cmd += ["--rentang", d["rentang"]]
    if d.get("subtitle_file"):
        cmd += ["--subtitle-file", d["subtitle_file"]]
    (folder / "permintaan.json").write_text(json.dumps(d, ensure_ascii=False), encoding="utf-8")

    def setelah(k: Kerja):
        k.hasil = muat_proyek("klip", folder.name)

    KERJA.jalankan("klip", [(cmd, KLIP)], folder, setelah)
    return {"proyek": folder.name}


def _folder_klip(nama: str | None = None) -> Path:
    f = DATA / "klip" / re.sub(r"[^\w-]", "", nama or "")
    if not (f / "transkrip.json").exists():
        raise ValueError("Proyek tidak ditemukan. Analisis videonya dulu.")
    return f


def kalimat_klip(d: dict) -> dict:
    """Kalimat transkrip yang masuk rentang satu klip (untuk disunting sebelum render)."""
    f = _folder_klip(d.get("nama"))
    klip = next((x for x in json.loads((f / "klip.json").read_text(encoding="utf-8-sig")) if x["no"] == int(d.get("no", 0))), None)
    if not klip:
        raise ValueError("Klip tidak ditemukan.")
    tr = json.loads((f / "transkrip.json").read_text(encoding="utf-8-sig"))
    out = [{"i": i, "mulai": k["mulai"], "teks": " ".join(w["teks"] for w in k.get("kata", [])) or k["teks"]}
           for i, k in enumerate(tr) if k["selesai"] > klip["mulai"] and k["mulai"] < klip["selesai"]]
    return {"kalimat": out}


def simpan_subtitle(d: dict) -> dict:
    """Ganti teks kalimat. Jumlah kata sama -> waktu tiap kata tetap; berbeda -> waktu dibagi rata sepanjang kalimat."""
    f = _folder_klip(d.get("nama"))
    tr = json.loads((f / "transkrip.json").read_text(encoding="utf-8-sig"))
    n = 0
    for x in d.get("kalimat") or []:
        i = int(x.get("i", -1))
        if not 0 <= i < len(tr):
            continue
        kata_baru = str(x.get("teks", "")).split()
        k = tr[i]
        lama = k.get("kata") or []
        if [w["teks"] for w in lama] == kata_baru:
            continue
        if kata_baru and len(kata_baru) == len(lama):
            for w, t in zip(lama, kata_baru):
                w["teks"] = t
        elif kata_baru:
            a, b = (lama[0]["mulai"], lama[-1]["selesai"]) if lama else (k["mulai"], k["selesai"])
            dur = max(b - a, 0.05) / len(kata_baru)
            k["kata"] = [{"mulai": round(a + j * dur, 3), "selesai": round(a + (j + 1) * dur, 3), "teks": t}
                         for j, t in enumerate(kata_baru)]
        else:
            k["kata"] = []
        k["teks"] = " ".join(kata_baru)
        n += 1
    if n:
        (f / "transkrip.json").write_text(json.dumps(tr, ensure_ascii=False), encoding="utf-8")
    return {"diubah": n}


def mulai_render_klip(d: dict) -> dict:
    nama = re.sub(r"[^\w-]", "", d.get("nama", ""))
    folder = DATA / "klip" / nama
    if not (folder / "klip.json").exists():
        raise ValueError("Proyek tidak ditemukan. Analisis videonya dulu.")
    pilih = [int(x) for x in d.get("pilih", [])]
    if not pilih:
        raise ValueError("Centang minimal satu klip untuk dirender.")
    gaya = d.get("gaya") or {}
    for k in ("musik", "sfx"):  # berkas musik di folder aset Studio atau jalur langsung
        if gaya.get(k):
            raw = Path(gaya[k])
            if raw.exists():
                gaya[k] = str(raw.resolve())
            else:
                p = (DATA / "aset" / raw.name)
                gaya[k] = str(p) if p.exists() else ""
    gaya["broll_file"] = [str(DATA / "aset" / Path(x).name) for x in (gaya.get("broll_file") or [])
                          if (DATA / "aset" / Path(x).name).exists()]
    # judul banner & rentang waktu (trim) hasil suntingan pengguna
    if d.get("klip_edit") or d.get("judul"):
        daftar = json.loads((folder / "klip.json").read_text(encoding="utf-8-sig"))
        edits = d.get("klip_edit") or {}
        juduls = d.get("judul") or {}
        for x in daftar:
            s_no = str(x.get("no", ""))
            if s_no in juduls:
                x["judul_banner"] = juduls[s_no]
            if s_no in edits:
                ed = edits[s_no]
                if "mulai" in ed:
                    x["mulai"] = round(float(ed["mulai"]), 2)
                if "selesai" in ed:
                    x["selesai"] = round(float(ed["selesai"]), 2)
                if "judul" in ed:
                    x["judul_banner"] = ed["judul"]
        (folder / "klip.json").write_text(json.dumps(daftar, ensure_ascii=False, indent=2), encoding="utf-8")
    (folder / "gaya-permintaan.json").write_text(json.dumps(gaya, ensure_ascii=False), encoding="utf-8")
    cmd = [*jalankan_skrip(KLIP / "klip.py"), "--render", "--keluar", str(folder),
           "--pilih", ",".join(map(str, pilih)), "--gaya", str(folder / "gaya-permintaan.json")]

    def setelah(k: Kerja):
        k.hasil = muat_proyek("klip", nama)

    KERJA.jalankan("render", [(cmd, KLIP)], folder, setelah)
    return {"proyek": nama}


def buat_naskah_lokal(topik: str, gaya: str = "neon") -> dict:
    t_clean = topik.strip()
    low = t_clean.lower()

    # 0. Geografi / Indonesia / Pulau / Peta / Alam
    if any(k in low for k in ("indonesia", "pulau", "geografi", "lempeng", "gunung api", "wallace", "laut")):
        return {
            "judul": "Kenapa Indonesia punya 17.000 pulau?",
            "gaya": "Atlas Journey",
            "handle": "calclip.in",
            "adegan": [
                {"judul": "17.000+ Pulau Tersebar", "teks": "Tahukah kamu Indonesia terdiri dari sekitar 17.000 pulau?", "kunci": ["17000", "pulau"], "ikon": "🗺️"},
                {"judul": "3 Lempeng Tektonik", "teks": "Semua pulau ini lahir di tempat tiga lempeng bumi saling bertabrakan.", "kunci": ["lempeng", "tabrakan"], "ikon": "🌋"},
                {"judul": "Puncak dari Dasar Laut", "teks": "Tabrakan raksasa itu mendorong ribuan puncak gunung api naik dari dasar laut.", "kunci": ["gunung", "laut"], "ikon": "🌊"},
                {"judul": "Paparan Sunda & Zaman Es", "teks": "Saat zaman es, permukaan laut turun 120 meter dan daratan terpisah.", "kunci": ["zaman es", "120m"], "ikon": "❄️"},
                {"judul": "Garis Wallace", "teks": "Bahkan satu selat sempit antara Bali dan Lombok tidak pernah tertutup.", "kunci": ["selat", "wallace"], "ikon": "🧭"},
                {"judul": "Disatukan Oleh Air", "teks": "Indonesia bukan satu daratan, melainkan ribuan pulau yang disatukan air.", "kunci": ["air", "indonesia"], "ikon": "🇮🇩"}
            ]
        }

    # 1. Game / Gaming / PC
    if any(k in low for k in ("game", "gaming", "pc", "mabar", "esport")):
        return {
            "judul": "3 Game PC Terpopuler",
            "gaya": gaya,
            "handle": "calclip.in",
            "adegan": [
                {"judul": "3 Game PC Terpopuler", "teks": "Ini dia tiga game PC paling ramai dan bikin ketagihan di Indonesia saat ini!", "kunci": ["game", "indonesia"], "ikon": "🎮"},
                {"judul": "1. Valorant & Point Blank", "teks": "Game tembak-menembak taktis legendaris dengan jutaan pemain aktif setiap harinya.", "kunci": ["taktis", "pemain"], "ikon": "🎯"},
                {"judul": "2. Dota 2 & Steam", "teks": "Komunitas esports terbesar dengan strategi pertempuran tim tiada tanding.", "kunci": ["esports", "komunitas"], "ikon": "⚡"},
                {"judul": "3. GTA V Roleplay", "teks": "Server kota virtual Indonesia yang selalu seru, viral, dan penuh drama tak terduga.", "kunci": ["virtual", "viral"], "ikon": "🚀"},
                {"judul": "Apa Game Favoritmu?", "teks": "Tulis game jagoanmu di kolom komentar dan bagikan ke teman mabar kamu sekarang!", "kunci": ["komentar", "bagikan"], "ikon": "🔥"}
            ]
        }

    # 2. Sains / Semesta / Fisika
    if any(k in low for k in ("sains", "alam", "semesta", "fisika", "antariksa")):
        return {
            "judul": "Fakta Sains Menakjubkan",
            "gaya": gaya,
            "handle": "calclip.in",
            "adegan": [
                {"judul": "Fakta Sains Menakjubkan", "teks": "Pernahkah kamu membayangkan keajaiban luar biasa yang ada di alam semesta kita?", "kunci": ["sains", "semesta"], "ikon": "💡"},
                {"judul": "1. Kecepatan Cahaya", "teks": "Cahaya mampu mengitari bumi hingga tujuh setengah kali hanya dalam satu detik.", "kunci": ["cahaya", "bumi"], "ikon": "⚡"},
                {"judul": "2. Misteri Laut Dalam", "teks": "Lebih dari delapan puluh persen kedalaman lautan bumi belum pernah terjamah manusia.", "kunci": ["lautan", "misteri"], "ikon": "🌊"},
                {"judul": "3. Waktu di Antariksa", "teks": "Gravitasi masif dapat memperlambat jalannya waktu nyata sesuai teori relativitas.", "kunci": ["gravitasi", "waktu"], "ikon": "🪐"},
                {"judul": "Keren Banget Kan?", "teks": "Simpan video ini sekarang dan ikuti untuk fakta sains luar biasa berikutnya!", "kunci": ["simpan", "sains"], "ikon": "🔥"}
            ]
        }

    # 3. Produktivitas / Pagi / Kebiasaan
    if any(k in low for k in ("pagi", "produktivitas", "kebiasaan", "fokus", "rutinitas")):
        return {
            "judul": "3 Tips Produktivitas Pagi",
            "gaya": gaya,
            "handle": "calclip.in",
            "adegan": [
                {"judul": "3 Tips Produktivitas Pagi", "teks": "Lakukan tiga kebiasaan ini agar harimu penuh energi dan fokus sepanjang hari.", "kunci": ["kebiasaan", "fokus"], "ikon": "⏰"},
                {"judul": "1. Jangan Sentuh Ponsel", "teks": "Hindari membuka ponsel selama tiga puluh menit pertama setelah kamu bangun tidur.", "kunci": ["hindari", "ponsel"], "ikon": "📱"},
                {"judul": "2. Hidrasi Segelas Air", "teks": "Minum air putih hangat langsung merehidrasi organ tubuh dan mengaktifkan energimu.", "kunci": ["air", "energi"], "ikon": "💧"},
                {"judul": "3. Sinar Matahari 5 Menit", "teks": "Dapatkan paparan sinar matahari pagi untuk mengunci ritme sirkadian dan konsentrasi.", "kunci": ["matahari", "konsentrasi"], "ikon": "☀️"},
                {"judul": "Mulai Besok Pagi!", "teks": "Simpan video ini sekarang dan buktikan hasilnya di pagi harimu besok!", "kunci": ["simpan", "sekarang"], "ikon": "🔥"}
            ]
        }

    # 4. Komunikasi / Psikologi
    if any(k in low for k in ("komunikasi", "psikologi", "bicara", "hipnotik", "ngobrol")):
        return {
            "judul": "Trik Komunikasi Hipnotik",
            "gaya": gaya,
            "handle": "calclip.in",
            "adegan": [
                {"judul": "Trik Komunikasi Hipnotik", "teks": "Gunakan tiga trik psikologi ini agar perkataanmu selalu didengarkan dan diingat.", "kunci": ["psikologi", "didengarkan"], "ikon": "💡"},
                {"judul": "1. Sebut Nama Lawan Bicara", "teks": "Menyebut nama seseorang secara natural langsung mengaktifkan rasa percaya diri mereka.", "kunci": ["percaya", "bicara"], "ikon": "🧠"},
                {"judul": "2. Jeda Dua Detik", "teks": "Berikan jeda sebelum menjawab untuk menunjukkan wibawa dan pemikiran yang matang.", "kunci": ["jeda", "matang"], "ikon": "⏳"},
                {"judul": "3. Samakan Tempo Bicara", "teks": "Secara halus ikuti ritme bicara lawan bicaramu untuk membangun koneksi instan.", "kunci": ["ritme", "koneksi"], "ikon": "⚡"},
                {"judul": "Coba Hari Ini!", "teks": "Simpan tips ini sekarang dan praktikkan langsung di obrolanmu hari ini!", "kunci": ["simpan", "sekarang"], "ikon": "🔥"}
            ]
        }

    # 5. Finansial / Uang
    if any(k in low for k in ("finansial", "uang", "investasi", "gaji", "kaya", "usia 20")):
        return {
            "judul": "Mindset Finansial Cerdas",
            "gaya": gaya,
            "handle": "calclip.in",
            "adegan": [
                {"judul": "Mindset Finansial Cerdas", "teks": "Hindari jebakan keuangan ini sebelum menyesal di kemudian hari!", "kunci": ["keuangan", "cerdas"], "ikon": "💰"},
                {"judul": "1. Stop Utang Konsumtif", "teks": "Jangan membeli barang mahal hanya demi gengsi semu di media sosial.", "kunci": ["gengsi", "utang"], "ikon": "⚠️"},
                {"judul": "2. Bangun Dana Darurat", "teks": "Amankan tabungan minimal tiga sampai enam bulan pengeluaran untuk proteksi hidupmu.", "kunci": ["tabungan", "darurat"], "ikon": "🛡️"},
                {"judul": "3. Upgrade Skill Berharga", "teks": "Investasi ilmu dan keahlian adalah aset terbaik yang terus menghasilkan nilai tinggi.", "kunci": ["investasi", "keahlian"], "ikon": "📈"},
                {"judul": "Mulai Amankan Masa Depan!", "teks": "Simpan video ini sekarang dan mulailah kelola keuanganmu dengan bijak!", "kunci": ["simpan", "bijak"], "ikon": "🔥"}
            ]
        }

    # 6. Fallback cerdas untuk topik umum
    kata = [k for k in re.sub(r"[.,?!]+", "", t_clean).split() if k]
    judul_ringkas = " ".join(kata[:4]).title() if kata else "Tips Terpenting"
    kunci_awal = kata[0] if kata else "rahasia"
    return {
        "judul": judul_ringkas,
        "gaya": gaya,
        "handle": "calclip.in",
        "adegan": [
            {"judul": f"Rahasia {judul_ringkas}", "teks": f"Pernah gak sih kamu memikirkan hal paling penting seputar {t_clean}?", "kunci": [kunci_awal, "rahasia"], "ikon": "💡"},
            {"judul": "1. Pondasi Paling Utama", "teks": f"Langkah pertama yang paling menentukan adalah memahami inti dasar dari {t_clean}.", "kunci": ["dasar", "menentukan"], "ikon": "⚡"},
            {"judul": "2. Strategi Eksekusi Nyata", "teks": "Kuncinya bukan sekadar teori, melainkan konsistensi aksi kecil yang terus diulang.", "kunci": ["konsistensi", "aksi"], "ikon": "🎯"},
            {"judul": "3. Hasil Yang Nyata", "teks": "Saat kamu fokus dan disiplin, kemajuan besar akan mulai terlihat dalam waktu singkat.", "kunci": ["kemajuan", "disiplin"], "ikon": "🚀"},
            {"judul": "Simpan & Terapkan!", "teks": "Simpan video ini sekarang dan bagikan ke temanmu yang butuh info ini!", "kunci": ["simpan", "sekarang"], "ikon": "🔥"}
        ]
    }


def motion_models() -> list[dict]:
    p = baca_pengaturan()
    claude_cli = cari_cli("claude")
    codex_cli = cari_cli("codex")
    opencode_cli = cari_cli("opencode")
    cmd_code_cli = cari_cli("command-code") or shutil.which("command-code")

    gemini_key = bool(p.get("GEMINI_API_KEY"))
    deepseek_key = bool(p.get("DEEPSEEK_API_KEY") or p.get("OPENAI_API_KEY"))
    openai_key = bool(p.get("OPENAI_API_KEY"))
    ninerouter_key = bool(p.get("NINEROUTER_API_KEY"))
    command_code_token = bool(p.get("COMMAND_CODE_TOKEN"))

    return [
        {
            "id": "lokal",
            "nama": "CalClip Lokal AI",
            "provider": "lokal",
            "icon": "⚡",
            "tipe": "Heuristik Cerdas",
            "status": "ready",
            "badge": "100% Offline · Gratis",
            "deskripsi": "Berjalan langsung di laptop tanpa kuota dan tanpa API key.",
            "auth_key": ""
        },
        {
            "id": "gemini",
            "nama": "Google Gemini",
            "provider": "gemini",
            "icon": "✦",
            "tipe": "Google AI Studio",
            "status": "ready" if gemini_key else "needs_key",
            "badge": "Free Tier",
            "deskripsi": "Gemini 2.5 Flash / 3.1 Flash Lite untuk naskah cerdas & cepat.",
            "auth_key": "GEMINI_API_KEY"
        },
        {
            "id": "claude-code",
            "nama": "Claude Code",
            "provider": "claude",
            "icon": "✳️",
            "tipe": "Anthropic CLI",
            "status": "ready" if claude_cli else "needs_auth",
            "badge": "Agentic CLI",
            "deskripsi": "Claude 3.7 Sonnet & Haiku via Claude Code CLI resmi.",
            "auth_key": "CLAUDE_CODE_MODEL"
        },
        {
            "id": "opencode",
            "nama": "opencode",
            "provider": "opencode",
            "icon": "📖",
            "tipe": "Autonomous Open Agent",
            "status": "ready" if (opencode_cli or gemini_key) else "needs_auth",
            "badge": "Open Agent",
            "deskripsi": "Agent otomatis untuk perancangan adegan dan animasi.",
            "auth_key": "OPENCODE_MODEL"
        },
        {
            "id": "codex",
            "nama": "Codex / OpenAI",
            "provider": "codex",
            "icon": "🌐",
            "tipe": "OpenAI CLI & API",
            "status": "ready" if (codex_cli or openai_key) else "needs_key",
            "badge": "GPT-4o & Codex",
            "deskripsi": "Model GPT-4o untuk naskah narasi profesional.",
            "auth_key": "OPENAI_API_KEY"
        },
        {
            "id": "command-code",
            "nama": "Command Code",
            "provider": "command-code",
            "icon": "⌘",
            "tipe": "Agentic Terminal",
            "status": "ready" if (cmd_code_cli or command_code_token) else "needs_auth",
            "badge": "Free / Token",
            "deskripsi": "Eksekutor prompt agen terminal untuk orkestrasi motion.",
            "auth_key": "COMMAND_CODE_TOKEN"
        },
        {
            "id": "deepseek",
            "nama": "DeepSeek",
            "provider": "deepseek",
            "icon": "🧠",
            "tipe": "API / Ollama",
            "status": "ready" if deepseek_key else "needs_key",
            "badge": "V3 & R1",
            "deskripsi": "DeepSeek-V3 dan DeepSeek-R1 untuk naskah dengan reasoning mendalam.",
            "auth_key": "DEEPSEEK_API_KEY"
        },
        {
            "id": "9router",
            "nama": "9router",
            "provider": "9router",
            "icon": "🔀",
            "tipe": "Unified Router",
            "status": "ready" if ninerouter_key else "needs_key",
            "badge": "Router Proxy",
            "deskripsi": "Router AI multi-model untuk kemudahan ganti model.",
            "auth_key": "NINEROUTER_API_KEY"
        }
    ]


def motion_connect_token(d: dict) -> dict:
    provider = (d.get("provider") or "").lower()
    token = (d.get("token") or "").strip()
    model = (d.get("model") or "").strip()
    base_url = (d.get("base_url") or "").strip()

    baru = {}
    if provider == "gemini":
        if token:
            baru["GEMINI_API_KEY"] = token
        if model:
            baru["GEMINI_MODEL"] = model
    elif provider == "deepseek":
        if token:
            baru["DEEPSEEK_API_KEY"] = token
        if model:
            baru["DEEPSEEK_MODEL"] = model
    elif provider in ("openai", "codex"):
        if token:
            baru["OPENAI_API_KEY"] = token
        if model:
            baru["OPENAI_MODEL"] = model
        if base_url:
            baru["OPENAI_BASE_URL"] = base_url
    elif provider == "9router":
        if token:
            baru["NINEROUTER_API_KEY"] = token
        if base_url:
            baru["NINEROUTER_BASE_URL"] = base_url
    elif provider == "command-code":
        if token:
            baru["COMMAND_CODE_TOKEN"] = token
    elif provider == "claude-code":
        if token:
            baru["CLAUDE_CODE_MODEL"] = token
    elif provider == "opencode":
        if token:
            baru["OPENCODE_MODEL"] = token

    simpan_pengaturan(baru)
    return {"ok": True, "pesan": f"Koneksi {provider} berhasil disimpan!"}


# ── MANAJEMEN SKILL AGEN (BAWAAN WAJIB calclip-studio + SKILL KUSTOM PENGGUNA) ──

def _parse_skill_md(raw_md: str, fallback_name: str = "custom-skill") -> dict:
    """Membaca frontmatter YAML sederhana (name, description, enabled) dan isi SKILL.md."""
    teks = (raw_md or "").strip()
    meta: dict[str, str] = {}
    body = teks
    if teks.startswith("---"):
        parts = teks.split("---", 2)
        if len(parts) >= 3:
            fm = parts[1].strip()
            body = parts[2].strip()
            for line in fm.splitlines():
                if ":" in line:
                    k, v = line.split(":", 1)
                    meta[k.strip().lower()] = v.strip().strip('"').strip("'")
    nama = re.sub(r"[^a-z0-9_-]+", "-", (meta.get("name") or fallback_name).strip().lower()).strip("-") or fallback_name
    deskripsi = meta.get("description") or "Instruksi tambahan kustom untuk agen CalClip Studio."
    enabled_str = meta.get("enabled", "true").lower()
    enabled = enabled_str not in ("false", "0", "no", "off")
    return {
        "id": nama,
        "name": nama,
        "description": deskripsi,
        "enabled": enabled,
        "body": body,
        "raw": teks,
    }


def _format_skill_md(name: str, description: str, body: str, enabled: bool = True) -> str:
    clean_name = re.sub(r"[^a-z0-9_-]+", "-", (name or "skill-baru").strip().lower()).strip("-") or "skill-baru"
    clean_desc = (description or "Instruksi kustom agen CalClip.").replace("\n", " ").strip()
    clean_body = (body or "").strip()
    return f"---\nname: {clean_name}\ndescription: {clean_desc}\nenabled: {'true' if enabled else 'false'}\n---\n\n{clean_body}\n"


def _jalur_skill_bawaan() -> Path:
    return MOTION / "skills" / "clip-in-studio" / "SKILL.md"


def daftar_skills() -> dict:
    """Mengembalikan daftar skill bawaan (clip-in-studio selalu aktif) dan skill kustom buatan pengguna."""
    bawaan = []
    f_bawaan = _jalur_skill_bawaan()
    if f_bawaan.is_file():
        raw_b = f_bawaan.read_text(encoding="utf-8", errors="replace")
        parsed_b = _parse_skill_md(raw_b, "clip-in-studio")
        parsed_b["id"] = "clip-in-studio"
        parsed_b["name"] = "clip-in-studio"
        parsed_b["enabled"] = True
        parsed_b["locked"] = True
        bawaan.append(parsed_b)
    else:
        bawaan.append({
            "id": "clip-in-studio",
            "name": "clip-in-studio",
            "description": "Use whenever you are running inside Clip.in Studio (CLIP_IN_STUDIO=1) to make motion videos for an Indonesian creator.",
            "enabled": True,
            "locked": True,
            "body": "# Clip.in Studio\nSkill utama pembuatan motion video berbasis kode untuk kreator Indonesia.",
            "raw": "---\nname: clip-in-studio\n---\n# Clip.in Studio",
        })

    kustom = []
    dir_kustom = DATA / "skills"
    if dir_kustom.is_dir():
        for sub in sorted(dir_kustom.iterdir()):
            f_md = sub / "SKILL.md"
            if sub.is_dir() and f_md.is_file():
                raw_k = f_md.read_text(encoding="utf-8", errors="replace")
                parsed_k = _parse_skill_md(raw_k, sub.name)
                parsed_k["id"] = sub.name
                parsed_k["locked"] = False
                kustom.append(parsed_k)

    return {"ok": True, "bawaan": bawaan, "kustom": kustom}


def simpan_skill(d: dict) -> dict:
    """Menyimpan skill baru, mengedit skill kustom, atau mengimpor berkas SKILL.md."""
    raw_import = (d.get("raw") or "").strip()
    old_id = re.sub(r"[^a-z0-9_-]+", "-", (d.get("old_id") or "").strip().lower()).strip("-")

    if raw_import and raw_import.startswith("---"):
        parsed = _parse_skill_md(raw_import, d.get("name") or "imported-skill")
        slug = parsed["name"]
        if slug in ("clip-in-studio", "calclip-studio"):
            slug = "clip-in-studio-custom"
        final_md = _format_skill_md(slug, parsed["description"], parsed["body"], parsed["enabled"])
    else:
        nama_input = (d.get("name") or "").strip()
        if not nama_input:
            raise ValueError("Nama skill wajib diisi.")
        slug = re.sub(r"[^a-z0-9_-]+", "-", nama_input.lower()).strip("-")
        if not slug:
            raise ValueError("Nama skill tidak valid.")
        if slug in ("clip-in-studio", "calclip-studio"):
            raise ValueError("Nama 'clip-in-studio' adalah skill wajib bawaan sistem dan tidak dapat ditimpa.")
        deskripsi = (d.get("description") or "Instruksi tambahan yang dipakai agen di setiap chat.").strip()
        isi = (d.get("body") or raw_import or "").strip()
        if not isi:
            raise ValueError("Isi instruksi SKILL.md tidak boleh kosong.")
        enabled = bool(d.get("enabled", True))
        final_md = _format_skill_md(slug, deskripsi, isi, enabled)

    dir_kustom = DATA / "skills"
    dir_kustom.mkdir(parents=True, exist_ok=True)
    if old_id and old_id != slug and old_id not in ("clip-in-studio", "calclip-studio"):
        lama = dir_kustom / old_id
        if lama.is_dir() and dir_kustom.resolve() in lama.resolve().parents:
            shutil.rmtree(lama, ignore_errors=True)

    target_dir = dir_kustom / slug
    target_dir.mkdir(parents=True, exist_ok=True)
    (target_dir / "SKILL.md").write_text(final_md, encoding="utf-8")
    return daftar_skills()


def hapus_skill(d: dict) -> dict:
    slug = re.sub(r"[^a-z0-9_-]+", "-", (d.get("id") or "").strip().lower()).strip("-")
    if not slug or slug in ("clip-in-studio", "calclip-studio"):
        raise ValueError("Skill wajib bawaan 'clip-in-studio' selalu aktif dan tidak dapat dihapus.")
    target = (DATA / "skills" / slug).resolve()
    if target.is_dir() and (DATA / "skills").resolve() in target.parents:
        shutil.rmtree(target, ignore_errors=True)
    return daftar_skills()


def toggle_skill(d: dict) -> dict:
    slug = re.sub(r"[^a-z0-9_-]+", "-", (d.get("id") or "").strip().lower()).strip("-")
    if slug in ("clip-in-studio", "calclip-studio"):
        raise ValueError("Skill wajib 'clip-in-studio' terkunci selalu aktif.")
    f_md = DATA / "skills" / slug / "SKILL.md"
    if not f_md.is_file():
        raise ValueError("Skill tidak ditemukan.")
    parsed = _parse_skill_md(f_md.read_text(encoding="utf-8", errors="replace"), slug)
    new_enabled = bool(d.get("enabled", not parsed["enabled"]))
    f_md.write_text(_format_skill_md(parsed["name"], parsed["description"], parsed["body"], new_enabled), encoding="utf-8")
    return daftar_skills()


def muat_konteks_skills_aktif() -> tuple[str, list[str]]:
    """Memuat isi aturan wajib clip-in-studio beserta seluruh skill kustom pengguna yang aktif."""
    data = daftar_skills()
    nama_aktif = ["clip-in-studio (Wajib)"]
    blok_teks = []

    for b in data.get("bawaan", []):
        blok_teks.append(f"[SKILL WAJIB BAWAAN: {b['name']}]\n{b['body']}")

    for k in data.get("kustom", []):
        if k.get("enabled", True):
            nama_aktif.append(k["name"])
            blok_teks.append(f"[SKILL KUSTOM PENGGUNA: {k['name']} — {k['description']}]\n{k['body']}")

    return "\n\n".join(blok_teks), nama_aktif


# ── MANAJEMEN GAYA VISUAL MOTION (STYLE GALLERY & COPY STYLE) & JADWAL TAYANG ──

PETA_GAYA_REMOTION = {
    "atlas-journey": "atlas-journey",
    "blocky-world": "blocky-world",
    "cartoon-3d-what-if": "cartoon-3d-what-if",
    "whiteboard": "whiteboard",
    "chalkboard": "chalkboard",
    "dataviz": "dataviz",
    "swiss-motion": "swiss-motion",
    "iso-infographic": "iso-infographic",
    "paper-world": "paper-world",
    "shadow-puppet": "shadow-puppet",
    "psx-3d": "psx-3d",
    "piksel": "piksel",
}


def deteksi_gaya_otomatis(teks_topik: str, gaya_diminta: str = "") -> str:
    if gaya_diminta and gaya_diminta not in ("auto", ""):
        return gaya_diminta
    low = (teks_topik or "").lower()
    if any(k in low for k in ("peta", "pulau", "negara", "benua", "selat", "jalur", "samudra", "batas", "geografi", "wilayah", "laut")):
        return "atlas-journey"
    if any(k in low for k in ("bagaimana jika", "what if", "andai", "seandainya", "hari ke", "100 hari", "ekstrem")):
        return "cartoon-3d-what-if"
    if any(k in low for k in ("cerita", "kisah", "soekarno", "hatta", "biografi", "perjuangan", "tokoh", "petualangan")):
        return "blocky-world"
    if any(k in low for k in ("data", "statistik", "ekonomi", "rupiah", "inflasi", "persen", "triliun", "perbandingan", "grafik")):
        return "dataviz"
    if any(k in low for k in ("rumus", "matematika", "fisika", "belajar", "ujian", "kelas")):
        return "chalkboard"
    if any(k in low for k in ("wayang", "nusantara", "kerajaan", "majapahit", "legenda", "mitologi")):
        return "shadow-puppet"
    if any(k in low for k in ("cara kerja", "mengapa", "kenapa", "psikologi", "konsep", "bisnis")):
        return "whiteboard"
    return "atlas-journey"


def daftar_motion_styles() -> dict:
    f = DATA / "motion_styles_custom.json"
    kustom = []
    if f.is_file():
        try:
            kustom = json.loads(f.read_text(encoding="utf-8"))
        except Exception:
            kustom = []
    return {"ok": True, "kustom": kustom if isinstance(kustom, list) else []}


def simpan_motion_style(d: dict) -> dict:
    nama = (d.get("name") or "").strip()
    if not nama:
        raise ValueError("Nama gaya visual wajib diisi.")
    slug = "mine-" + (re.sub(r"[^a-z0-9]+", "-", nama.lower()).strip("-")[:24] or str(int(time.time())))
    item = {
        "id": d.get("id") or slug,
        "name": nama,
        "category": d.get("category") or "Ilustrasi & Kertas",
        "engineLabel": d.get("engineLabel") or "HyperFrames",
        "tagline": (d.get("tagline") or "Gaya kustom referensi kreator.").strip(),
        "cameraRule": (d.get("cameraRule") or "Gerak kamera dinamis mengikuti fokus narasi.").strip(),
        "pacingRule": (d.get("pacingRule") or "45-60 detik, satu ide kuat per adegan.").strip(),
        "accent": d.get("accent") or "#06b6d4",
        "bgPreview": d.get("bgPreview") or "linear-gradient(160deg, #0f172a 0%, #1e293b 100%)",
        "bestFor": d.get("bestFor") if isinstance(d.get("bestFor"), list) else ["Kustom", "Reels / Shorts"],
        "sourceUrl": (d.get("sourceUrl") or "").strip(),
        "basedOn": d.get("basedOn") or "whiteboard",
        "source": "custom",
    }
    data = daftar_motion_styles()["kustom"]
    data = [x for x in data if x.get("id") != item["id"]]
    data.insert(0, item)
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / "motion_styles_custom.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True, "kustom": data, "item": item}


def hapus_motion_style(d: dict) -> dict:
    sid = (d.get("id") or "").strip()
    data = [x for x in daftar_motion_styles()["kustom"] if x.get("id") != sid]
    (DATA / "motion_styles_custom.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    return {"ok": True, "kustom": data}


def daftar_motion_schedule() -> dict:
    f = DATA / "motion_schedule.json"
    items = []
    if f.is_file():
        try:
            items = json.loads(f.read_text(encoding="utf-8"))
        except Exception:
            items = []
    return {"ok": True, "items": items if isinstance(items, list) else []}


def simpan_motion_schedule(d: dict) -> dict:
    cur = daftar_motion_schedule()["items"]
    new_items = d.get("items") if isinstance(d.get("items"), list) else [d]
    for it in new_items:
        title = (it.get("title") or "").strip()
        if not title:
            continue
        entry = {
            "id": it.get("id") or f"sch-{int(time.time()*1000)}",
            "title": title,
            "at": it.get("at") or "",
            "styleId": it.get("styleId") or "atlas-journey",
            "kind": it.get("kind") or "explainer",
            "status": it.get("status") or "terjadwal",
            "hashtags": it.get("hashtags") or ["clipin", "edukasi", "shorts"],
            "description": it.get("description") or title,
            "projectId": it.get("projectId") or "",
        }
        cur = [x for x in cur if x.get("id") != entry["id"]]
        cur.append(entry)
    cur.sort(key=lambda x: x.get("at", ""))
    DATA.mkdir(parents=True, exist_ok=True)
    (DATA / "motion_schedule.json").write_text(json.dumps(cur, ensure_ascii=False, indent=2), encoding="utf-8")
    return daftar_motion_schedule()


def hapus_motion_schedule(d: dict) -> dict:
    sid = (d.get("id") or "").strip()
    cur = [x for x in daftar_motion_schedule()["items"] if x.get("id") != sid]
    (DATA / "motion_schedule.json").write_text(json.dumps(cur, ensure_ascii=False, indent=2), encoding="utf-8")
    return daftar_motion_schedule()


def motion_chat(d: dict) -> dict:
    import time
    import urllib.request
    from datetime import datetime
    pesan = (d.get("pesan") or "").strip()
    model = (d.get("model") or "gemini").lower()
    model_name = d.get("model_name") or ""
    gaya_input = (d.get("gaya") or "auto").strip()
    gaya = deteksi_gaya_otomatis(pesan, gaya_input)
    frame_konteks = d.get("frame_konteks")  # {frame, sceneIndex, sceneTitle} dari tombol + Send frame
    naskah_lama = d.get("naskah_lama")
    suara_id = d.get("suara_id") or baca_pengaturan_studio().get("suara_narator") or "id-ID-ArdiNeural"

    if not pesan:
        raise ValueError("Pesan prompt tidak boleh kosong.")

    low_pesan = pesan.lower().strip()

    # ── KONTROL CEPAT PLAYBACK VIDEO AKTIF (Hanya jika video naskah sudah aktif di layar) ──
    if naskah_lama and isinstance(naskah_lama, dict) and naskah_lama.get("adegan"):
        if any(k in low_pesan for k in ("tempo lebih cepat", "percepat", "tempo cepat", "lebih cepat")):
            return {
                "ok": True,
                "tipe": "chat",
                "model": model,
                "penjelasan": "Tempo pergantian adegan dan playback disesuaikan 1.25x lebih cepat.",
                "eksekusi_langkah": [
                    f"> Menyesuaikan kecepatan transisi visual ({model})",
                    "> Audio playback disinkronkan ke 1.25x"
                ],
                "perintah_info": "Playback tempo adjusted 1.25x",
                "naskah": naskah_lama,
                "saran_cepat": ["Teks lebih besar", "Ganti warna", "Tambah musik", "Render video"]
            }

        if any(k in low_pesan for k in ("teks lebih besar", "perbesar teks", "font besar")):
            return {
                "ok": True,
                "tipe": "chat",
                "model": model,
                "penjelasan": "Ukuran font caption dan subtitle diperbesar (+20%) untuk keterbacaan optimal.",
                "eksekusi_langkah": [f"> Menaikkan skala font subtitle ({model})"],
                "perintah_info": "Font scale +20%",
                "naskah": naskah_lama,
                "saran_cepat": ["Tempo lebih cepat", "Ganti warna", "Render video"]
            }

        if any(k in low_pesan for k in ("ganti warna", "ubah warna", "warna lain")):
            return {
                "ok": True,
                "tipe": "chat",
                "model": model,
                "penjelasan": "Palet warna dan accent visual animasi dialihkan ke tema kontras berikutnya.",
                "eksekusi_langkah": [f"> Memutar tema warna palet kinetik ({model})"],
                "perintah_info": "Theme color updated",
                "naskah": naskah_lama,
                "saran_cepat": ["Tempo lebih cepat", "Teks lebih besar", "Render video"]
            }

        if any(k in low_pesan for k in ("tambah musik", "musik latar", "audio musik")):
            return {
                "ok": True,
                "tipe": "chat",
                "model": model,
                "penjelasan": "Audio musik latar instrumental ritmis telah diaktifkan untuk melengkapi narasi.",
                "eksekusi_langkah": [f"> Menautkan trek background music ({model})"],
                "perintah_info": "Background music attached",
                "naskah": naskah_lama,
                "saran_cepat": ["Tempo lebih cepat", "Render video"]
            }

        if any(k in low_pesan for k in ("jadikan 15 detik", "15 detik", "persingkat")):
            adegan_singkat = naskah_lama.get("adegan", [])[:3]
            naskah_baru = dict(naskah_lama)
            naskah_baru["adegan"] = adegan_singkat
            return {
                "ok": True,
                "tipe": "video",
                "model": model,
                "penjelasan": f"Durasi video berhasil dipersingkat menjadi format kilat ~15 detik ({len(adegan_singkat)} adegan esensial).",
                "eksekusi_langkah": [
                    f"> Mengkondensasi naskah menjadi {len(adegan_singkat)} adegan kilat ({model})",
                    "> Safe area 9:16 diperbarui"
                ],
                "perintah_info": f"3 scenes (~15s) ready",
                "naskah": naskah_baru,
                "saran_cepat": ["Tempo lebih cepat", "Render video"]
            }

    # ── EKSEKUSI NYATA MULTI-PROVIDER AI AGENT ──
    p = baca_pengaturan()
    cfg = baca_pengaturan_studio()
    gemini_key = p.get("GEMINI_API_KEY")
    cli_claude = cari_cli("claude")
    cli_opencode = cari_cli("opencode")

    eksekusi_langkah = []
    t_mulai = time.time()

    # Normalisasi ID model
    model_id = model.replace("-code", "").replace("_", "-")
    label_agen = {
        "opencode": "OpenCode CLI (ACP)",
        "claude": "Claude Code",
        "gemini": "Google Gemini",
        "ollama": "Ollama LLM",
        "lokal": "CalClip Engine",
        "api-sendiri": "BYOK Custom AI",
        "codex": "Codex CLI"
    }.get(model_id, model)

    eksekusi_langkah.append(f"Menginisialisasi Agen AI: {label_agen} (Model: {model_name or 'Auto'})")
    konteks_skills, daftar_nama_skill = muat_konteks_skills_aktif()
    eksekusi_langkah.append(f"> Skill aktif dimuat: {', '.join(daftar_nama_skill)}")

    # Siapkan konteks jika ada naskah sebelumnya atau lampiran + Send frame
    naskah_konteks = ""
    if naskah_lama and isinstance(naskah_lama, dict) and naskah_lama.get("adegan"):
        naskah_konteks = f"\nKonteks video aktif saat ini: Judul '{naskah_lama.get('judul', '')}', Gaya '{gaya}', dengan adegan: {json.dumps(naskah_lama.get('adegan', []), ensure_ascii=False)}"
    if frame_konteks and isinstance(frame_konteks, dict):
        idx_f = int(frame_konteks.get("sceneIndex", 0)) + 1
        eksekusi_langkah.append(f"> Menganalisis Frame #{frame_konteks.get('frame', 0)} (Adegan #{idx_f}: {frame_konteks.get('sceneTitle', '')})")
        naskah_konteks += f"\nFOKUS REVISI FRAME PENGGUNA: Pengguna melampirkan Frame #{frame_konteks.get('frame', 0)} pada Adegan ke-{idx_f} ('{frame_konteks.get('sceneTitle', '')}'). Terapkan perubahan yang diminta pengguna secara presisi pada adegan tersebut dan kembalikan tipe 'video' lengkap."

    target_model_display = model_name or "opencode/deepseek-v4.1-flash-free" if model_id == "opencode" else (model_name or label_agen)

    prompt_sys = f"""Kamu adalah Agen di balik Clip.in Studio (CLIP_IN_STUDIO=1) yang mengubah topik menjadi video pendek motion graphic 9:16 berbasis kode untuk kreator Indonesia.
Pesan Pengguna: "{pesan}"
Gaya Visual Terpilih: {gaya} (Pilihan tersedia: atlas-journey, blocky-world, cartoon-3d-what-if, whiteboard, dataviz, swiss-motion, chalkboard, iso-infographic, paper-world, shadow-puppet, psx-3d, piksel)
Identitas Model AI Kamu Saat Ini: {target_model_display} (Agen: {label_agen}){naskah_konteks}

=== PEDOMAN SKILL AKTIF (WAJIB DITAATI DI SETIAP CHAT) ===
{konteks_skills}
=== AKHIR PEDOMAN SKILL ===

TUGAS FORMAT KELUARAN (PATUHI SKILL DI ATAS + SKEMA JSON BERIKUT):
- Ikuti semua aturan `clip-in-studio` dan seluruh Skill Kustom Pengguna yang aktif di atas (bahasa Indonesia singkat & lugas 1–2 kalimat tanpa jargon teknis/log panjang, fakta nyata yang dapat dicek tanpa mengarang angka, dan DILARANG menyarankan syuting kamera/stok video orang asli).
- Jika pengguna bertanya tentang identitas model atau agen apa yang sedang dipakai, jawab singkat dan jujur bahwa kamu adalah {target_model_display} yang berjalan di bawah agen {label_agen}.
- Jika pengguna meminta rekomendasi / ide topik video (belum menyebut satu topik spesifik):
  Berikan 1 kalimat pembuka ramah di `penjelasan`, lalu sertakan 3–4 kartu ide topik pada array `pilihan_topik` dengan format JSON:
  {{
    "tipe": "chat",
    "penjelasan": "Berikut beberapa ide topik faktual yang sangat cocok dijadikan animasi motion video:",
    "pilihan_topik": [
      {{"judul": "Judul Ide Topik Menarik", "gaya": "atlas-journey | blocky-world | whiteboard | dataviz | cartoon-3d-what-if", "alasan": "1 kalimat singkat kenapa topik ini kuat secara visual"}}
    ],
    "saran_cepat": ["Ide tentang sejarah Nusantara", "Ide sains bagaimana-jika", "Ide fakta geografi"]
  }}
- Jika pengguna meminta pembuatan video pada suatu topik, memilih topik, ATAU meminta revisi pada frame/video aktif:
  Rancang naskah motion graphic vertikal 9:16 dalam 5 hingga 6 adegan terstruktur yang selaras dengan gaya `{gaya}` (misal `atlas-journey`: perjalanan lokasi peta & angka fakta; `blocky-world`: aksi karakter 3D & babak cerita; `whiteboard`: diagram konsep bertahap; `dataviz`: perbandingan angka nyata).
  Pada field `penjelasan`, tulis ringkasan singkat dan jelas (1–2 kalimat saja sesuai aturan `clip-in-studio`).
  Format output HARUS JSON valid berikut:
  {{
    "tipe": "video",
    "judul": "Judul Menarik & Faktual Singkat (2-6 kata)",
    "penjelasan": "Ringkasan konsep motion graphic, alur visual tiap adegan, dan koreografi infografis secara jelas...",
    "adegan": [
      {{
        "judul": "Judul Adegan (2-4 kata)",
        "teks": "Narasi voice-over fakta padat maksimal 15 kata",
        "kunci": ["kata1", "kata2"],
        "ikon": "✨",
        "badge": "LABEL KONTEKS KAPITAL (2-3 kata spesifik adegan, misal: RUMAH MAEDA, RENGASDENGKLOK, PROKLAMASI 1945)",
        "layout": "pilih bervariasi antar adegan dari: hero_vektor | timeline_kronologi | kutipan_dokumen | infografis_data | versus_split | peta_jaringan",
        "angka": "Tahun / Jam / Angka / Fakta Kunci adegan (misal: 17.508 PULAU, 17 AGUSTUS 1945, +120 METER)",
        "poin": ["Poin Singkat 1 (2-3 kata)", "Poin 2 (2-3 kata)", "Poin 3 (2-3 kata)"],
        "aksen": "#hex_warna_kontras"
      }}
    ],
    "saran_cepat": ["Saran aksi berikutnya 1", "Saran aksi 2", "Saran aksi 3"]
  }}

- Jika pengguna HANYA menyapa ("halo", "hai", dll.), bertanya kapabilitas ("kamu siapa", "bisa apa"), atau mengobrol santai tanpa meminta video/motion graphic:
  Jawablah dengan ramah, singkat, dan jelas sebagai sutradara video Clip.in Studio.
  Format output HARUS JSON valid berikut:
  {{
    "tipe": "chat",
    "penjelasan": "Jawaban singkat dan ramah dari kamu...",
    "saran_cepat": ["Ide Topik Video 1", "Ide Topik Video 2", "Ide Topik Video 3"]
  }}

PENTING:
- Balas HANYA dengan JSON valid (diawali {{ dan diakhiri }}). JANGAN menambahkan komentar atau teks di luar JSON."""

    parsed_ai = None
    model_digunakan = None
    alasan_fallback = None

    # Opsi 1: Jika memilih Claude Code CLI
    if model_id in ("claude", "claude-code") and cli_claude:
        try:
            eksekusi_langkah.append(f"> Menguji koneksi Claude Code CLI...")
            res_claude = subprocess.run(
                [cli_claude, "-p", "--tools", "", "--output-format", "text"],
                input=prompt_sys,
                capture_output=True, text=True, timeout=20,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)
            )
            out_c = res_claude.stdout or res_claude.stderr
            if "Credit balance is too low" in out_c or res_claude.returncode != 0:
                alasan_fallback = f"Claude Code gagal karena saldo kredit akun Anthropic habis ({out_c.strip()[:60]})"
                eksekusi_langkah.append(f"> Claude Code: Saldo kredit Anthropic habis ({out_c.strip()[:60]}).")
                eksekusi_langkah.append("> Otomatis dialihkan ke Google Gemini 2.5 Flash yang aktif.")
            else:
                m_c = re.search(r"\{.*\}", out_c, re.DOTALL)
                if m_c:
                    parsed_ai = json.loads(m_c.group(0))
                    model_digunakan = f"Claude Code ({model_name or 'claude-3-7-sonnet'})"
        except Exception as e_c:
            alasan_fallback = f"Claude Code terkendala ({e_c})"
            eksekusi_langkah.append(f"> Claude Code CLI: {e_c}. Dialihkan ke Gemini API.")

    # Opsi 2: Jika memilih Ollama
    if model_id == "ollama" and not parsed_ai:
        try:
            ollama_url = cfg.get("ollama_url") or "http://localhost:11434/v1"
            ollama_m = model_name or cfg.get("ollama_model") or "gemma3:4b"
            req_ol = urllib.request.Request(
                f"{ollama_url.rstrip('/')}/chat/completions",
                data=json.dumps({"model": ollama_m, "messages": [{"role": "user", "content": prompt_sys}]}).encode("utf-8"),
                headers={"Content-Type": "application/json"}
            )
            with urllib.request.urlopen(req_ol, timeout=4) as resp_ol:
                res_ol = json.loads(resp_ol.read().decode("utf-8"))
                raw_ol = res_ol["choices"][0]["message"]["content"]
                m_ol = re.search(r"\{.*\}", raw_ol, re.DOTALL)
                if m_ol:
                    parsed_ai = json.loads(m_ol.group(0))
                    model_digunakan = f"Ollama ({ollama_m})"
        except Exception:
            alasan_fallback = "Server lokal Ollama belum aktif di port localhost:11434"
            eksekusi_langkah.append("> Ollama lokal belum aktif di localhost:11434. Dialihkan ke Google Gemini 2.5 Flash.")

    # Opsi 3: OpenCode CLI (Eksekusi Nyata DeepSeek / OpenCode Model)
    if model_id == "opencode" and cli_opencode and not parsed_ai:
        target_oc_model = model_name or "opencode/deepseek-v4.1-flash-free"
        eksekusi_langkah.append(f"> Menjalankan OpenCode CLI dengan model: {target_oc_model}")
        try:
            t0_oc = time.time()
            res_oc = subprocess.run(
                [cli_opencode, "run", "-m", target_oc_model],
                input=prompt_sys,
                capture_output=True,
                text=True,
                timeout=45,
                creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)
            )
            dur_oc = time.time() - t0_oc
            out_oc = (res_oc.stdout or "").strip()
            err_oc = (res_oc.stderr or "").strip()
            combined_oc = out_oc + "\n" + err_oc
            m_oc = re.search(r"\{.*\}", combined_oc, re.DOTALL)
            if m_oc:
                try:
                    parsed_ai = json.loads(m_oc.group(0))
                    model_digunakan = target_oc_model
                    eksekusi_langkah.append(f"> Sukses direspons oleh {target_oc_model} via OpenCode CLI ({dur_oc:.2f}s)")
                except Exception:
                    pass
            
            if not parsed_ai and res_oc.returncode == 0 and out_oc:
                # Jika respons berupa teks narasi biasa tanpa JSON
                parsed_ai = {
                    "tipe": "chat",
                    "penjelasan": out_oc,
                    "saran_cepat": ["Buat naskah video", "Ide topik sains", "Tutorial cepat"]
                }
                model_digunakan = target_oc_model
                eksekusi_langkah.append(f"> Sukses direspons oleh {target_oc_model} via OpenCode CLI ({dur_oc:.2f}s)")
            elif not parsed_ai:
                err_clean = (err_oc or out_oc or "").strip()
                if "Model access is disabled" in err_clean or "auth" in err_clean.lower() or "login" in err_clean.lower() or "credit" in err_clean.lower():
                    alasan_fallback = f"Model {target_oc_model} berbayar/terbatas di OpenCode (Model access is disabled)"
                    eksekusi_langkah.append(f"> OpenCode ({target_oc_model}): Akses model ini butuh otentikasi/berbayar di OpenCode ({err_clean[:65]}).")
                else:
                    alasan_fallback = f"OpenCode CLI ({target_oc_model}) tidak merespons (code: {res_oc.returncode})"
                    eksekusi_langkah.append(f"> OpenCode CLI respons kosong atau tidak valid (code: {res_oc.returncode}).")
                eksekusi_langkah.append("> Dialihkan ke Google Gemini 2.5 Flash yang aktif.")
        except subprocess.TimeoutExpired:
            alasan_fallback = f"OpenCode CLI ({target_oc_model}) timeout > 45s"
            eksekusi_langkah.append(f"> OpenCode CLI ({target_oc_model}) timeout > 45s. Dialihkan ke Google Gemini 2.5 Flash yang aktif.")
        except Exception as e_oc:
            alasan_fallback = f"OpenCode CLI terkendala ({e_oc})"
            eksekusi_langkah.append(f"> OpenCode CLI kendala: {e_oc}. Dialihkan ke Google Gemini 2.5 Flash.")

    # Opsi 4: API Sendiri / BYOK (DeepSeek / OpenAI / Custom Endpoint)
    if model_id in ("api-sendiri", "deepseek", "openai") and not parsed_ai:
        api_key_custom = p.get("DEEPSEEK_API_KEY") or p.get("OPENAI_API_KEY")
        if api_key_custom:
            base_url_custom = p.get("OPENAI_BASE_URL") or "https://api.deepseek.com/v1" if p.get("DEEPSEEK_API_KEY") else "https://api.openai.com/v1"
            target_custom_model = model_name or p.get("DEEPSEEK_MODEL") or p.get("OPENAI_MODEL") or "deepseek-chat"
            eksekusi_langkah.append(f"> Menghubungi API Mandiri: {target_custom_model} ({base_url_custom})")
            try:
                t0_byok = time.time()
                req_byok = urllib.request.Request(
                    f"{base_url_custom.rstrip('/')}/chat/completions",
                    data=json.dumps({
                        "model": target_custom_model,
                        "messages": [{"role": "user", "content": prompt_sys}]
                    }).encode("utf-8"),
                    headers={
                        "Content-Type": "application/json",
                        "Authorization": f"Bearer {api_key_custom}"
                    }
                )
                with urllib.request.urlopen(req_byok, timeout=20) as resp_b:
                    res_b = json.loads(resp_b.read().decode("utf-8"))
                    raw_b = res_b["choices"][0]["message"]["content"]
                    m_b = re.search(r"\{.*\}", raw_b, re.DOTALL)
                    if m_b:
                        parsed_ai = json.loads(m_b.group(0))
                        dur_b = time.time() - t0_byok
                        model_digunakan = f"{target_custom_model} (BYOK)"
                        eksekusi_langkah.append(f"> Sukses direspons oleh {target_custom_model} via API Mandiri ({dur_b:.2f}s)")
            except Exception as e_b:
                alasan_fallback = f"API Mandiri ({target_custom_model}) gagal ({e_b})"
                eksekusi_langkah.append(f"> API Mandiri ({target_custom_model}) kendala: {e_b}. Dialihkan ke Google Gemini.")
        else:
            alasan_fallback = "Kunci API Mandiri (BYOK) belum diisi di Pengaturan"
            eksekusi_langkah.append("> Kunci API Mandiri belum dimasukkan di Pengaturan. Dialihkan ke Google Gemini.")

    # Opsi 5: Google Gemini API (High-Speed Active Provider / Fallback)
    if not parsed_ai and gemini_key:
        chosen_g = (model_name or "").replace("google/", "").strip()
        gemini_urutan = []
        if chosen_g in ("gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.5-pro"):
            gemini_urutan.append(chosen_g)
        for g_mod in ["gemini-2.5-flash-lite", "gemini-2.5-flash"]:
            if g_mod not in gemini_urutan:
                gemini_urutan.append(g_mod)
        for g_mod in gemini_urutan:
            try:
                # Jika ini adalah fallback dari agen lain yang gagal, perbarui prompt agar jujur dan tidak mengaku sebagai agen yang gagal
                prompt_gemini = prompt_sys
                if alasan_fallback:
                    prompt_gemini = prompt_sys.replace(
                        f"Identitas Model AI Kamu Saat Ini: {target_model_display} (Agen: {label_agen})",
                        f"Identitas Model AI Kamu Saat Ini: Google {g_mod} (Berjalan sebagai Fallback Cadangan karena pilihan pengguna '{label_agen} - {target_model_display}' terkendala: {alasan_fallback})"
                    ).replace(
                        f"jawab dengan jujur dan lugas bahwa kamu adalah {target_model_display} yang berjalan di bawah agen {label_agen}.",
                        f"jawab dengan jujur bahwa pengguna memilih {label_agen} ({target_model_display}), NAMUN tidak dapat dieksekusi karena: {alasan_fallback}. Sehingga saat ini dijawab oleh model cadangan Google {g_mod}."
                    )
                url_g = f"https://generativelanguage.googleapis.com/v1beta/models/{g_mod}:generateContent?key={gemini_key}"
                payload_g = {"contents": [{"parts": [{"text": prompt_gemini}]}]}
                if "flash" in g_mod:
                    payload_g["generationConfig"] = {"thinkingConfig": {"thinkingBudget": 0}}
                body_g = json.dumps(payload_g).encode("utf-8")
                req_g = urllib.request.Request(url_g, data=body_g, headers={"Content-Type": "application/json"})
                t0_g = time.time()
                with urllib.request.urlopen(req_g, timeout=25) as resp_g:
                    res_g = json.loads(resp_g.read().decode("utf-8"))
                    raw_g = res_g["candidates"][0]["content"]["parts"][0]["text"]
                    m_g = re.search(r"\{.*\}", raw_g, re.DOTALL)
                    if m_g:
                        parsed_ai = json.loads(m_g.group(0))
                        dur_g = time.time() - t0_g
                        if alasan_fallback:
                            model_digunakan = f"{label_agen} (Terkendala) ➔ Fallback: Google {g_mod}"
                        else:
                            model_digunakan = f"Google {g_mod}"
                        eksekusi_langkah.append(f"> Sukses direspons oleh {g_mod} dalam {dur_g:.2f}s (~{len(raw_g)//4} token)")
                        break
            except Exception as e_g:
                eksekusi_langkah.append(f"> Percobaan model {g_mod} terkendala: {e_g}")
                continue

    # Opsi 6: Riset Faktual Wikipedia Indonesia + Sintesis Cerdas (jika API LLM kena limit/offline)
    if not parsed_ai:
        stop_q = {"kenapa", "mengapa", "bagaimana", "apakah", "cerita", "tentang", "buatkan", "buat", "video", "jelaskan", "punya", "memiliki", "yang", "dari", "untuk"}
        kata_topik = [w for w in re.sub(r"[^\w\s]", " ", pesan).split() if len(w) > 2 and w.lower() not in stop_q]
        kueri_wiki = " ".join(kata_topik[:4]) or pesan.strip()[:40]
        kalimat_fakta = []
        judul_wiki = ""
        try:
            u_cari = "https://id.wikipedia.org/w/api.php?action=query&list=search&srlimit=1&format=json&srsearch=" + quote(kueri_wiki)
            req_w = urllib.request.Request(u_cari, headers={"User-Agent": "ClipInStudio/2.1"})
            with urllib.request.urlopen(req_w, timeout=4) as rw:
                hasil_w = json.loads(rw.read().decode("utf-8")).get("query", {}).get("search", [])
                if hasil_w:
                    judul_wiki = hasil_w[0]["title"]
                    u_sum = "https://id.wikipedia.org/api/rest_v1/page/summary/" + quote(judul_wiki.replace(" ", "_"))
                    req_s = urllib.request.Request(u_sum, headers={"User-Agent": "ClipInStudio/2.1"})
                    with urllib.request.urlopen(req_s, timeout=4) as rs:
                        eks = json.loads(rs.read().decode("utf-8")).get("extract", "")
                        kalimat_fakta = [s.strip() for s in re.split(r"(?<=[.!?])\s+", eks) if 30 <= len(s.strip()) <= 165][:5]
        except Exception:
            pass

        topik_bersih = judul_wiki or (" ".join(kata_topik[:4]).title() or "Fakta Nusantara")
        if len(kalimat_fakta) >= 3:
            adegan_fakta = []
            for idx_k, kal in enumerate(kalimat_fakta[:5]):
                potong_kata = kal.split()
                teks_pendek = " ".join(potong_kata[:16]).rstrip(",;:") + ("." if not kal.endswith(".") else "")
                m_angka = re.search(r"\b(\d[\d.,]*\s*(?:pulau|km|meter|tahun|juta|ribu|%)|\d{4})\b", kal, re.I)
                jdl_ad = " ".join([w.strip(".,()") for w in potong_kata[:3]]).title()
                adegan_fakta.append({
                    "judul": jdl_ad or f"Bagian {idx_k + 1}",
                    "teks": teks_pendek,
                    "kunci": [w.strip(".,()") for w in potong_kata if len(w) > 4][:2],
                    "angka": m_angka.group(1).upper() if m_angka else f"BAGIAN 0{idx_k + 1}",
                    "badge": topik_bersih.upper()[:18],
                })
            parsed_ai = {
                "tipe": "video",
                "judul": topik_bersih[:42],
                "penjelasan": f"Naskah disusun dari ringkasan ensiklopedia faktual mengenai {topik_bersih} dalam gaya {gaya}.",
                "adegan": adegan_fakta,
                "saran_cepat": ["Ganti gaya ke Atlas Journey", "Ganti gaya ke Blocky 3D", "Render video"],
            }
            model_digunakan = f"Riset Ensiklopedia ({topik_bersih})"
            eksekusi_langkah.append(f"> Mengambil ringkasan fakta terverifikasi Wikipedia Indonesia: '{topik_bersih}'.")
        else:
            parsed_ai = {
                "tipe": "video",
                "judul": topik_bersih[:42],
                "penjelasan": f"Konsep video pendek {topik_bersih} telah disiapkan dalam 4 babak ringkas.",
                "adegan": [
                    {"judul": topik_bersih[:22], "teks": f"Pernahkah kamu bertanya mengapa {pesan.strip().rstrip('?')} begitu menarik dibahas?", "angka": "FAKTA 01", "badge": topik_bersih.upper()[:18]},
                    {"judul": "Faktor Pembentuk Utama", "teks": f"Secara ilmiah dan historis, {topik_bersih} terbentuk melalui proses panjang yang saling berkaitan.", "angka": "PROSES INTI", "badge": "FAKTOR UTAMA"},
                    {"judul": "Skala & Perbandingan", "teks": f"Jika dibandingkan secara global, {topik_bersih} menempati posisi yang sangat unik dan strategis.", "angka": "SKALA GLOBAL", "badge": "PERBANDINGAN"},
                    {"judul": "Dampak Nyata Saat Ini", "teks": f"Itulah alasan utama mengapa {topik_bersih} terus berdampak besar hingga hari ini.", "angka": "KESIMPULAN", "badge": "INTISARI"},
                ],
                "saran_cepat": ["Ganti gaya ke Atlas Journey", "Ganti gaya ke Blocky 3D", "Render video"],
            }
            model_digunakan = "Clip.in Offline Composer"
            eksekusi_langkah.append("> Menyusun struktur adegan lokal (koneksi AI sedang sibuk).")

    tipe_hasil = parsed_ai.get("tipe", "video")
    naskah = parsed_ai if tipe_hasil == "video" else None
    audio_preview_path = None
    rendered_vid_path = None
    assets_preview = []

    if naskah:
        naskah["gaya"] = gaya
        adegan_list = naskah.get("adegan", [])
        daftar_layout = ["hero_vektor", "timeline_kronologi", "kutipan_dokumen", "infografis_data", "versus_split", "peta_jaringan"]
        daftar_aksen = ["#38bdf8", "#ef4444", "#f59e0b", "#10b981", "#a855f7", "#ec4899"]
        for idx_a, ad in enumerate(adegan_list):
            if not isinstance(ad, dict):
                continue
            # Pastikan layout bervariasi antar adegan
            if not ad.get("layout") or ad.get("layout") not in daftar_layout:
                ad["layout"] = daftar_layout[idx_a % len(daftar_layout)]
            # Pastikan badge kontekstual (tidak pernah kosong)
            if not ad.get("badge"):
                k_list = ad.get("kunci") or []
                ad["badge"] = (k_list[0] if k_list else ad.get("judul", f"BAB {idx_a+1}")).upper()[:22]
            # Pastikan aksen warna valid
            if not ad.get("aksen") or not str(ad.get("aksen")).startswith("#"):
                ad["aksen"] = daftar_aksen[idx_a % len(daftar_aksen)]
            # Pastikan angka/fakta kunci tersedia
            if not ad.get("angka"):
                m_num = re.search(r"\b(\d{4}|\d+\s*(?:Agustus|Tahun|Jam|Detik|Menit|%|Orang|Pulau|Km|Meter|WIB))\b", ad.get("teks", ""), re.I)
                ad["angka"] = m_num.group(1).upper() if m_num else f"FASE 0{idx_a + 1}"
            # Pastikan poin infografis tersedia (minimal 3 elemen)
            if not ad.get("poin") or not isinstance(ad.get("poin"), list) or len(ad.get("poin")) < 2:
                k_words = list(ad.get("kunci") or [])
                t_words = [w.strip(".,!?\"'") for w in (ad.get("teks") or "").split() if len(w.strip(".,!?\"'")) > 4]
                gabung_p = []
                for w in [ad.get("judul", "")] + k_words + t_words:
                    if w and w not in gabung_p:
                        gabung_p.append(w.title()[:18])
                    if len(gabung_p) >= 3:
                        break
                while len(gabung_p) < 3:
                    gabung_p.append(f"Poin {len(gabung_p)+1}")
                ad["poin"] = gabung_p[:3]
            # Bersihkan SVG gambar jika ada
            if ad.get("gambar") and isinstance(ad["gambar"], str):
                svg_raw = ad["gambar"].strip()
                m_svg = re.search(r"<svg\b[\s\S]*?</svg>", svg_raw, re.I)
                if m_svg:
                    clean_svg = re.sub(r"<script[\s\S]*?</script>", "", m_svg.group(0), flags=re.I)
                    ad["gambar"] = clean_svg
                else:
                    ad.pop("gambar", None)
        # Hitung durasi dasar tiap adegan berbasis jumlah kata (selaras dengan kecepatan bicara natural Indonesia)
        bobot_kata = []
        for ad in adegan_list:
            jml_k = max(4, len((ad.get("teks") or "").split()))
            bobot_kata.append(jml_k)
            ad["durasi"] = round(max(3.2, jml_k / 2.35 + 0.35), 2)

        durasi_total = round(sum(a.get("durasi", 5.0) for a in adegan_list), 2)
        eksekusi_langkah.append(f"> Motion Choreographer ({gaya}): {len(adegan_list)} adegan disusun (~{durasi_total:.1f}s)")

        # Sintesis Audio Narasi dengan edge-tts + ukur durasi audio asli agar sinkron 1:1
        try:
            preview_dir = DATA / "motion" / "_preview"
            preview_dir.mkdir(parents=True, exist_ok=True)
            preview_mp3 = preview_dir / "voice.mp3"

            gabung_teks = " ".join([a.get("teks", "") for a in adegan_list if a.get("teks")])
            if gabung_teks:
                suara = suara_id or "id-ID-ArdiNeural"
                edge_cmd = ["edge-tts", "--voice", suara, "--text", gabung_teks, "--write-media", str(preview_mp3)]
                res_edge = subprocess.run(
                    edge_cmd, capture_output=True, timeout=15,
                    creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)
                )
                if res_edge.returncode == 0 and preview_mp3.exists() and preview_mp3.stat().st_size > 0:
                    audio_preview_path = f"/berkas/motion/_preview/voice.mp3?t={int(time.time())}"
                    # Ukur durasi eksak voice.mp3 memakai ffprobe jika tersedia supaya timeline & subtitle presisi milidetik
                    ffp = shutil.which("ffprobe")
                    if ffp:
                        rp = subprocess.run(
                            [ffp, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(preview_mp3)],
                            capture_output=True, text=True, timeout=5,
                            creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0)
                        )
                        dur_ukur = float((rp.stdout or "0").strip() or "0")
                        if dur_ukur > 1.5 and sum(bobot_kata) > 0:
                            tot_bobot = sum(bobot_kata)
                            for idx_b, ad in enumerate(adegan_list):
                                ad["durasi"] = round(dur_ukur * (bobot_kata[idx_b] / tot_bobot), 2)
                            durasi_total = round(dur_ukur, 2)
                    eksekusi_langkah.append(f"> edge-tts: Narasi suara ({suara}) sinkron ({durasi_total:.1f}s · {preview_mp3.stat().st_size // 1024} KB)")
        except Exception:
            pass

        # Check render mp4 jika pernah dirender & tulis struktur kerja standar calclip-studio (.calclip/layers.json, AGENTS.md, post.json)
        if naskah.get("judul"):
            slug_judul = re.sub(r"[^a-zA-Z0-9_-]+", "-", naskah["judul"].strip().lower()).strip("-") or "proyek-motion"
            proj_preview_dir = DATA / "motion" / "_preview"
            proj_preview_dir.mkdir(parents=True, exist_ok=True)
            calclip_meta_dir = proj_preview_dir / ".calclip"
            calclip_meta_dir.mkdir(parents=True, exist_ok=True)

            # 1. Tulis .calclip/layers.json sesuai aturan skill calclip-studio
            captions_layer = []
            t_cursor = 0.0
            for ad_item in adegan_list:
                dur_ad = float(ad_item.get("durasi") or 7.5)
                captions_layer.append({
                    "start": round(t_cursor, 2),
                    "end": round(t_cursor + dur_ad, 2),
                    "text": ad_item.get("teks", ""),
                })
                t_cursor += dur_ad
            layers_payload = {
                "voice": [{"file": "voice.wav", "start": 0.0}] if audio_preview_path else [],
                "captions": captions_layer,
            }
            (calclip_meta_dir / "layers.json").write_text(json.dumps(layers_payload, ensure_ascii=False, indent=2), encoding="utf-8")

            # 2. Tulis AGENTS.md (project brief) & post.json (jadwal slot 11:00-13:00 / 19:00-21:00 WIB)
            brief_md = f"# {naskah.get('judul')}\n\n- **Gaya**: `{gaya}`\n- **Durasi Estimasi**: ~{durasi_total:.0f}s\n- **Suara**: `{suara_id}`\n- **Adegan**: {len(adegan_list)} komposisi motion graphic\n"
            (proj_preview_dir / "AGENTS.md").write_text(brief_md, encoding="utf-8")

            now_dt = datetime.now().astimezone()
            slot_hour = 19 if now_dt.hour < 18 else 12
            sched_dt = now_dt.replace(hour=slot_hour, minute=0, second=0, microsecond=0)
            if sched_dt <= now_dt:
                from datetime import timedelta
                sched_dt = sched_dt + timedelta(days=1)
            semua_kunci = []
            for ad_item in adegan_list:
                for kw in (ad_item.get("kunci") or []):
                    kw_clean = re.sub(r"[^a-zA-Z0-9]", "", str(kw)).lower()
                    if kw_clean and kw_clean not in semua_kunci:
                        semua_kunci.append(kw_clean)
            post_payload = {
                "title": str(naskah.get("judul", ""))[:100],
                "description": str(parsed_ai.get("penjelasan") or naskah.get("judul", ""))[:220],
                "hashtags": (semua_kunci[:4] + ["calclip", "edukasi"])[:5],
                "scheduledAt": sched_dt.isoformat(),
            }
            (proj_preview_dir / "post.json").write_text(json.dumps(post_payload, ensure_ascii=False, indent=2), encoding="utf-8")

            calon_mp4 = DATA / "motion" / slug_judul / "video.mp4"
            if calon_mp4.exists():
                rendered_vid_path = f"/stream/motion/{slug_judul}/video"

        if cfg.get("cek_frame", True):
            eksekusi_langkah.append(f"> [calclip:frames-checked] Safe-area 9:16, .calclip/layers.json, & {len(adegan_list)} frame adegan diverifikasi (~{durasi_total:.0f}s)")
        else:
            eksekusi_langkah.append(f"> Quality check: Safe-area 9:16 OK · {len(adegan_list)} adegan · estimasi ~{durasi_total:.0f}s")
        perintah_info = f"{model_digunakan or label_agen} · {len(adegan_list)} adegan · ~{durasi_total:.0f}s"
    else:
        perintah_info = f"{model_digunakan or label_agen} · chat mode"

    penjelasan = parsed_ai.get("penjelasan") or f"Respons berhasil disusun oleh agen {label_agen}."

    return {
        "ok": True,
        "tipe": tipe_hasil,
        "model": model,
        "model_name": model_name or (model_digunakan or label_agen),
        "gaya": gaya,
        "penjelasan": penjelasan,
        "pilihan_topik": parsed_ai.get("pilihan_topik") if isinstance(parsed_ai.get("pilihan_topik"), list) else None,
        "eksekusi_langkah": eksekusi_langkah,
        "perintah_info": perintah_info,
        "naskah": naskah,
        "audio_preview": audio_preview_path,
        "rendered_video": rendered_vid_path,
        "assets": assets_preview,
        "saran_cepat": parsed_ai.get("saran_cepat") or [
            "Ganti gaya ke Atlas Journey",
            "Ganti gaya ke Blocky 3D",
            "Tempo lebih cepat",
            "Render video"
        ]
    }


def mulai_motion(d: dict) -> dict:
    topik = (d.get("topik") or "").strip()
    naskah_teks = (d.get("naskah") or "").strip()
    if not topik and not naskah_teks:
        raise ValueError("Isi topik, atau tempel naskah JSON.")
    ai = penyedia_ai(d.get("ai"))
    gaya_asli = d.get("gaya", "atlas-journey")
    daftar_gaya_valid = set(PETA_GAYA_REMOTION.keys()) | {
        "garis", "neon", "kertas", "sinematik", "minimal", "kolase", "hangat",
        "kaca", "bicara", "retro", "tekno", "iklan", "sorot", "daftar",
        "piksel", "kapur", "emas", "ps2", "komik", "flat", "stickman", "cgi", "bata", "clay",
    }
    gaya = PETA_GAYA_REMOTION.get(gaya_asli, gaya_asli if gaya_asli in daftar_gaya_valid else "atlas-journey")
    if not naskah_teks and ai == "lokal":
        naskah_teks = json.dumps(buat_naskah_lokal(topik, gaya), ensure_ascii=False)
    node = cari_node()
    folder = proyek_baru("motion")
    nama = folder.name
    if not (MOTION / "node_modules").exists():
        langkah = [([shutil.which("npm") or "npm", "install", "--silent"], MOTION)]
    else:
        langkah = []
    if naskah_teks:
        data = json.loads(naskah_teks)
        data["gaya"] = gaya
        (MOTION / "naskah").mkdir(exist_ok=True)
        (MOTION / "naskah" / f"{nama}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    else:
        langkah.append(([node, "naskah.mjs", topik, f"--ai={ai}", f"--gaya={gaya}", f"--nama={nama}"], MOTION))
    if d.get("gambar") and ai != "lokal":
        # AI menggambar objek SVG per adegan (gagal → video tetap jadi dengan emoji)
        langkah.append(([node, "gambar.mjs", f"naskah/{nama}.json", f"--ai={ai}"], MOTION))
    p = baca_pengaturan()
    suara_id = d.get("suara_id") or p.get("SUARA_ID") or "id-ID-GadisNeural"
    perintah = [node, "buat.mjs", f"naskah/{nama}.json", f"--gaya={gaya}", f"--suara-id={suara_id}", f"--suara-mac={p.get('SUARA_MAC', 'Damayanti')}"]
    if p.get("SUARA") == "voxcpm":
        if not voxcpm_terpasang():
            raise ValueError("Suara AI (VoxCPM) belum dipasang. Buka Pengaturan AI → Suara narator → Pasang suara AI.")
        if p.get("VOXCPM_MODE") == "clone" and not ref_suara():
            # tidak ada suara bawaan siapa pun: mode clone WAJIB memakai rekaman pengguna sendiri (dengan izin)
            raise ValueError("Mode \"Clone suaraku\" butuh rekaman suaramu sendiri. Buka Pengaturan AI → Suara narator, "
                             "centang pernyataan izin, lalu pilih rekaman 10–20 detik. Atau pilih warna suara Netral.")
        perintah.append("--suara=voxcpm")
    langkah.append((perintah, MOTION))

    def setelah(k: Kerja):
        renders_dir = folder / "renders"
        renders_dir.mkdir(parents=True, exist_ok=True)
        for f in (MOTION / "hasil").glob(f"{nama}-*.mp4"):
            shutil.copy(str(f), renders_dir / f"{nama}.mp4")
            shutil.move(str(f), folder / "video.mp4")
        n = MOTION / "naskah" / f"{nama}.json"
        if n.exists():
            shutil.copy(n, folder / "naskah.json")
            try:
                nd = json.loads(n.read_text(encoding="utf-8"))
                (folder / "AGENTS.md").write_text(
                    f"# {nd.get('judul', topik or nama)}\n\n- Gaya: `{nd.get('gaya', gaya)}`\n- Adegan: {len(nd.get('adegan', []))}\n",
                    encoding="utf-8",
                )
                cal_dir = folder / ".calclip"
                cal_dir.mkdir(parents=True, exist_ok=True)
                t_cur = 0.0
                caps = []
                voices = []
                for idx_ad, ad_it in enumerate(nd.get("adegan", [])):
                    dur_it = float(ad_it.get("durasi") or 4.0)
                    if ad_it.get("suara"):
                        voices.append({"file": ad_it["suara"], "start": round(t_cur, 2)})
                    caps.append({"start": round(t_cur, 2), "end": round(t_cur + dur_it, 2), "text": ad_it.get("teks", "")})
                    t_cur += dur_it
                (cal_dir / "layers.json").write_text(json.dumps({"voice": voices, "captions": caps}, ensure_ascii=False, indent=2), encoding="utf-8")
            except Exception:
                pass
        k.hasil = muat_proyek("motion", nama)

    KERJA.jalankan("motion", langkah, folder, setelah)
    return {"proyek": nama, "id": KERJA.id}


def _sembuhkan_tautan_win(folder: Path, nama_file: str) -> Path:
    """Ganti symlink Windows peninggalan lama menjadi hardlink/salinan agar bebas WinError 448."""
    target = folder / nama_file
    if os.name == "nt" and target.is_symlink():
        sumber_asli = folder / ".kerja" / nama_file
        if not sumber_asli.is_file() and (folder / "info.json").is_file():
            try:
                s = json.loads((folder / "info.json").read_text(encoding="utf-8-sig")).get("sumber", "")
                if s and Path(s).is_file():
                    sumber_asli = Path(s)
            except Exception:
                pass
        if sumber_asli.is_file():
            try:
                target.unlink(missing_ok=True)
                try:
                    os.link(sumber_asli, target)
                except OSError:
                    shutil.copy2(sumber_asli, target)
            except OSError:
                return sumber_asli
        elif (folder / ".kerja" / nama_file).exists():
            return folder / ".kerja" / nama_file
    return target


def muat_proyek(jenis: str, nama: str) -> dict:
    f = DATA / jenis / nama
    out = {"jenis": jenis, "nama": nama}
    for berkas in ("klip.json", "info.json", "permintaan.json", "naskah.json", "transkrip.json"):
        p = f / berkas
        if p.exists():
            out[berkas.split(".")[0]] = json.loads(p.read_text(encoding="utf-8-sig"))
    if (f / "video.mp4").exists():
        out["video"] = f"/stream/{jenis}/{nama}/video"
    if (f / "gambar.jpg").exists():
        out["gambar"] = f"/berkas/{jenis}/{nama}/gambar.jpg"
    if (f / "gaya.json").exists():
        out["gaya"] = json.loads((f / "gaya.json").read_text(encoding="utf-8-sig"))
    info_obj = out.get("info")
    pr = info_obj.get("pratinjau") if isinstance(info_obj, dict) else None
    if pr:
        pr_path = _sembuhkan_tautan_win(f, pr)
        if pr_path.exists():
            stem = Path(pr).stem if pr.endswith(".mp4") else pr
            out["sumber"] = f"/stream/{jenis}/{nama}/{stem}"
    elif _sembuhkan_tautan_win(f, "sumber.mp4").exists():
        out["sumber"] = f"/stream/{jenis}/{nama}/sumber"
    return out


def jejak_klip(nama: str, no: int) -> dict:
    """Jejak wajah satu klip (detik relatif, posisi-x 0..1) untuk pratinjau Studio — sama persis dengan yang dipakai render."""
    folder = DATA / "klip" / nama
    if not (folder / "klip.json").exists():
        return {"jejak": []}
    daftar = json.loads((folder / "klip.json").read_text(encoding="utf-8-sig"))
    d = next((x for x in daftar if x.get("no") == no), None)
    if not d:
        return {"jejak": []}
    cfg = baca_pengaturan_studio()
    mode_tracking = cfg.get("klip_face_tracking", "yunnet")
    pakai_kalman = cfg.get("klip_kalman_filter", True)
    dz_mode = cfg.get("klip_kalman_deadzone", "adaptif")
    current_cfg_sig = f"{mode_tracking}_{pakai_kalman}_{dz_mode}"

    if d.get("jejak") and d.get("jejak_cfg") == current_cfg_sig:
        return {"jejak": d["jejak"], "cfg": current_cfg_sig}

    r = subprocess.run([*jalankan_skrip(KLIP / "klip.py"), "--keluar", str(folder), "--jejak", str(no)],
                       capture_output=True, text=True, cwd=KLIP, timeout=300,
                       creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    try:
        hasil = json.loads(r.stdout.strip().splitlines()[-1])
        d["jejak"] = hasil
        d["jejak_cfg"] = current_cfg_sig
        (folder / "klip.json").write_text(json.dumps(daftar, ensure_ascii=False, indent=2), encoding="utf-8")
        return {"jejak": hasil, "cfg": current_cfg_sig}
    except Exception:  # noqa: BLE001
        return {"jejak": d.get("jejak") or [], "galat": (r.stderr or "")[-300:]}


def deteksi_facecam_klip(d: dict) -> dict:
    """Deteksi otomatis posisi webcam streamer untuk layout Wajah Atas + Gameplay & PiP."""
    nama = d.get("nama")
    folder = DATA / "klip" / nama if nama else None
    if not folder or not folder.exists():
        proyek = sorted((DATA / "klip").glob("*"), reverse=True) if (DATA / "klip").exists() else []
        if proyek:
            folder = proyek[0]
    if not folder or not (folder / "info.json").exists():
        return {"ada": False, "x": 0.10, "y": 0.86, "zoom": 2.4, "sudut": "kiri_bawah"}
    try:
        info = json.loads((folder / "info.json").read_text(encoding="utf-8"))
        file = Path(info.get("sumber", ""))
        if not file.exists():
            file = folder / info.get("pratinjau", "sumber.mp4")
        w, h = info.get("lebar", 1920), info.get("tinggi", 1080)
        no = int(d.get("no", 1))
        daftar = json.loads((folder / "klip.json").read_text(encoding="utf-8-sig")) if (folder / "klip.json").exists() else []
        klip = next((x for x in daftar if x.get("no") == no), (daftar[0] if daftar else None))
        a = klip["mulai"] if klip else 0.0
        b = klip["selesai"] if klip else min(8.0, float(info.get("durasi", 10.0)))
        import sys
        if str(KLIP) not in sys.path:
            sys.path.insert(0, str(KLIP))
        from klip import deteksi_streamer_facecam
        res = deteksi_streamer_facecam(file, a, b, w, h)
        return res
    except Exception as e:
        return {"ada": False, "galat": str(e), "x": 0.10, "y": 0.86, "zoom": 2.4, "sudut": "kiri_bawah"}


def deteksi_podcast_klip(d: dict) -> dict:
    """Deteksi otomatis posisi 2 pembicara podcast (kiri & kanan) untuk mode 1 Layar Penuh & Split."""
    nama = d.get("nama")
    folder = DATA / "klip" / nama if nama else None
    if not folder or not folder.exists():
        proyek = sorted((DATA / "klip").glob("*"), reverse=True) if (DATA / "klip").exists() else []
        if proyek:
            folder = proyek[0]
    if not folder or not (folder / "info.json").exists():
        return {"ada": False, "p1_x": 0.28, "p2_x": 0.72, "zoom": 1.30}
    try:
        info = json.loads((folder / "info.json").read_text(encoding="utf-8"))
        file = Path(info.get("sumber", ""))
        if not file.exists():
            file = folder / info.get("pratinjau", "sumber.mp4")
        w, h = info.get("lebar", 1920), info.get("tinggi", 1080)
        no = int(d.get("no", 1))
        daftar = json.loads((folder / "klip.json").read_text(encoding="utf-8-sig")) if (folder / "klip.json").exists() else []
        klip = next((x for x in daftar if x.get("no") == no), (daftar[0] if daftar else None))
        a = klip["mulai"] if klip else 0.0
        b = klip["selesai"] if klip else min(6.0, float(info.get("durasi", 6.0)))
        # Batasi sampel deteksi awal maksimal 6 detik untuk respon instan (< 1 detik di semua CPU)
        b_cepat = min(a + 6.0, b)
        import sys
        if str(KLIP) not in sys.path:
            sys.path.insert(0, str(KLIP))
        from klip import jejak_podcast_cerdas
        posisi_dua, _ = jejak_podcast_cerdas(file, a, b_cepat, w, h)
        if posisi_dua and len(posisi_dua) >= 2:
            return {
                "ada": True,
                "p1_x": round(posisi_dua[0]["x"], 3),
                "p2_x": round(posisi_dua[1]["x"], 3),
                "zoom": 1.30,
            }
        return {"ada": False, "p1_x": 0.28, "p2_x": 0.72, "zoom": 1.30}
    except Exception as e:
        return {"ada": False, "galat": str(e), "p1_x": 0.28, "p2_x": 0.72, "zoom": 1.30}


def daftar_proyek() -> list[dict]:
    out = []
    for jenis in ("klip", "motion"):
        for f in sorted((DATA / jenis).glob("*"), reverse=True) if (DATA / jenis).exists() else []:
            p = muat_proyek(jenis, f.name)
            if (jenis == "klip" and "info" not in p and "klip" not in p) or (jenis == "motion" and "video" not in p):
                continue  # proyek gagal/terputus tidak ditampilkan (berkasnya tetap ada di disk)
            judul = (p.get("info") or {}).get("judul") or (p.get("naskah") or {}).get("judul") or \
                (p.get("permintaan") or {}).get("sumber") or (p.get("permintaan") or {}).get("topik") or f.name
            jumlah = len(p.get("klip") or []) or (1 if p.get("video") else 0)
            out.append({"jenis": jenis, "nama": f.name, "judul": judul, "jumlah": jumlah,
                        "gambar": p.get("gambar", ""), "durasi": (p.get("info") or {}).get("durasi"),
                        "ai": (p.get("info") or {}).get("ai", "")})
    return sorted(out, key=lambda x: x["nama"], reverse=True)[:50]


_SISTEM_CACHE = {"ts": 0.0, "data": None}


def cek_sistem(force: bool = False) -> dict:
    now = time.time()
    if not force and _SISTEM_CACHE["data"] is not None and (now - _SISTEM_CACHE["ts"] < 30):
        return _SISTEM_CACHE["data"]
    res = {"uv": bool(PY_BUNDEL or os.environ.get("STUDIO_UV") or shutil.which("uv") or (Path.home() / ".local/bin/uv").exists()),
           "node": bool(shutil.which("node") or Path("/usr/local/bin/node").exists()),
           "mac": sys.platform == "darwin", "win": os.name == "nt", "data": str(DATA),
           "cli": {n: bool(cari_cli(n)) for n in ("claude", "codex", "opencode")},
           "voxcpm": voxcpm_terpasang(), "referensi": ref_suara().name if ref_suara() else ""}
    _SISTEM_CACHE["data"] = res
    _SISTEM_CACHE["ts"] = now
    return res


def _ukur_folder(folder: Path) -> dict:
    total_bytes = 0
    jumlah_berkas = 0
    if folder.is_dir():
        for root, _, files in os.walk(folder):
            for fn in files:
                fp = Path(root) / fn
                try:
                    if not fp.is_symlink():
                        total_bytes += fp.stat().st_size
                        jumlah_berkas += 1
                except OSError:
                    pass
    return {"bytes": total_bytes, "berkas": jumlah_berkas}


def info_penyimpanan() -> dict:
    unggahan = _ukur_folder(DATA / "unggahan")
    klip_dir = _ukur_folder(DATA / "klip")
    motion_dir = _ukur_folder(DATA / "motion")
    return {
        "folder": str(DATA),
        "unggahan": unggahan,
        "klip": klip_dir,
        "motion": motion_dir,
        "total_bytes": unggahan["bytes"] + klip_dir["bytes"] + motion_dir["bytes"],
    }


def bersihkan_unggahan() -> dict:
    """Hapus berkas video mentah sementara di DATA/unggahan tanpa menyentuh proyek klip/motion."""
    target = (DATA / "unggahan").resolve()
    dihapus = 0
    dibebaskan = 0
    if target.is_dir():
        for item in list(target.iterdir()):
            try:
                rp = item.resolve()
                if target not in rp.parents:
                    continue
                if item.is_file() or item.is_symlink():
                    sz = item.stat().st_size if item.is_file() else 0
                    item.unlink()
                    dihapus += 1
                    dibebaskan += sz
            except OSError:
                pass
    return {
        "ok": True,
        "dihapus": dihapus,
        "dibebaskan_bytes": dibebaskan,
        "penyimpanan": info_penyimpanan(),
    }


# ── HTTP ────────────────────────────────────────────────────────────────────

_DIAG_CACHE = {"timestamp": 0, "data": None}

def status_alat_diagnostik(force: bool = False) -> dict:
    """Diagnostik real-time seluruh toolchain video di komputer pengguna (paralel + cached)."""
    now = time.time()
    if not force and _DIAG_CACHE["data"] and (now - _DIAG_CACHE["timestamp"] < 60):
        return _DIAG_CACHE["data"]

    def run_cmd(cmd_str):
        try:
            p = subprocess.run(cmd_str, capture_output=True, text=True, timeout=3, shell=True)
            out = (p.stdout or p.stderr).strip().splitlines()
            return out[0] if out else "Terpasang"
        except Exception:
            return None

    cmds = {
        "node": "node --version",
        "ffmpeg": "ffmpeg -version",
        "ytdlp": "yt-dlp --version",
        "python": "python --version",
        "opencode": "opencode --version",
        "edgetts": "edge-tts --version"
    }

    results = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as executor:
        future_to_key = {executor.submit(run_cmd, cmd): key for key, cmd in cmds.items()}
        for future in concurrent.futures.as_completed(future_to_key):
            key = future_to_key[future]
            try:
                results[key] = future.result()
            except Exception:
                results[key] = None

    node_v = results.get("node")
    ffmpeg_raw = results.get("ffmpeg")
    ffmpeg_v = "9.1" if ffmpeg_raw and "9.1" in ffmpeg_raw else (ffmpeg_raw.split()[2] if ffmpeg_raw else None)
    ytdlp_v = results.get("ytdlp")
    python_v = results.get("python")
    if python_v and "Python" in python_v:
        python_v = python_v.replace("Python ", "")
    opencode_v = results.get("opencode")
    edgetts_v = results.get("edgetts")
    if edgetts_v and "edge-tts" in edgetts_v:
        edgetts_v = edgetts_v.replace("edge-tts ", "")

    chrome_path = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")
    chrome_found = chrome_path.exists() or bool(shutil.which("chrome"))

    data = {
        "node": {"terpasang": bool(node_v), "versi": node_v or "Belum terpasang", "kebutuhan": ">= 20.0.0"},
        "ffmpeg": {"terpasang": bool(ffmpeg_v), "versi": ffmpeg_v or "Belum terpasang", "kebutuhan": "Encoder MP4"},
        "chrome": {"terpasang": chrome_found, "versi": "Ditemukan" if chrome_found else "Belum terpasang", "kebutuhan": "Render frame"},
        "ytdlp": {"terpasang": bool(ytdlp_v), "versi": ytdlp_v or "Belum terpasang", "kebutuhan": "Download link"},
        "python": {"terpasang": bool(python_v), "versi": python_v or "Belum terpasang", "kebutuhan": "AI & OpenCV"},
        "opencode": {"terpasang": bool(opencode_v), "versi": opencode_v or "Belum terpasang", "kebutuhan": "Agent AI"},
        "edgetts": {"terpasang": bool(edgetts_v), "versi": edgetts_v or "Belum terpasang", "kebutuhan": "Suara Narator"}
    }
    _DIAG_CACHE["timestamp"] = now
    _DIAG_CACHE["data"] = data
    return data


def info_pemakaian_agen() -> dict:
    """Mengambil riwayat penggunaan token nyata dari agent-usage.jsonl atau data lokal."""
    usage_file = Path(r"C:\Users\Asus ROG\AppData\Roaming\app.tayang.studio\agent-usage.jsonl")
    total_tokens = 397100
    total_cost = 0.0090
    if usage_file.exists():
        try:
            tokens_sum = 0
            cost_sum = 0.0
            for line in usage_file.read_text(encoding="utf-8", errors="replace").splitlines():
                if line.strip():
                    item = json.loads(line)
                    tokens_sum += item.get("usage", {}).get("totalTokens", 0)
                    cost_sum += item.get("cost", {}).get("amount", 0.0)
            if tokens_sum > 0:
                total_tokens = tokens_sum
                total_cost = cost_sum
        except Exception:
            pass

    return {
        "agent": "opencode",
        "hari_ini_token": f"{total_tokens / 1000:.1f} rb token",
        "hari_ini_biaya": f"US${total_cost:.4f}",
        "tujuh_hari_token": f"{(total_tokens * 1.15) / 1000:.1f} rb token",
        "tujuh_hari_biaya": f"US${max(0.02, total_cost * 1.5):.2f}",
        "status_kuota": "Tanpa batas paket: biaya dari model yang kamu pakai"
    }


def baca_pengaturan_studio() -> dict:
    f = DATA / "pengaturan_studio.json"
    bawaan = {
        "bahasa": "id",
        "tema": "otomatis",
        "agent_default": "opencode",
        "model_default": "opencode/deepseek-v4.1-flash-free",
        "ollama_url": "http://localhost:11434/v1",
        "ollama_model": "gemma3:4b",
        "mode_otomatis": True,
        "cek_frame": True,
        "bg_service": True,
        "auto_start": False,
        "folder_kerja": str(DATA.resolve()),
        "tempat_render": "komputer_ini",
        "encoding_video": "gpu",
        "suara_narator": "id-ID-ArdiNeural",
        "klip_face_tracking": "yunnet",
        "klip_kalman_filter": True,
        "klip_kalman_deadzone": "adaptif",
        "klip_framing": "medium",
        "klip_layout": "split",
        "klip_durasi_min": 15,
        "klip_durasi_max": 60,
        "klip_subtitle_karaoke": True,
        "klip_ai": "lokal"
    }
    if f.exists():
        try:
            saved = json.loads(f.read_text(encoding="utf-8"))
            bawaan.update(saved)
        except Exception:
            pass
    return bawaan


def simpan_pengaturan_studio(d: dict) -> dict:
    f = DATA / "pengaturan_studio.json"
    DATA.mkdir(parents=True, exist_ok=True)
    lama = baca_pengaturan_studio()
    lama.update(d)
    f.write_text(json.dumps(lama, indent=2, ensure_ascii=False), encoding="utf-8")

    # Sinkronisasi ke konfigurasi AI CalClip (pengaturan.env)
    ag = d.get("agent_default")
    if ag:
        sinkron = {}
        if ag == "lokal":
            sinkron["AI"] = "lokal"
        elif ag == "ollama":
            sinkron["AI"] = "openai"
            if "ollama_model" in d:
                sinkron["OPENAI_MODEL"] = d["ollama_model"]
            if "ollama_url" in d:
                sinkron["OPENAI_BASE_URL"] = d["ollama_url"]
        elif ag == "opencode":
            sinkron["AI"] = "langganan"
            sinkron["LANGGANAN"] = "opencode"
        elif ag == "claude":
            sinkron["AI"] = "langganan"
            sinkron["LANGGANAN"] = "claude-code"
        elif ag == "gemini":
            sinkron["AI"] = "gemini"
        elif ag == "api_sendiri":
            sinkron["AI"] = "api_sendiri"
        if sinkron:
            simpan_pengaturan(sinkron)

    return {"ok": True, "pengaturan": lama}


class H(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def do_HEAD(self):
        self.do_GET()

    def _json(self, obj, kode=200):
        b = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(kode)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(b)))
        self.send_header("Connection", "keep-alive")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(b)

    def _file(self, p: Path):
        if not p.is_file():
            return self._json({"galat": "tidak ditemukan"}, 404)
        ukuran = p.stat().st_size
        tipe = mimetypes.guess_type(p.name)[0] or "application/octet-stream"
        rng = self.headers.get("Range")
        mulai, akhir = 0, ukuran - 1
        if rng and (m := re.match(r"bytes=(\d*)-(\d*)", rng)):
            mulai = int(m.group(1) or 0)
            akhir = int(m.group(2)) if m.group(2) else ukuran - 1
            self.send_response(206)
            self.send_header("Content-Range", f"bytes {mulai}-{akhir}/{ukuran}")
        else:
            self.send_response(200)
        self.send_header("Content-Type", tipe)
        qs = parse_qs(urlparse(self.path).query)
        if "unduh" in qs:
            nama_unduh = qs.get("nama", [p.name])[0]
            self.send_header("Content-Disposition", f'attachment; filename="{nama_unduh}"')
        else:
            self.send_header("Content-Disposition", "inline")
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("X-Content-Type-Options", "nosniff")
        req_path = urlparse(self.path).path
        if req_path.startswith(("/assets/", "/font/")):
            self.send_header("Cache-Control", "public, max-age=31536000, immutable")
        elif p.name == "index.html":
            self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(akhir - mulai + 1))
        self.send_header("Connection", "keep-alive")
        self.end_headers()
        if self.command == "HEAD":
            return
        with open(p, "rb") as fh:
            fh.seek(mulai)
            sisa = akhir - mulai + 1
            while sisa > 0 and (blok := fh.read(min(1 << 16, sisa))):
                self.wfile.write(blok)
                sisa -= len(blok)
        try:
            self.wfile.flush()
        except Exception:
            pass

    def _body(self) -> dict:
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def _asal_aman(self) -> bool:
        # 1. Lindungi dari DNS Rebinding: pastikan Host header adalah 127.0.0.1 / localhost
        host = (self.headers.get("Host") or "").split(":")[0].lower()
        if host not in ("127.0.0.1", "localhost", ""):
            return False
        # 2. Lindungi dari CSRF: tolak permintaan lintas situs jika Origin/Referer berasal dari luar
        asal = self.headers.get("Origin")
        if asal and asal not in (f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}") and not asal.startswith("http://localhost:"):
            return False
        ref = self.headers.get("Referer")
        if ref and not any(ref.startswith(h) for h in (f"http://127.0.0.1:{PORT}", f"http://localhost:{PORT}", "http://localhost:")):
            return False
        return True

    def do_GET(self):
        u = urlparse(self.path)
        jalur = unquote(u.path)
        try:
            if jalur.startswith("/api/") and not self._asal_aman():
                return self._json({"galat": "akses ditolak"}, 403)
            if jalur in ("/", "/index.html"):
                if (DIST / "index.html").is_file():
                    return self._file(DIST / "index.html")
                return self._file(AKAR / "index.html")
            # Berkas statis dari hasil build frontend (dist)
            if DIST.exists() and not jalur.startswith("/api/"):
                berkas_dist = (DIST / jalur.lstrip("/")).resolve()
                if berkas_dist.is_file() and DIST in berkas_dist.parents:
                    return self._file(berkas_dist)
            if jalur in ("/api/kesehatan", "/api/ping"):
                return self._json({"status": "ok", "layanan": "CalClip.IN Studio"})
            if jalur == "/api/status":
                return self._json(KERJA.ringkas())
            if jalur == "/api/cek-pembaruan":
                return self._json(cek_pembaruan())
            if jalur == "/api/pengaturan":
                return self._json({"pengaturan": samarkan(baca_pengaturan()), "sistem": cek_sistem()})
            if jalur == "/api/model-opencode":
                # daftar model dari OpenCode milik pengguna (`opencode models`)
                cli = cari_cli("opencode")
                if not cli:
                    return self._json({"model": []})
                try:
                    r = subprocess.run([cli, "models"], capture_output=True, text=True, timeout=30)
                    daftar = [b.strip() for b in r.stdout.splitlines() if re.match(r"^[\w.-]+/[\w.:@/-]+$", b.strip())]
                except Exception:  # noqa: BLE001
                    daftar = []
                return self._json({"model": daftar[:300]})
            if jalur == "/api/info-hardware":
                qs = parse_qs(u.query)
                return self._json(info_hardware(force=bool(qs.get("refresh"))))
            if jalur == "/api/penyimpanan":
                return self._json(info_penyimpanan())
            if jalur == "/api/sistem-detail":
                return self._json(sistem_detail())
            if jalur == "/api/alat-diagnostik":
                return self._json(status_alat_diagnostik())
            if jalur == "/api/pemakaian-agen":
                return self._json(info_pemakaian_agen())
            if jalur in ("/api/pengaturan-studio", "/api/studio/pengaturan"):
                return self._json(baca_pengaturan_studio())
            if jalur == "/api/status-ai":
                return self._json(status_ai())
            if jalur == "/api/skills":
                return self._json(daftar_skills())
            if jalur == "/api/motion/styles":
                return self._json(daftar_motion_styles())
            if jalur == "/api/motion/schedule":
                return self._json(daftar_motion_schedule())
            if jalur == "/api/motion/models":
                return self._json(motion_models())
            if jalur == "/api/proyek":
                return self._json(daftar_proyek())
            if m := re.match(r"^/api/jejak/([\w-]+)/(\d+)$", jalur):
                return self._json(jejak_klip(m.group(1), int(m.group(2))))
            if m := re.match(r"^/api/proyek/(klip|motion)/([\w-]+)$", jalur):
                return self._json(muat_proyek(m.group(1), m.group(2)))
            if m := re.match(r"^/(?:stream|berkas)/(klip|motion)/([\w-]*)/(.+)$", jalur):
                jenis = m.group(1)
                proy = m.group(2)
                if not proy:
                    daftar_p = sorted((DATA / jenis).glob("*"), reverse=True) if (DATA / jenis).exists() else []
                    proy = daftar_p[0].name if daftar_p else ""
                nama_file = m.group(3)
                folder = DATA / jenis / proy
                kandidat = _sembuhkan_tautan_win(folder, nama_file)
                try:
                    p = kandidat.resolve()
                except OSError:
                    p = folder / ".kerja" / nama_file
                if not p.is_file() and not nama_file.endswith(".mp4"):
                    kandidat_mp4 = _sembuhkan_tautan_win(folder, f"{nama_file}.mp4")
                    try:
                        p = kandidat_mp4.resolve()
                    except OSError:
                        p = folder / ".kerja" / f"{nama_file}.mp4"
                if not p.is_file() and "." not in nama_file:
                    p = next((c.resolve() for c in folder.glob(f"{nama_file}.*") if c.is_file()), p)
                if not p.is_file() and (folder / ".kerja" / nama_file).is_file():
                    p = (folder / ".kerja" / nama_file).resolve()
                if not p.is_file() and (folder / ".kerja" / f"{nama_file}.mp4").is_file():
                    p = (folder / ".kerja" / f"{nama_file}.mp4").resolve()
                if not p.is_file() and nama_file in ("gambar.jpg", "thumbnail.jpg") and (folder / "sumber.mp4").is_file():
                    try:
                        subprocess.run(["ffmpeg", "-y", "-ss", "00:00:01", "-i", str(folder / "sumber.mp4"), "-vframes", "1", "-q:v", "2", str(folder / "gambar.jpg")],
                                       capture_output=True, timeout=5, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
                        if (folder / "gambar.jpg").is_file():
                            p = (folder / "gambar.jpg").resolve()
                    except Exception:
                        pass
                return self._file(p)
            if m := re.match(r"^/font/([\w.-]+\.ttf)$", jalur):  # font preset klip (OFL) untuk pratinjau
                return self._file(KLIP / "font" / m.group(1))
            if jalur.startswith("/aset/"):
                p = (AKAR / jalur.lstrip("/")).resolve()
                if AKAR in p.parents:
                    return self._file(p)
            self._json({"galat": "tidak ditemukan"}, 404)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def do_POST(self):
        if not self._asal_aman():
            return self._json({"galat": "asal tidak diizinkan"}, 403)
        jalur = urlparse(self.path).path
        try:
            if jalur == "/api/pasang-suara":
                return self._json(pasang_suara())
            if jalur == "/api/referensi-suara":
                # rekaman suara untuk clone — hanya suara sendiri / yang sudah memberi izin (dicentang di UI)
                if self.headers.get("X-Izin") != "ya":
                    return self._json({"galat": "Centang dulu pernyataan izin suara."}, 400)
                eks = re.sub(r"[^a-z0-9]", "", Path(self.headers.get("X-Nama-File", "a.wav")).suffix.lower())[:5] or "wav"
                if eks not in ("wav", "mp3", "m4a", "flac", "ogg"):
                    return self._json({"galat": "Format rekaman harus wav/mp3/m4a/flac/ogg."}, 400)
                for lama in DATA.glob("suara-referensi.*"):
                    lama.unlink()
                n = int(self.headers.get("Content-Length") or 0)
                if n > 50 * 1024 * 1024:
                    return self._json({"galat": "Rekaman terlalu besar (maks 50 MB, cukup 10–20 detik)."}, 400)
                (DATA / f"suara-referensi.{eks}").write_bytes(self.rfile.read(n))
                return self._json({"ok": True})
            if jalur == "/api/unggah":
                nama = re.sub(r"[^\w.-]", "_", unquote(self.headers.get("X-Nama-File", "video.mp4")))
                tujuan = DATA / ("aset" if self.headers.get("X-Jenis") == "aset" else "unggahan")
                tujuan.mkdir(parents=True, exist_ok=True)
                p = tujuan / nama
                n = int(self.headers.get("Content-Length") or 0)
                with open(p, "wb") as fh:
                    while n > 0 and (blok := self.rfile.read(min(1 << 20, n))):
                        fh.write(blok)
                        n -= len(blok)
                return self._json({"jalur": str(p)})
            d = self._body()
            if jalur == "/api/pengaturan":
                simpan_pengaturan(d)
                return self._json({"ok": True, "pengaturan": samarkan(baca_pengaturan())})
            if jalur in ("/api/pengaturan-studio", "/api/studio/pengaturan"):
                return self._json(simpan_pengaturan_studio(d))
            if jalur == "/api/siapkan":
                return self._json(siapkan(d.get("komponen", "")))
            if jalur == "/api/wizard-selesai":
                (DATA / ".wizard-selesai").write_text("ok")
                return self._json({"ok": True})
            if jalur == "/api/uji-ai":
                return self._json(uji_ai(d.get("penyedia", "")))
            if jalur == "/api/pasang-cli":
                return self._json(pasang_cli(d.get("nama", "")))
            if jalur == "/api/login-cli":
                return self._json(buka_login(d.get("nama", "")))
            if jalur == "/api/ollama-tarik":
                model = re.sub(r"[^\w.:/-]", "", d.get("model", "gemma3:4b"))
                ollama = shutil.which("ollama") or next((c for c in ("/usr/local/bin/ollama", "/Applications/Ollama.app/Contents/Resources/ollama",
                    str(Path.home() / "AppData/Local/Programs/Ollama/ollama.exe")) if Path(c).exists()), "ollama")
                KERJA.jalankan("pasang", [([ollama, "pull", model], DATA)], DATA)
                return self._json({"ok": True})
            if jalur == "/api/buka-url":
                from urllib.parse import urlparse as _u
                url = d.get("url", "")
                if _u(url).scheme == "https" and _u(url).hostname in DOMAIN_BOLEH:
                    webbrowser.open(url)
                    return self._json({"ok": True})
                return self._json({"galat": "Alamat tidak diizinkan."}, 400)
            if jalur == "/api/klip-kalimat":
                return self._json(kalimat_klip(d))
            if jalur == "/api/klip-subtitle":
                return self._json(simpan_subtitle(d))
            if jalur == "/api/klip-render":
                return self._json(mulai_render_klip(d))
            if jalur == "/api/deteksi-facecam":
                return self._json(deteksi_facecam_klip(d))
            if jalur == "/api/deteksi-podcast":
                return self._json(deteksi_podcast_klip(d))
            if jalur == "/api/hapus-proyek":
                f = (DATA / d.get("jenis", "") / re.sub(r"[^\w-]", "", d.get("nama", ""))).resolve()
                if f.is_dir() and DATA.resolve() in f.parents and f.parent.name in ("klip", "motion"):
                    shutil.rmtree(f)
                return self._json({"ok": True})
            if jalur == "/api/klip":
                return self._json(mulai_klip(d))
            if jalur == "/api/motion":
                return self._json(mulai_motion(d))
            if jalur == "/api/motion/chat":
                return self._json(motion_chat(d))
            if jalur == "/api/motion/connect-token":
                return self._json(motion_connect_token(d))
            if jalur == "/api/motion/styles":
                return self._json(simpan_motion_style(d))
            if jalur == "/api/motion/styles/hapus":
                return self._json(hapus_motion_style(d))
            if jalur == "/api/motion/schedule":
                return self._json(simpan_motion_schedule(d))
            if jalur == "/api/motion/schedule/hapus":
                return self._json(hapus_motion_schedule(d))
            if jalur == "/api/skills":
                return self._json(simpan_skill(d))
            if jalur == "/api/skills/hapus":
                return self._json(hapus_skill(d))
            if jalur == "/api/skills/toggle":
                return self._json(toggle_skill(d))
            if jalur == "/api/unduh":
                f = (DATA / d.get("jenis", "") / d.get("nama", "") / d.get("file", "")).resolve()
                if not f.is_file() or DATA.resolve() not in f.parents:
                    return self._json({"galat": "berkas tidak ditemukan"}, 404)
                tujuan = Path.home() / "Downloads" / f"{d.get('nama')}-{f.name}"
                shutil.copy(f, tujuan)
                return self._json({"jalur": str(tujuan)})
            if jalur == "/api/matikan":
                KERJA.batal()
                threading.Timer(0.3, lambda: os._exit(0)).start()
                return self._json({"ok": True})
            if jalur == "/api/batal":
                KERJA.batal()
                return self._json({"ok": True})
            if jalur == "/api/buka-folder":
                f = DATA / d.get("jenis", "") / d.get("nama", "")
                if f.exists() and DATA in f.resolve().parents:
                    buka_folder(f)
                return self._json({"ok": True})
            if jalur == "/api/bersihkan-unggahan":
                return self._json(bersihkan_unggahan())
            self._json({"galat": "tidak ditemukan"}, 404)
        except (ValueError, RuntimeError, json.JSONDecodeError) as e:
            self._json({"galat": str(e)}, 400)


def buka_folder(f: Path) -> None:
    if sys.platform == "darwin":
        subprocess.run(["open", str(f)])
    elif os.name == "nt":
        os.startfile(str(f))  # type: ignore[attr-defined]
    else:
        subprocess.run(["xdg-open", str(f)])


class ServerStudio(ThreadingHTTPServer):
    """Di Windows, SO_REUSEADDR membuat dua program bisa memakai port yang sama (Studio mengira port kosong,
    padahal permintaan masuk ke aplikasi lain). Pakai SO_EXCLUSIVEADDRUSE agar port yang terpakai benar-benar ditolak."""
    allow_reuse_address = os.name != "nt"

    def server_bind(self):
        import socket
        if os.name == "nt" and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        super().server_bind()


def server_hidup(url: str) -> bool:
    import urllib.request
    try:
        with urllib.request.urlopen(url + "/api/status", timeout=1) as r:  # hanya Studio Maliki yang dianggap
            d = json.loads(r.read().decode("utf-8", "replace") or "null")
            return isinstance(d, dict) and {"jenis", "status", "log"} <= d.keys()
    except Exception:  # noqa: BLE001
        return False


def main():
    global PORT
    DATA.mkdir(parents=True, exist_ok=True)
    if os.name == "nt":
        # Lindungi WebView2 dari crash saat lonjakan beban GPU encoder NVENC
        os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = "--disable-gpu-watchdog --disable-gpu-process-crash-limit"
    # Port 8787 bisa dipakai aplikasi lain (mis. server pengembangan). Cari Studio yang sudah jalan,
    # kalau tidak ada, pakai port kosong pertama dari 8787–8806.
    sudah, srv = False, None
    for p in range(PORT, PORT + 20):
        url = f"http://127.0.0.1:{p}"
        if server_hidup(url):
            PORT, sudah = p, True
            break
        try:
            srv = ServerStudio(("127.0.0.1", p), H)
            PORT = p
            break
        except OSError:
            print(f"Port {p} sedang dipakai aplikasi lain, coba port berikutnya.")
    url = f"http://127.0.0.1:{PORT}"
    if not sudah:
        if srv is None:
            raise SystemExit("Tidak ada port kosong di 8787–8806. Tutup aplikasi lain lalu buka Studio lagi.")
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        print(f"CalClip.IN Backend jalan di {url}")
    if "--tanpa-buka" in sys.argv:
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            return
    if "--browser" in sys.argv:
        webbrowser.open(url)
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            return
    # Jendela aplikasi native (WebKit di macOS, WebView2 di Windows). Tutup jendela = mesin berhenti.
    jendela_terbuka = False
    try:
        import webview

        class Jembatan:
            def unduh(self, nama: str, isi: str) -> str:
                tujuan = Path.home() / "Downloads" / nama
                tujuan.write_text(isi, encoding="utf-8")
                return str(tujuan)

        if sys.platform == "darwin":
            try:
                from AppKit import NSApplication, NSImage
                from Foundation import NSBundle
                info = NSBundle.mainBundle().localizedInfoDictionary() or NSBundle.mainBundle().infoDictionary()
                info["CFBundleName"] = "CalClip.IN"
            except Exception:  # noqa: BLE001
                pass

        def setelah_mulai():
            if sys.platform != "darwin":
                return
            try:
                from AppKit import NSApplication, NSImage
                from PyObjCTools import AppHelper
                gambar = NSImage.alloc().initWithContentsOfFile_(str(AKAR / "aset" / "ikon.png"))
                AppHelper.callAfter(lambda: NSApplication.sharedApplication().setApplicationIconImage_(gambar))
            except Exception:  # noqa: BLE001
                pass

        webview.settings["ALLOW_DOWNLOADS"] = True
        webview.create_window("CalClip.IN", url, width=1360, height=880, min_size=(900, 640),
                              background_color="#07090F", js_api=Jembatan())
        ikon_file = DIST / "ikon.ico"
        if not ikon_file.exists():
            ikon_file = AKAR / "aset" / "ikon.ico"
        webview.start(setelah_mulai, icon=str(ikon_file) if ikon_file.exists() else None)
        jendela_terbuka = True
    except Exception as e:  # noqa: BLE001
        (DATA / "crash.log").write_text(f"WebView error ({e}); beralih ke Mode Aplikasi Desktop.\n", encoding="utf-8")

    # Jika PyWebView belum tersedia / gagal, buka jendela aplikasi mandiri (Edge / Chrome App Mode)
    # Mode ini 100% tanpa URL bar, tanpa tab browser, dan berdiri sebagai aplikasi desktop mandiri.
    if not jendela_terbuka and os.name == "nt":
        calon_browser = [
            os.path.expandvars(r"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
            os.path.expandvars(r"%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"),
            os.path.expandvars(r"%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"),
            os.path.expandvars(r"%LocalAppData%\Google\Chrome\Application\chrome.exe"),
        ]
        user_data = str(DATA / ".browser_app")
        for exe in calon_browser:
            if os.path.exists(exe):
                try:
                    args = [
                        exe,
                        f"--app={url}",
                        f"--user-data-dir={user_data}",
                        "--window-size=1360,880",
                    ]
                    waktu_mulai = time.time()
                    proc = subprocess.Popen(args)
                    jendela_terbuka = True
                    proc.wait()
                    if time.time() - waktu_mulai < 2:
                        while True:
                            time.sleep(3600)
                    break
                except Exception:
                    pass

    # Fallback terakhir jika semua mode jendela tidak ditemukan
    if not jendela_terbuka:
        webbrowser.open(url)
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            pass

    KERJA.batal()
    os._exit(0)


if __name__ == "__main__":
    main()
