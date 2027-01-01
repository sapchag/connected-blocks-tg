// Локализация интерфейса — порт scripts/i18n.gd.
// Базовый язык — английский; русский строки являются исходными ключами.

export const SUPPORTED = ['en', 'ru'];

const EN = {
  'Звук: вкл': 'Sound: on',
  'Звук: выкл': 'Sound: off',
  'ТЕКУЩАЯ ПАРТИЯ': 'CURRENT RUN',
  'Очки: %d': 'Score: %d',
  'Очки: 0': 'Score: 0',
  'Макс. группа: %d': 'Max group: %d',
  'Макс. группа: 0': 'Max group: 0',
  'Средняя группа: %.1f': 'Avg group: %.1f',
  'Средняя группа: %.1f · Цепочки: %d': 'Avg group: %.1f · Chains: %d',
  'Средняя группа: 0.0 · Цепочки: 0': 'Avg group: 0.0 · Chains: 0',
  'Цепочки: %d': 'Chains: %d',
  'Удалено сетей: %d': 'Networks cleared: %d',
  'Уровень: %d · %.1f кл/с': 'Level: %d · %.1f cells/s',
  'Цели: выполнено %d из %d': 'Goals: %d of %d done',
  'ИСТОРИЯ РЕКОРДОВ': 'BEST SCORES',
  'Пока нет завершённых партий.': 'No finished runs yet.',
  '%d. %d очк. · макс. %d · ср. %.1f · цеп. %d': '%d. %d pts · max %d · avg %.1f · chains %d',
  '✓ %s\nГотово': '✓ %s\nDone',
  '• %s\n%d / %d': '• %s\n%d / %d',
  'Рекорд: %d': 'Best: %d',
  'Рекорд: 0': 'Best: 0',
  'УРОВЕНЬ 1 · 1.0 кл/с · сети 0/2': 'LEVEL 1 · 1.0 cells/s · networks 0/2',
  'УРОВЕНЬ %d · %s кл/с · сети %d/%d': 'LEVEL %d · %s cells/s · networks %d/%d',
  'ОЧКИ': 'SCORE',
  'ДАЛЕЕ · ВЫБЕРИ': 'NEXT · CHOOSE',
  'ЦЕЛИ ПАРТИИ': 'RUN GOALS',
  'Пауза': 'Pause',
  'Продолжить': 'Resume',
  'Начать заново': 'Restart',
  'Статистика': 'Stats',
  'Управление': 'Controls',
  'Выход': 'Quit',
  'БОНУСЫ': 'BONUSES',
  'Очки = %d × N × группа × цепочка\nГруппа: +%d%%/фиг., макс ×%s\nЦепочка: +%d%%/шаг, макс ×%s':
    'Score = %d × N × group × chain\nGroup: +%d%%/piece, max ×%s\nChain: +%d%%/step, max ×%s',
  'Игра остановлена': 'Game paused',
  'Игра окончена': 'Game over',
  'Играть заново': 'Play again',
  'Продолжить за рекламу': 'Watch ad to continue',
  'Клавиша R — быстрый рестарт': 'Press R to restart quickly',
  'Управление и правила': 'Controls & Rules',
  'Понятно': 'Got it',
  'СЕТЬ ИСЧЕЗЛА · %d': 'NETWORK CLEARED · %d',
  'ЦЕПОЧКА СОБРАНА · %d': 'CHAIN REACTION · %d',
  'ЦЕЛЬ ВЫПОЛНЕНА · %s': 'GOAL COMPLETE · %s',
  'Собери сеть из 5 фигур': 'Build a network of 5 pieces',
  'Убери 5 сетей': 'Clear 5 networks',
  'Запусти цепную реакцию': 'Trigger a chain reaction',
};

const HELP_PREFIX_RU =
  'ПРАВИЛА\nСоедини все разъёмы — сеть исчезнет. Без разъёмов не выпадают.\n' +
  'Оранжевый кружок — штырь, бирюзовое кольцо — гнездо.\n' +
  'Зелёное кольцо — разъём соединён. Группа без опоры падает целиком.\n\n' +
  'На телефоне — пять кнопок внизу экрана:\n' +
  'стрелки влево и вправо — двигать\n' +
  'круговая стрелка — поворот\n' +
  'две встречные стрелки — отразить\n' +
  'стрелка вниз — ускорить\n' +
  'Тап по одной из двух фигурок «Далее» — выбрать следующую.\n\n' +
  'На компьютере:\n' +
  'A / D или стрелки влево-вправо — двигать\n' +
  'W или стрелка вверх — поворот\n' +
  'F / Q / Esc — отразить\n' +
  'S или стрелка вниз — ускорить\n' +
  'P / Пробел — пауза\n' +
  'R — заново после конца игры\n' +
  'M — звук вкл/выкл\n' +
  '1 / 2 — выбрать следующую фигурку\n\n';
const HELP_SUFFIX_RU =
  '\n\nСкорость растёт за удалённые сети; уровень и скорость показаны вверху слева. ' +
  'На высоких уровнях адаптивный мешок чаще даёт фигурки с нужным разъёмом.';

const HELP_PREFIX_EN =
  'RULES\nConnect every connector on a piece — its network disappears. Pieces without connectors never drop.\n' +
  'Amber dot — plug, teal ring — socket.\n' +
  'A green ring means the connector is linked. An unsupported group falls as a whole.\n\n' +
  'On mobile — five buttons at the bottom of the screen:\n' +
  'left and right arrows — move\n' +
  'circular arrow — rotate\n' +
  'two opposite arrows — flip\n' +
  'down arrow — soft drop\n' +
  'Tap one of the two NEXT pieces to choose the next one.\n\n' +
  'On desktop:\n' +
  'A / D or left-right arrows — move\n' +
  'W or up arrow — rotate\n' +
  'F / Q / Esc — flip\n' +
  'S or down arrow — soft drop\n' +
  'P / Space — pause\n' +
  'R — restart after game over\n' +
  'M — sound on/off\n' +
  '1 / 2 — choose the next piece\n\n';
const HELP_SUFFIX_EN =
  '\n\nSpeed grows with every cleared network; your level and speed are shown at top left. ' +
  'At higher levels the adaptive bag more often offers pieces with the connector you need.';

export const I18n = {
  lang: '',

  normalize(code) {
    const c = String(code || '').trim().toLowerCase();
    return c.startsWith('ru') ? 'ru' : 'en';
  },

  setLanguage(code) {
    this.lang = this.normalize(code);
  },

  detectFromLocale(locale = '') {
    const l = locale || (typeof navigator !== 'undefined' ? navigator.language : 'en');
    return String(l).toLowerCase().startsWith('ru') ? 'ru' : 'en';
  },

  t(sourceRu) {
    if (this.lang === 'ru') return sourceRu;
    const v = EN[sourceRu];
    return v === undefined ? sourceRu : v;
  },

  goalTitle(state) {
    const titleRu = String(state.title ?? '');
    if (this.lang === 'ru') return titleRu;
    const titleEn = String(state.title_en ?? '');
    if (titleEn !== '') return titleEn;
    return EN[titleRu] ?? titleRu;
  },

  controlsHelp(bonusText) {
    if (this.lang === 'ru') return HELP_PREFIX_RU + bonusText + HELP_SUFFIX_RU;
    return HELP_PREFIX_EN + bonusText + HELP_SUFFIX_EN;
  },
};

// Форматирование в стиле GDScript "%d ... %s ... %.1f ... %%" (аргументы — массив).
export function fmt(template, ...args) {
  let i = 0;
  return String(template).replace(/%(-?\d+)?(?:\.(\d+))?([dsf%])/g, (m, width, prec, kind) => {
    if (kind === '%') return '%';
    const v = args[i++];
    if (kind === 'd') return String(Math.trunc(Number(v)));
    if (kind === 'f') return Number(v).toFixed(prec === undefined ? 6 : Number(prec));
    return String(v);
  });
}
