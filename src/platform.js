// Мост к платформе (Яндекс Игры / Telegram Mini Apps / обычная страница).
// Заменяет scripts/platform_sdk.gd: в JS-сборке JavaScriptBridge не нужен —
// window.PlatformBridge вызывается напрямую. Если страница его не определила
// (локальный запуск, свой хостинг), работает встроенная заглушка.

let gameplayActive = false;

function ensureBridge() {
  if (typeof window === 'undefined') return null;
  if (window.PlatformBridge) return window.PlatformBridge;

  // Минимальный встроенный мост: Telegram WebApp, если он есть на странице.
  const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  const state = { ready: false, lang: '' };
  const bridge = {
    isReady() {
      return state.ready;
    },
    getLang() {
      return state.lang || '';
    },
    loadingReady() {},
    gameplayStart() {},
    gameplayStop() {},
    showFullscreenAd() {},
    hasRewardedAd() {
      return false;
    },
    showRewardedAd(cb) {
      if (typeof cb === 'function') cb(false);
    },
  };
  if (tg) {
    try {
      state.lang = tg.initDataUnsafe?.user?.language_code || '';
      tg.ready?.();
      tg.expand?.();
      tg.disableVerticalScrolling?.();
      state.ready = true;
    } catch {
      state.ready = true;
    }
  } else {
    state.ready = true;
  }
  window.PlatformBridge = bridge;
  return bridge;
}

export const Platform = {
  isWeb: true,

  get bridge() {
    return ensureBridge();
  },

  waitReady(timeoutMs = 1500) {
    return new Promise((resolve) => {
      const started = performance.now();
      const poll = () => {
        const b = this.bridge;
        let ready = true;
        try {
          ready = !!(b && b.isReady && b.isReady());
        } catch {
          ready = false;
        }
        if (ready || performance.now() - started >= timeoutMs) resolve();
        else setTimeout(poll, 50);
      };
      poll();
    });
  },

  getLanguage() {
    try {
      const b = this.bridge;
      if (b && typeof b.getLang === 'function') {
        const v = b.getLang();
        if (v) return String(v);
      }
    } catch {
      /* платформа недоступна */
    }
    return '';
  },

  loadingReady() {
    try {
      const b = this.bridge;
      if (b && typeof b.loadingReady === 'function') b.loadingReady();
    } catch {
      /* платформа недоступна */
    }
  },

  setGameplayActive(active) {
    if (gameplayActive === active) return;
    gameplayActive = active;
    try {
      const b = this.bridge;
      if (active) b?.gameplayStart?.();
      else b?.gameplayStop?.();
    } catch {
      /* платформа недоступна */
    }
  },

  showFullscreenAd() {
    try {
      const b = this.bridge;
      if (b && typeof b.showFullscreenAd === 'function') b.showFullscreenAd();
    } catch {
      /* платформа недоступна */
    }
  },

  rewardedAdAvailable() {
    try {
      const b = this.bridge;
      return !!(b && typeof b.hasRewardedAd === 'function' && b.hasRewardedAd());
    } catch {
      return false;
    }
  },

  showRewardedAd(onResult) {
    if (!this.rewardedAdAvailable()) {
      if (typeof onResult === 'function') onResult(false);
      return;
    }
    let called = false;
    const once = (ok) => {
      if (called) return;
      called = true;
      if (typeof onResult === 'function') onResult(!!ok);
    };
    try {
      this.bridge.showRewardedAd((ok) => once(ok));
    } catch {
      once(false);
    }
  },
};
