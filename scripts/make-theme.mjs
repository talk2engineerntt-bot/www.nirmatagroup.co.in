import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const sr = 44100;
const bpm = 76;
const beat = 60 / bpm;
const bars = 8;
const seconds = bars * 4 * beat + 1.2;
const n = Math.floor(sr * seconds);
const left = new Float32Array(n);
const right = new Float32Array(n);
const midi = (note) => 440 * 2 ** ((note - 69) / 12);

function mix(buf, sample, at) {
  const start = Math.floor(at * sr);
  for (let i = 0; i < sample.length && start + i < buf.length; i++) buf[start + i] += sample[i];
}

function rhodes(freq, dur, amp) {
  const len = Math.floor(sr * dur);
  const out = new Float32Array(len);
  const step = (2 * Math.PI * freq) / sr;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.02) * Math.exp(-t / 1.15);
    const s =
      Math.sin(i * step) +
      0.28 * Math.sin(i * step * 2) +
      0.06 * Math.sin(i * step * 3) +
      0.12 * Math.sin(i * step * 1.003);
    out[i] = s * env * amp;
  }
  return out;
}

function bass(freq, dur, amp) {
  const len = Math.floor(sr * dur);
  const out = new Float32Array(len);
  const step = (2 * Math.PI * freq) / sr;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const env = Math.min(1, t / 0.015) * Math.exp(-t / 0.55);
    out[i] = (Math.sin(i * step) + 0.15 * Math.sin(i * step * 2)) * env * amp;
  }
  return out;
}

function kick(amp) {
  const len = Math.floor(sr * 0.18);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    const f = 90 * Math.exp(-t * 28) + 48;
    out[i] = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 16) * amp;
  }
  return out;
}

function snare(amp) {
  const len = Math.floor(sr * 0.12);
  const out = new Float32Array(len);
  let noise = 0;
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    noise = noise * 0.6 + (Math.random() * 2 - 1) * 0.4;
    const env = Math.exp(-t * 28);
    out[i] = (noise * 0.7 + Math.sin(2 * Math.PI * 190 * t) * 0.3) * env * amp;
  }
  return out;
}

function hat(amp) {
  const len = Math.floor(sr * 0.04);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / sr;
    out[i] = (Math.random() * 2 - 1) * Math.exp(-t * 90) * amp;
  }
  return out;
}

const chords = [
  [53, 57, 60, 64],
  [52, 55, 59, 62],
  [50, 53, 57, 60],
  [48, 52, 55, 59],
];

chords.forEach((chord, index) => {
  const at = index * 8 * beat;
  for (const note of chord) {
    const tone = rhodes(midi(note), 7.2 * beat, 0.055);
    mix(left, tone, at);
    mix(right, tone, at + 0.012);
    const answer = rhodes(midi(note), 3.2 * beat, 0.03);
    mix(left, answer, at + 4 * beat);
    mix(right, answer, at + 4 * beat + 0.012);
  }
  mix(left, bass(midi(chord[0] - 12), 1.6 * beat, 0.16), at);
  mix(right, bass(midi(chord[0] - 12), 1.6 * beat, 0.16), at);
  mix(left, bass(midi(chord[2] - 12), 1.2 * beat, 0.1), at + 4 * beat);
  mix(right, bass(midi(chord[2] - 12), 1.2 * beat, 0.1), at + 4 * beat);
});

const melody = [
  [76, 0.5],
  [74, 2.5],
  [72, 5],
  [69, 8.5],
  [67, 10],
  [69, 13],
  [72, 16.5],
  [74, 18],
  [72, 21],
  [69, 24.5],
  [67, 26],
];
for (const [note, when] of melody) {
  const tone = rhodes(midi(note), 1.8 * beat, 0.04);
  mix(left, tone, when * beat);
  mix(right, tone, when * beat + 0.01);
}

const kickHit = kick(0.22);
const snareHit = snare(0.05);
const hatHit = hat(0.025);
for (let bar = 0; bar < bars; bar++) {
  const base = bar * 4 * beat;
  mix(left, kickHit, base);
  mix(right, kickHit, base);
  mix(left, kickHit, base + 2.5 * beat);
  mix(right, kickHit, base + 2.5 * beat);
  mix(left, snareHit, base + beat);
  mix(right, snareHit, base + beat);
  mix(left, snareHit, base + 3 * beat);
  mix(right, snareHit, base + 3 * beat);
  for (let step = 0; step < 8; step++) {
    const swing = step % 2 === 1 ? 0.04 * beat : 0;
    const at = base + step * 0.5 * beat + swing;
    mix(left, hatHit, at);
    mix(right, hatHit, at);
  }
}

let crack = 0;
for (let i = 0; i < n; i++) {
  crack = crack * 0.96 + (Math.random() * 2 - 1) * 0.04;
  const dust = crack * 0.012;
  left[i] += dust;
  right[i] += dust * 0.8;
}

const fade = Math.floor(sr * 0.6);
for (let i = 0; i < fade; i++) {
  const ramp = i / fade;
  left[i] = left[i] * ramp + left[n - fade + i] * (1 - ramp);
  right[i] = right[i] * ramp + right[n - fade + i] * (1 - ramp);
}
const bodyL = left.subarray(0, n - fade);
const bodyR = right.subarray(0, n - fade);

let peak = 0;
for (let i = 0; i < bodyL.length; i++) peak = Math.max(peak, Math.abs(bodyL[i]), Math.abs(bodyR[i]));
const gain = 0.62 / peak;
const pcm = Buffer.alloc(bodyL.length * 4);
for (let i = 0; i < bodyL.length; i++) {
  pcm.writeInt16LE((Math.max(-1, Math.min(1, bodyL[i] * gain)) * 32767) | 0, i * 4);
  pcm.writeInt16LE((Math.max(-1, Math.min(1, bodyR[i] * gain)) * 32767) | 0, i * 4 + 2);
}

const header = Buffer.alloc(44);
header.write("RIFF", 0);
header.writeUInt32LE(36 + pcm.length, 4);
header.write("WAVE", 8);
header.write("fmt ", 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(sr, 24);
header.writeUInt32LE(sr * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write("data", 36);
header.writeUInt32LE(pcm.length, 40);
writeFileSync("/tmp/nirmata-lofi.wav", Buffer.concat([header, pcm]));

const encoded = spawnSync(
  "ffmpeg",
  ["-y", "-i", "/tmp/nirmata-lofi.wav", "-codec:a", "libmp3lame", "-q:a", "4", "/workspace/public/music/lofi.mp3"],
  { stdio: "inherit" },
);
if (encoded.status !== 0) process.exit(encoded.status ?? 1);
