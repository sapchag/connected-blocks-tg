// Игровое поле Connected Blocks — порт scripts/field.gd.
// Чистая логика без DOM и Canvas: правила, мешок, гравитация, очки, цели, эффекты (данные).
// События — в snake_case как в GDScript: field.on('score_changed', (score) => ...).

import { V, godotRound, posmod, RNG, lightened } from './util.js';
import { transformLocal } from './pieces.js';
import { I18n, fmt } from './i18n.js';

const EPS = 0.001;
const LEFT_WALL_UID = -1;
const RIGHT_WALL_UID = -2;
const RED_PIECE_COLOR_HEX = 'e53935';
const NEXT_OPTION_COUNT = 2;
export const CONTINUE_CLEAR_ROWS = 4;

export class Field {
  constructor(config) {
    this.config = config;
    this.listeners = new Map();

    this.cols = 10;
    this.rows = 20;
    this.cellSize = 46;
    this.grid = [];
    this.lockedPieces = [];
    this.activePiece = null;
    this.score = 0;
    this.maxGroup = 0;
    this.speedLevel = 1;
    this.networksRemoved = 0;
    this.maxRemovedGroupSize = 0;
    this.removedGroupSizeSum = 0;
    this.chainsCount = 0;
    this.currentFallSpeed = 1;
    this.goalProgress = [];
    this.goalCompleted = [];
    this.isGameOver = false;
    this.isPaused = false;
    this.rewardedContinueUsed = false;
    this.rng = new RNG();
    this._nextUid = 1;
    this.nextDefinitions = [];
    this.selectedNextIndex = 0;
    this._spawnBag = [];
    this._recentSpawnColors = [];
    this._fallVisuals = [];
    this._fallVisualUids = new Set();
    this._fallVisualClock = 0;
    this._fxParticles = [];
    this._fxFlashes = [];
    this._fxRng = new RNG();

    // Ввод (выставляется извне: клавиатура, экранные кнопки).
    this.inputLeft = false;
    this.inputRight = false;
    this.inputDown = false;

    this._prevLeftDown = false;
    this._prevRightDown = false;
    this._leftRepeatTimer = 0;
    this._rightRepeatTimer = 0;
    this._lockTimer = -1;
  }

  // ---- события ----
  on(event, fn) {
    if (!this.listeners.has(event)) this.listeners.set(event, []);
    this.listeners.get(event).push(fn);
    return this;
  }
  emit(event, ...args) {
    const list = this.listeners.get(event);
    if (!list) return;
    for (const fn of list) fn(...args);
  }

  setup() {
    this.rows = this.config.rows;
    this.cols = this.config.cols;
    this.cellSize = this.config.cell_size;
    this.currentFallSpeed = this.config.fall_speed;
    this.restart();
  }

  restart() {
    this.activePiece = null;
    this.lockedPieces = [];
    this._rebuildEmptyGrid();
    this._nextUid = 1;
    this.score = 0;
    this.maxGroup = 0;
    this.networksRemoved = 0;
    this.maxRemovedGroupSize = 0;
    this.removedGroupSizeSum = 0;
    this.chainsCount = 0;
    this.speedLevel = 1;
    this.currentFallSpeed = this.config ? this.config.fall_speed : 1;
    this.nextDefinitions = [];
    this.selectedNextIndex = 0;
    this._spawnBag = [];
    this._recentSpawnColors = [];
    this._fallVisuals = [];
    this._fallVisualUids = new Set();
    this._fallVisualClock = 0;
    this._fxParticles = [];
    this._fxFlashes = [];
    this.isGameOver = false;
    this.isPaused = false;
    this.rewardedContinueUsed = false;
    this.inputLeft = false;
    this.inputRight = false;
    this.inputDown = false;
    this._prevLeftDown = false;
    this._prevRightDown = false;
    this._leftRepeatTimer = 0;
    this._rightRepeatTimer = 0;
    this._lockTimer = -1;
    this.emit('score_changed', this.score);
    this.emit('max_group_changed', this.maxGroup);
    this.emit('speed_level_changed', this.speedLevel, this.currentFallSpeed, this.networksRemoved);
    this._resetGoals();
    this.emit('next_selection_changed', 0);
    this.emit('next_pieces_changed', null, null);
    this.emit('game_over_changed', false);
    this.emit('paused_changed', false);
    this._spawnPiece();
  }

  _rebuildEmptyGrid() {
    this.grid = [];
    for (let y = 0; y < this.rows; y++) {
      const row = new Array(this.cols).fill(0);
      this.grid.push(row);
    }
  }

  _rebuildGridFromLocked() {
    this._rebuildEmptyGrid();
    for (const rec of this.lockedPieces) {
      for (const cell of rec.cells) {
        if (cell.x >= 0 && cell.x < this.cols && cell.y >= 0 && cell.y < this.rows) {
          this.grid[cell.y][cell.x] = rec.uid;
        }
      }
    }
  }

  togglePause() {
    if (this.isGameOver) return false;
    this.setPaused(!this.isPaused);
    return this.isPaused;
  }

  setPaused(paused) {
    if (paused && this.isGameOver) return;
    if (this.isPaused === paused) return;
    this.isPaused = paused;
    this._prevLeftDown = false;
    this._prevRightDown = false;
    this._leftRepeatTimer = 0;
    this._rightRepeatTimer = 0;
    this.emit('paused_changed', this.isPaused);
  }

  // ---- визуальные таймеры (бывший _process) ----
  visualTick(delta) {
    if (this._fallVisuals.length > 0) {
      this._fallVisualClock += delta;
      const finishedAny = [];
      for (let i = this._fallVisuals.length - 1; i >= 0; i--) {
        const visual = this._fallVisuals[i];
        if (this._fallVisualClock - visual.started_at >= visual.duration) {
          this._fallVisualUids.delete(visual.uid);
          this._fallVisuals.splice(i, 1);
          finishedAny.push(visual.uid);
        }
      }
    }
    if (this._fxParticles.length > 0 || this._fxFlashes.length > 0) {
      this._updateEffects(delta);
    }
  }

  // ---- игровой шаг (бывший _physics_process) ----
  physicsTick(delta) {
    const config = this.config;
    if (config == null || this.isGameOver || this.isPaused) return;
    if (this.activePiece == null) {
      this._spawnPiece();
      return;
    }

    this._updateHorizontalInput(delta);

    const soft = this.inputDown;
    const fallMult = soft ? config.soft_drop_multiplier : 1;
    const dy = this.currentFallSpeed * fallMult * delta;

    if (!this._moveActiveAxis({ x: 0, y: dy })) {
      if (this._checkConnectorMatches()) return;
      if (this._lockTimer < 0) {
        this._lockTimer = config.lock_delay;
      } else {
        this._lockTimer -= delta;
      }
      if (this._lockTimer <= 0) {
        this._lockTimer = -1;
        this._lockActive();
        if (!this.isGameOver) this._spawnPiece();
      }
      return;
    }

    this._lockTimer = -1;
    this._checkConnectorMatches();
  }

  // Совмещённый шаг (для тестов и простых сценариев).
  update(delta) {
    this.visualTick(delta);
    this.physicsTick(delta);
  }

  // ---- ghost ----
  ghostLandingPos(piece) {
    if (piece == null || piece.definition == null || piece.definition.cells.length === 0) {
      return { x: 0, y: 0 };
    }
    const def = piece.definition;
    const c0 = V.add(piece.pos, transformLocal(def.cells[0], piece.flipped, piece.rotationDeg));
    const targetC0 = { x: godotRound(c0.x - 0.5) + 0.5, y: godotRound(c0.y - 0.5) + 0.5 };
    let pos = V.add(piece.pos, V.sub(targetC0, c0));
    if (this._collides(pos, piece.rotationDeg, piece.flipped, def)) {
      pos = piece.pos;
    }
    let safety = 0;
    while (safety < this.rows + 2) {
      const nextPos = { x: pos.x, y: pos.y + 1 };
      if (this._collides(nextPos, piece.rotationDeg, piece.flipped, def)) break;
      pos = nextPos;
      safety++;
    }
    return pos;
  }

  // Видимость призрака — как _update_ghost в GDScript.
  ghostVisible() {
    const piece = this.activePiece;
    if (piece == null || piece.definition == null || piece.definition.cells.length === 0 || this.isGameOver || this.isPaused) {
      return false;
    }
    const ghostPos = this.ghostLandingPos(piece);
    if (V.dist(ghostPos, piece.pos) < 0.05) return false;
    return true;
  }

  // ---- спавн ----
  _gridAlignedSpawnPos(def) {
    const config = this.config;
    if (def == null || def.rawCells.length === 0) {
      return { x: config.spawn_x, y: config.spawn_y };
    }
    let minX = def.rawCells[0].x;
    let maxX = def.rawCells[0].x;
    let minY = def.rawCells[0].y;
    let maxY = def.rawCells[0].y;
    for (const p of def.rawCells) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const width = maxX - minX + 1;
    let leftCol = Math.round((this.cols - width) * 0.5);
    if (leftCol < 0) leftCol = 0;
    let topRow = 1;
    if (topRow + (maxY - minY) >= this.rows) topRow = 0;
    const pivotX = (minX + maxX + 1) * 0.5;
    const pivotY = (minY + maxY + 1) * 0.5;
    return { x: leftCol + pivotX - minX, y: topRow + pivotY - minY };
  }

  getSpawnDefinitions() {
    const candidates = [];
    if (this.config == null) return candidates;
    for (const def of this.config.definitions) {
      if (def == null || def.cells.length === 0) continue;
      if (this.config.mode === 'editor_pieces' && def.connectors.length === 0) continue;
      candidates.push(def);
    }
    return candidates;
  }

  _openConnectorNeedTypes() {
    const needs = {};
    for (const rec of this.lockedPieces) {
      for (const conn of rec.connectors) {
        if (conn.matched) continue;
        if (conn.type === 'plug') needs.socket = true;
        else needs.plug = true;
      }
    }
    return needs;
  }

  _definitionUsefulForOpenConnectors(def, neededTypes) {
    if (def == null || Object.keys(neededTypes).length === 0) return false;
    for (const conn of def.connectors) {
      if (neededTypes[conn.type]) return true;
    }
    return false;
  }

  _isRedDefinition(def) {
    return def.colorHex() === RED_PIECE_COLOR_HEX;
  }

  _colorQuotaAllows(def) {
    const config = this.config;
    const colorHex = def.colorHex();
    let sameColorStreak = 0;
    for (let i = this._recentSpawnColors.length - 1; i >= 0; i--) {
      if (this._recentSpawnColors[i] === colorHex) sameColorStreak++;
      else break;
    }
    if (sameColorStreak >= config.max_same_color_streak) return false;
    if (colorHex === RED_PIECE_COLOR_HEX) {
      let redInWindow = 0;
      for (const recentHex of this._recentSpawnColors) {
        if (recentHex === RED_PIECE_COLOR_HEX) redInWindow++;
      }
      if (redInWindow >= config.max_red_in_window) return false;
    }
    return true;
  }

  _rememberSpawnedColor(def) {
    this._recentSpawnColors.push(def.colorHex());
    while (this._recentSpawnColors.length > this.config.spawn_color_window) {
      this._recentSpawnColors.shift();
    }
  }

  _remainingBagQuotaFeasible(removeIndex) {
    const config = this.config;
    const remainingColors = [];
    for (let i = 0; i < this._spawnBag.length; i++) {
      if (i === removeIndex) continue;
      remainingColors.push(this._spawnBag[i].colorHex());
    }
    const remainingTotal = remainingColors.length;
    const counts = {};
    for (const colorHex of remainingColors) counts[colorHex] = (counts[colorHex] || 0) + 1;

    const chosenHex = this._spawnBag[removeIndex].colorHex();
    const simHistory = this._recentSpawnColors.slice();
    simHistory.push(chosenHex);
    while (simHistory.length > config.spawn_color_window) simHistory.shift();

    for (const colorHex of Object.keys(counts)) {
      const remainingCount = counts[colorHex];
      let currentStreak = 0;
      for (let i = simHistory.length - 1; i >= 0; i--) {
        if (simHistory[i] === colorHex) currentStreak++;
        else break;
      }
      const otherCount = remainingTotal - remainingCount;
      let capacity;
      if (currentStreak > 0) {
        capacity = config.max_same_color_streak - currentStreak + config.max_same_color_streak * otherCount;
      } else {
        capacity = config.max_same_color_streak * (otherCount + 1);
      }
      if (remainingCount > capacity) return false;
    }

    const remainingReds = counts[RED_PIECE_COLOR_HEX] || 0;
    if (remainingReds > 0) {
      const redSimHistory = simHistory.slice();
      let placeableReds = 0;
      for (let slot = 0; slot < remainingTotal; slot++) {
        let redsInWindow = 0;
        for (const recentHex of redSimHistory) {
          if (recentHex === RED_PIECE_COLOR_HEX) redsInWindow++;
        }
        if (redsInWindow < config.max_red_in_window) {
          redSimHistory.push(RED_PIECE_COLOR_HEX);
          placeableReds++;
        } else {
          redSimHistory.push('_other_');
        }
        while (redSimHistory.length > config.spawn_color_window) redSimHistory.shift();
        if (placeableReds >= remainingReds) break;
      }
      if (placeableReds < remainingReds) return false;
    }
    return true;
  }

  _pickWeightedSpawnIndex(allowedIndices, neededTypes) {
    const config = this.config;
    let totalWeight = 0;
    const weights = [];
    for (const idx of allowedIndices) {
      let weight = 1;
      if (this._definitionUsefulForOpenConnectors(this._spawnBag[idx], neededTypes)) {
        weight = config.adaptive_useful_weight;
      }
      weights.push(weight);
      totalWeight += weight;
    }
    if (totalWeight <= 0) return allowedIndices[0];
    let roll = this.rng.randf() * totalWeight;
    for (let i = 0; i < allowedIndices.length; i++) {
      roll -= weights[i];
      if (roll <= 0) return allowedIndices[i];
    }
    return allowedIndices[allowedIndices.length - 1];
  }

  _effectiveAdaptiveChance() {
    if (this.config == null) return 0;
    const levelBonus = Math.max(this.speedLevel - 1, 0) * this.config.adaptive_chance_per_level;
    return Math.min(this.config.adaptive_chance_max, this.config.adaptive_bag_chance + levelBonus);
  }

  _takeSpawnDefinition(candidates) {
    const config = this.config;
    this._spawnBag = this._spawnBag.filter((d) => candidates.includes(d));
    if (this._spawnBag.length === 0) {
      this._spawnBag = candidates.slice();
      for (let i = this._spawnBag.length - 1; i > 0; i--) {
        const j = this.rng.randiRange(0, i);
        const tmp = this._spawnBag[i];
        this._spawnBag[i] = this._spawnBag[j];
        this._spawnBag[j] = tmp;
      }
    }

    let allowedIndices = [];
    let remainingReds = 0;
    for (let i = 0; i < this._spawnBag.length; i++) {
      const def = this._spawnBag[i];
      if (this._isRedDefinition(def)) remainingReds++;
      if (this._colorQuotaAllows(def) && this._remainingBagQuotaFeasible(i)) allowedIndices.push(i);
    }
    if (allowedIndices.length === 0) {
      for (let i = 0; i < this._spawnBag.length; i++) allowedIndices.push(i);
    }

    if (remainingReds > 0 && this._spawnBag.length <= remainingReds * 3 + 1) {
      const redIndices = allowedIndices.filter((idx) => this._isRedDefinition(this._spawnBag[idx]));
      if (redIndices.length > 0) allowedIndices = redIndices;
    }

    const neededTypes = this._openConnectorNeedTypes();
    let chosenIdx;
    if (Object.keys(neededTypes).length > 0 && this.rng.randf() < this._effectiveAdaptiveChance()) {
      chosenIdx = this._pickWeightedSpawnIndex(allowedIndices, neededTypes);
    } else {
      chosenIdx = allowedIndices[this.rng.randiRange(0, allowedIndices.length - 1)];
    }
    const chosen = this._spawnBag[chosenIdx];
    this._spawnBag.splice(chosenIdx, 1);
    this._rememberSpawnedColor(chosen);
    return chosen;
  }

  _refillNextDefinitions(candidates) {
    while (this.nextDefinitions.length < NEXT_OPTION_COUNT) {
      const taken = this._takeSpawnDefinition(candidates);
      if (taken == null) break;
      this.nextDefinitions.push(taken);
    }
  }

  selectNextOption(index) {
    if (index < 0 || index >= this.nextDefinitions.length) return false;
    if (this.selectedNextIndex === index) return false;
    this.selectedNextIndex = index;
    this.emit('next_selection_changed', this.selectedNextIndex);
    return true;
  }

  _spawnPiece() {
    if (this.isGameOver || this.config == null) return;
    const candidates = this.getSpawnDefinitions();
    if (candidates.length === 0) {
      this.nextDefinitions = [];
      this.selectedNextIndex = 0;
      this.emit('next_selection_changed', 0);
      this.emit('next_pieces_changed', null, null);
      this._setGameOver();
      return;
    }
    if (this.nextDefinitions.length === 0) this._refillNextDefinitions(candidates);
    if (this.nextDefinitions.length === 0) {
      this.emit('next_pieces_changed', null, null);
      this._setGameOver();
      return;
    }
    const chosenIndex = Math.max(0, Math.min(this.nextDefinitions.length - 1, this.selectedNextIndex));
    const def = this.nextDefinitions[chosenIndex];
    this.nextDefinitions.splice(chosenIndex, 1);
    this.selectedNextIndex = 0;
    this.emit('next_selection_changed', this.selectedNextIndex);
    this._refillNextDefinitions(candidates);
    this.emit(
      'next_pieces_changed',
      this.nextDefinitions.length > 0 ? this.nextDefinitions[0] : null,
      this.nextDefinitions.length > 1 ? this.nextDefinitions[1] : null,
    );
    if (def == null || this.spawnSpecific(def) == null) this._setGameOver();
  }

  // Создаёт активную фигурку заданного типа. Используется игрой и тестами.
  spawnSpecific(def, atPos = null, rot = 0, flippedNow = false) {
    if (def == null) return null;
    const pos = atPos == null ? this._gridAlignedSpawnPos(def) : atPos;
    if (this._collides(pos, rot, flippedNow, def)) return null;
    const piece = {
      definition: def,
      connectors: def.connectors.map((c) => ({
        id: c.id,
        cell_index: c.cell_index,
        offset: { x: c.offset.x, y: c.offset.y },
        type: c.type,
        normal: { x: c.normal.x, y: c.normal.y },
      })),
      pos: { x: pos.x, y: pos.y },
      rotationDeg: posmod(rot, 360),
      flipped: flippedNow,
    };
    this.activePiece = piece;
    this._lockTimer = -1;
    return piece;
  }

  // ---- геометрия активной фигурки ----
  _connectorLocal(piece, conn) {
    const cell = piece.definition.cells[conn.cell_index] || { x: 0, y: 0 };
    return { x: cell.x + conn.offset.x, y: cell.y + conn.offset.y };
  }

  _connectorNormalLocal(piece, conn) {
    let normal = piece.definition.outwardNormalForConnector(conn.cell_index, conn.offset);
    if (V.len(normal) < 0.01 && V.len(conn.offset) < 0.01) {
      normal = conn.normal || { x: 0, y: 0 };
    }
    return normal;
  }

  _connectorWorld(piece, conn) {
    return V.add(piece.pos, transformLocal(this._connectorLocal(piece, conn), piece.flipped, piece.rotationDeg));
  }

  _connectorNormalWorld(piece, conn) {
    return transformLocal(this._connectorNormalLocal(piece, conn), piece.flipped, piece.rotationDeg);
  }

  // ---- движение ----
  _updateHorizontalInput(delta) {
    const config = this.config;
    const leftDown = this.inputLeft;
    const rightDown = this.inputRight;
    const leftJust = leftDown && !this._prevLeftDown;
    const rightJust = rightDown && !this._prevRightDown;
    this._prevLeftDown = leftDown;
    this._prevRightDown = rightDown;
    if (leftDown && rightDown) {
      this._leftRepeatTimer = 0;
      this._rightRepeatTimer = 0;
      return;
    }
    if (leftJust) {
      this._stepHorizontal(-1);
      this._leftRepeatTimer = config.horizontal_repeat_delay;
      this._rightRepeatTimer = 0;
      return;
    }
    if (rightJust) {
      this._stepHorizontal(1);
      this._rightRepeatTimer = config.horizontal_repeat_delay;
      this._leftRepeatTimer = 0;
      return;
    }
    if (leftDown) {
      this._rightRepeatTimer = 0;
      this._leftRepeatTimer -= delta;
      if (this._leftRepeatTimer <= 0) {
        this._stepHorizontal(-1);
        this._leftRepeatTimer = config.horizontal_repeat_interval;
      }
    } else if (rightDown) {
      this._leftRepeatTimer = 0;
      this._rightRepeatTimer -= delta;
      if (this._rightRepeatTimer <= 0) {
        this._stepHorizontal(1);
        this._rightRepeatTimer = config.horizontal_repeat_interval;
      }
    } else {
      this._leftRepeatTimer = 0;
      this._rightRepeatTimer = 0;
    }
  }

  _stepHorizontal(direction) {
    if (this.activePiece == null || this.isGameOver || this.isPaused || direction === 0) return false;
    const piece = this.activePiece;
    const stepDir = direction > 0 ? 1 : -1;
    const candidate = { x: piece.pos.x + stepDir, y: piece.pos.y };
    let nextPos = candidate;
    if (this._collides(candidate, piece.rotationDeg, piece.flipped, piece.definition)) {
      const snapped = this._snapVerticalToGrid(candidate, piece.definition, piece.rotationDeg, piece.flipped);
      if (V.dist(snapped, candidate) < 0.001) return false;
      if (this._collides(snapped, piece.rotationDeg, piece.flipped, piece.definition)) return false;
      nextPos = snapped;
    }
    piece.pos = nextPos;
    if (this._lockTimer >= 0) this._lockTimer = this.config.lock_delay;
    this.emit('sound_event', 'move');
    return true;
  }

  _snapVerticalToGrid(pos, def, rot, isFlipped) {
    if (def == null || def.cells.length === 0) return pos;
    const c0 = V.add(pos, transformLocal(def.cells[0], isFlipped, rot));
    const targetC0 = { x: godotRound(c0.x - 0.5) + 0.5, y: godotRound(c0.y - 0.5) + 0.5 };
    return V.add(pos, V.sub(targetC0, c0));
  }

  _moveActiveAxis(deltaMove) {
    if (this.activePiece == null || this.isPaused) return false;
    const maxComponent = Math.max(Math.abs(deltaMove.x), Math.abs(deltaMove.y));
    if (maxComponent <= 0) return false;
    const steps = Math.max(1, Math.ceil(maxComponent / 0.25));
    const step = { x: deltaMove.x / steps, y: deltaMove.y / steps };
    const piece = this.activePiece;
    let movedAny = false;
    for (let i = 0; i < steps; i++) {
      const candidate = { x: piece.pos.x + step.x, y: piece.pos.y + step.y };
      if (this._collides(candidate, piece.rotationDeg, piece.flipped, piece.definition)) break;
      piece.pos = candidate;
      movedAny = true;
    }
    return movedAny;
  }

  _collides(p, rot, isFlipped, def) {
    if (this.grid.length !== this.rows) return true;
    for (const cell of def.cells) {
      const c = V.add(p, transformLocal(cell, isFlipped, rot));
      if (c.x - 0.5 < -EPS || c.x + 0.5 > this.cols + EPS) return true;
      if (c.y - 0.5 < -EPS) return true;
      if (c.y + 0.5 > this.rows + EPS) return true;
      const x0 = Math.floor(c.x - 0.5 + EPS);
      const x1 = Math.floor(c.x + 0.5 - EPS);
      const y0 = Math.floor(c.y - 0.5 + EPS);
      const y1 = Math.floor(c.y + 0.5 - EPS);
      for (let gy = Math.max(y0, 0); gy <= Math.min(y1, this.rows - 1); gy++) {
        for (let gx = Math.max(x0, 0); gx <= Math.min(x1, this.cols - 1); gx++) {
          if (this.grid[gy][gx] !== 0) return true;
        }
      }
    }
    return false;
  }

  rotateActive(direction = 1) {
    if (this.activePiece == null || this.isGameOver || this.isPaused) return false;
    const piece = this.activePiece;
    const def = piece.definition;
    if (def.cells.length === 0) return false;
    const step = Math.trunc(this.config.rotation_step_deg) * direction;
    const newRot = posmod(piece.rotationDeg + step, 360);
    const rotatedFirstLocal = transformLocal(def.cells[0], piece.flipped, newRot);
    const rotatedFirst = V.add(piece.pos, rotatedFirstLocal);
    const targetFirst = { x: godotRound(rotatedFirst.x - 0.5) + 0.5, y: godotRound(rotatedFirst.y - 0.5) + 0.5 };
    const basePos = V.add(piece.pos, V.sub(targetFirst, rotatedFirst));
    const kicks = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: -1, y: 0 },
      { x: 0, y: -1 },
      { x: 0, y: 1 },
    ];
    for (const kick of kicks) {
      const candidate = V.add(basePos, kick);
      if (!this._collides(candidate, newRot, piece.flipped, def)) {
        piece.rotationDeg = newRot;
        piece.pos = candidate;
        if (this._lockTimer >= 0) this._lockTimer = this.config.lock_delay;
        this._checkConnectorMatches();
        this.emit('sound_event', 'rotate');
        return true;
      }
    }
    return false;
  }

  flipActive() {
    if (this.activePiece == null || this.isGameOver || this.isPaused) return false;
    const piece = this.activePiece;
    const newFlipped = !piece.flipped;
    if (this._collides(piece.pos, piece.rotationDeg, newFlipped, piece.definition)) return false;
    piece.flipped = newFlipped;
    if (this._lockTimer >= 0) this._lockTimer = this.config.lock_delay;
    this._checkConnectorMatches();
    this.emit('sound_event', 'flip');
    return true;
  }

  _setGameOver() {
    if (this.isGameOver) return;
    this.isGameOver = true;
    if (this.isPaused) {
      this.isPaused = false;
      this.emit('paused_changed', false);
    }
    this.emit('game_over_changed', true);
    this.emit('sound_event', 'game_over');
  }

  canRewardedContinue() {
    return this.isGameOver && !this.rewardedContinueUsed;
  }

  continueAfterGameOver() {
    if (!this.canRewardedContinue()) return false;
    this.rewardedContinueUsed = true;
    const toRemove = new Set();
    for (const rec of this.lockedPieces) {
      for (const cell of rec.cells) {
        if (cell.y < CONTINUE_CLEAR_ROWS) {
          toRemove.add(rec.uid);
          break;
        }
      }
    }
    for (const uid of [...toRemove]) this._removeLockedPiece(uid);
    this.isGameOver = false;
    this.isPaused = false;
    this.nextDefinitions = [];
    this.selectedNextIndex = 0;
    this.emit('next_selection_changed', 0);
    this.emit('next_pieces_changed', null, null);
    this.emit('paused_changed', false);
    this._resolveBoard();
    this.emit('game_over_changed', false);
    this._spawnPiece();
    return !this.isGameOver;
  }

  // ---- фиксация ----
  _findLandingPos(piece) {
    const def = piece.definition;
    if (def.cells.length === 0) return piece.pos;
    const c0 = V.add(piece.pos, transformLocal(def.cells[0], piece.flipped, piece.rotationDeg));
    const targetC0 = { x: godotRound(c0.x - 0.5) + 0.5, y: godotRound(c0.y - 0.5) + 0.5 };
    const baseDelta = V.sub(targetC0, c0);
    const deltas = [
      baseDelta,
      { x: baseDelta.x, y: baseDelta.y - 1 },
      { x: baseDelta.x, y: baseDelta.y - 2 },
      { x: baseDelta.x + 1, y: baseDelta.y },
      { x: baseDelta.x - 1, y: baseDelta.y },
      { x: baseDelta.x + 1, y: baseDelta.y - 1 },
      { x: baseDelta.x - 1, y: baseDelta.y - 1 },
      { x: baseDelta.x, y: baseDelta.y + 1 },
    ];
    for (const d of deltas) {
      const candidate = V.add(piece.pos, d);
      if (!this._collides(candidate, piece.rotationDeg, piece.flipped, def)) return candidate;
    }
    return piece.pos;
  }

  _lockActive() {
    if (this.activePiece == null) return;
    const piece = this.activePiece;
    const def = piece.definition;
    let pos = this._findLandingPos(piece);
    if (this._collides(pos, piece.rotationDeg, piece.flipped, def)) pos = piece.pos;

    const gridCells = [];
    const seen = new Set();
    for (const cell of def.cells) {
      const w = V.add(pos, transformLocal(cell, piece.flipped, piece.rotationDeg));
      const gc = { x: Math.floor(w.x + EPS), y: Math.floor(w.y + EPS) };
      if (gc.x < 0 || gc.x >= this.cols || gc.y < 0 || gc.y >= this.rows) {
        this._setGameOver();
        return;
      }
      const key = `${gc.x},${gc.y}`;
      if (this.grid[gc.y][gc.x] !== 0 || seen.has(key)) {
        this._setGameOver();
        return;
      }
      seen.add(key);
      gridCells.push(gc);
    }

    const uid = this._nextUid;
    this._nextUid += 1;
    const connectors = [];
    for (const conn of piece.connectors) {
      const anchorCell = gridCells[conn.cell_index] || { x: 0, y: 0 };
      const offset = conn.offset || { x: 0, y: 0 };
      const normal = this._connectorNormalLocal(piece, conn);
      connectors.push({
        id: conn.id || '',
        type: conn.type || 'plug',
        cell: { x: anchorCell.x, y: anchorCell.y },
        offset: transformLocal(offset, piece.flipped, piece.rotationDeg),
        normal: transformLocal(normal, piece.flipped, piece.rotationDeg),
        matched: false,
      });
    }

    const record = { uid, cells: gridCells, connectors, color: def.color };
    this.lockedPieces.push(record);
    for (const gc of gridCells) this.grid[gc.y][gc.x] = uid;

    this.activePiece = null;
    this._lockTimer = -1;

    this.emit('sound_event', 'lock');
    this._evaluateModeAfterLock();
  }

  _removeLockedPiece(uid) {
    for (let i = this.lockedPieces.length - 1; i >= 0; i--) {
      const rec = this.lockedPieces[i];
      if (rec.uid === uid) {
        for (const cell of rec.cells) {
          if (cell.x >= 0 && cell.x < this.cols && cell.y >= 0 && cell.y < this.rows) {
            if (this.grid[cell.y][cell.x] === uid) this.grid[cell.y][cell.x] = 0;
          }
        }
        this.lockedPieces.splice(i, 1);
        this._discardFallVisual(uid);
        return true;
      }
    }
    return false;
  }

  _recordGroupSize(groupSize) {
    if (groupSize > this.maxGroup) {
      this.maxGroup = groupSize;
      this.emit('max_group_changed', this.maxGroup);
    }
  }

  _largestComponentSize(adj) {
    const visited = new Set();
    let largest = 0;
    for (const rec of this.lockedPieces) {
      if (visited.has(rec.uid)) continue;
      const component = this._collectComponent(adj, rec.uid);
      let count = 0;
      for (const node of component) {
        if (node >= 0) {
          visited.add(node);
          count++;
        }
      }
      if (count > largest) largest = count;
    }
    return largest;
  }

  // Для режима editor_pieces (и classic) мгновенных совпадений активной фигурки нет —
  // сеть проверяется после фиксации. Оставлено для совместимости с GDScript.
  _checkConnectorMatches() {
    if (this.activePiece == null || this.isGameOver || this.config == null) return false;
    if (this.config.mode !== 'classic') return false;
    return false;
  }

  // ---- связи и сеть ----
  _resetConnectorMatches() {
    for (const rec of this.lockedPieces) {
      for (const conn of rec.connectors) conn.matched = false;
    }
  }

  _recordConnectorPoint(conn) {
    return { x: conn.cell.x + 0.5 + conn.offset.x, y: conn.cell.y + 0.5 + conn.offset.y };
  }

  _connectorsMatch(typeA, posA, normalA, typeB, posB, normalB) {
    if (typeA === typeB) return false;
    if (!((typeA === 'plug' && typeB === 'socket') || (typeA === 'socket' && typeB === 'plug'))) return false;
    if (V.dist(posA, posB) > this.config.contact_tolerance) return false;
    if (this.config.require_normal && V.len(normalA) > 0.01 && V.len(normalB) > 0.01) {
      if (V.dot(V.norm(normalA), V.norm(normalB)) > -0.5) return false;
    }
    return true;
  }

  _computeConnections(includeWalls) {
    this._resetConnectorMatches();
    const adj = new Map();
    for (const rec of this.lockedPieces) adj.set(rec.uid, []);

    for (let i = 0; i < this.lockedPieces.length; i++) {
      const recA = this.lockedPieces[i];
      const connsA = recA.connectors;
      for (let j = i + 1; j < this.lockedPieces.length; j++) {
        const recB = this.lockedPieces[j];
        const connsB = recB.connectors;
        for (const ca of connsA) {
          if (ca.matched) continue;
          const aPos = this._recordConnectorPoint(ca);
          for (const cb of connsB) {
            if (cb.matched) continue;
            const bPos = this._recordConnectorPoint(cb);
            if (this._connectorsMatch(ca.type, aPos, ca.normal, cb.type, bPos, cb.normal)) {
              ca.matched = true;
              cb.matched = true;
              const listA = adj.get(recA.uid);
              if (!listA.includes(recB.uid)) listA.push(recB.uid);
              const listB = adj.get(recB.uid);
              if (!listB.includes(recA.uid)) listB.push(recA.uid);
              break;
            }
          }
        }
      }
    }

    if (!includeWalls) return adj;

    adj.set(LEFT_WALL_UID, []);
    adj.set(RIGHT_WALL_UID, []);
    const tol = this.config.contact_tolerance;
    for (const rec of this.lockedPieces) {
      for (const conn of rec.connectors) {
        if (conn.matched) continue;
        const pos = this._recordConnectorPoint(conn);
        const normal = conn.normal || { x: 0, y: 0 };
        const connType = conn.type || 'plug';
        if (pos.x <= tol + 0.0001) {
          const rowIndex = Math.round(pos.y - 0.5);
          if (rowIndex >= 0 && rowIndex < this.rows && Math.abs(pos.y - (rowIndex + 0.5)) <= tol + 0.0001) {
            const wallPos = { x: 0, y: rowIndex + 0.5 };
            if (this._connectorsMatch(connType, pos, normal, this.config.wall_left_type, wallPos, { x: 1, y: 0 })) {
              conn.matched = true;
              const own = adj.get(rec.uid);
              if (!own.includes(LEFT_WALL_UID)) own.push(LEFT_WALL_UID);
              const wall = adj.get(LEFT_WALL_UID);
              if (!wall.includes(rec.uid)) wall.push(rec.uid);
              continue;
            }
          }
        }
        if (pos.x >= this.cols - tol - 0.0001) {
          const rowIndex = Math.round(pos.y - 0.5);
          if (rowIndex >= 0 && rowIndex < this.rows && Math.abs(pos.y - (rowIndex + 0.5)) <= tol + 0.0001) {
            const wallPos = { x: this.cols, y: rowIndex + 0.5 };
            if (this._connectorsMatch(connType, pos, normal, this.config.wall_right_type, wallPos, { x: -1, y: 0 })) {
              conn.matched = true;
              const own = adj.get(rec.uid);
              if (!own.includes(RIGHT_WALL_UID)) own.push(RIGHT_WALL_UID);
              const wall = adj.get(RIGHT_WALL_UID);
              if (!wall.includes(rec.uid)) wall.push(rec.uid);
            }
          }
        }
      }
    }
    return adj;
  }

  _collectComponent(adj, start) {
    const visited = new Set();
    const stack = [start];
    while (stack.length > 0) {
      const current = stack.pop();
      if (visited.has(current)) continue;
      visited.add(current);
      const neighbors = adj.get(current) || [];
      for (const neighbor of neighbors) {
        if (!visited.has(neighbor)) stack.push(neighbor);
      }
    }
    return visited;
  }

  _removeLockedPiecesByUids(uids) {
    if (uids.size === 0) return 0;
    const kept = [];
    let removed = 0;
    for (const rec of this.lockedPieces) {
      if (uids.has(rec.uid)) {
        this._discardFallVisual(rec.uid);
        removed++;
      } else {
        kept.push(rec);
      }
    }
    if (removed > 0) {
      this.lockedPieces = kept;
      this._rebuildGridFromLocked();
    }
    return removed;
  }

  // ---- гравитация ----
  _settleGravity() {
    if (this.lockedPieces.length === 0) return false;
    const adj = this._computeConnections(false);
    this._recordGroupSize(this._largestComponentSize(adj));
    const recByUid = new Map();
    for (const rec of this.lockedPieces) recByUid.set(rec.uid, rec);

    const visited = new Set();
    const groups = [];
    for (const rec of this.lockedPieces) {
      if (visited.has(rec.uid)) continue;
      const component = this._collectComponent(adj, rec.uid);
      const groupUids = new Set();
      for (const node of component) {
        if (node >= 0 && !visited.has(node)) {
          visited.add(node);
          groupUids.add(node);
        }
      }
      if (groupUids.size === 0) {
        groupUids.add(rec.uid);
        visited.add(rec.uid);
      }
      let maxY = -1;
      for (const uid of groupUids) {
        const groupRec = recByUid.get(uid);
        for (const c of groupRec.cells) maxY = Math.max(maxY, c.y);
      }
      groups.push({ uids: groupUids, maxY });
    }
    groups.sort((a, b) => b.maxY - a.maxY);

    let movedAny = false;
    for (const group of groups) {
      if (this._isGroupSupported(group.uids)) continue;
      const drop = this._groupMaxDrop(group.uids);
      if (drop <= 0) continue;
      this._moveGroupDown(group.uids, drop);
      movedAny = true;
    }
    if (movedAny) this.emit('sound_event', 'fall');
    return movedAny;
  }

  _isGroupSupported(groupUids) {
    for (const rec of this.lockedPieces) {
      if (!groupUids.has(rec.uid)) continue;
      for (const cell of rec.cells) {
        if (cell.y >= this.rows - 1) return true;
        const belowUid = this.grid[cell.y + 1][cell.x];
        if (belowUid !== 0 && !groupUids.has(belowUid)) return true;
      }
    }
    return false;
  }

  _groupMaxDrop(groupUids) {
    let limit = this.rows;
    for (const rec of this.lockedPieces) {
      if (!groupUids.has(rec.uid)) continue;
      for (const c of rec.cells) limit = Math.min(limit, this.rows - 1 - c.y);
    }
    if (limit <= 0) return 0;
    let drop = 0;
    for (let step = 1; step <= limit; step++) {
      let canMove = true;
      for (const rec of this.lockedPieces) {
        if (!groupUids.has(rec.uid)) continue;
        for (const c of rec.cells) {
          const targetUid = this.grid[c.y + step][c.x];
          if (targetUid !== 0 && !groupUids.has(targetUid)) {
            canMove = false;
            break;
          }
        }
        if (!canMove) break;
      }
      if (canMove) drop = step;
      else break;
    }
    return drop;
  }

  _moveGroupDown(groupUids, drop) {
    if (drop <= 0) return;
    for (const rec of this.lockedPieces) {
      if (!groupUids.has(rec.uid)) continue;
      this._recordFallVisual(rec, drop);
      rec.cells = rec.cells.map((c) => ({ x: c.x, y: c.y + drop }));
      for (const conn of rec.connectors) conn.cell = { x: conn.cell.x, y: conn.cell.y + drop };
    }
    this._rebuildGridFromLocked();
  }

  // ---- скорость, цели, очки ----
  _refreshSpeedLevel() {
    if (this.config == null) return;
    const perLevel = Math.max(1, this.config.networks_per_level);
    this.speedLevel = 1 + Math.trunc(this.networksRemoved / perLevel);
    this.currentFallSpeed = Math.min(
      this.config.max_speed,
      this.config.fall_speed + (this.speedLevel - 1) * this.config.speed_per_level,
    );
    this.emit('speed_level_changed', this.speedLevel, this.currentFallSpeed, this.networksRemoved);
  }

  getAverageGroup() {
    if (this.networksRemoved <= 0) return 0;
    return this.removedGroupSizeSum / this.networksRemoved;
  }

  getGoalStates() {
    const result = [];
    if (this.config == null) return result;
    for (let i = 0; i < this.config.goals.length; i++) {
      const progress = i < this.goalProgress.length ? this.goalProgress[i] : 0;
      const target = Math.max(1, Math.trunc(this.config.goals[i].target ?? 1));
      result.push({
        id: String(this.config.goals[i].id ?? ''),
        title: String(this.config.goals[i].title ?? ''),
        title_en: String(this.config.goals[i].title_en ?? this.config.goals[i].title ?? ''),
        type: String(this.config.goals[i].type ?? ''),
        target,
        progress,
        completed: i < this.goalCompleted.length && !!this.goalCompleted[i],
        bonus: Math.max(0, Math.trunc(this.config.goals[i].bonus ?? 0)),
      });
    }
    return result;
  }

  _resetGoals() {
    this.goalProgress = [];
    this.goalCompleted = [];
    if (this.config != null) {
      for (let i = 0; i < this.config.goals.length; i++) {
        this.goalProgress.push(0);
        this.goalCompleted.push(false);
      }
    }
    this.emit('goals_changed');
  }

  _goalValueForType(goalType) {
    switch (goalType) {
      case 'max_removed_group':
        return this.maxRemovedGroupSize;
      case 'networks_removed':
        return this.networksRemoved;
      case 'chains_count':
        return this.chainsCount;
      case 'max_group':
        return this.maxGroup;
      case 'score':
        return this.score;
      default:
        return 0;
    }
  }

  _updateGoals() {
    if (this.config == null) return;
    const count = this.config.goals.length;
    while (this.goalProgress.length < count) this.goalProgress.push(0);
    while (this.goalCompleted.length < count) this.goalCompleted.push(false);
    this.goalProgress.length = count;
    this.goalCompleted.length = count;
    let changed = false;
    const newlyCompleted = [];
    for (let i = 0; i < count; i++) {
      const goal = this.config.goals[i];
      const target = Math.max(1, Math.trunc(goal.target ?? 1));
      const value = this._goalValueForType(String(goal.type ?? ''));
      const clamped = Math.min(value, target);
      if (clamped !== this.goalProgress[i]) {
        this.goalProgress[i] = clamped;
        changed = true;
      }
      const done = clamped >= target;
      if (done !== this.goalCompleted[i]) {
        this.goalCompleted[i] = done;
        changed = true;
        if (done) newlyCompleted.push(i);
      }
    }
    for (const goalIndex of newlyCompleted) {
      const bonus = Math.max(0, Math.trunc(Number(this.config.goals[goalIndex].bonus ?? 0)));
      if (bonus > 0) {
        this.score += bonus;
        this.emit('score_changed', this.score);
      }
      this.emit('sound_event', 'goal');
      this.emit('goal_achieved', goalIndex, bonus);
    }
    if (changed) this.emit('goals_changed');
  }

  _registerRemovedNetworks(count, groupSizeSum = 0, largestGroup = 0) {
    if (count <= 0 || this.config == null) return;
    this.networksRemoved += count;
    if (groupSizeSum > 0) this.removedGroupSizeSum += groupSizeSum;
    if (largestGroup > 0) this.maxRemovedGroupSize = Math.max(this.maxRemovedGroupSize, largestGroup);
    this._refreshSpeedLevel();
    this._updateGoals();
  }

  groupMultiplier(groupSize) {
    const extra = Math.max(groupSize - 1, 0);
    return Math.min(this.config.group_multiplier_max, 1 + this.config.group_bonus_per_extra * extra);
  }

  chainMultiplier(chainStep) {
    const stepIndex = Math.max(chainStep - 1, 0);
    return Math.min(this.config.chain_multiplier_max, 1 + this.config.chain_bonus_per_step * stepIndex);
  }

  calculateNetworkPoints(groupSize, chainStep = 1) {
    const groupMult = this.groupMultiplier(groupSize);
    const chainMult = this.chainMultiplier(chainStep);
    return Math.round(this.config.match_score * groupSize * groupMult * chainMult);
  }

  _removeCompletedNetworksPass(chainStep = 1) {
    const adj = this._computeConnections(false);
    this._recordGroupSize(this._largestComponentSize(adj));
    const completeUids = [];
    for (const rec of this.lockedPieces) {
      if (rec.connectors.length === 0) continue;
      if (rec.connectors.every((c) => c.matched)) completeUids.push(rec.uid);
    }
    if (completeUids.length === 0) return 0;
    const toRemove = new Set();
    const componentSizes = [];
    const processedComponents = new Set();
    let maxRemovedGroup = 0;
    for (const uid of completeUids) {
      if (processedComponents.has(uid)) continue;
      const component = this._collectComponent(adj, uid);
      let groupSize = 0;
      for (const node of component) {
        if (node >= 0) {
          toRemove.add(node);
          processedComponents.add(node);
          groupSize++;
        }
      }
      if (groupSize > 0) {
        componentSizes.push(groupSize);
        maxRemovedGroup = Math.max(maxRemovedGroup, groupSize);
      }
    }
    this._recordGroupSize(maxRemovedGroup);
    let gainedPoints = 0;
    for (const groupSize of componentSizes) gainedPoints += this.calculateNetworkPoints(groupSize, chainStep);
    this._spawnRemovalEffects(toRemove);
    const removed = this._removeLockedPiecesByUids(toRemove);
    if (removed > 0) {
      this.score += gainedPoints;
      this._registerRemovedNetworks(componentSizes.length, removed, maxRemovedGroup);
      this.emit('score_changed', this.score);
      this.emit('feedback', fmt(I18n.t('СЕТЬ ИСЧЕЗЛА · %d'), removed), gainedPoints);
      this.emit('sound_event', 'network');
      this.emit('group_removed', removed, gainedPoints);
    }
    return removed;
  }

  _removeWallChainsPass(chainStep = 1) {
    const adj = this._computeConnections(true);
    this._recordGroupSize(this._largestComponentSize(adj));
    const component = this._collectComponent(adj, LEFT_WALL_UID);
    if (!component.has(RIGHT_WALL_UID)) return 0;
    const toRemove = new Set();
    for (const node of component) {
      if (node >= 0) toRemove.add(node);
    }
    if (toRemove.size === 0) return 0;
    this._recordGroupSize(toRemove.size);
    this._spawnRemovalEffects(toRemove);
    const removed = this._removeLockedPiecesByUids(toRemove);
    if (removed > 0) {
      const gainedPoints = this.calculateNetworkPoints(removed, chainStep);
      this.score += gainedPoints;
      this._registerRemovedNetworks(1, removed, removed);
      this.emit('score_changed', this.score);
      this.emit('feedback', fmt(I18n.t('ЦЕПОЧКА СОБРАНА · %d'), removed), gainedPoints);
      this.emit('sound_event', 'chain');
      this.emit('group_removed', removed, gainedPoints);
    }
    return removed;
  }

  _resolveBoard() {
    if (this.config == null) return;
    let guard = 0;
    let chainStep = 0;
    let cascadeHadChain = false;
    while (guard < 256) {
      guard++;
      let changed = false;
      if (this.config.mode === 'random_connectors' || this.config.mode === 'editor_pieces') {
        if (this._removeCompletedNetworksPass(chainStep + 1) > 0) {
          chainStep++;
          if (chainStep > 1 && !cascadeHadChain) {
            this.chainsCount++;
            cascadeHadChain = true;
          }
          changed = true;
        }
      } else if (this.config.mode === 'wall_to_wall') {
        if (this._removeWallChainsPass(chainStep + 1) > 0) {
          chainStep++;
          if (chainStep > 1 && !cascadeHadChain) {
            this.chainsCount++;
            cascadeHadChain = true;
          }
          changed = true;
        }
      }
      if (this._settleGravity()) changed = true;
      if (!changed) break;
    }
    this._updateGoals();
    if (this.config.mode === 'wall_to_wall') this._computeConnections(true);
    else this._computeConnections(false);
  }

  _evaluateModeAfterLock() {
    if (this.config == null) return;
    this._resolveBoard();
  }

  // ---- анимация осыпания (данные; рисует render.js) ----
  findLockedRecord(uid) {
    for (const rec of this.lockedPieces) if (rec.uid === uid) return rec;
    return null;
  }

  _recordFallVisual(rec, drop) {
    const uid = rec.uid;
    if (this._fallVisualUids.has(uid)) return;
    const oldCells = rec.cells.map((c) => ({ x: c.x, y: c.y }));
    const oldConnectors = rec.connectors.map((conn) => ({
      id: conn.id,
      type: conn.type,
      cell: { x: conn.cell.x, y: conn.cell.y },
      offset: { x: conn.offset.x, y: conn.offset.y },
      normal: { x: conn.normal.x, y: conn.normal.y },
      matched: conn.matched,
    }));
    const duration = Math.max(0.16, Math.min(0.42, 0.12 + 0.03 * Math.max(drop, 1)));
    this._fallVisuals.push({
      uid,
      color: rec.color,
      oldCells,
      oldConnectors,
      started_at: this._fallVisualClock,
      duration,
    });
    this._fallVisualUids.add(uid);
  }

  _discardFallVisual(uid) {
    if (!this._fallVisualUids.has(uid)) return;
    this._fallVisualUids.delete(uid);
    for (let i = this._fallVisuals.length - 1; i >= 0; i--) {
      if (this._fallVisuals[i].uid === uid) this._fallVisuals.splice(i, 1);
    }
  }

  // ---- эффекты исчезновения (данные; рисует render.js) ----
  _spawnRemovalEffects(uids) {
    if (uids.size === 0) return;
    const flashCells = [];
    for (const rec of this.lockedPieces) {
      if (!uids.has(rec.uid)) continue;
      const colorRgb = rec.color;
      for (const cell of rec.cells) {
        flashCells.push({ x: cell.x, y: cell.y });
        for (let j = 0; j < 2; j++) {
          const baseCenter = {
            x: (cell.x + 0.5) * this.cellSize,
            y: (cell.y + 0.5) * this.cellSize,
          };
          const center = {
            x: baseCenter.x + this._fxRng.randfRange(-this.cellSize * 0.2, this.cellSize * 0.2),
            y: baseCenter.y + this._fxRng.randfRange(-this.cellSize * 0.2, this.cellSize * 0.2),
          };
          const angle = this._fxRng.randfRange(0, Math.PI * 2);
          const speed = this._fxRng.randfRange(70, 230);
          const life = this._fxRng.randfRange(0.32, 0.62);
          this._fxParticles.push({
            pos: center,
            velocity: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed - 60 },
            life,
            max_life: life,
            size: this._fxRng.randfRange(2.5, 5.5),
            color: lightened(colorRgb, this._fxRng.randfRange(0.05, 0.35)),
          });
        }
      }
    }
    if (flashCells.length > 0) {
      this._fxFlashes.push({ cells: flashCells, life: 0.28, max_life: 0.28 });
    }
  }

  _updateEffects(delta) {
    for (let i = this._fxParticles.length - 1; i >= 0; i--) {
      const particle = this._fxParticles[i];
      const life = particle.life - delta;
      if (life <= 0) {
        this._fxParticles.splice(i, 1);
        continue;
      }
      particle.life = life;
      particle.velocity.y += 620 * delta;
      const damp = Math.max(0, 1 - 1.2 * delta);
      particle.velocity.x *= damp;
      particle.velocity.y *= damp;
      particle.pos.x += particle.velocity.x * delta;
      particle.pos.y += particle.velocity.y * delta;
    }
    for (let i = this._fxFlashes.length - 1; i >= 0; i--) {
      const flash = this._fxFlashes[i];
      const life = flash.life - delta;
      if (life <= 0) this._fxFlashes.splice(i, 1);
      else flash.life = life;
    }
  }
}
