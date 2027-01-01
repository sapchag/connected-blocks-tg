// Сохранение рекордов, истории и настроек — порт работы с user://connection_tetris.cfg
// на localStorage. Ключи повторяют структуру ConfigFile: records.best, records.history,
// settings.sound_enabled, settings.language.

export const HISTORY_LIMIT = 8;
const STORAGE_KEY = 'connection_tetris';

// В кросс-доменном iframe с песочницей доступ к localStorage выбрасывает SecurityError
// уже при чтении свойства — поэтому простое `typeof localStorage` не спасает.
function resolveBackend(backend) {
  if (backend) return backend;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export class Storage {
  constructor(backend) {
    this.backend = resolveBackend(backend);
    this.data = this._read();
  }

  _read() {
    const empty = { records: { best: 0, history: [] }, settings: { sound_enabled: true, language: '' } };
    if (!this.backend) return empty;
    try {
      const raw = this.backend.getItem(STORAGE_KEY);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      return {
        records: {
          best: Math.max(0, Math.trunc(Number(parsed?.records?.best ?? 0)) || 0),
          history: Array.isArray(parsed?.records?.history) ? parsed.records.history : [],
        },
        settings: {
          sound_enabled: parsed?.settings?.sound_enabled !== false,
          language: typeof parsed?.settings?.language === 'string' ? parsed.settings.language : '',
        },
      };
    } catch {
      return empty;
    }
  }

  save() {
    if (!this.backend) return;
    try {
      this.backend.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      /* хранилище недоступно (приватный режим) */
    }
  }

  normalizeHistoryEntry(entry) {
    return {
      score: Math.max(0, Math.trunc(Number(entry?.score ?? 0)) || 0),
      max_group: Math.max(0, Math.trunc(Number(entry?.max_group ?? 0)) || 0),
      average_group: Math.max(0, Number(entry?.average_group ?? 0) || 0),
      chains: Math.max(0, Math.trunc(Number(entry?.chains ?? 0)) || 0),
      level: Math.max(1, Math.trunc(Number(entry?.level ?? 1)) || 1),
      date: String(entry?.date ?? ''),
    };
  }

  loadHistory() {
    const out = [];
    for (const raw of this.data.records.history) {
      if (raw && typeof raw === 'object') out.push(this.normalizeHistoryEntry(raw));
    }
    out.sort((a, b) => b.score - a.score);
    if (out.length > HISTORY_LIMIT) out.length = HISTORY_LIMIT;
    return out;
  }

  get best() {
    return Math.max(0, Math.trunc(Number(this.data.records.best ?? 0)) || 0);
  }
  set best(value) {
    this.data.records.best = Math.max(0, Math.trunc(Number(value) || 0));
  }

  get soundEnabled() {
    return this.data.settings.sound_enabled !== false;
  }
  set soundEnabled(value) {
    this.data.settings.sound_enabled = !!value;
  }

  get language() {
    return String(this.data.settings.language || '');
  }
  set language(value) {
    this.data.settings.language = value === 'en' || value === 'ru' ? value : '';
  }

  saveRecords(best, history) {
    this.best = best;
    const sorted = history.slice().sort((a, b) => b.score - a.score);
    this.data.records.history = sorted.slice(0, HISTORY_LIMIT);
    this.save();
  }

  saveSound(enabled) {
    this.soundEnabled = enabled;
    this.save();
  }

  saveLanguage(lang) {
    this.language = lang;
    this.save();
  }
}
