// Пространственные примитивы и утилиты (порт Vector2 из Godot — простые объекты {x, y}).

export const TAU = Math.PI * 2;

export const V = {
  make(x = 0, y = 0) {
    return { x, y };
  },
  add(a, b) {
    return { x: a.x + b.x, y: a.y + b.y };
  },
  sub(a, b) {
    return { x: a.x - b.x, y: a.y - b.y };
  },
  mul(a, s) {
    return { x: a.x * s, y: a.y * s };
  },
  len(a) {
    return Math.sqrt(a.x * a.x + a.y * a.y);
  },
  dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  },
  dot(a, b) {
    return a.x * b.x + a.y * b.y;
  },
  norm(a) {
    const l = Math.hypot(a.x, a.y);
    return l > 1e-9 ? { x: a.x / l, y: a.y / l } : { x: 0, y: 0 };
  },
  lerp(a, b, t) {
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
  },
  // Godot Vector2.rotated: в экранных координатах (ось Y вниз) положительный угол — по часовой стрелке.
  rotated(a, deg) {
    const r = (deg * Math.PI) / 180;
    const c = Math.cos(r);
    const s = Math.sin(r);
    return { x: a.x * c - a.y * s, y: a.x * s + a.y * c };
  },
};

// Godot roundf: округление половины от нуля.
export function godotRound(x) {
  return x >= 0 ? Math.floor(x + 0.5) : -Math.floor(-x + 0.5);
}

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function posmod(a, m) {
  return ((a % m) + m) % m;
}

export function godotRoundToInt(x) {
  return godotRound(x);
}

export class RNG {
  randf() {
    return Math.random();
  }
  // Целое в диапазоне [from, to] включительно.
  randiRange(from, to) {
    return Math.floor(from + Math.random() * (to - from + 1));
  }
  randfRange(from, to) {
    return from + Math.random() * (to - from);
  }
}

// Разбор цвета вида "#rrggbb" в {r,g,b} (0..1) и обратно.
export function hexToRgb(hex) {
  let h = String(hex || '').trim().replace('#', '');
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return { r: 0.565, g: 0.643, b: 0.682 };
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
  };
}

export function rgbToHex(c) {
  const to2 = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
  return to2(c.r) + to2(c.g) + to2(c.b);
}

export function rgba(c, a) {
  return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
}

// Godot Color.lightened(amount).
export function lightened(c, amount) {
  const f = (v) => v + (1 - v) * amount;
  return { r: f(c.r), g: f(c.g), b: f(c.b) };
}
