"use strict";

const $ = (id) => document.getElementById(id);
const icons = {
  download: '<path d="M12 3v12m-4-4 4 4 4-4M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
  upload: '<path d="M12 16V4m-4 4 4-4 4 4M5 15v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4"/>',
  frame: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/><circle cx="12" cy="12" r="2"/>',
  compare: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 3v18m4-12 2 2m-2 2 2 2"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1"/><path d="m3 17 5-4 3 2 4-5 6 6"/>',
  palette: '<path d="M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 1.4-2.9 1.6 1.6 0 0 1 1.3-2.6H18a3 3 0 0 0 3-3A9 9 0 0 0 12 3Z"/><path d="M7 12h.01M9 8h.01m4-1h.01m4 3h.01" stroke-width="2.8"/>',
  shapes: '<rect x="3" y="4" width="10" height="10" rx="1"/><circle cx="15.5" cy="15.5" r="5.5"/>',
  texture: '<path d="M5 5h.01M12 5h.01M19 5h.01M5 12h.01M12 12h.01M19 12h.01M5 19h.01M12 19h.01M19 19h.01" stroke-width="3"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  circle: '<circle cx="12" cy="12" r="8"/>',
  square: '<rect x="4" y="5" width="16" height="14" rx="1"/>',
  triangle: '<path d="M12 4 21 20H3Z"/>',
  star: '<path d="m12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3-5.6-3-5.6 3 1.1-6.3-4.6-4.4 6.3-.9Z"/>',
  reset: '<path d="M3 11a9 9 0 1 1 2.5 7M3 5v6h6"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5"/>'
};

function icon(name) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
}

document.querySelectorAll("[data-icon]").forEach((el) => { el.innerHTML = icon(el.dataset.icon); });

const palettes = [
  { name: "Кислота", colors: ["#30203e", "#fe527b", "#ddfa4b"] },
  { name: "Ультрафиолет", colors: ["#261c58", "#874cff", "#70f4fe"] },
  { name: "Мандарин", colors: ["#552041", "#fa762d", "#ffe674"] },
  { name: "Токсик", colors: ["#142b3d", "#00ab8a", "#c5ff76"] }
];

const textureNames = { stretch: "Растянутое размытие", grain: "Зерно", dots: "Печатные точки", paper: "Фактура бумаги" };
const toneNames = ["Тени", "Полутона", "Света"];
const shapeTypes = {
  ellipse: { name: "Круг", icon: "circle" },
  rectangle: { name: "Прямоугольник", icon: "square" },
  triangle: { name: "Треугольник", icon: "triangle" },
  star: { name: "Звезда", icon: "star" }
};
const canvas = $("canvas");
const context = canvas.getContext("2d");
const sample = document.createElement("canvas");
const sampleContext = sample.getContext("2d", { willReadFrequently: true });
const shapeMask = document.createElement("canvas");
const shapeMaskContext = shapeMask.getContext("2d", { willReadFrequently: true });
const photo = $("photo");
const overlay = $("overlay");
const toolTabs = Array.from($("tool-tabs").querySelectorAll('[role="tab"]'));
const handlePositions = { tl: [0, 0], t: [0.5, 0], tr: [1, 0], l: [0, 0.5], r: [1, 0.5], bl: [0, 1], b: [0.5, 1], br: [1, 1] };

let image;
let original;
let luminance;
let fileName = "";
let settings;
let selected;
let before = false;
let pointer;
let request = 0;
let imageRequest = 0;
let shapeId = 0;
let noticeTimer;
let exporting = false;
let paperTexture;
let paperLoading;

const AudioEngine = window.AudioContext || window.webkitAudioContext;
let audio;
let soundOutput;
let sliderBeat;
let sliderVoice;
let sliderSoundTimer;

function readyAudio() {
  if (!audio) {
    audio = new AudioEngine();
    soundOutput = audio.createGain();
    soundOutput.connect(audio.destination);
  }
  if (audio.state === "suspended") void audio.resume().catch(() => {});
}

function playTone(type, from, to, start, duration, volume) {
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  envelope.gain.setValueAtTime(0.001, start);
  envelope.gain.linearRampToValueAtTime(volume, start + 0.006);
  envelope.gain.exponentialRampToValueAtTime(0.001, start + duration);
  oscillator.connect(envelope).connect(soundOutput);
  oscillator.start(start);
  oscillator.stop(start + duration);
}

function playEditorSound(splash) {
  if (!AudioEngine) return;
  try {
    readyAudio();
    const now = audio.currentTime;
    if (splash) {
      playTone("sine", 530, 142, now, 0.12, 0.105);
      playTone("triangle", 780, 260, now + 0.013, 0.045, 0.025);
    } else {
      playTone("triangle", 1750, 620, now, 0.024, 0.060);
    }
  } catch {
    // Audio restrictions must never block editing.
  }
}

function stopSliderSound() {
  clearTimeout(sliderSoundTimer);
  if (!sliderVoice) return;
  const { source, envelope } = sliderVoice;
  sliderVoice = undefined;
  envelope.gain.setTargetAtTime(0, audio.currentTime, 0.055);
  source.stop(audio.currentTime + 0.26);
}

function playSliderSound(progress) {
  if (!AudioEngine) return;
  try {
    readyAudio();
    const now = audio.currentTime;
    const cutoff = 250 + 350 * progress;
    if (!sliderVoice) {
      if (!sliderBeat) {
        sliderBeat = audio.createBuffer(1, Math.round(audio.sampleRate * 0.22), audio.sampleRate);
        const samples = sliderBeat.getChannelData(0);
        for (let i = 0; i < samples.length; i++) {
          const time = i / audio.sampleRate;
          const phase = 2 * Math.PI * (58 * time + 2.2 * (1 - Math.exp(-time * 24)));
          const attack = Math.min(1, time / 0.009);
          samples[i] = (Math.sin(phase) + 0.14 * Math.sin(phase * 2)) * attack * Math.exp(-time * 38);
        }
      }
      const source = audio.createBufferSource();
      const envelope = audio.createGain();
      const filter = audio.createBiquadFilter();
      source.buffer = sliderBeat;
      source.loop = true;
      filter.type = "lowpass";
      filter.frequency.value = cutoff;
      filter.Q.value = 0.25;
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.setTargetAtTime(0.035, now, 0.022);
      source.connect(filter).connect(envelope).connect(soundOutput);
      source.onended = () => {
        source.disconnect();
        filter.disconnect();
        envelope.disconnect();
      };
      source.start(now);
      sliderVoice = { source, filter, envelope };
    }
    sliderVoice.filter.frequency.setTargetAtTime(cutoff, now, 0.08);
    clearTimeout(sliderSoundTimer);
    sliderSoundTimer = setTimeout(stopSliderSound, 190);
  } catch {
    // Audio restrictions must never block editing.
  }
}

document.addEventListener("click", (event) => {
  if (!event.isTrusted) return;
  const control = event.target.closest('button:not(:disabled), input[type="checkbox"]:not(:disabled)');
  if (control) playEditorSound(control.matches(".preset, [data-add-shape]"));
}, true);

for (const name of ["pointerup", "pointercancel", "blur", "pagehide"]) {
  window.addEventListener(name, stopSliderSound);
}

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const activeShape = () => settings.shapes.find((shape) => shape.id === selected);
const percent = (value) => `${value}%`;

function updateRange(input, value = input.value) {
  input.value = value;
  const start = Number(input.min);
  const progress = (Number(input.value) - start) / (Number(input.max) - start);
  input.style.setProperty("--range-progress", percent(progress * 100));
  return progress;
}

document.addEventListener("input", (event) => {
  if (!event.target.matches('input[type="range"]')) return;
  const progress = updateRange(event.target);
  if (event.isTrusted) playSliderSound(progress);
});

function defaultSettings() {
  return {
    colors: [...palettes[0].colors],
    softness: 0,
    shapes: [],
    textures: {
      stretch: { enabled: false, size: 44, strength: 60 },
      grain: { enabled: false, size: 23, strength: 32 },
      dots: { enabled: false, size: 36, strength: 45 },
      paper: { enabled: false, size: 50, position: 50, strength: 30 }
    }
  };
}

function notify(message) {
  const box = $("notice");
  clearTimeout(noticeTimer);
  box.textContent = message;
  box.hidden = false;
  noticeTimer = setTimeout(() => { box.hidden = true; }, 4500);
}

function rgb(hex) {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

function smooth(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function colorTable(colors, softness) {
  const stops = colors.map(rgb);
  const table = new Uint8ClampedArray(256 * 3);
  const halfWidth = softness * 0.015 * 128;
  for (let tone = 0; tone < 256; tone++) {
    const blend = (center) => halfWidth ? smooth((tone - center + halfWidth) / (2 * halfWidth)) : Number(tone >= center);
    const middle = blend(85);
    const light = blend(171);
    for (let c = 0; c < 3; c++) {
      table[tone * 3 + c] = stops[0][c] * (1 - middle) + stops[1][c] * (middle - light) + stops[2][c] * light;
    }
  }
  return table;
}

function readLuminance(data) {
  const result = new Uint8ClampedArray(data.length / 4);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    result[j] = data[i] * 0.2126 + data[i + 1] * 0.7152 + data[i + 2] * 0.0722;
  }
  return result;
}

function shapePolygon(shape) {
  if (shape.type === "triangle") return [[0.5, 0], [1, 1], [0, 1]];
  if (shape.type !== "star") return null;
  const vertices = Array.from({ length: shape.points * 2 }, (_, index) => {
    const angle = index * Math.PI / shape.points - Math.PI / 2;
    const radius = index % 2 === 0 ? 1 : shape.thickness / 100;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
  const xs = vertices.map(([x]) => x);
  const ys = vertices.map(([, y]) => y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left;
  const height = Math.max(...ys) - top;
  return vertices.map(([x, y]) => [(x - left) / width, (y - top) / height]);
}

function contains(shape, x, y) {
  const nx = (x - shape.x) / shape.w;
  const ny = (y - shape.y) / shape.h;
  if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return false;
  if (shape.type === "rectangle") return true;
  if (shape.type === "ellipse") return (nx - 0.5) ** 2 + (ny - 0.5) ** 2 <= 0.25;
  const vertices = shapePolygon(shape);
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i++) {
    const [ax, ay] = vertices[j];
    const [bx, by] = vertices[i];
    if ((ay > ny) !== (by > ny) && nx < ax + (bx - ax) * (ny - ay) / (by - ay)) inside = !inside;
  }
  return inside;
}

function noise(x, y, seed) {
  let bits = Math.imul(x, 1597334677) ^ Math.imul(y, 3812015801) ^ seed;
  bits = Math.imul(bits ^ (bits >>> 16), 0x7feb352d);
  return ((bits ^ (bits >>> 15)) >>> 0) / 4294967295 - 0.5;
}

function softenPaper(source, width, height, radius) {
  const horizontal = new Float32Array(source.length);
  const result = new Float32Array(source.length);
  const diameter = radius * 2 + 1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let sum = 0;
    for (let x = -radius; x <= radius; x++) sum += source[row + clamp(x, 0, width - 1)];
    for (let x = 0; x < width; x++) {
      horizontal[row + x] = sum / diameter;
      sum += source[row + Math.min(width - 1, x + radius + 1)] - source[row + Math.max(0, x - radius)];
    }
  }
  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -radius; y <= radius; y++) sum += horizontal[clamp(y, 0, height - 1) * width + x];
    for (let y = 0; y < height; y++) {
      result[y * width + x] = sum / diameter;
      sum += horizontal[Math.min(height - 1, y + radius + 1) * width + x] - horizontal[Math.max(0, y - radius) * width + x];
    }
  }
  return result;
}

function loadPaperTexture() {
  if (!paperLoading) {
    const texture = new Image();
    texture.src = "creased-paper.jpg";
    paperLoading = texture.decode().then(() => {
      const surface = document.createElement("canvas");
      surface.width = texture.naturalWidth;
      surface.height = texture.naturalHeight;
      const ctx = surface.getContext("2d");
      ctx.drawImage(texture, 0, 0);
      const tones = readLuminance(ctx.getImageData(0, 0, surface.width, surface.height).data);
      const mean = tones.reduce((sum, tone) => sum + tone, 0) / tones.length;
      const folds = softenPaper(tones, surface.width, surface.height, 3);
      const lighting = softenPaper(folds, surface.width, surface.height, 28);
      paperTexture = {
        width: surface.width,
        height: surface.height,
        light: Float32Array.from(tones, (tone, i) => clamp(
          (0.50 * (lighting[i] - mean) + 1.55 * (folds[i] - lighting[i]) + 0.62 * (tone - folds[i])) / 24,
          -1, 1
        ))
      };
    }).catch((error) => {
      paperLoading = undefined;
      throw error;
    });
  }
  return paperLoading;
}

function paperAxis(length, coverage, samples, position) {
  const start = (1 - coverage) * position * (samples - 1);
  const step = coverage * (samples - 1) / length;
  const lower = new Uint16Array(length);
  const mix = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const coordinate = start + (i + 0.5) * step;
    lower[i] = Math.floor(coordinate);
    mix[i] = coordinate - lower[i];
  }
  return { lower, mix };
}

function buildShapeMask(shape, width, height) {
  const x = shape.x * width;
  const y = shape.y * height;
  const w = shape.w * width;
  const h = shape.h * height;
  const path = new Path2D();
  if (shape.type === "ellipse") {
    path.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  } else if (shape.type === "rectangle") {
    path.rect(x, y, w, h);
  } else {
    shapePolygon(shape).forEach(([px, py], index) => {
      if (index === 0) path.moveTo(x + px * w, y + py * h);
      else path.lineTo(x + px * w, y + py * h);
    });
    path.closePath();
  }
  return {
    path,
    left: Math.max(0, Math.floor(x)),
    right: Math.min(width, Math.ceil(x + w)),
    top: Math.max(0, Math.floor(y)),
    bottom: Math.min(height, Math.ceil(y + h)),
    table: colorTable(shape.colors, shape.softness)
  };
}

function buildStretchBlur(texture, width, height) {
  if (!texture.enabled || texture.strength === 0 || texture.size === 0) return null;

  const strength = texture.strength / 100;
  const length = Math.min(width, height) * 0.018 * texture.size / 100 * (0.25 + 0.75 * strength);
  const x = length * 0.95;
  const y = length * 0.31;
  return { x, y, strength, padding: Math.ceil(y) + 2 };
}

function sampleBlurColor(source, width, x, y, weight, sum) {
  const { data } = source;
  const px = clamp(x, 0, width - 1);
  const py = clamp(y, 0, source.height - 1);
  const left = Math.floor(px);
  const top = Math.floor(py);
  const right = Math.min(left + 1, width - 1);
  const bottom = Math.min(top + 1, source.height - 1);
  const mixX = px - left;
  const mixY = py - top;
  const a = (top * width + left) * 4;
  const b = (top * width + right) * 4;
  const c = (bottom * width + left) * 4;
  const d = (bottom * width + right) * 4;
  const wa = data[a + 3] * weight * (1 - mixX) * (1 - mixY);
  const wb = data[b + 3] * weight * mixX * (1 - mixY);
  const wc = data[c + 3] * weight * (1 - mixX) * mixY;
  const wd = data[d + 3] * weight * mixX * mixY;
  sum[0] += data[a] * wa + data[b] * wb + data[c] * wc + data[d] * wd;
  sum[1] += data[a + 1] * wa + data[b + 1] * wb + data[c + 1] * wc + data[d + 1] * wd;
  sum[2] += data[a + 2] * wa + data[b + 2] * wb + data[c + 2] * wc + data[d + 2] * wd;
  sum[3] += wa + wb + wc + wd;
}

function applyStretchBlur(source, top, rows, blur, sourceTop = 0) {
  const { width } = source;
  const result = new ImageData(width, rows);
  const sum = new Float64Array(4);
  const { x: spreadX, y: spreadY, strength } = blur;

  for (let y = 0; y < rows; y++) {
    const localY = top + y - sourceTop;
    for (let x = 0; x < width; x++) {
      const index = (y * width + x) * 4;
      const originalIndex = (localY * width + x) * 4;
      const alpha = source.data[originalIndex + 3];
      if (alpha === 0) continue;

      sum[0] = sum[1] = sum[2] = sum[3] = 0;
      sampleBlurColor(source, width, x, localY, 1 - strength * 0.78, sum);
      sampleBlurColor(source, width, x - spreadX * 0.45, localY + spreadY * 0.45, strength * 0.25, sum);
      sampleBlurColor(source, width, x + spreadX * 0.45, localY - spreadY * 0.45, strength * 0.25, sum);
      sampleBlurColor(source, width, x - spreadX, localY + spreadY, strength * 0.14, sum);
      sampleBlurColor(source, width, x + spreadX, localY - spreadY, strength * 0.14, sum);

      result.data[index] = sum[3] ? sum[0] / sum[3] : source.data[originalIndex];
      result.data[index + 1] = sum[3] ? sum[1] / sum[3] : source.data[originalIndex + 1];
      result.data[index + 2] = sum[3] ? sum[2] / sum[3] : source.data[originalIndex + 2];
      result.data[index + 3] = alpha;
    }
  }

  return result;
}

async function renderExport(ctx, width, height, effect) {
  const stripHeight = Math.max(1, Math.floor(600000 / width));
  const padding = effect.stretchBlur?.padding ?? 0;
  const rowBytes = width * 4;
  let previousRows;
  for (let top = 0; top < height; top += stripHeight) {
    const rows = Math.min(stripHeight, height - top);
    const start = Math.max(0, top - padding);
    const end = Math.min(height, top + rows + padding);
    const source = ctx.getImageData(0, start, width, end - start);
    // Keep source pixels available where the blur crosses an already rendered strip.
    if (previousRows) source.data.set(previousRows);
    if (padding && top + rows < height) {
      const nextStart = Math.max(0, top + rows - padding);
      previousRows = source.data.slice((nextStart - start) * rowBytes, (top + rows - start) * rowBytes);
    }
    const tones = readLuminance(source.data);
    ctx.putImageData(renderImageRegion(source, tones, effect, start, top, rows), 0, top);
    await afterPaint();
  }
}

function buildEffect(config, width, height) {
  const unit = Math.min(width, height) / 700;
  const { grain, dots, paper } = config.textures;
  const paperAmount = paper.enabled && paperTexture ? (paper.strength / 100) ** 1.2 : 0;
  const coverage = 0.86 - paper.size * 0.0048;
  const position = paper.position / 100;
  const extent = Math.max(width, height);
  return {
    global: colorTable(config.colors, config.softness),
    shapes: config.shapes.map((shape) => buildShapeMask(shape, width, height)),
    stretchBlur: buildStretchBlur(config.textures.stretch, width, height),
    grainSize: (0.65 + grain.size * 0.058) * unit,
    grainAmount: grain.enabled ? grain.strength * 1.30 : 0,
    dotSize: (4 + dots.size * 0.16) * unit,
    dotAmount: dots.enabled ? dots.strength * 1.15 : 0,
    paperAmount,
    paperColumns: paperAmount ? paperAxis(width, coverage * width / extent, paperTexture.width, 0.12 + position * 0.76) : null,
    paperRows: paperAmount ? paperAxis(height, coverage * height / extent, paperTexture.height, 0.82 - position * 0.64) : null
  };
}

function paintPalettes(pixels, tones, effect, width, top) {
  const data = pixels.data;
  for (let index = 0; index < tones.length; index++) {
    const pixel = index * 4;
    if (data[pixel + 3] === 0) continue;
    const offset = tones[index] * 3;
    data[pixel] = effect.global[offset];
    data[pixel + 1] = effect.global[offset + 1];
    data[pixel + 2] = effect.global[offset + 2];
  }

  for (const shape of effect.shapes) {
    const left = shape.left;
    const firstRow = Math.max(top, shape.top);
    const maskWidth = shape.right - left;
    const maskHeight = Math.min(top + pixels.height, shape.bottom) - firstRow;
    if (maskWidth <= 0 || maskHeight <= 0) continue;

    if (shapeMask.width !== maskWidth) shapeMask.width = maskWidth;
    if (shapeMask.height !== maskHeight) shapeMask.height = maskHeight;
    shapeMaskContext.resetTransform();
    shapeMaskContext.clearRect(0, 0, maskWidth, maskHeight);
    shapeMaskContext.translate(-left, -firstRow);
    shapeMaskContext.fill(shape.path);
    const mask = shapeMaskContext.getImageData(0, 0, maskWidth, maskHeight).data;
    for (let y = 0; y < maskHeight; y++) {
      const start = (firstRow - top + y) * width + left;
      for (let x = 0; x < maskWidth; x++) {
        const coverage = mask[(y * maskWidth + x) * 4 + 3] / 255;
        const index = start + x;
        const pixel = index * 4;
        if (coverage === 0 || data[pixel + 3] === 0) continue;
        const offset = tones[index] * 3;
        data[pixel] += (shape.table[offset] - data[pixel]) * coverage;
        data[pixel + 1] += (shape.table[offset + 1] - data[pixel + 1]) * coverage;
        data[pixel + 2] += (shape.table[offset + 2] - data[pixel + 2]) * coverage;
      }
    }
  }
}

function applyTextures(pixels, tones, effect, top) {
  const { width } = pixels;
  const data = pixels.data;
  const rows = pixels.height;
  const { grainAmount, grainSize, dotAmount, dotSize, paperAmount, paperRows, paperColumns } = effect;
  if (!grainAmount && !dotAmount && !paperAmount) return;
  const { light: paperLight, width: paperWidth } = paperTexture ?? {};
  for (let y = 0; y < rows; y++) {
    const iy = y + top + 0.5;
    const paperTop = paperAmount ? paperRows.lower[top + y] * paperWidth : 0;
    const paperBottom = paperTop + paperWidth;
    const paperMixY = paperAmount ? paperRows.mix[top + y] : 0;
    for (let x = 0; x < width; x++) {
      const index = y * width + x;
      const pixel = index * 4;
      if (data[pixel + 3] === 0) continue;
      const ix = x + 0.5;
      const tone = tones[index];
      let variation = 0;
      if (grainAmount) variation += noise(Math.floor(ix / grainSize), Math.floor(iy / grainSize), 0xc3d2) * grainAmount;
      if (dotAmount) {
        const u = (ix * 0.866 + iy * 0.5) / dotSize;
        const v = (iy * 0.866 - ix * 0.5) / dotSize;
        const dx = u - Math.round(u);
        const dy = v - Math.round(v);
        const radius = 0.13 + (1 - tone / 255) * 0.39;
        variation -= dotAmount * smooth((radius - Math.sqrt(dx * dx + dy * dy)) * 14);
      }
      let lightScale = 1;
      let highlight = 0;
      if (paperAmount) {
        const left = paperColumns.lower[x];
        const right = left + 1;
        const mixX = paperColumns.mix[x];
        const topLight = paperLight[paperTop + left] * (1 - mixX) + paperLight[paperTop + right] * mixX;
        const bottomLight = paperLight[paperBottom + left] * (1 - mixX) + paperLight[paperBottom + right] * mixX;
        // Darken the ink in the troughs and show paper through the raised areas.
        const relief = (topLight * (1 - paperMixY) + bottomLight * paperMixY) * paperAmount;
        const shadow = Math.max(0, -relief) * 0.57;
        const reflectedLight = Math.max(0, relief) * 0.31;
        lightScale = 1 - shadow - reflectedLight;
        highlight = reflectedLight * 255;
      }
      data[pixel] = (data[pixel] + variation) * lightScale + highlight;
      data[pixel + 1] = (data[pixel + 1] + variation) * lightScale + highlight;
      data[pixel + 2] = (data[pixel + 2] + variation) * lightScale + highlight;
    }
  }
}

function renderImageRegion(pixels, tones, effect, sourceTop = 0, top = sourceTop, rows = pixels.height) {
  const { width } = pixels;
  paintPalettes(pixels, tones, effect, width, sourceTop);
  const processed = effect.stretchBlur ? applyStretchBlur(pixels, top, rows, effect.stretchBlur, sourceTop) : pixels;
  const firstTone = (top - sourceTop) * width;
  applyTextures(processed, tones.subarray(firstTone, firstTone + rows * width), effect, top);
  return processed;
}

function queueRender() {
  if (request) return;
  request = requestAnimationFrame(() => {
    request = 0;
    if (!original) return;
    if (before) {
      context.putImageData(original, 0, 0);
      return;
    }
    const pixels = context.createImageData(canvas.width, canvas.height);
    pixels.data.set(original.data);
    const effect = buildEffect(settings, canvas.width, canvas.height);
    context.putImageData(renderImageRegion(pixels, luminance, effect), 0, 0);
  });
}

function syncPresets() {
  $("presets").querySelectorAll("button").forEach((button, index) => {
    const matches = palettes[index].colors.every((color, i) => color === settings.colors[i]);
    button.setAttribute("aria-pressed", String(matches));
  });
}

function renderSwatches(container, colors, onInput) {
  container.replaceChildren();
  toneNames.forEach((name, i) => {
    const label = document.createElement("label");
    label.className = "color";
    const title = document.createElement("span");
    title.textContent = name;
    const input = document.createElement("input");
    input.type = "color";
    input.className = "swatch";
    input.value = colors[i];
    input.setAttribute("aria-label", name);
    const value = document.createElement("code");
    value.textContent = colors[i].toUpperCase();
    input.addEventListener("input", () => {
      colors[i] = input.value;
      value.textContent = input.value.toUpperCase();
      onInput();
      queueRender();
    });
    input.addEventListener("change", () => {
      colors[i] = input.value;
      value.textContent = input.value.toUpperCase();
      onInput();
      queueRender();
    });
    label.append(title, input, value);
    container.append(label);
  });
}

function renderColor() {
  renderSwatches($("colors"), settings.colors, syncPresets);
  updateRange($("softness"), settings.softness);
  $("softness-value").textContent = percent(settings.softness);
  syncPresets();
}

function renderSelection() {
  overlay.replaceChildren();
  overlay.classList.toggle("editable", !before && settings.shapes.length > 0);
  const shape = activeShape();
  if (!shape || before) return;
  const box = document.createElement("div");
  box.className = "selection";
  overlay.append(box);
  for (const edge of Object.keys(handlePositions)) {
    const handle = document.createElement("span");
    handle.className = "handle";
    handle.dataset.edge = edge;
    overlay.append(handle);
  }
  positionSelection(shape);
}

function positionSelection(shape) {
  const box = overlay.firstElementChild;
  if (!box) return;
  Object.assign(box.style, {
    left: percent(shape.x * 100), top: percent(shape.y * 100),
    width: percent(shape.w * 100), height: percent(shape.h * 100)
  });
  for (const handle of overlay.querySelectorAll(".handle")) {
    const [x, y] = handlePositions[handle.dataset.edge];
    handle.style.left = percent(clamp(shape.x + shape.w * x, 0, 1) * 100);
    handle.style.top = percent(clamp(shape.y + shape.h * y, 0, 1) * 100);
  }
}

function activateTool(tab) {
  if (tab.getAttribute("aria-selected") === "true") return;
  for (const item of toolTabs) {
    const active = item === tab;
    item.setAttribute("aria-selected", String(active));
    item.tabIndex = active ? 0 : -1;
    $(item.getAttribute("aria-controls")).hidden = !active;
  }
  $("tool-content").scrollTop = 0;
}

function selectShape(id) {
  selected = id;
  if (id) activateTool($("forms-tab"));
  renderShapes();
}

function renderShapes() {
  $("shapes").replaceChildren();
  $("clear-shapes").disabled = settings.shapes.length === 0;
  settings.shapes.forEach((shape, index) => {
    const type = shapeTypes[shape.type];
    const name = `${type.name} ${index + 1}`;
    const row = document.createElement("div");
    row.className = shape.id === selected ? "shape-row active" : "shape-row";
    const select = document.createElement("button");
    select.type = "button";
    select.className = "shape-select";
    select.setAttribute("aria-pressed", String(shape.id === selected));
    select.innerHTML = `<span data-icon="${type.icon}">${icon(type.icon)}</span><span>${name}</span>`;
    select.onclick = () => {
      selectShape(selected === shape.id ? undefined : shape.id);
      $("shapes").querySelectorAll(".shape-select")[index].focus();
    };
    select.onkeydown = (event) => moveWithKeys(event, shape);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "shape-remove";
    remove.setAttribute("aria-label", `Удалить форму «${name}»`);
    remove.textContent = "Удалить";
    remove.onclick = () => {
      settings.shapes = settings.shapes.filter((item) => item.id !== shape.id);
      if (selected === shape.id) selected = undefined;
      renderShapes();
      queueRender();
      const buttons = $("shapes").querySelectorAll(".shape-remove");
      const next = buttons[Math.min(index, buttons.length - 1)];
      (next ?? document.querySelector("[data-add-shape]")).focus();
    };
    row.append(select, remove);
    $("shapes").append(row);
  });
  const shape = activeShape();
  $("shape-settings").hidden = !shape;
  if (shape) {
    renderSwatches($("shape-colors"), shape.colors, () => {});
    updateRange($("shape-softness"), shape.softness);
    $("shape-softness-value").textContent = percent(shape.softness);
    $("star-settings").hidden = shape.type !== "star";
    if (shape.type === "star") {
      updateRange($("star-points"), shape.points);
      $("star-points-value").textContent = shape.points;
      updateRange($("star-thickness"), shape.thickness);
      $("star-thickness-value").textContent = percent(shape.thickness);
    }
  }
  renderSelection();
}

function renderTextures() {
  $("textures").replaceChildren();
  for (const [key, name] of Object.entries(textureNames)) {
    const texture = settings.textures[key];
    const section = document.createElement("div");
    section.className = "texture";
    const controls = document.createElement("div");
    controls.className = "texture-controls";
    controls.hidden = !texture.enabled;
    const label = document.createElement("label");
    label.className = "texture-switch";
    label.textContent = name;
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = texture.enabled;
    checkbox.onchange = () => {
      texture.enabled = checkbox.checked;
      controls.hidden = !checkbox.checked;
      if (key === "paper" && texture.enabled && !paperTexture) {
        loadPaperTexture().then(queueRender).catch(() => {
          if (!checkbox.isConnected || !texture.enabled) return;
          checkbox.checked = false;
          texture.enabled = false;
          controls.hidden = true;
          notify("Не удалось загрузить фактуру бумаги. Попробуйте включить её ещё раз.");
        });
      }
      queueRender();
    };
    label.append(checkbox);
    const sizeTitle = { paper: "Масштаб заломов", stretch: "Длина размытия" }[key] ?? "Размер";
    const sliders = [["size", sizeTitle], ["strength", "Интенсивность"]];
    if (key === "paper") sliders.splice(1, 0, ["position", "Положение заломов"]);
    for (const [property, title] of sliders) {
      const slider = document.createElement("label");
      slider.className = "slider";
      slider.innerHTML = `<span>${title} <output>${percent(texture[property])}</output></span><input type="range" min="0" max="100" value="${texture[property]}">`;
      const input = slider.querySelector("input");
      updateRange(input);
      input.setAttribute("aria-label", `${name} — ${title.toLowerCase()}`);
      input.oninput = () => {
        texture[property] = Number(input.value);
        slider.querySelector("output").textContent = percent(input.value);
        queueRender();
      };
      controls.append(slider);
    }
    section.append(label, controls);
    $("textures").append(section);
  }
}

function setBefore(value) {
  before = value;
  $("compare").setAttribute("aria-pressed", String(before));
  $("view-label").textContent = before ? "До" : "После";
  renderSelection();
  queueRender();
}

function resetSettings() {
  settings = defaultSettings();
  selected = undefined;
  renderColor();
  renderShapes();
  renderTextures();
  setBefore(false);
}

function addShape(type) {
  if (!image) {
    notify("Сначала загрузите фото");
    return;
  }
  const shortSide = Math.min(image.naturalWidth, image.naturalHeight);
  const width = shortSide * (type === "rectangle" ? 0.53 : 0.44) / image.naturalWidth;
  const height = shortSide * (type === "rectangle" ? 0.36 : 0.44) / image.naturalHeight;
  const shift = (settings.shapes.length % 4) * 0.025;
  const shape = {
    id: ++shapeId, type, x: (1 - width) / 2 + shift, y: (1 - height) / 2 + shift,
    w: width, h: height, colors: [...palettes[1 + settings.shapes.length % 3].colors], softness: settings.softness
  };
  if (type === "star") Object.assign(shape, { points: 5, thickness: 48 });
  settings.shapes.push(shape);
  setBefore(false);
  selectShape(shape.id);
  queueRender();
}

function visibleMargin(size) {
  return Math.min(0.06, size / 2);
}

function moveEdge(position, size) {
  const visible = visibleMargin(size);
  return clamp(position, Math.max(-1, visible - size), Math.min(1 - visible, 2 - size));
}

function resizeEdges(start, size, delta, movingStart) {
  const end = start + size;
  const minSize = Math.min(0.025, size);
  const visible = visibleMargin(minSize);
  if (movingStart) {
    const next = clamp(start + delta, -1, Math.min(end - minSize, 1 - visible));
    return [next, end - next];
  }
  return [start, clamp(end + delta, Math.max(start + minSize, visible), 2) - start];
}

function moveShape(shape, x, y) {
  shape.x = moveEdge(x, shape.w);
  shape.y = moveEdge(y, shape.h);
  if (shape.id === selected) positionSelection(shape);
  queueRender();
}

function moveWithKeys(event, shape) {
  const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const direction = steps[event.key];
  if (!direction) return;
  event.preventDefault();
  const scale = event.shiftKey ? 0.04 : 0.009;
  moveShape(shape, shape.x + direction[0] * scale, shape.y + direction[1] * scale);
}

function photoPoint(event) {
  const rect = photo.getBoundingClientRect();
  return { x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height };
}

overlay.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || pointer) return;
  const point = photoPoint(event);
  const edge = event.target.dataset.edge;
  const shape = before ? undefined : edge ? activeShape() : settings.shapes.findLast((item) => contains(item, point.x, point.y));
  if (!shape) {
    if (selected) selectShape(undefined);
    return;
  }
  event.preventDefault();
  selectShape(shape.id);
  pointer = { id: event.pointerId, shape, from: { ...shape }, start: point, edge };
  overlay.setPointerCapture(event.pointerId);
});

overlay.addEventListener("pointermove", (event) => {
  const point = photoPoint(event);
  if (!pointer) {
    overlay.style.cursor = !before && settings.shapes.some((shape) => contains(shape, point.x, point.y)) ? "move" : "";
    return;
  }
  if (pointer.id !== event.pointerId) return;
  const { shape, from, start, edge } = pointer;
  const dx = point.x - start.x;
  const dy = point.y - start.y;
  if (!edge) {
    moveShape(shape, from.x + dx, from.y + dy);
    return;
  }
  if (edge.includes("l") || edge.includes("r")) {
    [shape.x, shape.w] = resizeEdges(from.x, from.w, dx, edge.includes("l"));
  }
  if (edge.includes("t") || edge.includes("b")) {
    [shape.y, shape.h] = resizeEdges(from.y, from.h, dy, edge.includes("t"));
  }
  positionSelection(shape);
  queueRender();
});

for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) {
  overlay.addEventListener(name, (event) => {
    if (pointer?.id === event.pointerId) pointer = undefined;
  });
}

document.addEventListener("pointerdown", (event) => {
  if (!selected || event.button !== 0 || pointer) return;
  if (!event.target.closest("#overlay, #settings")) selectShape(undefined);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && selected) selectShape(undefined);
});

async function loadImage(url, name) {
  const ticket = ++imageRequest;
  try {
    const loaded = new Image();
    loaded.src = url;
    await loaded.decode();
    if (ticket !== imageRequest) return;
    const width = loaded.naturalWidth;
    const height = loaded.naturalHeight;
    if (!width || !height) throw new Error("Empty image");
    const scale = Math.min(1, 1440 / Math.max(width, height));
    sample.width = Math.max(1, Math.round(width * scale));
    sample.height = Math.max(1, Math.round(height * scale));
    sampleContext.drawImage(loaded, 0, 0, sample.width, sample.height);
    const pixels = sampleContext.getImageData(0, 0, sample.width, sample.height);
    original = pixels;
    luminance = readLuminance(pixels.data);
    canvas.width = sample.width;
    canvas.height = sample.height;
    image = loaded;
    fileName = name;
    photo.style.setProperty("--photo-ratio", width / height);
    photo.style.setProperty("--photo-width", `${Math.min(1800, 625 * width / height)}px`);
    photo.hidden = false;
    document.body.classList.add("has-photo");
    $("empty").hidden = true;
    $("stage").classList.remove("stage-empty");
    $("compare").hidden = false;
    $("preview-footer").hidden = false;
    document.querySelectorAll("[data-add-shape]").forEach((button) => { button.disabled = false; });
    $("download").disabled = exporting;
    $("filename").textContent = name;
    $("dimensions").textContent = `${width} × ${height} px`;
    selectShape(undefined);
    setBefore(false);
  } catch {
    if (ticket === imageRequest) notify("Не удалось открыть это изображение. Попробуйте PNG, JPEG или WebP.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadFile(file) {
  if (file) void loadImage(URL.createObjectURL(file), file.name);
}

function afterPaint() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function exportImage(format) {
  if (!image || exporting) return;
  const jpeg = format === "jpeg";
  const mime = jpeg ? "image/jpeg" : "image/png";
  const source = image;
  const name = fileName.replace(/\.[^.]+$/, "") || "фото";
  const config = structuredClone(settings);
  const button = $("download");
  const label = button.lastElementChild;
  exporting = true;
  button.disabled = true;
  label.textContent = "Подготовка…";
  const output = document.createElement("canvas");
  try {
    if (config.textures.paper.enabled && config.textures.paper.strength) await loadPaperTexture();
    await afterPaint();
    const width = source.naturalWidth;
    const height = source.naturalHeight;
    output.width = width;
    output.height = height;
    const ctx = output.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0);
    const effect = buildEffect(config, width, height);
    await renderExport(ctx, width, height, effect);
    if (jpeg) {
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, width, height);
    }
    const blob = await new Promise((resolve) => output.toBlob(resolve, mime, jpeg ? 0.96 : undefined));
    if (!blob || blob.type !== mime) throw new Error("Image encoding failed");
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}-ACID.${jpeg ? "jpg" : "png"}`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch {
    notify(`Не удалось сохранить ${jpeg ? "JPEG" : "PNG"}. Возможно, фото слишком большое для браузера.`);
  } finally {
    output.width = 0;
    output.height = 0;
    exporting = false;
    button.disabled = false;
    label.textContent = "Скачать";
  }
}

palettes.forEach((palette) => {
  const button = document.createElement("button");
  button.className = "preset";
  button.type = "button";
  button.innerHTML = `<span class="strip" aria-hidden="true">${palette.colors.map((color) => `<i style="background:${color}"></i>`).join("")}</span>${palette.name}`;
  button.onclick = () => {
    settings.colors = [...palette.colors];
    renderColor();
    queueRender();
  };
  $("presets").append(button);
});

$("softness").oninput = (event) => {
  settings.softness = Number(event.target.value);
  $("softness-value").textContent = percent(settings.softness);
  queueRender();
};
$("shape-softness").oninput = (event) => {
  const shape = activeShape();
  if (!shape) return;
  shape.softness = Number(event.target.value);
  $("shape-softness-value").textContent = percent(shape.softness);
  queueRender();
};
for (const [property, inputId, format] of [
  ["points", "star-points", String],
  ["thickness", "star-thickness", percent]
]) {
  $(inputId).oninput = (event) => {
    const shape = activeShape();
    if (shape?.type !== "star") return;
    shape[property] = Number(event.target.value);
    $(`${inputId}-value`).textContent = format(shape[property]);
    queueRender();
  };
}
document.querySelectorAll("[data-add-shape]").forEach((button) => { button.onclick = () => addShape(button.dataset.addShape); });
$("clear-shapes").onclick = () => {
  settings.shapes = [];
  selectShape(undefined);
  queueRender();
  document.querySelector("[data-add-shape]").focus();
};
$("reset").onclick = resetSettings;
$("compare").onclick = () => setBefore(!before);
const downloadOptions = $("download-options");
function setDownloadOptions(open) {
  downloadOptions.hidden = !open;
  $("download").setAttribute("aria-expanded", String(open));
}
$("download").onclick = () => setDownloadOptions(downloadOptions.hidden);
downloadOptions.addEventListener("click", (event) => {
  const option = event.target.closest("[data-export]");
  if (!option) return;
  setDownloadOptions(false);
  void exportImage(option.dataset.export);
});
document.addEventListener("pointerdown", (event) => {
  if (!downloadOptions.hidden && !event.target.closest("#download-control")) setDownloadOptions(false);
});
$("download-control").addEventListener("focusout", (event) => {
  if (!$("download-control").contains(event.relatedTarget)) setDownloadOptions(false);
});
$("download-control").addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || downloadOptions.hidden) return;
  event.stopPropagation();
  setDownloadOptions(false);
  $("download").focus();
});
$("upload").onclick = () => $("file").click();
$("empty-upload").onclick = () => $("file").click();
$("file").onchange = (event) => {
  loadFile(event.target.files[0]);
  event.target.value = "";
};

for (const tab of toolTabs) tab.onclick = () => activateTool(tab);
$("tool-tabs").onkeydown = (event) => {
  const index = toolTabs.indexOf(event.target);
  if (index === -1) return;
  const last = toolTabs.length - 1;
  const nextIndex = {
    ArrowLeft: index === 0 ? last : index - 1,
    ArrowRight: index === last ? 0 : index + 1,
    Home: 0,
    End: last
  }[event.key];
  if (nextIndex === undefined) return;
  event.preventDefault();
  const next = toolTabs[nextIndex];
  activateTool(next);
  next.focus();
};

let dragDepth = 0;
window.addEventListener("dragenter", (event) => {
  if (!$("card-view").hidden || !event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  dragDepth++;
  $("drop-cover").hidden = false;
});
window.addEventListener("dragover", (event) => {
  if (!$("card-view").hidden || !event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = "copy";
});
window.addEventListener("dragleave", () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) $("drop-cover").hidden = true;
});
window.addEventListener("drop", (event) => {
  if (!$("card-view").hidden || !event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  dragDepth = 0;
  $("drop-cover").hidden = true;
  loadFile(event.dataTransfer.files[0]);
});

resetSettings();
