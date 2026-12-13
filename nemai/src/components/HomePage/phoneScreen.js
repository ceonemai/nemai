/*
 * Code-drawn recreation of the NEM AI app screens for the 3D phone.
 * Everything is vector text and shapes on a 3x canvas (1179 x 2556), so the phone screen stays
 * sharp at any zoom, unlike the old 588 px screenshot and 384 px screen recording.
 * Layout, strings and colours follow `public/app screenshot/app home.jpg` and the frames of
 * `app record.mp4`. Units below are iPhone points (393 x 852).
 */

export const SCREEN_PT_W = 393;
export const SCREEN_PT_H = 852;
const SCALE = 3;
const FONT = '"Prometo", "Noto Sans Thai", "Leelawadee UI", "Thonburi", sans-serif';

const C = {
  bg: "#141414",
  card: "#1e1f20",
  cardLine: "#343637",
  text: "#f4f4f4",
  muted: "#a9adb0",
  faint: "#8a8e91",
  accent: "#4fc3e0",
  title: "#5ac7de",
  homeBar: "#1d7a98",
  bubble: "#4bb8d8",
  bubbleText: "#0d2a33",
  pill: "#2a2d2e",
  panel: "#1b1c1d",
  outline: "#4c4f51",
  battery: "#3fcf5c",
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

function stroke(g, color, width = 1.6) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.stroke();
}

function chevron(g, x, y, color = "#8f9396") {
  g.beginPath();
  g.moveTo(x - 3, y - 6);
  g.lineTo(x + 3, y);
  g.lineTo(x - 3, y + 6);
  stroke(g, color, 1.8);
}

/* ---------- status bar ---------- */

function statusBar(g, time, battery, background) {
  if (background) {
    g.fillStyle = background;
    g.fillRect(0, 0, SCREEN_PT_W, 60);
  }
  text(g, time, 40, 37, 17, "#ffffff", 600);
  // bell with slash (silent mode)
  const bx = 40 + g.measureText(time).width + 13;
  g.beginPath();
  g.moveTo(bx - 5, 34);
  g.quadraticCurveTo(bx - 5, 24, bx, 24);
  g.quadraticCurveTo(bx + 5, 24, bx + 5, 34);
  g.lineTo(bx + 6.5, 35.5);
  g.lineTo(bx - 6.5, 35.5);
  g.closePath();
  g.fillStyle = "#ffffff";
  g.fill();
  g.beginPath();
  g.moveTo(bx - 7, 23);
  g.lineTo(bx + 7, 38);
  stroke(g, background || C.bg, 3.2);
  g.beginPath();
  g.moveTo(bx - 7, 23);
  g.lineTo(bx + 7, 38);
  stroke(g, "#ffffff", 1.5);
  // signal bars
  [5, 7.5, 10, 12.5].forEach((h, i) => {
    rr(g, 281 + i * 5, 36 - h, 3.2, h, 1);
    g.fillStyle = i < 3 ? "#ffffff" : "rgba(255,255,255,0.45)";
    g.fill();
  });
  // wifi
  const wx = 313;
  const wy = 36;
  [10, 6.5, 3].forEach((r) => {
    g.beginPath();
    g.arc(wx, wy, r, Math.PI * 1.25, Math.PI * 1.75);
    stroke(g, "#ffffff", 2.2);
  });
  // battery
  rr(g, 328, 25, 27, 13, 4);
  g.fillStyle = C.battery;
  g.fill();
  rr(g, 356, 29.5, 2, 4, 1);
  g.fill();
  text(g, battery, 341.5, 35.5, 10.5, "#0b2a12", 600, "center");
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
    g.fillStyle = "#1e1e1e";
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

function tabBar(g, active) {
  rr(g, 64, 775, 266, 60, 30);
  g.fillStyle = "#2b2c2d";
  g.fill();
  const xs = { Home: 112, Chat: 197, Profile: 282 };
  rr(g, xs[active] - 46, 779, 92, 52, 26);
  g.fillStyle = "#1c1d1e";
  g.fill();
  const col = (name) => (name === active ? C.accent : "#ffffff");
  homeIcon(g, xs.Home, 797, col("Home"), active === "Home");
  chatIcon(g, xs.Chat, 797, col("Chat"), active === "Chat");
  profileIcon(g, xs.Profile, 797, col("Profile"));
  Object.entries(xs).forEach(([name, x]) => text(g, name, x, 823, 11.5, col(name), 400, "center"));
}

/* ---------- Home: "Wearable data" ---------- */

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
  { icon: "moon", color: "#5ac8fa", label: "Sleep", value: "–", sub: "Last night" },
  { icon: "walk", color: "#3a8ef6", label: "Daily Steps", value: "7,584", sub: "steps" },
  { icon: "heart", color: "#ff3b30", label: "Heart Rate", value: "–", sub: "Resting" },
  { icon: "flame", color: "#ff9f0a", label: "Activity", value: "239 kcal", sub: "Active energy" },
  { icon: "stopwatch", color: "#ff9f0a", label: "Exercise", value: "32 min", sub: "So far today" },
  { icon: "route", color: "#ff9f0a", label: "Distance", value: "5.3 km", sub: "Walking + running" },
  { icon: "stairs", color: "#ff9f0a", label: "Flights", value: "8", sub: "Climbed today" },
  { icon: "stand", color: "#ff9f0a", label: "Stand hours", value: "5 h", sub: "Today" },
];

function drawHome(g) {
  g.fillStyle = C.bg;
  g.fillRect(0, 0, SCREEN_PT_W, SCREEN_PT_H);

  // Readiness card (scrolled so its top sits under the status bar)
  rr(g, 16, 30, 361, 122, 16);
  g.fillStyle = C.card;
  g.fill();
  g.strokeStyle = C.cardLine;
  g.lineWidth = 1;
  g.stroke();
  text(g, "No readiness today", 196.5, 93, 15.5, C.text, 600, "center");
  text(g, "Your watch sent no heart data overnight. Wear it to bed to", 196.5, 113, 12.2, C.muted, 400, "center");
  text(g, "get a score tomorrow.", 196.5, 129, 12.2, C.muted, 400, "center");

  text(g, "Wearable data", 16, 206, 19.5, C.text, 400);
  // refresh icon
  g.beginPath();
  g.arc(351, 199, 9, -0.35 * Math.PI, 1.45 * Math.PI);
  stroke(g, C.accent, 1.8);
  g.beginPath();
  g.moveTo(355, 187);
  g.lineTo(357, 192.5);
  g.lineTo(351.5, 193.5);
  stroke(g, C.accent, 1.8);

  wearableCards.forEach((card, i) => {
    const x = i % 2 === 0 ? 16 : 205;
    const y = 243 + Math.floor(i / 2) * 133;
    rr(g, x, y, 172, 116, 15);
    g.fillStyle = C.card;
    g.fill();
    g.strokeStyle = C.cardLine;
    g.lineWidth = 1;
    g.stroke();
    iconPainters[card.icon](g, x + 24, y + 25, card.color);
    text(g, card.label, x + 42, y + 30, 13.2, C.accent, 400);
    chevron(g, x + 154, y + 25);
    text(g, card.value, x + 15, y + 70, 22.5, "#ffffff", 600);
    text(g, card.sub, x + 15, y + 100, 13, "#c9cccd", 400);
  });

  statusBar(g, "20:34", "93", C.homeBar);
  tabBar(g, "Home");
  rr(g, 126, 841, 141, 5, 2.5);
  g.fillStyle = "#ffffff";
  g.fill();
}

/* ---------- Chat ---------- */

const suggestions = [
  "How can I improve my sleep quality?",
  "Is my resting heart rate normal?",
  "What should I eat before a workout?",
];

const answer = [
  { kind: "p", runs: [["Improving sleep quality is crucial for overall health and longevity. Here are several evidence-based strategies you can adopt:", 400]] },
  { kind: "li", runs: [["Maintain a consistent sleep schedule:", 600], [" Try to go to bed and wake up at the same time every day, even on weekends. This helps regulate your body's natural sleep-wake cycle (circadian rhythm).", 400]] },
  { kind: "li", runs: [["Create a relaxing bedtime routine:", 600], [" Engage in calming activities before bed, such as reading, taking a warm bath, or listening to soothing music. Avoid stimulating activities like intense exercise or stressful discussions.", 400]] },
  { kind: "li", runs: [["Optimize your sleep environment:", 600], [" Ensure your bedroom is dark, quiet, and cool. Consider blackout curtains, earplugs, or a white noise machine if needed. The ideal temperature for sleep is typically between 60-67°F (15-19°C).", 400]] },
  { kind: "li", runs: [["Limit caffeine and alcohol, especially before bed:", 600], [" Caffeine can stay in your system for hours and disrupt sleep. Alcohol might initially make you feel sleepy but can lead to fragmented sleep later in the night.", 400]] },
  { kind: "li", runs: [["Avoid large meals and sugary snacks close to bedtime:", 600], [" A heavy meal can cause discomfort and indigestion, making it harder to fall asleep. Sugary snacks can lead to blood sugar fluctuations that disturb sleep.", 400]] },
  { kind: "li", runs: [["Get regular physical activity:", 600], [" Daily exercise can improve sleep quality, but try to finish moderate to vigorous workouts at least a few hours before bedtime.", 400]] },
  { kind: "li", runs: [["Manage stress:", 600], [" Practice relaxation techniques like meditation, deep breathing exercises, or yoga to reduce stress and anxiety, which can often interfere with sleep.", 400]] },
  { kind: "li", runs: [["Limit screen time before bed:", 600], [" The blue light emitted by electronic devices (phones, tablets, computers, TVs) can suppress melatonin production, a hormone that helps regulate sleep. Try to avoid screens for at least an hour before sleep.", 400]] },
];

const ANSWER_SIZE = 15.2;
const LINE_H = 23.4;
const BUBBLE_X = 16;
const BUBBLE_W = 300;
const TEXT_X = BUBBLE_X + 15;
const LI_X = BUBBLE_X + 55;
const BULLET_X = BUBBLE_X + 37;
const ANSWER_TOP = 186;
const CONTENT_TOP = 112; // below the header
const CONTENT_BOTTOM = 626; // top of the input panel

/* Greedy wrap of mixed-weight runs into lines of [text, weight] segments. */
function layoutAnswer(g) {
  const lines = [];
  answer.forEach((block, bi) => {
    const x = block.kind === "li" ? LI_X : TEXT_X;
    const maxW = BUBBLE_X + BUBBLE_W - 14 - x;
    const words = [];
    block.runs.forEach(([str, weight]) => {
      str.split(/(?<= )/).forEach((w) => w && words.push([w, weight]));
    });
    let line = [];
    let width = 0;
    const flush = (first) => {
      lines.push({ x, segs: line, bullet: block.kind === "li" && first, gapBefore: first && bi > 0 ? (block.kind === "li" && answer[bi - 1].kind === "li" ? 0 : 10) : 0 });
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
  rr(g, 17, 61, 86, 43, 21.5);
  g.fillStyle = C.pill;
  g.fill();
  text(g, "History", 60, 89, 15.5, C.accent, 600, "center");
  text(g, "Chat", 196.5, 91, 18.5, C.title, 400, "center");
  if (showNew > 0) {
    g.save();
    g.globalAlpha *= showNew;
    rr(g, 313, 61, 66, 43, 21.5);
    g.fillStyle = C.pill;
    g.fill();
    text(g, "New", 346, 89, 15.5, C.accent, 600, "center");
    g.restore();
  }
}

function chatPanel(g) {
  g.fillStyle = C.panel;
  g.fillRect(0, CONTENT_BOTTOM, SCREEN_PT_W, SCREEN_PT_H - CONTENT_BOTTOM);
  g.fillStyle = "#262728";
  g.fillRect(0, CONTENT_BOTTOM, SCREEN_PT_W, 1);
  iconPainters.heart(g, 23, 653, C.accent);
  text(g, "Health data on", 38, 658, 12.5, "#c6c9cb", 400);
  text(g, "Change", 379, 659, 15.5, C.accent, 600, "right");
  rr(g, 16, 678, 363, 43, 21.5);
  g.strokeStyle = C.outline;
  g.lineWidth = 1.2;
  g.stroke();
  text(g, "Ask about your health", 32, 705, 15.5, "#8d9193", 400);
  g.beginPath();
  g.moveTo(357, 708);
  g.lineTo(357, 692);
  g.moveTo(351, 698);
  g.lineTo(357, 692);
  g.lineTo(363, 698);
  stroke(g, "#45484a", 1.8);
  text(g, "NEM AI gives suggestions, not medical advice.", 196.5, 741, 10.8, "#8a8d8f", 400, "center");
  tabBar(g, "Chat");
  rr(g, 126, 841, 141, 5, 2.5);
  g.fillStyle = "#ffffff";
  g.fill();
}

function chatIdle(g, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  text(g, "Hello, Oatty", 196.5, 150, 18.5, C.text, 400, "center");
  text(g, "Ask about your sleep, activity, or anything", 196.5, 179, 14.2, C.muted, 400, "center");
  text(g, "else about your health.", 196.5, 198, 14.2, C.muted, 400, "center");
  text(g, "PICK UP WHERE YOU LEFT OFF", 28, 253, 11, "#b0b3b5", 400, "left", 0.4);
  text(g, "See all", 341, 254, 14.5, C.accent, 600, "right");
  chevron(g, 351, 249, C.accent);
  const cards = [
    { x: 24, lines: ["How can I", "improve my…"], sub: "Started 34 seconds ago" },
    { x: 205, lines: ["นอนไม่พอ มี", "โอกาสให้ผมเจ็บ…"], sub: "Started 2 days ago" },
  ];
  cards.forEach((card) => {
    rr(g, card.x, 277, 167, 132, 14);
    g.fillStyle = "#232526";
    g.fill();
    chatIcon(g, card.x + 26, 303, C.accent, false);
    text(g, card.lines[0], card.x + 16, 346, 15.5, C.text, 600);
    text(g, card.lines[1], card.x + 16, 368, 15.5, C.text, 600);
    text(g, card.sub, card.x + 16, 392, 11.2, "#9b9fa1", 400);
  });
  suggestions.forEach((s, i) => {
    const y = 449 + i * 51;
    rr(g, 24, y, 347, 42, 21);
    g.strokeStyle = C.outline;
    g.lineWidth = 1.2;
    g.stroke();
    text(g, s, 40, y + 27, 14.6, C.text, 600);
  });
  g.restore();
}

function userBubble(g, y, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  const x = 78;
  const w = SCREEN_PT_W - x;
  const h = 43;
  g.moveTo(x + 21.5, y);
  g.lineTo(x + w, y);
  g.lineTo(x + w, y + h);
  g.lineTo(x + 21.5, y + h);
  g.arc(x + 21.5, y + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5);
  g.closePath();
  g.fillStyle = C.bubble;
  g.fill();
  text(g, "How can I improve my sleep quality?", x + 16, y + 28, 15.2, C.bubbleText, 400);
  g.restore();
}

function typingRow(g, y, alpha, t, avatar) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  if (avatar) g.drawImage(avatar, 18, y, 33, 37);
  g.beginPath();
  g.ellipse(58, y + 2, 5, 3.5, 0, 0, Math.PI * 2);
  g.fillStyle = "#4a4d4f";
  g.fill();
  rr(g, 72, y + 1, 246, 36, 18);
  g.fillStyle = "#1f2122";
  g.fill();
  g.strokeStyle = "#2c2e30";
  g.lineWidth = 1;
  g.stroke();
  for (let i = 0; i < 3; i += 1) {
    // a slow wave across the three dots (no hopping)
    const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3 - i * 0.9));
    g.beginPath();
    g.arc(91 + i * 10, y + 19, 3.1, 0, Math.PI * 2);
    g.fillStyle = `rgba(79,195,224,${a.toFixed(3)})`;
    g.fill();
  }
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
  hold: 1.6,
  toHome: 1.1,
};

const smooth = (x) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};
const easeOut = (x) => 1 - (1 - Math.min(1, Math.max(0, x))) ** 3;

export function createPhoneScreen() {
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
  avatarImage.src = `${import.meta.env.BASE_URL}numi/Numi_1.png`;

  const ready = (document.fonts?.load
    ? Promise.all([document.fonts.load(font(16, 400)), document.fonts.load(font(16, 600))]).catch(() => {})
    : Promise.resolve()
  ).then(() => {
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

    // Scrollable conversation area
    const bubbleTop = ANSWER_TOP;
    const visibleBottom = CONTENT_BOTTOM - 18;
    const revealedBottom = bubbleTop + 15 + Math.min(shown, lines.length) / lines.length * height + 14;
    const scroll = Math.max(0, revealedBottom - visibleBottom);

    g.save();
    g.beginPath();
    g.rect(0, CONTENT_TOP, SCREEN_PT_W, CONTENT_BOTTOM - CONTENT_TOP);
    g.clip();
    g.translate(0, -scroll);

    chatIdle(g, 1 - smooth((time - sendAt) / (T.send * 0.7)));
    userBubble(g, 130 + (1 - sendK) * 14, sendK);
    typingRow(g, 188, smooth((time - typingAt) / 0.4) * (1 - answerK), time, avatar);

    if (answerK > 0) {
      g.save();
      g.globalAlpha *= answerK;
      const fullH = Math.min(shown, lines.length) / lines.length * height;
      rr(g, BUBBLE_X, bubbleTop, BUBBLE_W, fullH + 30, 16);
      g.fillStyle = "#1f2021";
      g.fill();
      g.strokeStyle = "#303234";
      g.lineWidth = 1;
      g.stroke();
      lines.forEach((line, i) => {
        if (i >= shown + 1) return;
        const k = Math.min(1, shown - i);
        if (k <= 0) return;
        const y = bubbleTop + 15 + line.y + 17 + (1 - k) * 4;
        g.save();
        g.globalAlpha *= k;
        if (line.bullet) {
          g.beginPath();
          g.arc(BULLET_X, y - 5, 2.4, 0, Math.PI * 2);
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
    }
    g.restore();

    // Fixed chrome
    g.fillStyle = C.bg;
    g.fillRect(0, 0, SCREEN_PT_W, CONTENT_TOP);
    chatHeader(g, smooth((time - answerAt) / 0.6));
    chatPanel(g);
    statusBar(g, "21:03", "94", null);
    g.restore();
  }

  /*
   * Draw the frame for `seconds` into the canvas. Returns true when pixels changed,
   * so the caller only re-uploads the texture when needed (static phases cost nothing).
   */
  function draw(seconds, { reducedMotion = false } = {}) {
    if (reducedMotion) {
      if (lastKey === "static") return false;
      g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      drawHome(g);
      lastKey = "static";
      return true;
    }
    const L = loopLength();
    const t = ((seconds % L) + L) % L;
    const chatStart = T.home;
    const chatTime = t - chatStart - T.toChat; // 0 when the chat is fully shown
    const homeOut = smooth((t - T.home) / T.toChat);
    const homeIn = smooth((t - (L - T.toHome)) / T.toHome);

    // Key: what is on screen. Static phases produce the same key for every frame.
    let key;
    if (t < T.home) key = "home";
    else if (chatTime >= 0 && chatTime < T.idle) key = "idle";
    else if (t >= L - T.toHome - T.hold && t < L - T.toHome) key = "hold";
    else key = `a${Math.floor(t * 30)}`;
    if (key === lastKey) return false;
    lastKey = key;

    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    if (t < T.home) {
      drawHome(g);
    } else if (t < T.home + T.toChat) {
      drawHome(g);
      drawChat(0, homeOut);
    } else if (t >= L - T.toHome) {
      drawChat(chatTime, 1);
      g.save();
      g.globalAlpha = homeIn;
      drawHome(g);
      g.restore();
    } else {
      drawChat(chatTime, 1);
    }
    return true;
  }

  return { canvas, draw, ready };
}
