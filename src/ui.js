// DOM-интерфейс Connected Blocks — порт scripts/main.gd (Control-ноды → HTML-элементы).
// Поле рисуется на Canvas (render.js), а панели, карточки, кнопки и оверлеи — обычный DOM.

import { I18n, fmt } from './i18n.js';
import { drawPreview } from './render.js';

export const COLOR_BG = '#0b1220';
export const COLOR_CARD = '#111c31';
export const COLOR_CARD_BORDER = '#22324f';
export const COLOR_TEXT = '#e2e8f0';
export const COLOR_MUTED = '#94a3b8';
export const COLOR_ACCENT = '#7dd3fc';
export const COLOR_GOOD = '#86efac';

export const BASE_W = 720;
export const BASE_H = 1280;
export const WIDE_BREAKPOINT = 1000;

export function formatSpeed(value) {
  let fixed = Number(value).toFixed(2);
  if (fixed.endsWith('0')) fixed = fixed.slice(0, -1);
  return fixed;
}

export function formatMultiplier(value) {
  let fixed = Number(value).toFixed(2);
  while (fixed.endsWith('0')) fixed = fixed.slice(0, -1);
  if (fixed.endsWith('.')) fixed = fixed.slice(0, -1);
  return fixed;
}

export function bonusFormulaText(config) {
  const groupPercent = Math.round(config.group_bonus_per_extra * 100);
  const chainPercent = Math.round(config.chain_bonus_per_step * 100);
  return fmt(
    I18n.t('Очки = %d × N × группа × цепочка\nГруппа: +%d%%/фиг., макс ×%s\nЦепочка: +%d%%/шаг, макс ×%s'),
    config.match_score,
    groupPercent,
    formatMultiplier(config.group_multiplier_max),
    chainPercent,
    formatMultiplier(config.chain_multiplier_max),
  );
}

// Порт _compute_layout из main.gd.
export function computeLayout(w, h, config) {
  const cell = config ? config.cell_size : 46;
  const cols = config ? config.cols : 10;
  const rows = config ? config.rows : 20;
  const boardW = cols * cell;
  const boardH = rows * cell;
  if (w >= WIDE_BREAKPOINT) {
    const totalW = boardW + 56 + 460;
    const originX = Math.round((w - totalW) * 0.5);
    const fieldX = originX;
    const fieldY = 140;
    const panelX = originX + boardW + 56;
    const dy = Math.max(0, (h - 708) * 0.5);
    return {
      mode: 'wide',
      w,
      h,
      field_x: fieldX,
      field_y: fieldY,
      board_w: boardW,
      board_h: boardH,
      panel_x: panelX,
      panel_w: 460,
      inner_x: panelX + 16,
      inner_w: 428,
      dy,
      level_label_y: 68 + dy,
      level_bar_y: 95 + dy,
      score_y: 118 + dy,
      row2_y: 288 + dy,
      touch_x: fieldX,
      touch_y: fieldY + boardH + 24,
      touch_w: boardW,
      touch_h: 92,
    };
  }
  return {
    mode: 'portrait',
    w,
    h,
    field_x: Math.round((w - boardW) * 0.5),
    field_y: 48,
    board_w: boardW,
    board_h: boardH,
    cards_y: h - 298,
    card_h: 146,
  };
}

// ---- мелкие DOM-помощники ----
export function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null) continue;
    if (k === 'text') node.textContent = v;
    else if (k === 'style') Object.assign(node.style, v);
    else if (k === 'cls') node.className = v;
    else if (k === 'on') {
      for (const [evt, fn] of Object.entries(v)) node.addEventListener(evt, fn);
    } else if (k === 'attrs') {
      for (const [ak, av] of Object.entries(v)) node.setAttribute(ak, av);
    } else node[k] = v;
  }
  for (const c of [].concat(children)) {
    if (c === undefined || c === null) continue;
    node.append(c);
  }
  return node;
}

function place(node, x, y, w, h) {
  node.style.left = `${x}px`;
  node.style.top = `${y}px`;
  if (w !== undefined) node.style.width = `${w}px`;
  if (h !== undefined) node.style.height = `${h}px`;
  return node;
}

export function styleButton(btn, spec) {
  btn.style.setProperty('--bg', spec.bg);
  btn.style.setProperty('--hv', spec.hover);
  btn.style.setProperty('--pr', spec.pressed);
  btn.style.setProperty('--fg', spec.text);
  btn.style.setProperty('--bd', spec.border);
  if (spec.radius !== undefined) btn.style.setProperty('--radius', `${spec.radius}px`);
  btn.classList.add('btn');
  return btn;
}

const BTN_PRIMARY = { bg: '#17345a', hover: '#214a7a', pressed: '#10263f', text: '#e0f2fe', border: '#38bdf8' };
const BTN_DARK = { bg: '#16233d', hover: '#1e3154', pressed: '#0f1b30', text: COLOR_TEXT, border: '#334b73' };
const BTN_CYAN = { bg: '#155e75', hover: '#0e7490', pressed: '#0c4a5e', text: '#ecfeff', border: '#22d3ee' };
const BTN_VIOLET = { bg: '#6d28d9', hover: '#7c3aed', pressed: '#5b21b6', text: '#f5f3ff', border: '#c4b5fd' };

const TOUCH_ICONS = {
  left: '<svg viewBox="0 0 24 24" width="74" height="74"><path d="M15.5 4.5 L6 12 L15.5 19.5 Z" fill="#e2e8f0"/></svg>',
  right: '<svg viewBox="0 0 24 24" width="74" height="74"><path d="M8.5 4.5 L18 12 L8.5 19.5 Z" fill="#e2e8f0"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="74" height="74"><path d="M4.5 8.5 L12 18 L19.5 8.5 Z" fill="#e2e8f0"/></svg>',
  rotate:
    '<svg viewBox="0 0 24 24" width="66" height="66"><path d="M12 5.2 A6.8 6.8 0 1 0 18.8 12" fill="none" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/><path d="M20 4.6 L20 11.6 L13 11.6 Z" fill="#e2e8f0"/></svg>',
  flip:
    '<svg viewBox="0 0 24 24" width="72" height="72"><path d="M3.5 8.5 H16" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/><path d="M21 8.5 L15.5 5.2 V11.8 Z" fill="#e2e8f0"/><path d="M20.5 15.5 H8" stroke="#e2e8f0" stroke-width="2.6" stroke-linecap="round"/><path d="M3 15.5 L8.5 12.2 V18.8 Z" fill="#e2e8f0"/></svg>',
};

export class UI {
  constructor(stage, field, config, handlers) {
    this.stage = stage;
    this.field = field;
    this.config = config;
    this.handlers = handlers;
    this.logicalW = BASE_W;
    this.logicalH = BASE_H;
    this.layout = null;
    this.layoutMode = 'portrait';
    this.nextPreviews = [];
    this.nextButtons = [];
    this.goalLabels = [];
    this.goalBars = [];
    this.overlays = {};
    this.firstPixelRatio = 1;
    this.levelInfo = { level: field.speedLevel, speed: field.currentFallSpeed, removed: field.networksRemoved };
    // Корень DOM-интерфейса создаётся один раз: canvas поля и stage не трогаем.
    this.root = el('div', { cls: 'ui-root' });
    this.stage.append(this.root);
    this.stageScale = 1;
  }

  // Полная перестройка UI (как _build_ui в main.gd). Canvas #board остаётся на месте.
  build(logicalW, logicalH) {
    this.logicalW = logicalW;
    this.logicalH = logicalH;
    this.layout = computeLayout(logicalW, logicalH, this.config);
    this.layoutMode = this.layout.mode;
    this.root.innerHTML = '';
    this.goalLabels = [];
    this.goalBars = [];
    this.nextButtons = [];
    this.nextPreviews = [];
    this.pauseButton = null;
    this.statsButton = null;
    this.controlsButton = null;
    this.soundButton = null;
    this.langButton = null;

    if (this.layoutMode === 'wide') this._buildWide();
    else this._buildPortrait();
    this._buildOverlays();
    this._buildTouchBar();
  }

  _label(text, x, y, w, h, fontSize, color, opts = {}) {
    const node = el('div', {
      cls: 'label' + (opts.cls ? ` ${opts.cls}` : ''),
      text,
    });
    place(node, x, y, w, h);
    node.style.fontSize = `${fontSize}px`;
    node.style.color = color;
    if (opts.align) node.style.textAlign = opts.align;
    if (opts.nowrap) node.style.whiteSpace = 'nowrap';
    if (opts.lineHeight) node.style.lineHeight = String(opts.lineHeight);
    return node;
  }

  _card(x, y, w, h) {
    const node = el('div', { cls: 'card' });
    place(node, x, y, w, h);
    return node;
  }

  _progressBar(x, y, w, h, color) {
    const fill = el('div', { cls: 'bar-fill' });
    const bar = el('div', { cls: 'bar' }, [fill]);
    place(bar, x, y, w, h);
    bar.style.borderRadius = '3px';
    fill.style.background = color;
    const api = {
      el: bar,
      fill,
      set(value) {
        const v = Math.max(0, Math.min(1, Number(value) || 0));
        fill.style.width = `${v * 100}%`;
      },
      setColor(c) {
        fill.style.background = c;
      },
    };
    return api;
  }

  _button(text, x, y, w, h, fontSize, spec, onClick) {
    const btn = el('button', { text, type: 'button' });
    btn.tabIndex = -1;
    place(btn, x, y, w, h);
    btn.style.fontSize = `${fontSize}px`;
    styleButton(btn, spec);
    if (onClick) btn.addEventListener('click', onClick);
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    return btn;
  }

  _buildPortrait() {
    const { w, h, cards_y: cardsY, card_h: cardH } = this.layout;
    const root = this.root;

    // Верхняя строка: уровень с прогресс-баром слева, бренд справа.
    const hudW = w - 258;
    this.levelLabel = this._label('', 30, 3, hudW, 22, 15, COLOR_ACCENT, { nowrap: true, cls: 'vcenter' });
    this.levelBar = this._progressBar(30, 28, hudW, 6, COLOR_ACCENT);
    const brandX = w - 216;
    root.append(this.levelLabel, this.levelBar.el);
    root.append(this._label('CONNECTED', brandX, 0, 200, 16, 11, COLOR_ACCENT, { align: 'right', nowrap: true }));
    root.append(this._label('BLOCKS', brandX, 14, 200, 24, 20, COLOR_TEXT, { align: 'right', nowrap: true }));

    // Нижний ряд карточек: очки и бонусы | следующие фигурки | цели.
    const scoreX = 12;
    const scoreW = 184;
    const nextW = 196;
    const gap = 8;
    const nextX = scoreX + scoreW + gap;
    const goalsX = nextX + nextW + gap;
    const goalsW = w - 12 - goalsX;

    root.append(this._card(scoreX, cardsY, scoreW, cardH));
    root.append(this._label(I18n.t('ОЧКИ'), scoreX + 10, cardsY + 7, 70, 16, 11, COLOR_MUTED));
    this.recordLabel = this._label('', scoreX + 72, cardsY + 7, scoreW - 82, 16, 10, COLOR_MUTED, { align: 'right', nowrap: true });
    root.append(this.recordLabel);
    this.scoreLabel = this._label('0', scoreX + 10, cardsY + 21, scoreW - 20, 36, 30, COLOR_TEXT, { nowrap: true });
    this.scoreLabel.style.fontWeight = '700';
    this.scoreLabel.style.lineHeight = '1';
    root.append(this.scoreLabel);
    this.groupLabel = this._label('', scoreX + 10, cardsY + 55, scoreW - 20, 16, 10, COLOR_MUTED, { nowrap: true });
    root.append(this.groupLabel);
    root.append(this._label(I18n.t('БОНУСЫ'), scoreX + 10, cardsY + 73, scoreW - 20, 14, 9, COLOR_MUTED));
    this.bonusLabel = this._label(bonusFormulaText(this.config), scoreX + 10, cardsY + 87, scoreW - 20, 48, 9, '#cbd5e1', { lineHeight: 1.25 });
    root.append(this.bonusLabel);

    // Карточка «Далее».
    root.append(this._card(nextX, cardsY, nextW, cardH));
    root.append(this._label(I18n.t('ДАЛЕЕ · ВЫБЕРИ'), nextX + 10, cardsY + 7, nextW - 20, 16, 11, COLOR_MUTED));
    this._buildNextOptions(nextX + 10, cardsY + 24, 85, 96, 6);

    // Карточка целей.
    root.append(this._card(goalsX, cardsY, goalsW, cardH));
    root.append(this._label(I18n.t('ЦЕЛИ ПАРТИИ'), goalsX + 10, cardsY + 7, goalsW - 20, 16, 11, COLOR_MUTED));
    const visibleGoals = Math.min(this.config.goals.length, 3);
    for (let i = 0; i < visibleGoals; i++) {
      const rowY = cardsY + 22 + i * 39;
      const goalLabel = this._label('', goalsX + 10, rowY, goalsW - 20, 28, 10, '#cbd5e1', { lineHeight: 1.05 });
      root.append(goalLabel);
      this.goalLabels.push(goalLabel);
      const bar = this._progressBar(goalsX + 10, rowY + 28, goalsW - 20, 5, COLOR_ACCENT);
      root.append(bar.el);
      this.goalBars.push(bar);
    }

    // Ряд кнопок меню над экранными кнопками.
    this._buildMenuRow(12, h - 146, w - 24, 34, 6, 12);
  }

  _buildWide() {
    const L = this.layout;
    const root = this.root;
    const fieldX = L.field_x;
    const fieldY = L.field_y;
    const boardW = L.board_w;
    const panelX = L.panel_x;
    const innerX = L.inner_x;
    const innerW = L.inner_w;
    const dy = L.dy;

    // Бренд над полем.
    root.append(this._label('CONNECTED', fieldX, fieldY - 92, boardW, 24, 18, COLOR_ACCENT));
    root.append(this._label('BLOCKS', fieldX, fieldY - 68, boardW, 42, 30, COLOR_TEXT));

    // Уровень и прогресс-бар.
    this.levelLabel = this._label('', innerX, L.level_label_y, innerW, 24, 16, COLOR_ACCENT, { nowrap: true });
    this.levelBar = this._progressBar(innerX, L.level_bar_y, innerW, 7, COLOR_ACCENT);
    root.append(this.levelLabel, this.levelBar.el);

    // Карточка очков.
    const scoreY = L.score_y;
    root.append(this._card(panelX, scoreY, 460, 158));
    root.append(this._label(I18n.t('ОЧКИ'), innerX, scoreY + 8, 120, 18, 12, COLOR_MUTED));
    this.recordLabel = this._label('', innerX + innerW - 180, scoreY + 8, 180, 18, 12, COLOR_MUTED, { align: 'right', nowrap: true });
    root.append(this.recordLabel);
    this.scoreLabel = this._label('0', innerX, scoreY + 26, innerW, 44, 36, COLOR_TEXT, { nowrap: true });
    this.scoreLabel.style.fontWeight = '700';
    this.scoreLabel.style.lineHeight = '1';
    root.append(this.scoreLabel);
    this.groupLabel = this._label('', innerX, scoreY + 70, innerW, 18, 12, COLOR_MUTED, { nowrap: true });
    root.append(this.groupLabel);
    root.append(this._label(I18n.t('БОНУСЫ'), innerX, scoreY + 92, innerW, 16, 11, COLOR_MUTED));
    this.bonusLabel = this._label(bonusFormulaText(this.config), innerX, scoreY + 108, innerW, 40, 10, '#cbd5e1', { lineHeight: 1.25 });
    root.append(this.bonusLabel);

    // Карточка следующих фигурок.
    const row2Y = L.row2_y;
    const nextX = panelX;
    const nextW = 216;
    root.append(this._card(nextX, row2Y, nextW, 158));
    root.append(this._label(I18n.t('ДАЛЕЕ · ВЫБЕРИ'), nextX + 12, row2Y + 8, nextW - 24, 16, 11, COLOR_MUTED));
    this._buildNextOptions(nextX + 12, row2Y + 26, 92, 104, 8);

    // Карточка целей.
    const goalsX = panelX + 228;
    const goalsW = 232;
    root.append(this._card(goalsX, row2Y, goalsW, 158));
    root.append(this._label(I18n.t('ЦЕЛИ ПАРТИИ'), goalsX + 12, row2Y + 8, goalsW - 24, 16, 11, COLOR_MUTED));
    const visibleGoals = Math.min(this.config.goals.length, 3);
    for (let i = 0; i < visibleGoals; i++) {
      const rowY = row2Y + 24 + i * 42;
      const goalLabel = this._label('', goalsX + 12, rowY, goalsW - 24, 30, 11, '#cbd5e1', { lineHeight: 1.05 });
      root.append(goalLabel);
      this.goalLabels.push(goalLabel);
      const bar = this._progressBar(goalsX + 12, rowY + 31, goalsW - 24, 6, COLOR_ACCENT);
      root.append(bar.el);
      this.goalBars.push(bar);
    }

    // Кнопки панели: Pause на всю ширину, остальные сеткой в 2 колонки.
    this.pauseButton = this._button(I18n.t('Пауза'), panelX, 460 + dy, 460, 42, 17, BTN_PRIMARY, () => this.handlers.onPause());
    this.pauseButton.style.setProperty('--radius', '8px');
    root.append(this.pauseButton);

    const grid = [
      ['restart', I18n.t('Начать заново'), () => this.handlers.onRestart()],
      ['stats', I18n.t('Статистика'), () => this.handlers.onStats()],
      ['controls', I18n.t('Управление'), () => this.handlers.onControls()],
      ['sound', I18n.t('Звук: вкл'), () => this.handlers.onSound()],
      ['lang', this._languageButtonText(), () => this.handlers.onLanguage()],
    ];
    const colW = (innerW - 10) * 0.5;
    for (let i = 0; i < grid.length; i++) {
      const [gid, text, fn] = grid[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const gx = innerX + col * (colW + 10);
      const gy = 512 + dy + row * 46;
      const btn = this._button(text, gx, gy, colW, 36, 13, BTN_DARK, fn);
      root.append(btn);
      this._registerMenuButton(gid, btn);
    }
  }

  _registerMenuButton(id, btn) {
    if (id === 'pause') this.pauseButton = btn;
    else if (id === 'stats') this.statsButton = btn;
    else if (id === 'controls') this.controlsButton = btn;
    else if (id === 'sound') this.soundButton = btn;
    else if (id === 'lang') this.langButton = btn;
  }

  _languageButtonText() {
    return I18n.lang === 'en' ? 'Language: EN' : 'Язык: RU';
  }

  _buildMenuRow(x, y, w, h, gap, fontSize) {
    const entries = [
      ['pause', I18n.t('Пауза'), () => this.handlers.onPause()],
      ['restart', I18n.t('Начать заново'), () => this.handlers.onRestart()],
      ['stats', I18n.t('Статистика'), () => this.handlers.onStats()],
      ['controls', I18n.t('Управление'), () => this.handlers.onControls()],
      ['sound', I18n.t('Звук: вкл'), () => this.handlers.onSound()],
      ['lang', this._languageButtonText(), () => this.handlers.onLanguage()],
    ];
    const count = entries.length;
    const btnW = (w - gap * (count - 1)) / count;
    const smallFont = count >= 7 ? 11 : fontSize;
    for (let i = 0; i < count; i++) {
      const [id, text, fn] = entries[i];
      const spec = id === 'pause' ? BTN_PRIMARY : BTN_DARK;
      const btn = this._button(text, x + i * (btnW + gap), y, btnW, h, smallFont, spec, fn);
      btn.style.setProperty('--radius', id === 'pause' ? '4px' : '4px');
      this.root.append(btn);
      this._registerMenuButton(id, btn);
    }
  }

  _buildNextOptions(x, y, w, h, gap) {
    this.nextButtons = [];
    this.nextPreviews = [];
    for (let i = 0; i < 2; i++) {
      const btn = el('button', { type: 'button', cls: 'btn next-option' });
      btn.tabIndex = -1;
      place(btn, x + i * (w + gap), y, w, h);
      btn.style.setProperty('--radius', '10px');
      styleButton(btn, BTN_DARK);
      btn.addEventListener('click', () => this.handlers.onNextOption(i));
      const canvas = el('canvas', { cls: 'preview-canvas' });
      canvas.style.left = '4px';
      canvas.style.top = '4px';
      canvas.style.width = `${w - 8}px`;
      canvas.style.height = `${h - 8}px`;
      btn.append(canvas);
      const number = el('div', { cls: 'next-number', text: String(i + 1) });
      btn.append(number);
      this.root.append(btn);
      this.nextButtons.push(btn);
      this.nextPreviews.push({ canvas, cssW: w - 8, cssH: h - 8 });
    }
  }

  _buildOverlays() {
    const L = this.layout;
    const board = { x: L.field_x, y: L.field_y, w: L.board_w, h: L.board_h };
    this.overlays = {
      pause: this._makeOverlay(board, 340, 270, 'pause'),
      gameOver: this._makeOverlay(board, 350, 470, 'gameOver'),
      controls: this._makeOverlay(board, 400, 760, 'controls'),
      stats: this._makeOverlay(board, 400, 600, 'stats'),
    };

    // Пауза.
    {
      const box = this.overlays.pause.box;
      box.append(el('div', { cls: 'ov-title', text: I18n.t('Пауза'), style: { fontSize: '34px', color: COLOR_TEXT } }));
      box.append(el('div', { text: I18n.t('Игра остановлена'), style: { fontSize: '15px', color: COLOR_MUTED } }));
      const resume = this._overlayButton(I18n.t('Продолжить'), 26, BTN_CYAN, () => this.handlers.onPause());
      box.append(resume);
      box.append(this._overlayButton(I18n.t('Начать заново'), 20, BTN_DARK, () => this.handlers.onRestart()));
    }

    // Окончание игры.
    {
      const box = this.overlays.gameOver.box;
      box.append(el('div', { cls: 'ov-title', text: I18n.t('Игра окончена'), style: { fontSize: '30px', color: COLOR_TEXT } }));
      this.overScoreLabel = el('div', { text: I18n.t('Очки: 0'), style: { fontSize: '24px', color: COLOR_TEXT } });
      this.overGroupLabel = el('div', { text: I18n.t('Макс. группа: 0'), style: { fontSize: '18px', color: '#cbd5e1' } });
      this.overStatsLabel = el('div', { text: I18n.t('Средняя группа: 0.0 · Цепочки: 0'), style: { fontSize: '15px', color: '#cbd5e1' } });
      this.overBestLabel = el('div', { text: I18n.t('Рекорд: 0'), style: { fontSize: '18px', color: COLOR_ACCENT } });
      box.append(this.overScoreLabel, this.overGroupLabel, this.overStatsLabel, this.overBestLabel);
      this.overContinueButton = this._overlayButton(I18n.t('Продолжить за рекламу'), 20, BTN_VIOLET, () => this.handlers.onRewardContinue());
      this.overContinueButton.style.display = 'none';
      box.append(this.overContinueButton);
      box.append(this._overlayButton(I18n.t('Играть заново'), 24, BTN_CYAN, () => this.handlers.onRestart()));
      box.append(el('div', { text: I18n.t('Клавиша R — быстрый рестарт'), style: { fontSize: '13px', color: COLOR_MUTED } }));
    }

    // Справка по управлению.
    {
      const box = this.overlays.controls.box;
      box.append(el('div', { cls: 'ov-title', text: I18n.t('Управление и правила'), style: { fontSize: '26px', color: COLOR_TEXT } }));
      const text = el('div', {
        cls: 'ov-text',
        text: I18n.controlsHelp(bonusFormulaText(this.config)),
      });
      box.append(text);
      box.append(this._overlayButton(I18n.t('Понятно'), 22, BTN_CYAN, () => this.handlers.onControlsClose()));
    }

    // Статистика и история рекордов.
    {
      const box = this.overlays.stats.box;
      box.append(el('div', { cls: 'ov-title', text: I18n.t('Статистика'), style: { fontSize: '28px', color: COLOR_TEXT } }));
      this.statsText = el('div', { cls: 'ov-text', text: '' });
      box.append(this.statsText);
      box.append(this._overlayButton(I18n.t('Понятно'), 22, BTN_CYAN, () => this.handlers.onStatsClose()));
    }
  }

  _makeOverlay(board, boxW, boxH, key) {
    const dim = el('div', { cls: 'overlay-dim' });
    const box = el('div', { cls: 'ov-box' });
    box.style.width = `${boxW}px`;
    box.style.height = `${boxH}px`;
    const overlay = el('div', { cls: 'overlay', attrs: { 'data-overlay': key } }, [dim, box]);
    place(overlay, board.x, board.y, board.w, board.h);
    overlay.style.display = 'none';
    this.root.append(overlay);
    return { el: overlay, box };
  }

  _overlayButton(text, fontSize, spec, onClick) {
    const btn = el('button', { type: 'button', text, cls: 'ov-btn' });
    btn.tabIndex = -1;
    btn.style.fontSize = `${fontSize}px`;
    styleButton(btn, spec);
    btn.addEventListener('click', onClick);
    return btn;
  }

  _buildTouchBar() {
    const bar = el('div', { cls: 'touch-bar' });
    bar.style.gap = '6px';
    if (this.layoutMode === 'wide') {
      place(bar, this.layout.touch_x, this.layout.touch_y, this.layout.touch_w, this.layout.touch_h);
    } else {
      bar.style.left = '12px';
      bar.style.right = '12px';
      bar.style.bottom = '12px';
      bar.style.height = '92px';
    }
    this.touchButtons = {};
    const makeTouch = (kind) => {
      const btn = el('button', { type: 'button', cls: 'btn touch-btn' });
      btn.tabIndex = -1;
      styleButton(btn, BTN_DARK);
      btn.innerHTML = TOUCH_ICONS[kind];
      bar.append(btn);
      this.touchButtons[kind] = btn;
      return btn;
    };
    const left = makeTouch('left');
    const right = makeTouch('right');
    const rotate = makeTouch('rotate');
    const flip = makeTouch('flip');
    const down = makeTouch('down');

    const hold = (btn, prop) => {
      const on = (e) => {
        e.preventDefault();
        btn.setPointerCapture?.(e.pointerId);
        this.field[prop] = true;
      };
      const off = () => {
        this.field[prop] = false;
      };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('lostpointercapture', off);
    };
    hold(left, 'inputLeft');
    hold(right, 'inputRight');
    hold(down, 'inputDown');
    rotate.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handlers.onRotate();
    });
    flip.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.handlers.onFlip();
    });
    this.root.append(bar);
  }

  // ---- обновление состояния ----
  setScore(value, pulse) {
    if (!this.scoreLabel) return;
    this.scoreLabel.textContent = String(value);
    if (pulse) {
      this.scoreLabel.classList.remove('pulse');
      void this.scoreLabel.offsetWidth;
      this.scoreLabel.classList.add('pulse');
    }
  }

  setRecord(value) {
    this.recordLabel.textContent = fmt(I18n.t('Рекорд: %d'), value);
  }

  setMaxGroup(value) {
    this.groupLabel.textContent = fmt(I18n.t('Макс. группа: %d'), value);
    if (this.overGroupLabel) this.overGroupLabel.textContent = fmt(I18n.t('Макс. группа: %d'), value);
  }

  setLevel(level, speed, removed) {
    this.levelInfo = { level, speed, removed };
    const perLevel = Math.max(1, this.config.networks_per_level);
    const progress = removed % perLevel;
    this.levelBar.set(progress / perLevel);
    this.levelLabel.textContent = fmt(I18n.t('УРОВЕНЬ %d · %s кл/с · сети %d/%d'), level, formatSpeed(speed), progress, perLevel);
  }

  setScorePulseClass(name) {
    if (this.scoreLabel) this.scoreLabel.classList.add(name);
  }

  setNextPreviews(first, second) {
    const defs = [first, second];
    for (let i = 0; i < 2; i++) {
      const p = this.nextPreviews[i];
      if (!p) continue;
      const scale = this.stageScale || 1;
      const dpr = window.devicePixelRatio || 1;
      drawPreview(p.canvas, defs[i], p.cssW, p.cssH, Math.min(3, dpr * scale));
    }
  }

  setNextSelection(index) {
    for (let i = 0; i < this.nextButtons.length; i++) {
      styleButton(this.nextButtons[i], i === index ? BTN_PRIMARY : BTN_DARK);
    }
  }

  updateGoals() {
    const states = this.field.getGoalStates();
    for (let i = 0; i < this.goalLabels.length; i++) {
      if (i >= states.length) {
        this.goalLabels[i].textContent = '';
        this.goalBars[i].el.style.display = 'none';
        continue;
      }
      const state = states[i];
      const title = I18n.goalTitle(state);
      if (state.completed) {
        this.goalLabels[i].textContent = fmt(I18n.t('✓ %s\nГотово'), title);
        this.goalLabels[i].style.color = COLOR_GOOD;
      } else {
        this.goalLabels[i].textContent = fmt(I18n.t('• %s\n%d / %d'), title, state.progress, state.target);
        this.goalLabels[i].style.color = '#cbd5e1';
      }
      const target = Math.max(1, state.target);
      this.goalBars[i].set(state.progress / target);
      this.goalBars[i].setColor(state.completed ? COLOR_GOOD : COLOR_ACCENT);
    }
    if (this.overlays?.stats?.el.style.display === 'flex' && this.statsText) this.refreshStatsText();
  }

  refreshStatsText() {
    if (!this.statsText) return;
    this.statsText.textContent = this.handlers.buildStatsText();
  }

  setOverlay(name, visible) {
    const ov = this.overlays[name];
    if (!ov) return;
    ov.el.style.display = visible ? 'flex' : 'none';
  }

  overlayVisible(name) {
    const ov = this.overlays[name];
    return !!ov && ov.el.style.display === 'flex';
  }

  setPauseButtonText(paused) {
    if (this.pauseButton) this.pauseButton.textContent = paused ? I18n.t('Продолжить') : I18n.t('Пауза');
  }

  setPauseButtonDisabled(disabled) {
    if (this.pauseButton) this.pauseButton.disabled = disabled;
    for (const b of this.nextButtons) b.disabled = disabled;
  }

  setSoundButtonText(enabled) {
    if (this.soundButton) this.soundButton.textContent = I18n.t(enabled ? 'Звук: вкл' : 'Звук: выкл');
  }

  setGameOverLabels(score, maxGroup, avg, chains, best) {
    if (this.overScoreLabel) this.overScoreLabel.textContent = fmt(I18n.t('Очки: %d'), score);
    if (this.overGroupLabel) this.overGroupLabel.textContent = fmt(I18n.t('Макс. группа: %d'), maxGroup);
    if (this.overStatsLabel) {
      this.overStatsLabel.textContent = fmt(I18n.t('Средняя группа: %.1f · Цепочки: %d'), avg, chains);
    }
    if (this.overBestLabel) this.overBestLabel.textContent = fmt(I18n.t('Рекорд: %d'), best);
  }

  setRewardButton(visible, disabled) {
    if (!this.overContinueButton) return;
    this.overContinueButton.style.display = visible ? '' : 'none';
    this.overContinueButton.disabled = !!disabled;
  }

  // Всплывающая подсказка (тост) — порт _show_toast.
  showToast(text, points, color = COLOR_GOOD, fontSize = 23, slot = 0) {
    const L = this.layout;
    const toast = el('div', { cls: 'toast' });
    toast.textContent = points > 0 ? `${text}  +${points}` : text;
    place(toast, L.field_x, L.field_y + 100 + slot * 40, L.board_w, 40);
    toast.style.fontSize = `${fontSize}px`;
    toast.style.color = color;
    this.root.append(toast);
    if (typeof toast.animate === 'function') {
      const anim = toast.animate(
        [
          { transform: 'translateY(0)', opacity: 1 },
          { transform: 'translateY(-42px)', opacity: 0 },
        ],
        { duration: 750, easing: 'ease-out', fill: 'forwards' },
      );
      anim.onfinish = () => toast.remove();
    } else {
      setTimeout(() => toast.remove(), 800);
    }
  }

  // Всплывающее «×N +очки» за размер исчезнувшей группы — порт _on_group_removed.
  showGroupPopup(groupSize, points, slot = 0) {
    const L = this.layout;
    const popup = el('div', { cls: 'group-popup' });
    popup.textContent = `×${groupSize}  +${points}`;
    place(popup, L.field_x, L.field_y + 370 - slot * 56, L.board_w, 56);
    this.root.append(popup);
    if (typeof popup.animate === 'function') {
      const anim = popup.animate(
        [
          { transform: 'scale(0.65) translateY(0)', opacity: 1 },
          { transform: 'scale(1) translateY(-46px)', opacity: 0 },
        ],
        { duration: 800, easing: 'ease-out', fill: 'forwards' },
      );
      anim.onfinish = () => popup.remove();
    } else {
      setTimeout(() => popup.remove(), 800);
    }
  }
}
