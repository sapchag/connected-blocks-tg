// Порт scripts/game_config.gd — настройки игры из config/game.json и фигурок из config/pieces.
import { PieceDefinition } from './pieces.js';
import { GAME_CONFIG, PIECES } from './data.js';

export class GameConfig {
  constructor() {
    this.cols = 10;
    this.rows = 20;
    this.cell_size = 46;
    this.fall_speed = 1;
    this.horizontal_repeat_delay = 0.18;
    this.horizontal_repeat_interval = 0.07;
    this.lock_delay = 0.6;
    this.rotation_step_deg = 90;
    this.contact_tolerance = 0.15;
    this.soft_drop_multiplier = 8;
    this.require_normal = false;
    this.match_policy = 'all';
    this.on_match = 'remove_pair';
    this.match_score = 100;
    this.group_bonus_per_extra = 0.25;
    this.group_multiplier_max = 3;
    this.chain_bonus_per_step = 0.5;
    this.chain_multiplier_max = 3;
    this.speed_per_level = 0.12;
    this.max_speed = 3;
    this.networks_per_level = 2;
    this.adaptive_bag_chance = 0.25;
    this.adaptive_chance_per_level = 0.05;
    this.adaptive_chance_max = 0.6;
    this.adaptive_useful_weight = 1.6;
    this.max_same_color_streak = 2;
    this.spawn_color_window = 10;
    this.max_red_in_window = 3;
    this.spawn_x = 5;
    this.spawn_y = 2;
    this.mode = 'classic';
    this.random_connector_min = 2;
    this.random_connector_max = 3;
    this.wall_left_type = 'plug';
    this.wall_right_type = 'socket';
    this.goals = [];
    this.definitions = [];
  }

  // Загрузка встроенных данных (data.js собирается из config/ на этапе build-data).
  static load() {
    const cfg = new GameConfig();
    cfg.applyDict(GAME_CONFIG);
    cfg.loadDefinitions();
    return cfg;
  }

  // Для тестов: конфигурация из произвольного словаря и массива фигурок.
  static fromParts(data, pieces) {
    const cfg = new GameConfig();
    cfg.applyDict(data);
    cfg.applyDefinitions(pieces || []);
    return cfg;
  }

  applyDefinitions(rawPieces) {
    this.definitions = [];
    for (const raw of rawPieces || []) {
      const def = PieceDefinition.fromDict(raw);
      if (def.id !== '' && def.cells.length > 0) this.definitions.push(def);
    }
  }

  loadDefinitions() {
    this.applyDefinitions(PIECES);
  }

  applyDict(data) {
    const d = data || {};

    const field = d.field || {};
    this.cols = Math.trunc(field.cols ?? this.cols);
    this.rows = Math.trunc(field.rows ?? this.rows);
    this.cell_size = Number(field.cell_size ?? this.cell_size);

    const movement = d.movement || {};
    this.fall_speed = Number(movement.fall_speed ?? this.fall_speed);
    this.horizontal_repeat_delay = Math.max(0, Number(movement.horizontal_repeat_delay ?? this.horizontal_repeat_delay));
    this.horizontal_repeat_interval = Math.max(0.01, Number(movement.horizontal_repeat_interval ?? this.horizontal_repeat_interval));
    this.lock_delay = Math.max(0, Number(movement.lock_delay ?? this.lock_delay));
    this.rotation_step_deg = Number(movement.rotation_step_deg ?? this.rotation_step_deg);
    this.contact_tolerance = Number(movement.contact_tolerance ?? this.contact_tolerance);
    this.soft_drop_multiplier = Number(movement.soft_drop_multiplier ?? this.soft_drop_multiplier);
    this.require_normal = Boolean(movement.require_normal ?? this.require_normal);
    this.spawn_x = Number(movement.spawn_x ?? this.cols * 0.5);
    this.spawn_y = Number(movement.spawn_y ?? this.spawn_y);
    if (this.rotation_step_deg !== 90) this.rotation_step_deg = 90;

    const match = d.match || {};
    this.match_policy = String(match.policy ?? this.match_policy).toLowerCase();
    if (this.match_policy !== 'all' && this.match_policy !== 'single') this.match_policy = 'all';
    this.on_match = String(match.on_match ?? this.on_match);
    if (this.on_match !== 'remove_pair') this.on_match = 'remove_pair';
    this.match_score = Math.max(0, Math.trunc(Number(match.score ?? this.match_score)));

    const scoring = d.scoring || {};
    this.group_bonus_per_extra = clampNum(scoring.group_bonus_per_extra ?? this.group_bonus_per_extra, 0, 2);
    this.group_multiplier_max = clampNum(scoring.group_multiplier_max ?? this.group_multiplier_max, 1, 10);
    this.chain_bonus_per_step = clampNum(scoring.chain_bonus_per_step ?? this.chain_bonus_per_step, 0, 2);
    this.chain_multiplier_max = clampNum(scoring.chain_multiplier_max ?? this.chain_multiplier_max, 1, 10);

    const speedCurve = d.speed_curve || {};
    this.speed_per_level = clampNum(speedCurve.speed_per_level ?? this.speed_per_level, 0, 1);
    this.max_speed = Math.max(this.fall_speed, clampNum(speedCurve.max_speed ?? this.max_speed, 0.5, 10));
    this.networks_per_level = clampInt(speedCurve.networks_per_level ?? this.networks_per_level, 1, 50);

    const adaptive = d.adaptive_bag || {};
    this.adaptive_bag_chance = clampNum(adaptive.adaptive_chance ?? this.adaptive_bag_chance, 0, 1);
    this.adaptive_chance_per_level = clampNum(adaptive.chance_per_level ?? this.adaptive_chance_per_level, 0, 0.5);
    this.adaptive_chance_max = Math.max(
      this.adaptive_bag_chance,
      clampNum(adaptive.max_chance ?? this.adaptive_chance_max, 0, 1),
    );
    this.adaptive_useful_weight = clampNum(adaptive.useful_weight ?? this.adaptive_useful_weight, 1, 2);
    this.max_same_color_streak = clampInt(adaptive.max_same_color_streak ?? this.max_same_color_streak, 1, 5);
    this.spawn_color_window = clampInt(adaptive.color_window ?? this.spawn_color_window, 1, 50);
    this.max_red_in_window = clampInt(adaptive.max_red_in_window ?? this.max_red_in_window, 1, this.spawn_color_window);

    this.mode = String(d.mode ?? this.mode).toLowerCase();
    if (!['classic', 'random_connectors', 'wall_to_wall', 'editor_pieces'].includes(this.mode)) {
      this.mode = 'classic';
    }

    const randomCfg = d.random_connectors || {};
    this.random_connector_min = Math.trunc(Number(randomCfg.min ?? this.random_connector_min));
    this.random_connector_max = Math.trunc(Number(randomCfg.max ?? this.random_connector_max));
    if (this.random_connector_min < 2) this.random_connector_min = 2;
    if (this.random_connector_max < this.random_connector_min) this.random_connector_max = this.random_connector_min;

    const wallCfg = d.wall_to_wall || {};
    this.wall_left_type = String(wallCfg.left_type ?? this.wall_left_type).toLowerCase();
    this.wall_right_type = String(wallCfg.right_type ?? this.wall_right_type).toLowerCase();
    if (this.wall_left_type !== 'plug' && this.wall_left_type !== 'socket') this.wall_left_type = 'plug';
    if (this.wall_right_type !== 'plug' && this.wall_right_type !== 'socket') this.wall_right_type = 'socket';

    this.goals = [];
    const validGoalTypes = ['max_removed_group', 'networks_removed', 'chains_count', 'max_group', 'score'];
    for (const rawGoal of d.goals || []) {
      if (!rawGoal || typeof rawGoal !== 'object') continue;
      const goalType = String(rawGoal.type ?? '');
      if (!validGoalTypes.includes(goalType)) continue;
      const goalId = String(rawGoal.id ?? goalType);
      let goalTitle = String(rawGoal.title ?? '').trim();
      if (goalTitle === '') goalTitle = goalId;
      let goalTitleEn = String(rawGoal.title_en ?? '').trim();
      if (goalTitleEn === '') goalTitleEn = goalTitle;
      this.goals.push({
        id: goalId,
        type: goalType,
        target: Math.max(1, Math.trunc(Number(rawGoal.target ?? 1))),
        title: goalTitle,
        title_en: goalTitleEn,
        bonus: Math.max(0, Math.trunc(Number(rawGoal.bonus ?? 0))),
      });
    }
  }
}

function clampNum(v, lo, hi) {
  return Math.max(lo, Math.min(hi, Number(v)));
}
function clampInt(v, lo, hi) {
  return Math.max(lo, Math.min(hi, Math.trunc(Number(v))));
}
