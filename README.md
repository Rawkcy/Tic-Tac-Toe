# Tic Tac Toe Extreme

A browser tic tac toe game. Play a friend on the same screen or take on the computer, on a 3×3, 4×4 or 5×5 board.

![The 2011 game screen](legacy/Chrome/ss_3.png)

## The story

Tic Tac Toe Extreme was made in December 2011 by two students:

- **Roxanne Guo** wrote the JavaScript, as a first-year Electrical Engineering student at the University of Waterloo.
- **[Sarah Hum](http://www.sarahhum.com)** designed it, as a second-year student in the York/Sheridan Design program.

It was a two-player game built with jQuery, and it had a teal and a red theme, best-of-N matches with a tie breaker, and a win flash Sarah designed. It went live at catesque.com and shipped to the Chrome Web Store as version 1.0.2. The original code had a few TODOs that never got done: letting players pick their own symbols, and a smarter win check.

In 2026 the game was rebuilt, keeping Sarah's design and finishing those TODOs.

## What's new in 2.0

- **Computer opponent** with three levels:
  - *Easy* plays anywhere.
  - *Medium* takes a win or blocks one when it sees it, and otherwise plays well about half the time.
  - *Unbeatable* uses minimax with alpha-beta pruning. On 3×3 it solves the whole game, so the best you can do is tie. 4×4 and 5×5 have too many positions to solve in a browser, so there it looks several moves ahead and follows forcing threats: very hard to beat, but not impossible.
- **Bigger boards:** 4×4 and 5×5, both four in a row. The win check loops over every line instead of listing them by hand.
- **Custom symbols:** any letter or emoji.
- **Works on phones:** a responsive layout and touch controls.
- **Modern code:** plain JavaScript modules with no jQuery, no build step and no page reloads. Theme and last settings are saved in `localStorage` instead of cookies.

Everything from 2011 is still here: player names, match count or freeplay, scoring, the tie breaker, the win flash, both themes and the instructions panel. The starting player now alternates every match, which matters once one side is a computer.

## Play locally

There's nothing to install. Serve the folder with any static server, because browsers don't load JavaScript modules from `file://`:

```sh
npx serve .            # or: python3 -m http.server
```

## Tests

The game rules and the computer opponent have tests, including one that plays every possible game against the unbeatable computer on 3×3 and checks that it never loses. They need Node 20 or later:

```sh
npm test
```

## Host it on GitHub Pages

In the repository's **Settings → Pages**, set **Source** to *Deploy from a branch*, then pick `master` and `/ (root)`. The game will be live at `https://rawkcy.github.io/Tic-Tac-Toe/`.

## Files

| Path | What it is |
| --- | --- |
| `index.html`, `css/`, `js/` | The game |
| `js/engine.js` | Board rules: lines, wins and ties |
| `js/ai.js` | The computer opponent |
| `js/app.js` | The page: screens, turns, scoring, themes |
| `test/` | Tests for the engine and the computer |
| `legacy/` | The original 2011 files, untouched: `LIVE/` was the deployed site, `LOCAL/` the working copy, and `Chrome/` the Chrome Web Store listing |
