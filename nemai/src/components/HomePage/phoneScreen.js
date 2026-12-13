/*
 * Code-drawn recreation of the NEM AI app screens (light theme) for the 3D phone.
 * Everything is vector text and shapes on a 3x canvas (1179 x 2556), so the phone screen stays
 * sharp at any zoom. Layout, strings and colours follow the app's light UI: a deep-teal Home
 * header over a light-grey page with white hairline cards, and a light Chat screen.
 * Units below are iPhone points (393 x 852).
 */

import "@fontsource/inter/latin-600.css";
import "@fontsource/inter/latin-700.css";

export const SCREEN_PT_W = 393;
export const SCREEN_PT_H = 852;
const FONT = '"Prometo", "Noto Sans Thai", "Leelawadee UI", "Thonburi", sans-serif';

const C = {
  bg: "#f4f5f5",
  card: "#ffffff",
  line: "#e3e6e6",
  text: "#1f2223",
  muted: "#6b7072",
  faint: "#9a9fa1",
  teal: "#1c6f8c",
  brand: "#2187aa",
  mint: "#dff3ea",
  mintText: "#2f7f6a",
  field: "#eef0f0",
  battery: "#34c759",
};

const font = (size, weight = 400) => `${weight} ${size}px ${FONT}`;

/* ---------- small drawing helpers ---------- */

function rr(g, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rad, y);
  g.arcTo(x + w, y, x + w, y + h, rad);
  g.arcTo(x + w, y + h, x, y + h, rad);
  g.arcTo(x, y + h, x, y, rad);
  g.arcTo(x, y, x + w, y, rad);
  g.closePath();
}

function text(g, str, x, y, size, color, weight = 400, align = "left", spacing = 0) {
  g.font = font(size, weight);
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = "alphabetic";
  if (spacing && "letterSpacing" in g) g.letterSpacing = `${spacing}px`;
  g.fillText(str, x, y);
  if (spacing && "letterSpacing" in g) g.letterSpacing = "0px";
}

function wrap(g, str, size, weight, maxW) {
  g.font = font(size, weight);
  const out = [];
  let line = "";
  str.split(" ").forEach((word) => {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > maxW) {
      out.push(line);
      line = word;
    } else {
      line = next;
    }
  });
  if (line) out.push(line);
  return out;
}

function stroke(g, color, width = 1.6) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.stroke();
}

/* A white card with a hairline border and a very soft shadow, like the app's cards. */
function card(g, x, y, w, h, r = 20, fill = C.card) {
  g.save();
  g.shadowColor = "rgba(28, 60, 70, 0.06)";
  g.shadowBlur = 10;
  g.shadowOffsetY = 2;
  rr(g, x, y, w, h, r);
  g.fillStyle = fill;
  g.fill();
  g.restore();
  rr(g, x + 0.5, y + 0.5, w - 1, h - 1, r);
  g.strokeStyle = C.line;
  g.lineWidth = 1;
  g.stroke();
}

function chevron(g, x, y, color = "#a3a8aa") {
  g.beginPath();
  g.moveTo(x - 3, y - 6);
  g.lineTo(x + 3, y);
  g.lineTo(x - 3, y + 6);
  stroke(g, color, 1.8);
}

function chevronDown(g, x, y, color) {
  g.beginPath();
  g.moveTo(x - 4, y - 2);
  g.lineTo(x, y + 2);
  g.lineTo(x + 4, y - 2);
  stroke(g, color, 1.7);
}

/* ---------- status bar (iOS layout) ---------- */

// The real system font on Apple devices; Inter (self-hosted, OFL) as the look-alike elsewhere.
const SYS_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Inter", "Helvetica Neue", Arial, sans-serif';
const ISLAND_CY = 26.5; // vertical centre of the Dynamic Island, in points

function statusBar(g, time, battery, fg, cut) {
  const cy = ISLAND_CY;
  // Time: semibold, centred in the area left of the island.
  g.font = `600 17px ${SYS_FONT}`;
  g.fillStyle = fg;
  g.textAlign = "center";
  g.textBaseline = "middle";
  if ("letterSpacing" in g) g.letterSpacing = "-0.2px";
  g.fillText(time, 74, cy + 0.5);
  if ("letterSpacing" in g) g.letterSpacing = "0px";

  const bottom = cy + 5.5;
  // Cellular: four ascending rounded bars.
  const sx = 283;
  [4.2, 6.4, 8.6, 11].forEach((h, i) => {
    rr(g, sx + i * 4.7, bottom - h, 3, h, 0.9);
    g.fillStyle = fg;
    g.fill();
  });
  // Wi-Fi: a wedge and two filled arcs fanning out from one point.
  const wx = 311.5;
  const wy = bottom + 0.6;
  const a0 = Math.PI * 1.25;
  const a1 = Math.PI * 1.75;
  g.fillStyle = fg;
  g.beginPath();
  g.moveTo(wx, wy);
  g.arc(wx, wy, 4.2, a0, a1);
  g.closePath();
  g.fill();
  [[6.2, 8.6], [10.4, 12.6]].forEach(([r0, r1]) => {
    g.beginPath();
    g.arc(wx, wy, r1, a0, a1);
    g.arc(wx, wy, r0, a1, a0, true);
    g.closePath();
    g.fill();
  });
  // Battery: translucent body, solid fill for the charge, the percentage knocked out of it.
  const bx = 326;
  const bw = 25;
  const bh = 12;
  const by = cy - bh / 2;
  g.save();
  g.globalAlpha = 0.35;
  rr(g, bx, by, bw, bh, 3.8);
  g.fillStyle = fg;
  g.fill();
  rr(g, bx + bw + 1.2, cy - 2, 1.6, 4, 0.8);
  g.fill();
  g.restore();
  g.save();
  rr(g, bx, by, bw, bh, 3.8);
  g.clip();
  g.fillStyle = fg;
  g.fillRect(bx, by, bw * (Number(battery) / 100), bh);
  g.restore();
  g.font = `700 10px ${SYS_FONT}`;
  g.fillStyle = cut;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(battery, bx + bw / 2, cy + 0.5);
}

function homeIndicator(g, color = "#111314") {
  rr(g, 126, 841, 141, 5, 2.5);
  g.fillStyle = color;
  g.fill();
}

/* ---------- tab bar ---------- */

function homeIcon(g, x, y, color, filled) {
  g.beginPath();
  g.moveTo(x - 10, y - 1);
  g.lineTo(x, y - 10);
  g.lineTo(x + 10, y - 1);
  g.moveTo(x - 7.5, y - 3);
  g.lineTo(x - 7.5, y + 9);
  g.lineTo(x + 7.5, y + 9);
  g.lineTo(x + 7.5, y - 3);
  if (filled) {
    g.save();
    g.beginPath();
    g.moveTo(x, y - 10);
    g.lineTo(x + 8.5, y - 2);
    g.lineTo(x + 8.5, y + 9);
    g.lineTo(x - 8.5, y + 9);
    g.lineTo(x - 8.5, y - 2);
    g.closePath();
    g.fillStyle = color;
    g.fill();
    rr(g, x - 2.5, y + 2, 5, 7, 1);
    g.fillStyle = "#eceeee";
    g.fill();
    g.restore();
  } else {
    stroke(g, color, 1.9);
    g.beginPath();
    g.rect(x - 2.5, y + 2, 5, 7);
    stroke(g, color, 1.9);
  }
}

function chatIcon(g, x, y, color, filled) {
  rr(g, x - 11, y - 9, 22, 16, 5);
  g.moveTo(x - 4, y + 7);
  g.lineTo(x - 7, y + 11);
  g.lineTo(x + 1, y + 7);
  if (filled) {
    g.fillStyle = color;
    g.fill();
  } else {
    stroke(g, color, 1.9);
  }
}

function profileIcon(g, x, y, color) {
  g.beginPath();
  g.arc(x, y - 4, 5, 0, Math.PI * 2);
  stroke(g, color, 1.9);
  g.beginPath();
  g.moveTo(x - 9, y + 10);
  g.quadraticCurveTo(x - 9, y + 2, x, y + 2);
  g.quadraticCurveTo(x + 9, y + 2, x + 9, y + 10);
  g.closePath();
  stroke(g, color, 1.9);
}

/* Floating white pill tab bar; the active tab sits on a light-grey pill and turns teal. */
function tabBar(g, active) {
  g.save();
  g.shadowColor = "rgba(20, 50, 60, 0.12)";
  g.shadowBlur = 18;
  g.shadowOffsetY = 4;
  rr(g, 64, 775, 266, 60, 30);
  g.fillStyle = "#ffffff";
  g.fill();
  g.restore();
  rr(g, 64.5, 775.5, 265, 59, 29.5);
  g.strokeStyle = C.line;
  g.lineWidth = 1;
  g.stroke();
  const xs = { Home: 112, Chat: 197, Profile: 282 };
  rr(g, xs[active] - 44, 781, 88, 48, 24);
  g.fillStyle = "#eceeee";
  g.fill();
  const col = (name) => (name === active ? C.teal : "#1b1d1e");
  homeIcon(g, xs.Home, 797, col("Home"), active === "Home");
  chatIcon(g, xs.Chat, 797, col("Chat"), active === "Chat");
  profileIcon(g, xs.Profile, 797, col("Profile"));
  Object.entries(xs).forEach(([name, x]) => text(g, name, x, 823, 11.5, col(name), name === active ? 600 : 400, "center"));
}

/* ---------- icons ---------- */

const iconPainters = {
  moon(g, x, y, c) {
    g.beginPath();
    g.arc(x, y, 8, 0.35 * Math.PI, 1.65 * Math.PI, false);
    g.arc(x + 4.5, y - 1.5, 6.5, 1.5 * Math.PI, 0.45 * Math.PI, true);
    g.closePath();
    g.fillStyle = c;
    g.fill();
  },
  walk(g, x, y, c) {
    g.beginPath();
    g.arc(x + 1.5, y - 7.5, 2.4, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
    g.beginPath();
    g.moveTo(x + 1, y - 4);
    g.lineTo(x - 1, y + 2);
    g.lineTo(x - 5, y + 9);
    g.moveTo(x - 1, y + 2);
    g.lineTo(x + 4, y + 5);
    g.lineTo(x + 5, y + 9);
    g.moveTo(x - 5, y - 1);
    g.lineTo(x + 1, y - 4);
    g.lineTo(x + 6, y - 1);
    stroke(g, c, 2.2);
  },
  heart(g, x, y, c) {
    g.beginPath();
    g.moveTo(x, y + 8);
    g.bezierCurveTo(x - 11, y, x - 9, y - 9, x - 4, y - 8);
    g.bezierCurveTo(x - 1.5, y - 7.5, x, y - 5, x, y - 4);
    g.bezierCurveTo(x, y - 5, x + 1.5, y - 7.5, x + 4, y - 8);
    g.bezierCurveTo(x + 9, y - 9, x + 11, y, x, y + 8);
    g.fillStyle = c;
    g.fill();
  },
  flame(g, x, y, c) {
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
    g.beginPath();
    g.moveTo(x, y + 6);
    g.bezierCurveTo(x - 6, y + 5, x - 5, y - 2, x - 1, y - 6);
    g.bezierCurveTo(x - 1, y - 2, x + 2, y - 2, x + 3, y - 4);
    g.bezierCurveTo(x + 6, y, x + 5, y + 5, x, y + 6);
    g.fillStyle = "#ffffff";
    g.fill();
  },
  stopwatch(g, x, y, c) {
    g.beginPath();
    g.arc(x, y + 1, 8, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
    rr(g, x - 3, y - 10, 6, 3, 1);
    g.fill();
    g.beginPath();
    g.moveTo(x, y + 1);
    g.lineTo(x + 3, y - 3);
    stroke(g, "#1e1e1e", 1.8);
  },
  route(g, x, y, c) {
    g.beginPath();
    g.arc(x - 6, y - 7, 2.6, 0, Math.PI * 2);
    g.arc(x + 6, y + 7, 2.6, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
    g.beginPath();
    g.moveTo(x - 6, y - 5);
    g.quadraticCurveTo(x - 4, y + 1, x + 1, y - 1);
    g.quadraticCurveTo(x + 6, y - 2, x + 6, y + 5);
    stroke(g, c, 2.2);
  },
  stairs(g, x, y, c) {
    g.beginPath();
    g.moveTo(x - 9, y + 9);
    g.lineTo(x - 9, y + 5);
    g.lineTo(x - 4, y + 5);
    g.lineTo(x - 4, y + 1);
    g.lineTo(x + 1, y + 1);
    g.lineTo(x + 1, y - 3);
    g.lineTo(x + 6, y - 3);
    stroke(g, c, 2);
    g.beginPath();
    g.arc(x + 1, y - 9, 2.2, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
    g.beginPath();
    g.moveTo(x, y - 6);
    g.lineTo(x - 2, y - 1);
    g.lineTo(x - 5, y + 1);
    stroke(g, c, 2);
  },
  stand(g, x, y, c) {
    g.beginPath();
    g.arc(x, y - 7.5, 2.6, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
    rr(g, x - 4.5, y - 4, 9, 8, 2);
    g.fill();
    g.fillRect(x - 3.5, y + 3, 2.6, 7);
    g.fillRect(x + 0.9, y + 3, 2.6, 7);
  },
};


const wearableCards = [
  { icon: "moon", color: C.brand, label: "Sleep", value: "9h 40m", sub: "Last night" },
  { icon: "walk", color: "#3a8ef6", label: "Daily Steps", value: "498", sub: "steps" },
  { icon: "heart", color: "#ff3b30", label: "Heart Rate", value: "–", sub: "Resting" },
  { icon: "flame", color: "#ff9f0a", label: "Activity", value: "239 kcal", sub: "Active energy" },
  { icon: "stopwatch", color: "#ff9f0a", label: "Exercise", value: "32 min", sub: "So far today" },
  { icon: "route", color: "#ff9f0a", label: "Distance", value: "5.3 km", sub: "Walking + running" },
];

function lightning(g, x, y, c) {
  g.beginPath();
  g.moveTo(x + 1.5, y - 7);
  g.lineTo(x - 4, y + 1);
  g.lineTo(x, y + 1);
  g.lineTo(x - 1.5, y + 7);
  g.lineTo(x + 4, y - 1);
  g.lineTo(x, y - 1);
  g.closePath();
  g.fillStyle = c;
  g.fill();
}

function ring(g, cx, cy, value, track, arc, icon, label) {
  g.beginPath();
  g.arc(cx, cy, 31, 0, Math.PI * 2);
  stroke(g, track, 7);
  if (value > 0) {
    g.beginPath();
    g.arc(cx, cy, 31, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * value) / 100);
    stroke(g, arc, 7);
  }
  icon(cx, cy - 11);
  text(g, String(value), cx, cy + 15, 19, C.text, 600, "center");
  text(g, label, cx, cy + 58, 12.8, C.muted, 400, "center");
}

function drawHome(g, avatar) {
  g.fillStyle = C.bg;
  g.fillRect(0, 0, SCREEN_PT_W, SCREEN_PT_H);

  // Deep-teal header with a faint wave line
  const headline = wrap(g, "A rest day may suit you. Your recovery is lower than usual.", 24, 600, 330);
  const lineTop = 186;
  const pillY = lineTop + (headline.length - 1) * 30 + 24;
  const headerBottom = pillY + 46 + 20;
  g.save();
  rr(g, 0, -40, SCREEN_PT_W, headerBottom + 40, 28);
  g.fillStyle = C.teal;
  g.fill();
  g.beginPath();
  for (let x = 0; x <= SCREEN_PT_W; x += 4) {
    const y = 128 + Math.sin(x / 38) * 9 + Math.sin(x / 17) * 3;
    if (x === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.globalAlpha = 0.16;
  stroke(g, "#ffffff", 1.2);
  g.restore();

  // Logo badge and Numi
  rr(g, 16, 58, 92, 32, 16);
  g.fillStyle = "#ffffff";
  g.fill();
  text(g, "NEM", 30, 80, 15.5, "#111314", 600);
  const nemW = g.measureText("NEM ").width;
  text(g, "AI", 30 + nemW, 80, 15.5, C.brand, 400);
  if (avatar) g.drawImage(avatar, 292, 50, 82, 92);

  text(g, "Good afternoon, Oatty.", 18, 156, 15, "rgba(255,255,255,0.86)", 400);
  headline.forEach((line, i) => text(g, line, 18, lineTop + i * 30, 24, "#ffffff", 600));

  // "Ask about my day" search pill
  rr(g, 16, pillY, 361, 46, 23);
  g.fillStyle = "#ffffff";
  g.fill();
  g.beginPath();
  g.arc(39, pillY + 21, 6.5, 0, Math.PI * 2);
  g.moveTo(44, pillY + 26);
  g.lineTo(49, pillY + 31);
  stroke(g, C.teal, 2);
  text(g, "Ask about my day", 60, pillY + 28.5, 15, C.teal, 600);
  chevron(g, 356, pillY + 23);

  // Health notices
  const noticeY = headerBottom + 14;
  card(g, 16, noticeY, 361, 58, 18);
  g.beginPath();
  g.arc(38, noticeY + 29, 10, 0, Math.PI * 2);
  g.fillStyle = "#34c759";
  g.fill();
  g.beginPath();
  g.moveTo(33.5, noticeY + 29);
  g.lineTo(37, noticeY + 32.5);
  g.lineTo(43, noticeY + 25.5);
  stroke(g, "#ffffff", 2);
  text(g, "No health notices near you.", 58, noticeY + 25, 12.8, C.text, 400);
  text(g, "Air quality moderate.", 58, noticeY + 42, 12.8, C.muted, 400);
  text(g, "Show", 348, noticeY + 34, 13.5, C.teal, 600, "right");
  chevronDown(g, 358, noticeY + 29, C.teal);

  // Readiness / Recovery / Strain rings
  const ringsY = noticeY + 72;
  card(g, 16, ringsY, 361, 132, 22);
  const cy = ringsY + 52;
  ring(g, 78, cy, 39, "#f5ead0", "#c99028", (x, y) => lightning(g, x, y, "#c99028"), "Readiness");
  ring(g, 196.5, cy, 13, "#f8e1d5", "#c4572f", (x, y) => iconPainters.moon(g, x, y, "#c4572f"), "Recovery");
  ring(g, 315, cy, 0, "#d9e9f3", C.teal, (x, y) => iconPainters.flame(g, x, y, C.teal), "Strain");

  // Wearable data
  const headY = ringsY + 132 + 38;
  text(g, "Wearable data", 18, headY, 19.5, C.text, 400);
  g.beginPath();
  g.arc(353, headY - 7, 9, -0.35 * Math.PI, 1.45 * Math.PI);
  stroke(g, C.teal, 1.8);
  g.beginPath();
  g.moveTo(357, headY - 19);
  g.lineTo(359, headY - 13.5);
  g.lineTo(353.5, headY - 12.5);
  stroke(g, C.teal, 1.8);

  wearableCards.forEach((item, i) => {
    const x = i % 2 === 0 ? 16 : 205;
    const y = headY + 18 + Math.floor(i / 2) * 118;
    card(g, x, y, 172, 104, 20);
    iconPainters[item.icon](g, x + 24, y + 25, item.color);
    text(g, item.label, x + 42, y + 30, 13.2, C.text, 400);
    chevron(g, x + 154, y + 25);
    text(g, item.value, x + 15, y + 66, 22.5, C.text, 600);
    text(g, item.sub, x + 15, y + 90, 12.5, C.muted, 400);
  });

  statusBar(g, "16:42", "93", "#ffffff", C.teal);
  tabBar(g, "Home");
  homeIndicator(g);
}

/* ---------- Chat ---------- */

const suggestions = [
  "How can I improve my sleep quality?",
  "Is my resting heart rate normal?",
  "What should I eat before a workout?",
];

const QUESTION = "How can I improve my sleep quality?";

const answer = [
  { kind: "p", runs: [["Improving your sleep quality is crucial for overall health and longevity. Based on your recent sleep data, you had approximately 5 hours and 35 minutes of sleep, which is less than the recommended 7-9 hours for adults. Here are some evidence-based strategies to help you improve your sleep:", 400]] },
  { kind: "li", runs: [["Maintain a Consistent Sleep Schedule:", 600], [" Try to go to bed and wake up at the same time every day, even on weekends. This helps regulate your body's natural sleep-wake cycle (circadian rhythm).", 400]] },
  { kind: "li", runs: [["Create a Relaxing Bedtime Routine:", 600], [" Wind down before bed with activities like reading, taking a warm bath, or listening to calming music. Avoid stimulating activities like intense exercise or stressful discussions.", 400]] },
  { kind: "li", runs: [["Optimize Your Sleep Environment:", 600], [" Make sure your bedroom is dark, quiet, and cool. Consider using blackout curtains, earplugs, or a white noise machine if needed. The ideal temperature for sleep is typically between 60-67°F (15-19°C).", 400]] },
  { kind: "li", runs: [["Manage Stress:", 600], [" Practice relaxation techniques such as meditation, deep breathing exercises, or yoga to help calm your mind before sleep.", 400]] },
  { kind: "li", runs: [["Get Natural Light Exposure:", 600], [" Exposing yourself to natural light, especially in the morning, helps reinforce your circadian rhythm.", 400]] },
  { kind: "p", runs: [["Aim to gradually extend your sleep duration to reach the recommended 7-9 hours per night. If you consistently struggle with sleep despite these changes, it might be beneficial to consult a healthcare professional to rule out underlying sleep disorders.", 400]] },
];

const ANSWER_SIZE = 14.6;
const LINE_H = 22.4;
const BUBBLE_X = 16;
const BUBBLE_W = 361;
const TEXT_X = BUBBLE_X + 16;
const LI_X = BUBBLE_X + 40;
const BULLET_X = BUBBLE_X + 26;
const QUESTION_TOP = 128;
const ANSWER_TOP = 222;
const CONTENT_TOP = 112; // below the header
const CONTENT_BOTTOM = 626; // top of the input panel

/* Greedy wrap of mixed-weight runs into lines of [text, weight] segments. */
function layoutAnswer(g) {
  const lines = [];
  answer.forEach((block, bi) => {
    const x = block.kind === "li" ? LI_X : TEXT_X;
    const maxW = BUBBLE_X + BUBBLE_W - 16 - x;
    const words = [];
    block.runs.forEach(([str, weight]) => {
      str.split(/(?<= )/).forEach((w) => w && words.push([w, weight]));
    });
    let line = [];
    let width = 0;
    const flush = (first) => {
      lines.push({ x, segs: line, bullet: block.kind === "li" && first, gapBefore: first && bi > 0 ? 10 : 0 });
      line = [];
      width = 0;
    };
    let first = true;
    words.forEach(([w, weight]) => {
      g.font = font(ANSWER_SIZE, weight);
      const ww = g.measureText(w).width;
      const trimmed = g.measureText(w.trimEnd()).width;
      if (line.length && width + trimmed > maxW) {
        flush(first);
        first = false;
      }
      const last = line[line.length - 1];
      if (last && last[1] === weight) last[0] += w;
      else line.push([w, weight]);
      width += ww;
    });
    if (line.length) flush(first);
  });
  let y = 0;
  lines.forEach((l) => {
    y += l.gapBefore;
    l.y = y;
    y += LINE_H;
  });
  return { lines, height: y };
}

function chatHeader(g, showNew) {
  card(g, 17, 61, 92, 43, 21.5);
  text(g, "History", 63, 88.5, 15.5, C.teal, 600, "center");
  text(g, "Chat", 196.5, 90, 18.5, C.teal, 400, "center");
  if (showNew > 0) {
    g.save();
    g.globalAlpha *= showNew;
    card(g, 309, 61, 68, 43, 21.5);
    text(g, "New", 343, 88.5, 15.5, C.teal, 600, "center");
    g.restore();
  }
}

function chatPanel(g) {
  g.fillStyle = "#ffffff";
  g.fillRect(0, CONTENT_BOTTOM, SCREEN_PT_W, SCREEN_PT_H - CONTENT_BOTTOM);
  g.fillStyle = C.line;
  g.fillRect(0, CONTENT_BOTTOM, SCREEN_PT_W, 1);
  iconPainters.heart(g, 23, 653, C.teal);
  text(g, "Health data on", 38, 658, 12.5, C.muted, 400);
  text(g, "Change", 377, 659, 15, C.teal, 600, "right");
  // photo button
  rr(g, 16, 676, 44, 44, 14);
  g.fillStyle = C.mint;
  g.fill();
  rr(g, 28, 689, 20, 17, 4);
  stroke(g, C.teal, 1.7);
  g.beginPath();
  g.moveTo(30, 704);
  g.lineTo(36, 697);
  g.lineTo(40, 701);
  g.lineTo(43, 698);
  g.lineTo(46, 704);
  stroke(g, C.teal, 1.5);
  g.beginPath();
  g.arc(42, 693.5, 1.8, 0, Math.PI * 2);
  g.fillStyle = C.teal;
  g.fill();
  // input
  rr(g, 68, 676, 309, 44, 22);
  g.fillStyle = C.field;
  g.fill();
  text(g, "Ask about your health", 86, 703, 15, C.faint, 400);
  g.beginPath();
  g.moveTo(355, 706);
  g.lineTo(355, 690);
  g.moveTo(349, 696);
  g.lineTo(355, 690);
  g.lineTo(361, 696);
  stroke(g, "#a3a8aa", 1.8);
  text(g, "NEM AI gives suggestions, not medical advice.", 196.5, 744, 10.8, C.faint, 400, "center");
  tabBar(g, "Chat");
  homeIndicator(g);
}

function chatIdle(g, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  text(g, "Hello, Oatty", 196.5, 150, 18.5, C.text, 400, "center");
  text(g, "Ask about your sleep, activity, or anything", 196.5, 179, 14.2, C.muted, 400, "center");
  text(g, "else about your health.", 196.5, 198, 14.2, C.muted, 400, "center");
  text(g, "PICK UP WHERE YOU LEFT OFF", 28, 253, 11, C.faint, 400, "left", 0.4);
  text(g, "See all", 341, 254, 14.5, C.teal, 600, "right");
  chevron(g, 351, 249, C.teal);
  const cards = [
    { x: 24, lines: ["How can I", "improve my…"], sub: "Started 34 seconds ago" },
    { x: 205, lines: ["นอนไม่พอ มี", "โอกาสให้ผมเจ็บ…"], sub: "Started 2 days ago" },
  ];
  cards.forEach((item) => {
    card(g, item.x, 277, 165, 132, 18);
    chatIcon(g, item.x + 26, 303, C.teal, false);
    text(g, item.lines[0], item.x + 16, 346, 15.5, C.text, 600);
    text(g, item.lines[1], item.x + 16, 368, 15.5, C.text, 600);
    text(g, item.sub, item.x + 16, 392, 11.2, C.muted, 400);
  });
  suggestions.forEach((s, i) => {
    const y = 449 + i * 51;
    card(g, 24, y, 346, 42, 21);
    text(g, s, 40, y + 27, 14.6, C.text, 600);
  });
  g.restore();
}

function userBubble(g, y, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.font = font(15, 400);
  const w = g.measureText(QUESTION).width + 34;
  const x = 377 - w;
  rr(g, x, y, w, 46, 23);
  g.fillStyle = C.teal;
  g.fill();
  text(g, QUESTION, x + 17, y + 29, 15, "#ffffff", 400);
  // "Sent: your health data"
  g.font = font(11.5, 600);
  const pw = g.measureText("Sent: your health data").width + 22;
  rr(g, 377 - pw, y + 54, pw, 24, 12);
  g.fillStyle = C.mint;
  g.fill();
  text(g, "Sent: your health data", 377 - pw / 2, y + 70, 11.5, C.mintText, 600, "center");
  g.restore();
}

function typingRow(g, y, alpha, t, avatar) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.arc(36, y + 19, 18, 0, Math.PI * 2);
  g.fillStyle = C.mint;
  g.fill();
  if (avatar) g.drawImage(avatar, 24, y + 6, 24, 27);
  card(g, 62, y + 1, 92, 36, 18);
  for (let i = 0; i < 3; i += 1) {
    // a slow wave across the three dots (no hopping)
    const a = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 3 - i * 0.9));
    g.beginPath();
    g.arc(92 + i * 11, y + 19, 3.2, 0, Math.PI * 2);
    g.fillStyle = `rgba(28,111,140,${a.toFixed(3)})`;
    g.fill();
  }
  g.restore();
}

/* Thumbs up, thumbs down and copy, in grey outline, under a finished answer. */
function feedbackRow(g, y, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  const thumb = (x, down) => {
    g.save();
    g.translate(x, y);
    if (down) g.scale(1, -1);
    g.beginPath();
    g.moveTo(-7, -1);
    g.lineTo(-7, 8);
    g.moveTo(-4, 8);
    g.lineTo(5, 8);
    g.quadraticCurveTo(8, 8, 8, 5);
    g.lineTo(8.5, 0);
    g.quadraticCurveTo(8.5, -3, 5.5, -3);
    g.lineTo(1, -3);
    g.lineTo(2, -7);
    g.quadraticCurveTo(2, -9.5, -0.5, -9.5);
    g.lineTo(-4, -1);
    g.lineTo(-4, 8);
    stroke(g, "#8f9496", 1.6);
    g.restore();
  };
  thumb(28, false);
  thumb(56, true);
  rr(g, 78, y - 7, 11, 13, 2.5);
  stroke(g, "#8f9496", 1.6);
  g.beginPath();
  g.moveTo(82, y - 10);
  g.lineTo(91, y - 10);
  g.quadraticCurveTo(93, y - 10, 93, y - 8);
  g.lineTo(93, y + 2);
  stroke(g, "#8f9496", 1.6);
  g.restore();
}

/* ---------- timeline ---------- */

const T = {
  home: 6.5,
  toChat: 1.0,
  idle: 2.2,
  send: 0.8,
  typing: 1.9,
  linesPerSecond: 5.2,
  hold: 1.8,
  toHome: 1.1,
};

const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const easeOut = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

/*
 * mode "loop": Home, then the Chat sequence, then back (one phone).
 * mode "chat": only the Chat sequence, easing back to the empty chat (front phone).
 * mode "home": the Home screen, static (back phone).
 */
// scale: canvas pixels per point. 3 is the native panel; a DOM phone passes its own display
// density so the browser never has to shrink a much larger bitmap (which blurs small text).
export function createPhoneScreen({ mode = "loop", scale = 3 } = {}) {
  const SCALE = scale;
  const canvas = document.createElement("canvas");
  canvas.width = SCREEN_PT_W * SCALE;
  canvas.height = SCREEN_PT_H * SCALE;
  const g = canvas.getContext("2d");
  let layout = null;
  let avatar = null;
  let lastKey = "";

  const avatarImage = new Image();
  avatarImage.decoding = "async";
  avatarImage.onload = () => {
    avatar = avatarImage;
    lastKey = "";
  };
  const avatarReady = new Promise((resolve) => {
    avatarImage.addEventListener("load", resolve, { once: true });
    avatarImage.addEventListener("error", resolve, { once: true });
  });
  avatarImage.src = `${import.meta.env.BASE_URL}numi/Numi_1.png`;

  const fontsReady = document.fonts?.load
    ? Promise.all([document.fonts.load(font(16, 400)), document.fonts.load(font(16, 600)), document.fonts.load("600 17px Inter"), document.fonts.load("700 10px Inter"), document.fonts.ready]).catch(() => {})
    : Promise.resolve();
  const ready = Promise.all([fontsReady, avatarReady]).then(() => {
    layout = null;
    lastKey = "";
  });

  const getLayout = () => {
    if (!layout) {
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      layout = layoutAnswer(g);
    }
    return layout;
  };

  const reveal = () => getLayout().lines.length / T.linesPerSecond;
  const loopLength = () => T.home + T.toChat + T.idle + T.send + T.typing + reveal() + T.hold + T.toHome;

  function drawChat(time, alpha) {
    const { lines, height } = getLayout();
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = C.bg;
    g.fillRect(0, 0, SCREEN_PT_W, SCREEN_PT_H);

    const sendAt = T.idle;
    const typingAt = sendAt + T.send;
    const answerAt = typingAt + T.typing;
    const sendK = easeOut((time - sendAt) / T.send);
    const shown = Math.max(0, (time - answerAt) * T.linesPerSecond);
    const answerK = smooth((time - answerAt) / 0.6);
    const doneK = smooth((shown - lines.length) / 2);

    // Scrollable conversation area
    const cardTop = ANSWER_TOP;
    const visibleBottom = CONTENT_BOTTOM - 18;
    const revealedH = (Math.min(shown, lines.length) / lines.length) * height;
    const revealedBottom = cardTop + 16 + revealedH + 16 + doneK * 44;
    const scroll = Math.max(0, revealedBottom - visibleBottom);

    g.save();
    g.beginPath();
    g.rect(0, CONTENT_TOP, SCREEN_PT_W, CONTENT_BOTTOM - CONTENT_TOP);
    g.clip();
    g.translate(0, -scroll);

    chatIdle(g, 1 - smooth((time - sendAt) / (T.send * 0.7)));
    userBubble(g, QUESTION_TOP + (1 - sendK) * 14, sendK);
    typingRow(g, cardTop, smooth((time - typingAt) / 0.4) * (1 - answerK), time, avatar);

    if (answerK > 0) {
      g.save();
      g.globalAlpha *= answerK;
      card(g, BUBBLE_X, cardTop, BUBBLE_W, revealedH + 32, 20);
      lines.forEach((line, i) => {
        if (i >= shown + 1) return;
        const k = Math.min(1, shown - i);
        if (k <= 0) return;
        const y = cardTop + 16 + line.y + 16 + (1 - k) * 4;
        g.save();
        g.globalAlpha *= k;
        if (line.bullet) {
          g.beginPath();
          g.arc(BULLET_X, y - 5, 2.3, 0, Math.PI * 2);
          g.fillStyle = C.text;
          g.fill();
        }
        let x = line.x;
        line.segs.forEach(([str, weight]) => {
          text(g, str, x, y, ANSWER_SIZE, C.text, weight);
          x += g.measureText(str).width;
        });
        g.restore();
      });
      g.restore();
      feedbackRow(g, cardTop + revealedH + 32 + 24, doneK);
    }
    g.restore();

    // Fixed chrome
    g.fillStyle = C.bg;
    g.fillRect(0, 0, SCREEN_PT_W, CONTENT_TOP);
    chatHeader(g, smooth((time - answerAt) / 0.6));
    chatPanel(g);
    statusBar(g, "16:43", "93", "#111314", C.bg);
    g.restore();
  }

  /*
   * Draw the frame for `seconds` into the canvas. Returns true when pixels changed,
   * so the caller only re-uploads the texture when needed (static phases cost nothing).
   */
  function draw(seconds, { reducedMotion = false } = {}) {
    if (mode === "home") {
      const key = avatar ? "home+" : "home";
      if (lastKey === key) return false;
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawHome(g, avatar);
      lastKey = key;
      return true;
    }
    if (mode === "chat") {
      const answered = T.idle + T.send + T.typing + reveal() + 1.2;
      const Lc = answered + T.hold + 1.2;
      const t = reducedMotion ? answered : ((seconds % Lc) + Lc) % Lc;
      let key;
      if (reducedMotion) key = avatar ? "answered+" : "answered";
      else if (t < T.idle) key = avatar ? "idle+" : "idle";
      else if (t >= answered && t < answered + T.hold) key = "hold";
      else key = `c${Math.floor(t * 30)}`;
      if (key === lastKey) return false;
      lastKey = key;
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawChat(t, 1);
      // Ease back to the empty chat before the loop starts again.
      const back = smooth((t - (Lc - 1.2)) / 1.2);
      if (back > 0) drawChat(0, back);
      return true;
    }
    if (reducedMotion) {
      const key = avatar ? "static+" : "static";
      if (lastKey === key) return false;
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawHome(g, avatar);
      lastKey = key;
      return true;
    }
    const L = loopLength();
    const t = ((seconds % L) + L) % L;
    const chatTime = t - T.home - T.toChat; // 0 when the chat is fully shown
    const homeOut = smooth((t - T.home) / T.toChat);
    const homeIn = smooth((t - (L - T.toHome)) / T.toHome);

    // Key: what is on screen. Static phases produce the same key for every frame.
    let key;
    if (t < T.home) key = "home";
    else if (chatTime >= 0 && chatTime < T.idle) key = "idle";
    else key = `a${Math.floor(t * 30)}`;
    if (key === lastKey) return false;
    lastKey = key;

    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    if (t < T.home) {
      drawHome(g, avatar);
    } else if (t < T.home + T.toChat) {
      drawHome(g, avatar);
      drawChat(0, homeOut);
    } else if (t >= L - T.toHome) {
      drawChat(chatTime, 1);
      g.save();
      g.globalAlpha = homeIn;
      drawHome(g, avatar);
      g.restore();
    } else {
      drawChat(chatTime, 1);
    }
    return true;
  }

  // Forget what was drawn, so the next draw() paints the screen again.
  const invalidate = () => {
    layout = null;
    lastKey = "";
  };

  return { canvas, draw, ready, invalidate };
}

