import { deflateSync } from "node:zlib";
// Gentle light settles across the table before anyone speaks.
import { mkdirSync, writeFileSync } from "node:fs";

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 4);

type RGB = [number, number, number];
const PAPER: RGB = [247, 241, 227];
const INK: RGB = [23, 23, 23];
const RED: RGB = [179, 35, 27];
const NAVY: RGB = [23, 54, 93];
const TEAL: RGB = [0, 110, 110];
const GOLD: RGB = [205, 145, 35];
const SKY: RGB = [174, 205, 228];
const SAND: RGB = [238, 214, 160];
const GREEN: RGB = [58, 132, 74];
const GREY: RGB = [105, 105, 105];
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];

function setPx(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
  px[i + 3] = 255;
}

function rect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPx(xx, yy, c);
  }
}

function frame(x: number, y: number, w: number, h: number, c: RGB, t = 2): void {
  rect(x, y, w, t, c);
  rect(x, y + h - t, w, t, c);
  rect(x, y, t, h, c);
  rect(x + w - t, y, t, h, c);
}

function line(x0: number, y0: number, x1: number, y1: number, c: RGB, t = 2): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    rect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
  }
}

function circle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = cy - r; y <= cy + r; y++) {
    for (let x = cx - r; x <= cx + r; x++) {
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) setPx(x, y, c);
    }
  }
}

function ring(cx: number, cy: number, r: number, c: RGB, t = 3): void {
  for (let y = cy - r - t; y <= cy + r + t; y++) {
    for (let x = cx - r - t; x <= cx + r + t; x++) {
      const d = Math.sqrt((x - cx) * (x - cx) + (y - cy) * (y - cy));
      if (Math.abs(d - r) <= t / 2) setPx(x, y, c);
    }
  }
}

function tri(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minX = Math.min(x0, x1, x2);
  const maxX = Math.max(x0, x1, x2);
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (den === 0) return;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const a = ((y1 - y2) * (x - x2) + (x2 - x1) * (y - y2)) / den;
      const b = ((y2 - y0) * (x - x2) + (x0 - x2) * (y - y2)) / den;
      const g = 1 - a - b;
      if (a >= 0 && b >= 0 && g >= 0) setPx(x, y, c);
    }
  }
}

const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "01010", "00100", "00100", "00100", "01010", "10001"],
  Y: ["10001", "01010", "00100", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00010", "00100", "01000", "10000", "10000", "11111"],
  a: ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  b: ["10000", "10000", "10110", "11001", "10001", "10001", "11110"],
  c: ["00000", "00000", "01110", "10000", "10000", "10001", "01110"],
  d: ["00001", "00001", "01101", "10011", "10001", "10001", "01111"],
  e: ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  f: ["00110", "01001", "01000", "11100", "01000", "01000", "01000"],
  g: ["00000", "00000", "01111", "10001", "01111", "00001", "01110"],
  h: ["10000", "10000", "10110", "11001", "10001", "10001", "10001"],
  i: ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  j: ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  k: ["10000", "10000", "10010", "10100", "11000", "10100", "10010"],
  l: ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  m: ["00000", "00000", "11010", "10101", "10101", "10101", "10101"],
  n: ["00000", "00000", "10110", "11001", "10001", "10001", "10001"],
  o: ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  p: ["00000", "00000", "11100", "10010", "11100", "10000", "10000"],
  q: ["00000", "00000", "01110", "10001", "01111", "00001", "00001"],
  r: ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  s: ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  t: ["01000", "01000", "11100", "01000", "01000", "01001", "00110"],
  u: ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  v: ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  w: ["00000", "00000", "10001", "10101", "10101", "10101", "01010"],
  x: ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  y: ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  z: ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
};

function charW(scale: number): number {
  return 6 * scale;
}

function textW(s: string, scale: number): number {
  return s.length * charW(scale) - scale;
}

function drawText(x: number, y: number, s: string, scale: number, c: RGB, bold = false): void {
  let cx = x;
  for (const ch of s) {
    const glyph = FONT[ch] ?? FONT["?"];
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] === "1") {
          rect(cx + gx * scale, y + gy * scale, scale, scale, c);
          if (bold) rect(cx + gx * scale + 1, y + gy * scale, scale, scale, c);
        }
      }
    }
    cx += charW(scale);
  }
}

function wrap(s: string, maxW: number, scale: number): string[] {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const word of words) {
    const next = cur === "" ? word : cur + " " + word;
    if (textW(next, scale) <= maxW || cur === "") {
      cur = next;
    } else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur !== "") lines.push(cur);
  return lines;
}

function drawWrapped(x: number, y: number, s: string, maxW: number, scale: number, c: RGB, leading: number, bold = false): number {
  const lines = wrap(s, maxW, scale);
  for (let i = 0; i < lines.length; i++) {
    drawText(x, y + i * leading, lines[i], scale, c, bold);
  }
  return y + lines.length * leading;
}

function sceneGambia(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  circle(x + w - 42, y + 34, 20, GOLD);
  rect(x, y + h - 38, w, 38, SAND);
  rect(x + 62, y + 58, 92, 96, NAVY);
  rect(x + 62, y + 58, 92, 12, RED);
  rect(x + 88, y + 48, 40, 10, INK);
  circle(x + 108, y + 34, 9, RED);
  circle(x + 92, y + 104, 12, GOLD);
  circle(x + 124, y + 122, 10, TEAL);
  circle(x + 104, y + 140, 8, RED);
  rect(x + 190, y + 76, 76, 78, WHITE);
  frame(x + 190, y + 76, 76, 78, INK, 3);
  circle(x + 228, y + 104, 16, INK);
  rect(x + 206, y + 130, 44, 8, RED);
  line(x + 20, y + h - 18, x + w - 20, y + h - 18, INK, 3);
}

function sceneParliament(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [224, 232, 244]);
  tri(x + 14, y + 28, x + w / 2, y + 6, x + w - 14, y + 28, NAVY);
  rect(x + 16, y + 30, w - 32, 8, NAVY);
  for (let i = 0; i < 5; i++) rect(x + 22 + i * 22, y + 42, 9, 38, WHITE);
  rect(x + 14, y + 80, w - 28, 7, NAVY);
  ring(x + w - 24, y + 24, 13, RED, 4);
  line(x + w - 24, y + 24, x + w - 24, y + 15, RED, 3);
  line(x + w - 24, y + 24, x + w - 17, y + 28, RED, 3);
}

function sceneTrade(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [235, 244, 231]);
  rect(x + 14, y + 22, 38, 58, GOLD);
  rect(x + 14, y + 22, 38, 10, GREEN);
  rect(x + w - 52, y + 22, 38, 58, SKY);
  rect(x + w - 52, y + 22, 38, 10, NAVY);
  line(x + 54, y + 42, x + w - 54, y + 42, RED, 4);
  tri(x + w - 54, y + 36, x + w - 54, y + 48, x + w - 42, y + 42, RED);
  line(x + w - 54, y + 64, x + 54, y + 64, TEAL, 4);
  tri(x + 54, y + 58, x + 54, y + 70, x + 42, y + 64, TEAL);
  circle(x + w / 2, y + 54, 9, GOLD);
}

function sceneMarket(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [24, 34, 58]);
  circle(x + w - 26, y + 22, 12, GOLD);
  circle(x + w - 31, y + 19, 10, [24, 34, 58]);
  const bars = [22, 38, 30, 52, 44, 62];
  for (let i = 0; i < bars.length; i++) {
    const bx = x + 14 + i * 19;
    rect(bx, y + h - 14 - bars[i], 11, bars[i], i % 2 === 0 ? TEAL : GOLD);
  }
  line(x + 12, y + h - 14, x + w - 10, y + h - 14, WHITE, 2);
  line(x + 16, y + 58, x + 48, y + 38, WHITE, 3);
  line(x + 48, y + 38, x + 76, y + 48, WHITE, 3);
  line(x + 76, y + 48, x + 104, y + 24, WHITE, 3);
}

function sceneRunner(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, SKY);
  rect(x, y + h - 18, w, 18, SAND);
  rect(x + 12, y + 10, 8, 62, RED);
  rect(x + w - 20, y + 10, 8, 62, RED);
  rect(x + 12, y + 10, w - 20, 10, RED);
  circle(x + 62, y + 34, 8, INK);
  line(x + 62, y + 42, x + 52, y + 58, INK, 5);
  line(x + 52, y + 58, x + 38, y + 72, INK, 5);
  line(x + 52, y + 58, x + 72, y + 68, INK, 5);
  line(x + 60, y + 48, x + 78, y + 40, INK, 4);
  line(x + 60, y + 48, x + 44, y + 54, INK, 4);
  circle(x + 96, y + 62, 6, NAVY);
  line(x + 96, y + 68, x + 88, y + 80, NAVY, 4);
  line(x + 88, y + 80, x + 76, y + 88, NAVY, 4);
  line(x + 88, y + 80, x + 104, y + 86, NAVY, 4);
}

function sceneF1(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [38, 48, 72]);
  rect(x, y + h - 20, w, 20, GREY);
  for (let i = 0; i < 4; i++) {
    rect(x + 16 + i * 30, y + 8, 4, 26, WHITE);
    circle(x + 18 + i * 30, y + 10, 5, GOLD);
  }
  rect(x + 24, y + 58, 76, 12, RED);
  tri(x + 58, y + 58, x + 76, y + 44, x + 92, y + 58, RED);
  rect(x + 96, y + 62, 18, 6, RED);
  circle(x + 42, y + 76, 10, BLACK);
  circle(x + 94, y + 76, 10, BLACK);
  circle(x + 42, y + 76, 4, WHITE);
  circle(x + 94, y + 76, 4, WHITE);
  line(x + 12, y + h - 10, x + w - 12, y + h - 10, WHITE, 3);
}

function sceneBallot(x: number, y: number, w: number, h: number): void {
  rect(x, y, w, h, [244, 238, 220]);
  rect(x + 34, y + 42, 64, 42, NAVY);
  rect(x + 54, y + 36, 24, 7, INK);
  rect(x + 48, y + 16, 36, 26, WHITE);
  frame(x + 48, y + 16, 36, 26, INK, 2);
  line(x + 55, y + 24, x + 77, y + 24, GREY, 2);
  line(x + 55, y + 31, x + 77, y + 31, GREY, 2);
  line(x + 88, y + 58, x + 116, y + 30, RED, 5);
  tri(x + 116, y + 30, x + 110, y + 40, x + 121, y + 39, GOLD);
}

function card(x: number, y: number, w: number, h: number, kicker: string, headline: string, body: string, source: string, scene: (x: number, y: number, w: number, h: number) => void): void {
  rect(x, y, w, h, WHITE);
  frame(x, y, w, h, INK, 2);
  rect(x, y, w, 7, RED);
  drawText(x + 14, y + 15, kicker, 2, RED, true);
  scene(x + w - 146, y + 14, 132, 88);
  drawWrapped(x + 14, y + 36, headline, w - 172, 3, INK, 24, true);
  drawWrapped(x + 14, y + 110, body, w - 28, 2, INK, 18, false);
  drawText(x + 14, y + h - 22, source, 2, NAVY, true);
}

function drawPage(): void {
  rect(0, 0, W, H, PAPER);
  rect(0, 0, W, 10, RED);
  const title = "THE SUNDAY WORLD";
  drawText(Math.round((W - textW(title, 6)) / 2), 24, title, 6, INK, true);
  const date = "Sunday 6 December 2026 - World news in one page";
  drawText(Math.round((W - textW(date, 2)) / 2), 78, date, 2, NAVY, true);
  line(28, 104, 996, 104, INK, 3);
  line(28, 110, 996, 110, RED, 2);

  const lx = 28;
  const ly = 122;
  const lw = 968;
  const lh = 262;
  rect(lx, ly, lw, lh, WHITE);
  frame(lx, ly, lw, lh, INK, 3);
  rect(lx, ly, lw, 9, RED);
  drawText(lx + 18, ly + 20, "LEAD STORY - THE GAMBIA", 2, RED, true);
  drawWrapped(lx + 18, ly + 46, "Gambia awaits result as Barrow seeks a third term", 610, 4, INK, 32, true);
  drawWrapped(
    lx + 18,
    ly + 148,
    "Voters dropped marbles into drums at 1,773 polling stations on Saturday. Results are expected on Sunday, with President Adama Barrow seeking a third term against six challengers.",
    610,
    2,
    INK,
    19,
    false,
  );
  sceneGambia(lx + 652, ly + 34, 292, 176);
  drawText(lx + 18, ly + lh - 28, "Associated Press / Reuters - results due 6 December 2026", 2, NAVY, true);

  const gx = 28;
  const gy = 398;
  const gw = 477;
  const gh = 196;
  const gap = 14;
  card(gx, gy, gw, gh, "ISRAEL", "Eisenkot mandate expires today", "Eisenkot must form a government or seek a 14-day extension. The October vote left no majority bloc.", "AP / Reuters - 6 December 2026", sceneParliament);
  card(gx + gw + gap, gy, gw, gh, "TRADE", "India and Israel resume talks", "Third-round talks open in Jerusalem on tariffs, market access, services and intellectual property.", "Reuters - 6 December 2026", sceneTrade);
  card(gx, gy + gh + gap, gw, gh, "MARKETS", "Wall Street adds a night session", "Nasdaq and NYSE Arca add a 9 p.m. to 4 a.m. session, taking weekday trading to 23 hours.", "Reuters - 6 December 2026", sceneMarket);
  card(gx + gw + gap, gy + gh + gap, gw, gh, "SPAIN", "36,500 runners take on Valencia", "The 46th marathon starts at 08:15. Organisers offer 1 million euros for a world record.", "Valencia Marathon - 6 December 2026", sceneRunner);
  card(gx, gy + 2 * (gh + gap), gw, gh, "FORMULA 1", "Abu Dhabi closes the F1 season", "Yas Marina hosts the 58-lap finale at 17:00. Antonelli and Mercedes already hold both titles.", "Formula 1 / FIA - 6 December 2026", sceneF1);
  card(gx + gw + gap, gy + 2 * (gh + gap), gw, gh, "SERBIA", "Nominations close tonight", "Candidates need 10,000 signatures by midnight. Saicic is proclaimed with 61,855 valid signatures.", "CRTA / RIK - 6 December 2026", sceneBallot);
}

const CRC_TABLE = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c;
}

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePng(): Buffer {
  const raw = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 4 + 1)] = 0;
    Buffer.from(px.buffer, y * W * 4, W * 4).copy(raw, y * (W * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

drawPage();
mkdirSync("/output", { recursive: true });
writeFileSync("/output/entry.png", encodePng());
