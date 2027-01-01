# Connected Blocks — Telegram Mini App

Web build of **Connected Blocks**, a falling-block puzzle with plugs, sockets and chain reactions, packaged as a Telegram Mini App.

Play: https://sapchag.github.io/connected-blocks-tg/

- Single-file build: `index.html` (~176 KB) contains HTML, CSS, the Telegram/AdsGram bridge and all game modules inline.
- Shell: Telegram WebApp SDK (`telegram-web-app.js`), full-screen `expand()`, language from the Telegram user (`ru` / `en`).
- AdsGram: rewarded continue and interstitial on restart (`telegram-bridge.js`).
- Controls: on-screen buttons on mobile, keyboard on desktop (`←/→`, `↑`, `↓`, `F`, `1/2`, `P`, `M`, `H`).
- Source: `web-js/` of the Connected Blocks project; Telegram build: `node tools/build-platforms.mjs telegram`.

Игра Connected Blocks — головоломка с падающими блоками, разъёмами и цепными реакциями. Управление: экранные кнопки на телефоне, клавиатура на компьютере.
