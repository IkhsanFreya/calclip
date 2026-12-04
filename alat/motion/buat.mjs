// kredit-maliki: Template oleh Maliki Saputra (@malikisaputra) — https://malikisaputra.biz.id · Lisensi Nonkomersial Maliki Studio 1.0 (alat/LISENSI.md): dilarang dijual ulang.
// Motion Maliki — naskah JSON → suara → subtitle → animasi → MP4 9:16.
// Pakai: node buat.mjs naskah/contoh.json [--gaya=neon] [--suara=say|rekaman|tanpa] [--suara-mac=Damayanti]
import {execFileSync, spawnSync} from 'node:child_process';
import {readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync} from 'node:fs';
import {basename, dirname, join, resolve} from 'node:path';
import {svgAman} from './svg-aman.mjs';

const argv = process.argv.slice(2);
const opsi = Object.fromEntries(argv.filter((a) => a.startsWith('--')).map((a) => a.slice(2).split('=')));
const fileNaskah = argv.find((a) => !a.startsWith('--')) ?? 'naskah/contoh.json';
const naskah = JSON.parse(readFileSync(fileNaskah, 'utf8'));
const nama = basename(fileNaskah, '.json');
if (opsi.gaya) naskah.gaya = opsi.gaya;
// SVG objek per adegan (gambar.mjs atau naskah tempelan): saring lagi sebelum dirender
naskah.adegan.forEach((a, i) => { if (a.gambar) a.gambar = svgAman(a.gambar, `s${i + 1}`) || undefined; });
// nama akun hanya dari naskah/pengaturan pengguna — jangan sampai ikut nilai bawaan contoh.json (@malikisaputra)
naskah.handle = typeof naskah.handle === 'string' ? naskah.handle : (process.env.HANDLE || '');

const WIN = process.platform === 'win32';
const REMOTION = [join('node_modules', '@remotion', 'cli', 'remotion-cli.js')]; // tanpa npx/shell: aman di Windows
const modeSuara = opsi.suara ?? (process.platform === 'darwin' ? 'say' : WIN ? 'windows' : 'tanpa');
const suaraMac = opsi['suara-mac'] ?? 'Damayanti';

const log = (m) => console.log('• ' + m);

// Durasi WAV PCM dari header (tanpa ffprobe)
function durasiWav(p) {
  const b = readFileSync(p);
  let byteRate = 0;
  let i = 12;
  while (i < b.length - 8) {
    const id = b.toString('ascii', i, i + 4);
    const size = b.readUInt32LE(i + 4);
    if (id === 'fmt ') byteRate = b.readUInt32LE(i + 16);
    // `say` kadang menulis ukuran data 0xFFFFFFFF → pakai sisa panjang file
    if (id === 'data' && byteRate) return Math.min(size, b.length - i - 8) / byteRate;
    i += 8 + size + (size % 2);
  }
  throw new Error('WAV tidak valid: ' + p);
}

const dirSuara = join('public', 'suara', nama);
rmSync(dirSuara, {recursive: true, force: true});
mkdirSync(dirSuara, {recursive: true});

const dirKlip = join('public', 'klip', nama);
rmSync(dirKlip, {recursive: true, force: true});
mkdirSync(dirKlip, {recursive: true});
const durasiVideo = (p) =>
  parseFloat(execFileSync(process.execPath, [...REMOTION, 'ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).toString());
const dasarNaskah = dirname(resolve(fileNaskah));

if (modeSuara === 'voxcpm') {
  // Suara AI lokal VoxCPM2 (alat/suara): satu kali muat model untuk semua adegan.
  // VOXCPM_REFERENSI = rekaman WAV untuk clone (suara sendiri/berizin), VOXCPM_DESAIN = deskripsi suara.
  const daftar = join(dirSuara, 'daftar.json');
  writeFileSync(daftar, JSON.stringify(naskah.adegan.map((a) => (a.video ? null : a.teks))));
  const uv = [process.env.UV, join(process.env.HOME ?? process.env.USERPROFILE ?? '', '.local', 'bin', WIN ? 'uv.exe' : 'uv'),
    '/opt/homebrew/bin/uv'].find((p) => p && existsSync(p)) ?? 'uv';
  const args = ['run', '-q', resolve('..', 'suara', 'suara.py'), '--daftar', resolve(daftar), '--folder', resolve(dirSuara)];
  if (process.env.VOXCPM_REFERENSI) args.push('--referensi', process.env.VOXCPM_REFERENSI);
  if (process.env.VOXCPM_DESAIN) args.push('--desain', process.env.VOXCPM_DESAIN);
  log('Membuat suara dengan VoxCPM2 (AI lokal)…');
  execFileSync(uv, args, {stdio: 'inherit'});
}

naskah.adegan.forEach((a, i) => {
  const no = String(i + 1).padStart(2, '0');
  if (a.video) {
    // adegan hibrid: pakai klip asli (mis. hasil klip.py); path relatif terhadap file naskah
    const asal = resolve(dasarNaskah, a.video);
    if (!existsSync(asal)) throw new Error('Klip tidak ada: ' + asal);
    copyFileSync(asal, join(dirKlip, `${no}.mp4`));
    a.klip = `klip/${nama}/${no}.mp4`;
    a.durasi = Math.round(durasiVideo(asal) * 100) / 100;
    delete a.suara;
    log(`Adegan ${no}: ${a.durasi}s — KLIP ${a.video}`);
    return;
  }
  const tujuan = join(dirSuara, `${no}.wav`);
  const rekaman = join('rekaman', nama, `${no}.wav`);
  if (modeSuara === 'rekaman' || (modeSuara !== 'tanpa' && existsSync(rekaman))) {
    if (!existsSync(rekaman)) throw new Error(`Rekaman tidak ada: ${rekaman} (format WAV)`);
    copyFileSync(rekaman, tujuan);
  } else if (modeSuara === 'voxcpm') {
    if (!existsSync(tujuan)) throw new Error('Suara VoxCPM tidak terbentuk: ' + tujuan);
  } else if (modeSuara === 'say') {
    execFileSync('say', ['-v', suaraMac, '--data-format=LEI16@24000', '-o', tujuan, a.teks]);
  } else if (modeSuara === 'windows' || modeSuara === 'natural') {
    // 1. Prioritas Utama: Suara Natural AI Bahasa Indonesia (Edge-TTS Gadis/Ardi)
    let suaraOk = false;
    const skripPy = resolve('suara-natural.py');
    const suaraPilihan = process.env.SUARA_ID || opsi['suara-id'] || 'id-ID-GadisNeural';
    try {
      if (existsSync(skripPy)) {
        const rPy = spawnSync('python', [skripPy, resolve(tujuan), a.teks, suaraPilihan], {
          encoding: 'utf8',
          timeout: 45000,
        });
        if (rPy.status === 0 && existsSync(tujuan)) {
          suaraOk = true;
          log(`Adegan ${no}: Suara Natural AI (${suaraPilihan}) berhasil dibuat`);
        } else if (rPy.stderr) {
          console.warn(`[Edge-TTS] ${rPy.stderr.trim()}`);
        }
      }
    } catch (err) {
      console.warn(`[Edge-TTS] Gagal: ${err.message}`);
    }

    // 2. Fallback darurat jika Edge-TTS gagal/offline: Windows SAPI bawaan
    if (!suaraOk) {
      log(`Adegan ${no}: Memakai cadangan SAPI Windows lokal...`);
      const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; ` +
        `$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq 'id-ID' } | Select-Object -First 1; ` +
        `if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }; $s.SetOutputToWaveFile($env:STUDIO_WAV); $s.Speak($env:STUDIO_TEKS); $s.Dispose()`;
      execFileSync('powershell', ['-NoProfile', '-Command', ps], {env: {...process.env, STUDIO_WAV: resolve(tujuan), STUDIO_TEKS: a.teks}});
    }
  } else {
    a.durasi = a.durasi ?? Math.max(2.5, a.teks.split(/\s+/).length / 2.6);
    delete a.suara;
    return;
  }
  a.suara = `suara/${nama}/${no}.wav`;
  a.durasi = Math.round(durasiWav(tujuan) * 100) / 100;
  log(`Adegan ${no}: ${a.durasi}s — ${a.judul}`);
});

// Generator BGM Ambient Lembut Prosedural (PCM 16-bit 22050Hz) — bebas hak cipta & tanpa unduhan eksternal
function tulisBgmAmbient(pathOut, totalDetik) {
  const sr = 22050;
  const totalSample = Math.max(sr, Math.ceil((totalDetik + 1.5) * sr));
  const dataBytes = totalSample * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVEfmt ', 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sr, 24);
  buf.writeUInt32LE(sr * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  const chords = [
    [220.0, 261.63, 329.63], // Am
    [174.61, 220.0, 261.63], // F
    [130.81, 196.0, 261.63], // C
    [196.0, 246.94, 293.66], // G
  ];
  for (let i = 0; i < totalSample; i++) {
    const t = i / sr;
    const ch = chords[Math.floor(t / 4) % chords.length];
    const pad =
      0.45 * Math.sin(2 * Math.PI * ch[0] * t) +
      0.32 * Math.sin(2 * Math.PI * ch[1] * t) +
      0.23 * Math.sin(2 * Math.PI * ch[2] * t);
    const pulse = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.5 * t);
    const fade = Math.min(1, t / 0.8) * Math.min(1, Math.max(0, (totalDetik + 1.2 - t) / 0.8));
    const sample = Math.max(-1, Math.min(1, pad * pulse * fade * 0.35));
    buf.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
  }
  writeFileSync(pathOut, buf);
}

mkdirSync('hasil', {recursive: true});
const totalDetikVideo = naskah.adegan.reduce((acc, ad) => acc + (ad.durasi ?? 4), 0);
const dirMusik = join('public', 'musik');
mkdirSync(dirMusik, {recursive: true});
const fileMusik = join(dirMusik, `${nama}.wav`);
tulisBgmAmbient(fileMusik, totalDetikVideo);
naskah.musik = `musik/${nama}.wav`;

const fileProps = resolve('hasil', `${nama}.props.json`);
writeFileSync(fileProps, JSON.stringify(naskah, null, 2));
const keluar = resolve('hasil', `${nama}-${naskah.gaya}.mp4`);
log(`Merender video 9:16 (${naskah.gaya})…`);
// --props memakai jalur RELATIF (tanpa huruf drive & spasi "Studio Maliki"): di Windows jalur absolut bisa gagal dibaca
// dan Remotion diam-diam memakai naskah contoh.json.
const propsRel = join('hasil', `${nama}.props.json`).split('\\').join('/');
// Keluaran Remotion ditangkap lalu dicetak ulang, supaya alasan gagal (mis. Chrome Headless Shell tidak bisa diunduh/dijalankan)
// selalu terlihat di log Studio — sebelumnya hanya muncul "status 1, stderr null".
const r = spawnSync(process.execPath, [...REMOTION, 'render', 'src/index.ts', 'Motion', keluar, `--props=${propsRel}`, '--timeout=180000', '--log=verbose'],
  {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024});
const keluaran = `${r.stdout ?? ''}${r.stderr ?? ''}`.split(/\r?\n/).filter((x) => x.trim());
if (r.status !== 0 || !existsSync(keluar)) {
  console.log(keluaran.slice(-80).join('\n'));
  if (r.error) console.log('Galat menjalankan Remotion: ' + r.error.message);
  console.log(`• Render GAGAL (kode ${r.status}). Node ${process.version}, ${process.platform}. Baris di atas berisi alasannya.`);
  process.exit(1);
}
console.log(keluaran.filter((x) => /error|warn|gagal/i.test(x)).slice(-10).join('\n'));
log('Selesai: ' + keluar);
