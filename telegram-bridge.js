// Мост к Telegram Mini Apps: window.PlatformBridge поверх Telegram.WebApp и AdsGram.
// Подключается в оболочке shells/telegram.html после telegram-web-app.js и PlatformAdsConfig.
// Контракт тот же, что у scripts/platform_sdk.gd и shells/telegram_shell.html (Godot):
// isReady, getLang, loadingReady, gameplayStart, gameplayStop, showFullscreenAd,
// hasRewardedAd, showRewardedAd.
// Без Telegram.WebApp (обычный браузер) мост работает как заглушка: язык из браузера, рекламы нет.
(function (root) {
	'use strict';
	if (!root || root.PlatformBridge) return;

	var config = root.PlatformAdsConfig || {};
	var rewardedBlockId = String(config.rewardedBlockId || '');
	var interstitialBlockId = String(config.interstitialBlockId || '');
	var debugAds = !!config.debug;

	var state = { ready: false, lang: '', readySent: false };
	var adsgramLoading = false;

	function telegram() {
		try {
			if (root.Telegram && root.Telegram.WebApp) return root.Telegram.WebApp;
		} catch (e) {}
		return null;
	}

	function detectLang() {
		var code = '';
		try {
			var tg = telegram();
			if (tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code) {
				code = String(tg.initDataUnsafe.user.language_code);
			}
		} catch (e) {}
		if (!code) {
			try {
				code = String((root.navigator && root.navigator.language) || '');
			} catch (e) {
				code = '';
			}
		}
		code = code.toLowerCase().split('-')[0].split('_')[0];
		return code === 'ru' ? 'ru' : code ? 'en' : '';
	}

	function adsgram() {
		try {
			if (root.Adsgram && typeof root.Adsgram.init === 'function') return root.Adsgram;
		} catch (e) {}
		return null;
	}

	// AdsGram подключается асинхронно, только когда задан хотя бы один блок.
	function ensureAdsgram() {
		if (adsgram() || adsgramLoading) return;
		if (!rewardedBlockId && !interstitialBlockId) return;
		if (!root.document || !root.document.createElement || !root.document.head) return;
		adsgramLoading = true;
		try {
			var s = root.document.createElement('script');
			s.src = 'https://sad.adsgram.ai/js/sad.min.js';
			s.async = true;
			root.document.head.appendChild(s);
		} catch (e) {
			adsgramLoading = false;
		}
	}

	function init() {
		var tg = telegram();
		if (tg) {
			try {
				tg.expand();
			} catch (e) {}
			try {
				if (tg.disableVerticalSwipes) tg.disableVerticalSwipes();
			} catch (e) {}
			try {
				if (tg.setHeaderColor) tg.setHeaderColor('#000000');
			} catch (e) {}
			try {
				if (tg.setBackgroundColor) tg.setBackgroundColor('#000000');
			} catch (e) {}
		}
		state.lang = detectLang();
		state.ready = true;
		ensureAdsgram();
	}
	init();

	root.PlatformBridge = {
		isReady: function () {
			return state.ready;
		},
		getLang: function () {
			return state.lang || '';
		},
		loadingReady: function () {
			if (state.readySent) return;
			state.readySent = true;
			var tg = telegram();
			if (tg && typeof tg.ready === 'function') {
				try {
					tg.ready();
				} catch (e) {}
			}
		},
		gameplayStart: function () {},
		gameplayStop: function () {},
		hasRewardedAd: function () {
			return !!(rewardedBlockId && adsgram());
		},
		// Interstitial на естественном перерыве (старт новой партии после Game Over).
		showFullscreenAd: function () {
			if (!interstitialBlockId) return;
			var ads = adsgram();
			if (!ads) return;
			try {
				var result = ads.init({ blockId: interstitialBlockId, debug: debugAds }).show();
				if (result && typeof result.catch === 'function') result.catch(function () {});
			} catch (e) {}
		},
		// Reward: done(true) — ролик досмотрен до конца, можно выдать награду; done(false) — отказ/ошибка/реклама недоступна.
		showRewardedAd: function (done) {
			var cb = typeof done === 'function' ? done : function () {};
			if (!rewardedBlockId) {
				cb(false);
				return;
			}
			var ads = adsgram();
			if (!ads) {
				cb(false);
				return;
			}
			try {
				ads.init({ blockId: rewardedBlockId, debug: debugAds })
					.show()
					.then(function (result) {
						cb(!!(result && result.done));
					})
					.catch(function () {
						cb(false);
					});
			} catch (e) {
				cb(false);
			}
		},
	};
})(typeof window !== 'undefined' ? window : globalThis);
