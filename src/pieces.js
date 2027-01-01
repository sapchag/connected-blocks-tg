// Определение фигурки и геометрия разъёмов — порт scripts/piece_definition.gd и Piece.transform_local.
import { V, hexToRgb } from './util.js';

export const PLUG_COLOR = hexToRgb('#ffb74d');
export const SOCKET_COLOR = hexToRgb('#4dd0e1');

const EPS = 0.001;

// Наружная нормаль для одиночной клетки (когда форма неизвестна).
export function outwardNormal(offset) {
  if (V.len(offset) <= EPS) return { x: 0, y: 0 };
  const sx = offset.x >= 0 ? 1 : -1;
  const sy = offset.y >= 0 ? 1 : -1;
  const ax = Math.abs(offset.x);
  const ay = Math.abs(offset.y);
  const onSideX = ax >= 0.5 - EPS;
  const onSideY = ay >= 0.5 - EPS;
  if (onSideX && onSideY) return V.norm({ x: sx, y: sy });
  if (onSideX) return { x: sx, y: 0 };
  if (onSideY) return { x: 0, y: sy };
  const distanceX = 0.5 - ax;
  const distanceY = 0.5 - ay;
  if (Math.abs(distanceX - distanceY) <= EPS) return V.norm({ x: sx, y: sy });
  if (distanceX < distanceY) return { x: sx, y: 0 };
  return { x: 0, y: sy };
}

export class PieceDefinition {
  constructor() {
    this.id = '';
    this.type = '';
    this.rawCells = []; // [{x, y}] — исходные клетки из JSON
    this.cells = []; // [{x, y}] — относительно центра поворота (в клетках поля)
    this.connectors = []; // [{id, cell_index, offset, type, normal}]
    this.color = '#90a4ae';
  }

  colorHex() {
    return String(this.color || '').replace('#', '').toLowerCase();
  }

  // Наружная нормаль с учётом формы всей фигурки (порт outward_normal_for_connector).
  outwardNormalForConnector(cellIndex, offset) {
    if (this.rawCells.length === 0 || cellIndex < 0 || cellIndex >= this.rawCells.length) {
      return outwardNormal(offset);
    }
    if (V.len(offset) <= EPS) return { x: 0, y: 0 };
    const ax = Math.abs(offset.x);
    const ay = Math.abs(offset.y);
    const onSideX = ax >= 0.5 - EPS;
    const onSideY = ay >= 0.5 - EPS;
    if (!onSideX && !onSideY) return outwardNormal(offset);

    const occupied = new Set();
    for (const c of this.rawCells) occupied.add(`${c.x},${c.y}`);

    const raw = this.rawCells[cellIndex];
    const sx = offset.x >= 0 ? 1 : -1;
    const sy = offset.y >= 0 ? 1 : -1;

    if (onSideX && onSideY) {
      const vertexX = raw.x + (sx > 0 ? 1 : 0);
      const vertexY = raw.y + (sy > 0 ? 1 : 0);
      const total = { x: 0, y: 0 };
      for (let qx = vertexX - 1; qx <= vertexX; qx++) {
        for (let qy = vertexY - 1; qy <= vertexY; qy++) {
          if (!occupied.has(`${qx},${qy}`)) continue;
          if (qx === vertexX - 1) {
            if (!occupied.has(`${vertexX},${qy}`)) total.x += 1;
          } else if (!occupied.has(`${vertexX - 1},${qy}`)) {
            total.x -= 1;
          }
          if (qy === vertexY - 1) {
            if (!occupied.has(`${qx},${vertexY}`)) total.y += 1;
          } else if (!occupied.has(`${qx},${vertexY - 1}`)) {
            total.y -= 1;
          }
        }
      }
      if (V.len(total) > EPS) return V.norm(total);
      return { x: 0, y: 0 };
    }

    if (onSideX) {
      const acrossX = { x: raw.x + sx, y: raw.y };
      if (occupied.has(`${acrossX.x},${acrossX.y}`)) return { x: 0, y: 0 };
      return { x: sx, y: 0 };
    }

    const acrossY = { x: raw.x, y: raw.y + sy };
    if (occupied.has(`${acrossY.x},${acrossY.y}`)) return { x: 0, y: 0 };
    return { x: 0, y: sy };
  }

  static fromDict(data) {
    const def = new PieceDefinition();
    def.id = String(data.id ?? '');
    def.type = String(data.type ?? def.id).trim();
    if (def.type === '') def.type = def.id;

    const rawCellsData = Array.isArray(data.cells) ? data.cells : [];
    const positions = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const raw of rawCellsData) {
      if (Array.isArray(raw) && raw.length >= 2) {
        const ix = Math.trunc(Number(raw[0]));
        const iy = Math.trunc(Number(raw[1]));
        def.rawCells.push({ x: ix, y: iy });
        positions.push({ x: ix, y: iy });
        minX = Math.min(minX, ix);
        maxX = Math.max(maxX, ix);
        minY = Math.min(minY, iy);
        maxY = Math.max(maxY, iy);
      }
    }
    if (positions.length === 0) return def;

    // Центр поворота — центр описанного прямоугольника фигурки.
    const pivotX = (minX + maxX + 1) * 0.5;
    const pivotY = (minY + maxY + 1) * 0.5;
    for (const p of positions) {
      def.cells.push({ x: p.x + 0.5 - pivotX, y: p.y + 0.5 - pivotY });
    }

    const rawConnectors = Array.isArray(data.connectors) ? data.connectors : [];
    let index = 0;
    for (const raw of rawConnectors) {
      if (!raw || typeof raw !== 'object') continue;
      const rawOffset = Array.isArray(raw.offset) ? raw.offset : [0, 0];
      const rawNormal = Array.isArray(raw.normal) ? raw.normal : [0, 0];
      if (rawOffset.length < 2 || rawNormal.length < 2) continue;
      let connType = String(raw.type ?? 'plug');
      if (connType !== 'plug' && connType !== 'socket') connType = 'plug';
      const cellIndex = Math.max(0, Math.min(def.cells.length - 1, Math.trunc(Number(raw.cell ?? 0))));
      const offsetVec = { x: Number(rawOffset[0]), y: Number(rawOffset[1]) };
      let normalVec = def.outwardNormalForConnector(cellIndex, offsetVec);
      if (V.len(normalVec) < 0.01 && V.len(offsetVec) < 0.01) {
        normalVec = { x: Number(rawNormal[0]), y: Number(rawNormal[1]) };
      }
      def.connectors.push({
        id: String(raw.id ?? `c${index + 1}`),
        cell_index: cellIndex,
        offset: offsetVec,
        type: connType,
        normal: normalVec,
      });
      index++;
    }

    const colorHex = String(data.color ?? '');
    def.color = colorHex !== '' ? colorHex : '#90a4ae';
    return def;
  }
}

// Сначала поворот вокруг центра, затем экранное отражение по горизонтали.
export function transformLocal(v, flipped, rotationDeg) {
  let out = v;
  if (rotationDeg !== 0) out = V.rotated(out, rotationDeg);
  if (flipped) out = { x: -out.x, y: out.y };
  return out;
}
