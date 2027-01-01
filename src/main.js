// Точка входа веб-версии Connected Blocks: связывает поле, отрисовку, DOM-интерфейс,
// звук, хранилище и мост платформы. Порт scripts/main.gd без Godot-рантайма.

import { GameConfig } from './config.js';
import { Field } from './field.js';
import { Renderer, PAD } from './render.js';
import { UI, computeLayout, bonusFormulaText, BASE_W, BASE_H } from './ui.js';
import { Sfx } from './sfx.js';
import { Storage, HISTORY_LIMIT } from './storage.js';
import { I18n, fmt } from './i18n.js';
import { Platform } from './platform.js';

const FIXED_DT = 1 / 60;
const LAYOUT_REFRESH_DELAY = 0.15;

function todayString() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export class App {
  constructor() {
    this.stage = document.getElementById('stage');
    this.canvas = document.getElementById('board');
    this.config = GameConfig.load();
    // Веб-версия всегда работает в режиме набора фигурок из config/pieces.
    this.config.mode = 'editor_pieces';

    this.field = new Field(this.config);
    this.sfx = new Sfx();
    this.storage = new Storage();
    this.renderer = new Renderer(this.canvas, this.field);

    this.soundEnabled = this.storage.soundEnabled;
    this.sfx.setMuted(!this.soundEnabled);
    this.bestScore = this.storage.best;
    this.recordHistory = this.storage.loadHistory();
    this._shownScore = 0;
    this._toastCount = 0;
    this._rewardContinuePending = false;
    this._controlsWasPaused = false;
    this._statsWasPaused = false;
    this._layoutRefreshToken = 0;
    this._scale = 1;
    this._physicsAcc = 0.0;
    this._lastFrame = 0;

    this.keys = { left: false, right: false, down: false };

    this._initLanguage();

    this.ui = new UI(this.stage, this.field, this.config, this._handlers());
    this._rebindFieldEvents();
    this._buildUiAndState();
    this.field.setup();
    this._refreshRecordLabel();
    this._applyStateToUi();
    this._bindInput();
    this._syncPlatformLanguage();

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => this._onViewportSizeChanged());
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) this._syncGameplayState();
      });
    }

    this._lastFrame = performance.now();
    const frame = (now) => {
      this._frame(now);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    if (typeof document !== 'undefined') {
      const firstFrame = () => {
        Platform.loadingReady();
        this._syncGameplayState();
      };
      requestAnimationFrame(() => requestAnimationFrame(firstFrame));
    }
  }

  _handlers() {
    return {
      onPause: () => this.field.togglePause(),
      onRestart: () => this._onRestartPressed(),
      onStats: () => this._onStatsButtonPressed(),
      onStatsClose: () => this._onStatsClosePressed(),
      onControls: () => this._onControlsButtonPressed(),
      onControlsClose: () => this._onControlsClosePressed(),
      onSound: () => this._onSoundButtonPressed(),
      onLanguage: () => this._onLanguageButtonPressed(),
      onNextOption: (i) => this._onNextOptionPressed(i),
      onRotate: () => this.field.rotateActive(1),
      onFlip: () => this.field.flipActive(),
      onRewardContinue: () => this._onRewardContinuePressed(),
      buildStatsText: () => this._buildStatsText(),
    };
  }

  _initLanguage() {
    const saved = this.storage.language;
    if (saved === 'en' || saved === 'ru') {
      I18n.setLanguage(saved);
      return;
    }
    const platformLang = Platform.getLanguage();
    if (platformLang) {
      I18n.setLanguage(platformLang);
      return;
    }
    I18n.setLanguage(I18n.detectFromLocale());
  }

  // Язык платформы (Яндекс Игры / Telegram) может стать известен уже после старта:
  // SDKK инициализируется асинхронно. Если пользователь не выбирал язык вручную,
  // дожидаемся готовности моста и переключаем интерфейс на язык платформы.
  _syncPlatformLanguage() {
    const saved = this.storage.language;
    if (saved === 'en' || saved === 'ru') return;
    if (typeof Platform.waitReady !== 'function') return;
    Platform.waitReady(1500).then(() => {
      const platformLang = Platform.getLanguage();
      if (!platformLang) return;
      const normalized = I18n.normalize(platformLang);
      if (normalized !== I18n.lang) {
        I18n.setLanguage(normalized);
        this._rebuildUiKeepState();
      }
    });
  }

  // ---- события поля ----
  _rebindFieldEvents() {
    const f = this.field;
    f.on('score_changed', (value) => this._onScoreChanged(value));
    f.on('max_group_changed', (value) => this.ui.setMaxGroup(value));
    f.on('speed_level_changed', (level, speed, removed) => this.ui.setLevel(level, speed, removed));
    f.on('game_over_changed', (isOver) => this._onGameOverChanged(isOver));
    f.on('paused_changed', (isPaused) => this._onPausedChanged(isPaused));
    f.on('next_pieces_changed', (a, b) => this.ui.setNextPreviews(a, b));
    f.on('next_selection_changed', (index) => this.ui.setNextSelection(index));
    f.on('feedback', (text, points) => this._showToast(text, points));
    f.on('sound_event', (name) => this.sfx.playEvent(name, this._isMobileLike && !this.sfx.muted));
    f.on('group_removed', (size, points) => this._onGroupRemoved(size, points));
    f.on('goals_changed', () => this.ui.updateGoals());
    f.on('goal_achieved', (idx, bonus) => this._onGoalAchieved(idx, bonus));
    this._isMobileLike = typeof navigator !== 'undefined' && /android|iphone|ipad|mobile/i.test(navigator.userAgent || '');
  }

  _onScoreChanged(value) {
    const pulse = value > this._shownScore;
    this.ui.setScore(value, pulse);
    this._shownScore = value;
    if (value > this.bestScore) {
      this.bestScore = value;
      this.storage.saveRecords(this.bestScore, this.recordHistory);
      this._refreshRecordLabel();
    }
  }

  _refreshRecordLabel() {
    this.ui.setRecord(this.bestScore);
  }

  _onGroupRemoved(size, points) {
    this.ui.showGroupPopup(size, points, this._toastCount % 2);
    this._toastCount++;
  }

  _onGoalAchieved(goalIndex, bonus) {
    const states = this.field.getGoalStates();
    let title = '';
    if (goalIndex >= 0 && goalIndex < states.length) title = I18n.goalTitle(states[goalIndex]);
    const text = fmt(I18n.t('ЦЕЛЬ ВЫПОЛНЕНА · %s'), title);
    this._showToast(text, bonus, '#fde68a', 19);
  }

  _showToast(text, points, color = '#86efac', fontSize = 23) {
    this.ui.showToast(text, points, color, fontSize, this._toastCount % 3);
    this._toastCount++;
  }

  _onGameOverChanged(isOver) {
    this.ui.setOverlay('gameOver', isOver);
    this.ui.setPauseButtonDisabled(isOver);
    if (isOver) this.ui.setOverlay('pause', false);
    if (isOver) {
      this._recordFinishedRun();
      const f = this.field;
      this.ui.setGameOverLabels(f.score, f.maxGroup, f.getAverageGroup(), f.chainsCount, this.bestScore);
      this._refreshRecordLabel();
      if (this.ui.overlayVisible('stats')) this.ui.refreshStatsText();
    }
    this._refreshRewardContinueButton();
    this._syncGameplayState();
  }

  _onPausedChanged(isPaused) {
    const f = this.field;
    const showPause =
      isPaused &&
      !f.isGameOver &&
      !this.ui.overlayVisible('controls') &&
      !this.ui.overlayVisible('stats');
    this.ui.setOverlay('pause', showPause);
    this.ui.setPauseButtonText(isPaused);
    this._syncGameplayState();
  }

  _recordFinishedRun() {
    const f = this.field;
    const entry = {
      score: Math.max(0, f.score),
      max_group: Math.max(0, f.maxGroup),
      average_group: Math.round(f.getAverageGroup() * 100) / 100,
      chains: Math.max(0, f.chainsCount),
      level: Math.max(1, f.speedLevel),
      date: todayString(),
    };
    if (entry.score > 0) {
      this.recordHistory.push(entry);
      this.recordHistory.sort((a, b) => b.score - a.score);
      if (this.recordHistory.length > HISTORY_LIMIT) this.recordHistory.length = HISTORY_LIMIT;
    }
    if (entry.score > this.bestScore) this.bestScore = entry.score;
    this.storage.saveRecords(this.bestScore, this.recordHistory);
  }

  _buildStatsText() {
    const lines = [];
    const f = this.field;
    const goalStates = f.getGoalStates();
    let goalsDone = 0;
    for (const g of goalStates) if (g.completed) goalsDone++;
    lines.push(I18n.t('ТЕКУЩАЯ ПАРТИЯ'));
    lines.push(fmt(I18n.t('Очки: %d'), f.score));
    lines.push(fmt(I18n.t('Макс. группа: %d'), f.maxGroup));
    lines.push(fmt(I18n.t('Средняя группа: %.1f'), f.getAverageGroup()));
    lines.push(fmt(I18n.t('Цепочки: %d'), f.chainsCount));
    lines.push(fmt(I18n.t('Удалено сетей: %d'), f.networksRemoved));
    lines.push(fmt(I18n.t('Уровень: %d · %.1f кл/с'), f.speedLevel, f.currentFallSpeed));
    lines.push(fmt(I18n.t('Цели: выполнено %d из %d'), goalsDone, goalStates.length));
    lines.push('');
    lines.push(I18n.t('ИСТОРИЯ РЕКОРДОВ'));
    if (this.recordHistory.length === 0) {
      lines.push(I18n.t('Пока нет завершённых партий.'));
    } else {
      const shown = Math.min(this.recordHistory.length, 5);
      for (let i = 0; i < shown; i++) {
        const e = this.recordHistory[i];
        lines.push(
          fmt(
            I18n.t('%d. %d очк. · макс. %d · ср. %.1f · цеп. %d'),
            i + 1,
            e.score,
            e.max_group,
            e.average_group,
            e.chains,
          ),
        );
      }
    }
    return lines.join('\n');
  }

  // ---- кнопки и оверлеи ----
  _onRestartPressed() {
    const wasGameOver = this.field.isGameOver;
    this.ui.setOverlay('controls', false);
    this.ui.setOverlay('stats', false);
    this._controlsWasPaused = false;
    this._statsWasPaused = false;
    if (wasGameOver) Platform.showFullscreenAd();
    this.field.restart();
    this._rewardContinuePending = false;
    this._refreshRewardContinueButton();
    this._syncGameplayState();
  }

  _onControlsButtonPressed() {
    if (this.ui.overlayVisible('stats')) this._onStatsClosePressed();
    this.ui.setOverlay('controls', true);
    this._controlsWasPaused = this.field.isPaused;
    if (!this.field.isPaused && !this.field.isGameOver) this.field.togglePause();
    this.ui.setOverlay('pause', false);
  }

  _onControlsClosePressed() {
    this.ui.setOverlay('controls', false);
    if (!this._controlsWasPaused && this.field.isPaused && !this.field.isGameOver) this.field.togglePause();
    this._updatePauseOverlayVisibility();
  }

  _onStatsButtonPressed() {
    if (this.ui.overlayVisible('controls')) this._onControlsClosePressed();
    this.ui.refreshStatsText();
    this.ui.setOverlay('stats', true);
    this._statsWasPaused = this.field.isPaused;
    if (!this.field.isPaused && !this.field.isGameOver) this.field.togglePause();
    this.ui.setOverlay('pause', false);
  }

  _onStatsClosePressed() {
    this.ui.setOverlay('stats', false);
    if (!this._statsWasPaused && this.field.isPaused && !this.field.isGameOver) this.field.togglePause();
    this._updatePauseOverlayVisibility();
  }

  _updatePauseOverlayVisibility() {
    const f = this.field;
    this.ui.setOverlay(
      'pause',
      f.isPaused && !f.isGameOver && !this.ui.overlayVisible('controls') && !this.ui.overlayVisible('stats'),
    );
  }

  _onSoundButtonPressed() {
    this.soundEnabled = !this.soundEnabled;
    this.sfx.setMuted(!this.soundEnabled);
    this.ui.setSoundButtonText(this.soundEnabled);
    this.storage.saveSound(this.soundEnabled);
    if (this.soundEnabled) this.sfx.unlock();
  }

  _onLanguageButtonPressed() {
    I18n.setLanguage(I18n.lang === 'en' ? 'ru' : 'en');
    this.storage.saveLanguage(I18n.lang);
    this._rebuildUiKeepState();
  }

  _onNextOptionPressed(index) {
    if (this.field.isGameOver) return;
    if (this.ui.overlayVisible('controls')) return;
    this.field.selectNextOption(index);
  }

  _refreshRewardContinueButton() {
    const available = Platform.rewardedAdAvailable();
    const canContinue = this.field.canRewardedContinue();
    this.ui.setRewardButton(available && canContinue, this._rewardContinuePending);
  }

  _onRewardContinuePressed() {
    if (this._rewardContinuePending || !this.field.canRewardedContinue()) return;
    this._rewardContinuePending = true;
    this._refreshRewardContinueButton();
    Platform.showRewardedAd((success) => this._onRewardContinueResult(!!success));
  }

  _onRewardContinueResult(success) {
    this._rewardContinuePending = false;
    if (success && this.field.canRewardedContinue()) this.field.continueAfterGameOver();
    this._refreshRewardContinueButton();
    this._syncGameplayState();
  }

  _syncGameplayState() {
    const f = this.field;
    const active =
      !f.isPaused &&
      !f.isGameOver &&
      !this.ui.overlayVisible('controls') &&
      !this.ui.overlayVisible('stats');
    Platform.setGameplayActive(active);
  }

  // ---- ввод с клавиатуры ----
  _bindInput() {
    const unlock = () => this.sfx.unlock();
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });

    window.addEventListener('keydown', (e) => {
      if (e.repeat) {
        if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space'].includes(e.code)) e.preventDefault();
        return;
      }
      const code = e.code;
      const field = this.field;

      // Удержание направления — флаг поля, повтор обрабатывает сам шаг physicsTick.
      if (code === 'ArrowLeft' || code === 'KeyA') {
        this.keys.left = true;
        field.inputLeft = true;
        e.preventDefault();
        return;
      }
      if (code === 'ArrowRight' || code === 'KeyD') {
        this.keys.right = true;
        field.inputRight = true;
        e.preventDefault();
        return;
      }
      if (code === 'ArrowDown' || code === 'KeyS') {
        this.keys.down = true;
        field.inputDown = true;
        e.preventDefault();
        return;
      }
      if (code === 'ArrowUp' || code === 'KeyW') {
        field.rotateActive(1);
        e.preventDefault();
        return;
      }
      if (code === 'KeyF' || code === 'KeyQ' || code === 'End' || code === 'Escape') {
        field.flipActive();
        e.preventDefault();
        return;
      }
      if (code === 'KeyP' || code === 'Space') {
        if (!field.isGameOver) field.togglePause();
        e.preventDefault();
        return;
      }
      if (code === 'KeyR') {
        if (field.isGameOver) this._onRestartPressed();
        return;
      }
      if (code === 'KeyM') {
        this._onSoundButtonPressed();
        return;
      }
      if (code === 'KeyH' || code === 'F1') {
        if (this.ui.overlayVisible('controls')) this._onControlsClosePressed();
        else this._onControlsButtonPressed();
        e.preventDefault();
        return;
      }
      if (code === 'Digit1' || code === 'Numpad1') {
        this._onNextOptionPressed(0);
        return;
      }
      if (code === 'Digit2' || code === 'Numpad2') {
        this._onNextOptionPressed(1);
        return;
      }
    });

    const release = (e) => {
      const code = e.code;
      const field = this.field;
      if (code === 'ArrowLeft' || code === 'KeyA') {
        this.keys.left = false;
        field.inputLeft = false;
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        this.keys.right = false;
        field.inputRight = false;
      } else if (code === 'ArrowDown' || code === 'KeyS') {
        this.keys.down = false;
        field.inputDown = false;
      }
    };
    window.addEventListener('keyup', release);
    window.addEventListener('blur', () => {
      this.keys.left = this.keys.right = this.keys.down = false;
      this.field.inputLeft = this.field.inputRight = this.field.inputDown = false;
    });
  }

  // ---- размер, масштаб, макеты ----
  _computeScale() {
    const w = window.innerWidth || BASE_W;
    const h = window.innerHeight || BASE_H;
    return Math.min(w / BASE_W, h / BASE_H);
  }

  _applyViewport() {
    const w = window.innerWidth || BASE_W;
    const h = window.innerHeight || BASE_H;
    const scale = this._computeScale();
    const logicalW = w / scale;
    const logicalH = h / scale;
    this._scale = scale;
    this.ui.stageScale = scale;
    this.stage.style.width = `${logicalW}px`;
    this.stage.style.height = `${logicalH}px`;
    this.stage.style.transform = `scale(${scale})`;
    this._logicalW = logicalW;
    this._logicalH = logicalH;
    return { logicalW, logicalH };
  }

  _placeBoard() {
    const L = computeLayout(this._logicalW, this._logicalH, this.config);
    const dpr = window.devicePixelRatio || 1;
    const q = Math.min(3, dpr * this._scale);
    this.canvas.style.left = `${L.field_x - PAD}px`;
    this.canvas.style.top = `${L.field_y - PAD}px`;
    this.canvas.style.width = `${L.board_w + PAD * 2}px`;
    this.canvas.style.height = `${L.board_h + PAD * 2}px`;
    this.renderer.resize(L.board_w, L.board_h, q);
    this._layout = L;
  }

  _buildUiAndState() {
    const { logicalW, logicalH } = this._applyViewport();
    this.ui.build(logicalW, logicalH);
    this._placeBoard();
    this._applyStateToUi();
  }

  // Перестройка UI с сохранением состояния партии (смена языка и размера окна).
  _rebuildUiKeepState() {
    const controlsWasVisible = this.ui.overlayVisible('controls');
    const statsWasVisible = this.ui.overlayVisible('stats');
    this._buildUiAndState();
    this.ui.setOverlay('controls', controlsWasVisible);
    if (statsWasVisible) {
      this.ui.refreshStatsText();
      this.ui.setOverlay('stats', true);
    }
    const f = this.field;
    this._shownScore = f.score;
    this.ui.setScore(f.score, false);
    this._refreshRecordLabel();
    this.ui.setMaxGroup(f.maxGroup);
    this.ui.setLevel(f.speedLevel, f.currentFallSpeed, f.networksRemoved);
    this.ui.updateGoals();
    this.ui.setSoundButtonText(this.soundEnabled);
    this.ui.setPauseButtonText(f.isPaused);
    this.ui.setPauseButtonDisabled(f.isGameOver);
    this.ui.setNextPreviews(
      f.nextDefinitions[0] || null,
      f.nextDefinitions[1] || null,
    );
    this.ui.setNextSelection(f.selectedNextIndex);
    if (f.isGameOver) {
      this.ui.setOverlay('gameOver', true);
      this.ui.setGameOverLabels(f.score, f.maxGroup, f.getAverageGroup(), f.chainsCount, this.bestScore);
      this._refreshRewardContinueButton();
    }
    if (f.isPaused && !f.isGameOver && !controlsWasVisible && !statsWasVisible) this.ui.setOverlay('pause', true);
    this.ui.setNextSelection(f.selectedNextIndex);
  }

  _applyStateToUi() {
    const f = this.field;
    if (!this.ui?.scoreLabel) return;
    this.ui.setScore(f.score, false);
    this._refreshRecordLabel();
    this.ui.setMaxGroup(f.maxGroup);
    this.ui.setLevel(f.speedLevel, f.currentFallSpeed, f.networksRemoved);
    this.ui.updateGoals();
    this.ui.setSoundButtonText(this.soundEnabled);
    this.ui.setPauseButtonText(f.isPaused);
    this.ui.setPauseButtonDisabled(f.isGameOver);
    this.ui.setNextPreviews(f.nextDefinitions[0] || null, f.nextDefinitions[1] || null);
    this.ui.setNextSelection(f.selectedNextIndex);
  }

  _onViewportSizeChanged() {
    this._applyViewport();
    this._placeBoard();
    this._layoutRefreshToken++;
    const token = this._layoutRefreshToken;
    clearTimeout(this._layoutTimer);
    this._layoutTimer = setTimeout(() => this._refreshLayoutForToken(token), LAYOUT_REFRESH_DELAY * 1000);
  }

  _refreshLayoutForToken(token) {
    if (token !== this._layoutRefreshToken) return;
    const newLayout = computeLayout(this._logicalW, this._logicalH, this.config);
    // Сравниваем с последним ПОСТРОЕННЫМ интерфейсом (ui.layout), а не с только что
    // пересчитанной раскладкой канваса: _placeBoard() уже обновил this._layout.
    const old = this.ui.layout;
    const changed =
      !old ||
      newLayout.mode !== old.mode ||
      Math.abs(newLayout.w - old.w) > 0.5 ||
      Math.abs(newLayout.h - old.h) > 0.5;
    if (!changed) {
      this._placeBoard();
      this.ui.stageScale = this._scale;
      this._applyStateToUi();
      return;
    }
    this._rebuildUiKeepState();
  }

  _frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - this._lastFrame) / 1000));
    this._lastFrame = now;
    this.field.visualTick(dt);
    this._physicsAcc += dt;
    let steps = 0;
    while (this._physicsAcc >= FIXED_DT && steps < 5) {
      this.field.physicsTick(FIXED_DT);
      this._physicsAcc -= FIXED_DT;
      steps++;
    }
    if (steps === 5) this._physicsAcc = 0;
    this.renderer.draw();
  }
}

export function boot() {
  return new App();
}

if (typeof document !== 'undefined') {
  const start = () => {
    if (window.__connectedBlocksStarted) return;
    window.__connectedBlocksStarted = true;
    try {
      window.__app = boot();
    } catch (err) {
      console.error('Connected Blocks failed to start', err);
      const status = document.getElementById('status-notice');
      if (status) status.textContent = String(err && err.message ? err.message : err);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}
