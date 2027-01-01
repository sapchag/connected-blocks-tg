// Отрисовка поля на Canvas 2D — порт _draw/_draw_tile_on/_draw_connector_on из field.gd,
// piece.gd, ghost_layer.gd, fall_layer.gd, fx_layer.gd и piece_preview.gd.
// Координаты локальные: (0,0) — левый верхний угол сетки; вокруг поля оставлен
// отступ PAD, чтобы рамка и свечение не обрезались.

import { V, TAU, hexToRgb, rgba, lightened } from './util.js';
import { transformLocal, PLUG_COLOR, SOCKET_COLOR } from './pieces.js';

export const PAD = 12;

const COLOR_BACK = '#0a1120';
const COLOR_GRID_BG = '#101b2f';
const COLOR_GRID_LINE = 'rgba(255,255,255,0.055)';
const COLOR_FRAME = '#7dd3fc';
const COLOR_OUTER = '#1f3355';
const COLOR_INSET_DARK = '#5d3a00';
const COLOR_INSET_SOCKET = '#0b2e33';

export class Renderer {
  constructor(canvas, field) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.field = field;
    this.pixelRatio = 1; // масштаб backing store к логическим пикселям
    this.pad = PAD;
  }

  // logicalW/logicalH — размер поля в логических пикселях (cols*cell, rows*cell).
  resize(logicalW, logicalH, backingScale) {
    this.logicalW = logicalW;
    this.logicalH = logicalH;
    this.pixelRatio = Math.max(1, Math.min(3, backingScale));
    this.canvas.width = Math.round((logicalW + PAD * 2) * this.pixelRatio);
    this.canvas.height = Math.round((logicalH + PAD * 2) * this.pixelRatio);
  }

  draw() {
    const ctx = this.ctx;
    const field = this.field;
    if (!ctx || !field || !field.config) return;
    const cs = field.cellSize;
    const bw = field.cols * cs;
    const bh = field.rows * cs;

    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.clearRect(0, 0, bw + PAD * 2, bh + PAD * 2);
    ctx.save();
    ctx.translate(PAD, PAD);

    // Подложка и рамка поля.
    roundRectFill(ctx, -8, -8, bw + 16, bh + 16, COLOR_BACK);
    ctx.strokeStyle = COLOR_OUTER;
    ctx.lineWidth = 2;
    ctx.strokeRect(-8, -8, bw + 16, bh + 16);
    roundRectFill(ctx, 0, 0, bw, bh, COLOR_GRID_BG);

    // Сетка.
    ctx.strokeStyle = COLOR_GRID_LINE;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= field.cols; x++) {
      const px = x * cs;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, bh);
    }
    for (let y = 0; y <= field.rows; y++) {
      const py = y * cs;
      ctx.moveTo(0, py);
      ctx.lineTo(bw, py);
    }
    ctx.stroke();

    // Уложенные фигурки.
    for (const rec of field.lockedPieces) {
      if (field._fallVisualUids.has(rec.uid)) continue;
      const color = hexToRgb(rec.color);
      for (const cell of rec.cells) {
        this._drawTile(cell.x * cs + 2, cell.y * cs + 2, cs - 4, cs - 4, color, 0.16, 0.16, 0.3);
      }
      for (const conn of rec.connectors) {
        const p = { x: (conn.cell.x + 0.5 + conn.offset.x) * cs, y: (conn.cell.y + 0.5 + conn.offset.y) * cs };
        let normal = conn.normal || { x: 0, y: 0 };
        if (V.len(normal) > 0.01) normal = V.norm(normal);
        this._drawConnector(p, normal, conn.type);
        if (conn.matched) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, cs * 0.21, 0, TAU);
          ctx.strokeStyle = 'rgba(133,240,171,0.35)';
          ctx.lineWidth = 5;
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(p.x, p.y, cs * 0.21, 0, TAU);
          ctx.strokeStyle = '#86efac';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
      }
    }

    // Рамка поля.
    ctx.strokeStyle = COLOR_FRAME;
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, bw, bh);

    if (field.config.mode === 'wall_to_wall') this._drawWallConnectors();

    // Осыпание, эффекты, призрак, активная фигурка — в порядке слоёв Godot.
    this._drawFallVisuals();
    this._drawEffects();
    if (field.ghostVisible()) this._drawGhost();
    this._drawActivePiece();

    ctx.restore();
  }

  _drawTile(x, y, w, h, color, glossAlpha, bottomAlpha, borderAlpha) {
    const ctx = this.ctx;
    roundRectFill(ctx, x, y, w, h, rgba(color, 1));
    const glossHeight = Math.max(3, h * 0.16);
    roundRectFill(ctx, x + 3, y + 3, w - 6, glossHeight, `rgba(255,255,255,${glossAlpha})`);
    roundRectFill(ctx, x + 2, y + h - 6, w - 4, 4, `rgba(0,0,0,${bottomAlpha})`);
    ctx.strokeStyle = `rgba(255,255,255,${borderAlpha})`;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
  }

  _drawConnector(p, normal, type) {
    const ctx = this.ctx;
    const cs = this.field.cellSize;
    const radius = cs * 0.135;
    if (type === 'plug') {
      if (V.len(normal) > 0.01) {
        ctx.strokeStyle = rgba(PLUG_COLOR, 0.95);
        ctx.lineWidth = Math.max(3.5, cs * 0.085);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + normal.x * cs * 0.25, p.y + normal.y * cs * 0.25);
        ctx.stroke();
      }
      circle(ctx, p.x, p.y, radius + 2, rgba(PLUG_COLOR, 0.2));
      circle(ctx, p.x, p.y, radius, rgba(PLUG_COLOR, 1));
      circle(ctx, p.x, p.y, radius * 0.42, COLOR_INSET_DARK);
    } else {
      circle(ctx, p.x, p.y, radius + 2, rgba(SOCKET_COLOR, 0.18));
      circle(ctx, p.x, p.y, radius, rgba(SOCKET_COLOR, 1));
      circle(ctx, p.x, p.y, radius * 0.58, COLOR_INSET_SOCKET);
    }
  }

  _drawWallConnectors() {
    const field = this.field;
    const cs = field.cellSize;
    const bw = field.cols * cs;
    for (let y = 0; y < field.rows; y++) {
      const py = (y + 0.5) * cs;
      this._drawConnector({ x: 0, y: py }, { x: 1, y: 0 }, field.config.wall_left_type);
      this._drawConnector({ x: bw, y: py }, { x: -1, y: 0 }, field.config.wall_right_type);
    }
  }

  _drawGhost() {
    const field = this.field;
    const piece = field.activePiece;
    if (!piece || !piece.definition) return;
    if (piece.definition.cells.length === 0) return;
    const ctx = this.ctx;
    const cs = field.cellSize;
    const ghostPos = field.ghostLandingPos(piece);
    const base = hexToRgb(piece.definition.color);
    for (const cell of piece.definition.cells) {
      const local = transformLocal(cell, piece.flipped, piece.rotationDeg);
      const x = ghostPos.x * cs + local.x * cs - cs * 0.5 + 4;
      const y = ghostPos.y * cs + local.y * cs - cs * 0.5 + 4;
      roundRectFill(ctx, x, y, cs - 8, cs - 8, rgba(base, 0.16));
      ctx.strokeStyle = rgba(base, 0.55);
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cs - 8, cs - 8);
    }
  }

  _drawActivePiece() {
    const field = this.field;
    const piece = field.activePiece;
    if (!piece || !piece.definition) return;
    const ctx = this.ctx;
    const cs = field.cellSize;
    const def = piece.definition;
    const color = hexToRgb(def.color);
    const size = cs;
    for (const cell of def.cells) {
      const tc = transformLocal(cell, piece.flipped, piece.rotationDeg);
      const cx = (piece.pos.x + tc.x) * cs;
      const cy = (piece.pos.y + tc.y) * cs;
      const x = cx - size * 0.5 + 2;
      const y = cy - size * 0.5 + 2;
      const w = size - 4;
      const h = size - 4;
      // Мягкое свечение, чтобы активная фигурка читалась на фоне поля.
      roundRectFill(ctx, x - 3, y - 3, w + 6, h + 6, 'rgba(255,255,255,0.06)');
      this._drawTile(x, y, w, h, color, 0.18, 0.16, 0.34);
    }
    for (const conn of piece.connectors) {
      const local = field._connectorLocal(piece, conn);
      const tl = transformLocal(local, piece.flipped, piece.rotationDeg);
      let normal = transformLocal(field._connectorNormalLocal(piece, conn), piece.flipped, piece.rotationDeg);
      if (V.len(normal) > 0.01) normal = V.norm(normal);
      this._drawConnector({ x: (piece.pos.x + tl.x) * cs, y: (piece.pos.y + tl.y) * cs }, normal, conn.type);
    }
  }

  _drawFallVisuals() {
    const field = this.field;
    if (field._fallVisuals.length === 0) return;
    const ctx = this.ctx;
    const cs = field.cellSize;
    for (const visual of field._fallVisuals) {
      const rec = field.findLockedRecord(visual.uid);
      if (!rec) continue;
      const duration = Math.max(visual.duration, 0.001);
      const progress = Math.max(0, Math.min(1, (field._fallVisualClock - visual.started_at) / duration));
      const eased = 1 - Math.pow(1 - progress, 3);
      const color = hexToRgb(visual.color);
      const oldCells = visual.oldCells;
      const newCells = rec.cells;
      if (oldCells.length === newCells.length) {
        for (let i = 0; i < oldCells.length; i++) {
          const pos = V.lerp(oldCells[i], newCells[i], eased);
          this._drawTile(pos.x * cs + 2, pos.y * cs + 2, cs - 4, cs - 4, color, 0.16, 0.16, 0.3);
        }
      }
      const oldConns = visual.oldConnectors;
      const newConns = rec.connectors;
      if (oldConns.length === newConns.length) {
        for (let i = 0; i < oldConns.length; i++) {
          const anchorPos = V.lerp(oldConns[i].cell, newConns[i].cell, eased);
          const conn = newConns[i];
          const p = { x: (anchorPos.x + 0.5 + conn.offset.x) * cs, y: (anchorPos.y + 0.5 + conn.offset.y) * cs };
          let normal = conn.normal || { x: 0, y: 0 };
          if (V.len(normal) > 0.01) normal = V.norm(normal);
          this._drawConnector(p, normal, conn.type);
          if (conn.matched) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, cs * 0.21, 0, TAU);
            ctx.strokeStyle = 'rgba(133,240,171,0.35)';
            ctx.lineWidth = 5;
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(p.x, p.y, cs * 0.21, 0, TAU);
            ctx.strokeStyle = '#86efac';
            ctx.lineWidth = 2.2;
            ctx.stroke();
          }
        }
      }
    }
  }

  _drawEffects() {
    const field = this.field;
    if (field._fxFlashes.length === 0 && field._fxParticles.length === 0) return;
    const ctx = this.ctx;
    const cs = field.cellSize;
    for (const flash of field._fxFlashes) {
      const ratio = Math.max(0, Math.min(1, flash.life / Math.max(flash.max_life, 0.001)));
      const grow = (1 - ratio) * 10;
      for (const cell of flash.cells) {
        const x = cell.x * cs - grow;
        const y = cell.y * cs - grow;
        const s = cs + grow * 2;
        roundRectFill(ctx, x, y, s, s, `rgba(255,255,255,${0.42 * ratio})`);
        ctx.strokeStyle = `rgba(133,240,171,${0.85 * ratio})`;
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, s, s);
      }
    }
    for (const particle of field._fxParticles) {
      const life = Math.max(particle.life, 0);
      const maxLife = Math.max(particle.max_life, 0.001);
      const alpha = Math.max(0, Math.min(1, life / maxLife));
      circle(ctx, particle.pos.x, particle.pos.y, particle.size * (0.5 + 0.5 * alpha), rgba(particle.color, alpha));
    }
  }
}

function roundRectFill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
}

function circle(ctx, x, y, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.1, radius), 0, TAU);
  ctx.fill();
}

// Мини-предпросмотр следующей фигурки — порт piece_preview.gd.
export function drawPreview(canvas, def, cssWidth, cssHeight, pixelRatio) {
  const ctx = canvas.getContext('2d');
  const q = Math.max(1, Math.min(3, pixelRatio || 1));
  const w = cssWidth;
  const h = cssHeight;
  canvas.width = Math.round(w * q);
  canvas.height = Math.round(h * q);
  ctx.setTransform(q, 0, 0, q, 0, 0);
  ctx.clearRect(0, 0, w, h);
  roundRectFill(ctx, 0, 0, w, h, '#0b1324');
  ctx.strokeStyle = '#24324a';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0, 0, w, h);

  if (!def || def.cells.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = '18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('—', w * 0.5, h * 0.5);
    return;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const cell of def.cells) {
    minX = Math.min(minX, cell.x - 0.5);
    minY = Math.min(minY, cell.y - 0.5);
    maxX = Math.max(maxX, cell.x + 0.5);
    maxY = Math.max(maxY, cell.y + 0.5);
  }
  const extentX = maxX - minX;
  const extentY = maxY - minY;
  const pad = 12;
  let cellPx = Math.min((w - pad * 2) / Math.max(extentX, 1), (h - pad * 2) / Math.max(extentY, 1));
  cellPx = Math.min(cellPx, 26);
  const originX = (w - extentX * cellPx) * 0.5 - minX * cellPx;
  const originY = (h - extentY * cellPx) * 0.5 - minY * cellPx;
  const color = hexToRgb(def.color);

  for (const cell of def.cells) {
    const x = originX + (cell.x - 0.5) * cellPx + 1.5;
    const y = originY + (cell.y - 0.5) * cellPx + 1.5;
    const s = cellPx - 3;
    ctx.fillStyle = rgba(color, 1);
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x + 2, y + 2, Math.max(s - 4, 1), Math.max(cellPx * 0.16, 1.5));
    ctx.strokeStyle = 'rgba(255,255,255,0.30)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, s, s);
  }

  for (const conn of def.connectors) {
    const cellIndex = Math.max(0, Math.min(def.cells.length - 1, conn.cell_index ?? 0));
    const cell = def.cells[cellIndex];
    const localX = cell.x + (conn.offset?.x ?? 0);
    const localY = cell.y + (conn.offset?.y ?? 0);
    const px = originX + localX * cellPx;
    const py = originY + localY * cellPx;
    const radius = Math.max(2.8, cellPx * 0.15);
    if (conn.type === 'plug') {
      circle(ctx, px, py, radius + 1, rgba(PLUG_COLOR, 0.22));
      circle(ctx, px, py, radius, rgba(PLUG_COLOR, 1));
      circle(ctx, px, py, radius * 0.45, COLOR_INSET_DARK);
    } else {
      circle(ctx, px, py, radius + 1, rgba(SOCKET_COLOR, 0.2));
      circle(ctx, px, py, radius, rgba(SOCKET_COLOR, 1));
      circle(ctx, px, py, radius * 0.55, COLOR_INSET_SOCKET);
    }
  }
}
