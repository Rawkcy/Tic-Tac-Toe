// Tic Tac Toe Extreme: the page.
//
// Originally written in December 2011 with jQuery by Roxanne Guo (code) and
// Sarah Hum (design). Rebuilt in 2026 as plain JavaScript modules: no jQuery,
// no cookies, no page reloads.

import { geometry, emptyBoard, findWinner, isFull, WIN_LENGTH } from './engine.js';
import { chooseMove } from './ai.js';

const $ = (selector) => document.querySelector(selector);

const STORAGE_KEY = 'ttt-extreme';
const COMPUTER_DELAY = 450; // ms, so the computer feels like it's thinking
const RESULT_PAUSE = 2600; // ms the finished board stays up before clearing
const CLEAR_TIME = 400; // matches the fade in style.css

const NUMBER_WORDS = { 3: 'three', 4: 'four', 5: 'five' };

const els = {
  setup: $('#setup'),
  menu: $('#menu'),
  game: $('#game'),
  board: $('#board'),
  matchLabel: $('#matchLabel'),
  announce: $('#announce'),
  formError: $('#formError'),
  sizeHint: $('#sizeHint'),
  difficultyField: $('#difficultyField'),
  player2Label: $('#player2Label'),
  newGameButton: $('#newGameButton'),
  instructions: $('#instructions'),
  result: $('#result'),
  resultTitle: $('#resultTitle'),
  resultButtons: $('#resultButtons'),
};

/** Settings chosen on the start screen. */
let settings = null;

/** Everything about the game in progress. */
const state = {
  board: [],
  geo: null,
  turn: 0, // whose move it is (0 or 1)
  starter: 0, // who opened this match; alternates every match
  scores: [0, 0],
  match: 1, // which match of settings.matches we're on
  tieBreaker: false,
  over: false, // the whole game (all matches) has finished
  locked: true, // ignore clicks (between matches, or computer thinking)
};

// Every delayed action checks this, so going back to the menu or starting a
// new game cancels anything still scheduled from the old one.
let generation = 0;
function later(fn, ms) {
  const mine = generation;
  setTimeout(() => {
    if (mine === generation) fn();
  }, ms);
}

/* ------------------------------ Saved prefs ------------------------------ */

function loadPrefs() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}

function savePrefs(patch) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadPrefs(), ...patch }));
  } catch {
    // Private browsing or storage full: preferences just won't stick.
  }
}

/* --------------------------------- Theme --------------------------------- */

function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = theme === 'red' ? '#dfe1db' : '#1c1c1c';
}

$('#themeToggle').addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'red' ? 'blue' : 'red';
  setTheme(next);
  savePrefs({ theme: next });
});

/* ------------------------------ Start screen ----------------------------- */

/** First user-perceived character (so emoji like 👩‍🚀 stay whole). */
function firstGrapheme(text) {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if ('Segmenter' in Intl) {
    const [first] = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(trimmed);
    return first.segment;
  }
  return Array.from(trimmed)[0];
}

function updateSetupForm() {
  const form = els.setup.elements;
  const cpu = form.mode.value === 'cpu';
  els.difficultyField.hidden = !cpu;
  els.player2Label.textContent = cpu ? 'Computer:' : 'Player 2:';
  form.name2.placeholder = cpu ? 'Computer' : 'Player two';

  const size = Number(form.size.value);
  const length = NUMBER_WORDS[WIN_LENGTH[size]];
  let hint = `${length[0].toUpperCase()}${length.slice(1)} in a row wins.`;
  if (cpu && form.difficulty.value === 'unbeatable' && size > 3) {
    hint += ' Only 3×3 can be solved completely, so here the computer looks several moves ahead: very hard to beat, but not impossible.';
  }
  els.sizeHint.textContent = hint;
}

for (const name of ['symbol1', 'symbol2']) {
  els.setup.elements[name].addEventListener('input', (event) => {
    const input = event.target;
    const symbol = firstGrapheme(input.value);
    if (symbol !== input.value) input.value = symbol;
  });
}

els.setup.addEventListener('change', updateSetupForm);

function readSetupForm() {
  const form = els.setup.elements;
  const mode = form.mode.value;
  const symbols = [firstGrapheme(form.symbol1.value) || 'X', firstGrapheme(form.symbol2.value) || 'O'];
  if (symbols[0].toLocaleUpperCase() === symbols[1].toLocaleUpperCase()) {
    return { error: 'Pick two different symbols.' };
  }
  const matches = parseInt(form.matches.value, 10);
  return {
    mode,
    difficulty: form.difficulty.value,
    names: [
      form.name1.value.trim() || 'Player one',
      form.name2.value.trim() || (mode === 'cpu' ? 'Computer' : 'Player two'),
    ],
    symbols,
    matches: matches > 0 ? matches : null, // null = freeplay
    size: Number(form.size.value),
  };
}

function fillSetupForm(saved) {
  if (!saved) return;
  const form = els.setup.elements;
  form.mode.value = saved.mode ?? 'pvp';
  form.difficulty.value = saved.difficulty ?? 'medium';
  form.size.value = String(saved.size ?? 3);
  form.symbol1.value = saved.symbols?.[0] ?? 'X';
  form.symbol2.value = saved.symbols?.[1] ?? 'O';
  form.matches.value = saved.matches ?? '';
  const defaults = ['Player one', 'Player two', 'Computer'];
  form.name1.value = defaults.includes(saved.names?.[0]) ? '' : saved.names?.[0] ?? '';
  form.name2.value = defaults.includes(saved.names?.[1]) ? '' : saved.names?.[1] ?? '';
}

els.setup.addEventListener('submit', (event) => {
  event.preventDefault();
  const result = readSetupForm();
  if (result.error) {
    els.formError.textContent = result.error;
    return;
  }
  els.formError.textContent = '';
  settings = result;
  savePrefs({ settings });
  showScreen('game');
  newGame();
});

$('#instructionsButton').addEventListener('click', () => {
  const size = Number(els.setup.elements.size.value);
  $('#instructionsLength').textContent = NUMBER_WORDS[WIN_LENGTH[size]];
  els.instructions.showModal();
});

/* -------------------------------- Screens -------------------------------- */

function showScreen(name) {
  document.body.dataset.screen = name;
  els.menu.hidden = name !== 'menu';
  els.game.hidden = name !== 'game';
}

$('#menuButton').addEventListener('click', () => {
  generation++;
  closeResult();
  showScreen('menu');
  els.setup.elements.name1.focus();
});

els.newGameButton.addEventListener('click', () => {
  closeResult();
  newGame();
});

/* --------------------------------- Board --------------------------------- */

function isComputer(player) {
  return settings.mode === 'cpu' && player === 1;
}

function buildBoard() {
  const { size } = settings;
  els.board.style.setProperty('--size', size);
  els.board.replaceChildren();
  for (let row = 0; row < size; row++) {
    const rowEl = document.createElement('div');
    rowEl.setAttribute('role', 'row');
    rowEl.className = 'board-row';
    for (let col = 0; col < size; col++) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cell';
      cell.dataset.index = row * size + col;
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', `Row ${row + 1}, column ${col + 1}, empty`);
      rowEl.append(cell);
    }
    els.board.append(rowEl);
  }
}

function cellEl(index) {
  return els.board.querySelector(`[data-index="${index}"]`);
}

els.board.addEventListener('click', (event) => {
  const cell = event.target.closest('.cell');
  if (!cell || state.locked || isComputer(state.turn)) return;
  play(Number(cell.dataset.index));
});

// Arrow keys move between squares, like a real grid.
els.board.addEventListener('keydown', (event) => {
  const cell = event.target.closest('.cell');
  if (!cell) return;
  const moves = { ArrowUp: -settings.size, ArrowDown: settings.size, ArrowLeft: -1, ArrowRight: 1 };
  if (!(event.key in moves)) return;
  event.preventDefault();
  const index = Number(cell.dataset.index);
  const next = index + moves[event.key];
  const sameRow = Math.floor(next / settings.size) === Math.floor(index / settings.size);
  if (next < 0 || next >= settings.size ** 2) return;
  if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && !sameRow) return;
  cellEl(next).focus();
});

/* ---------------------------------- Game --------------------------------- */

function newGame() {
  generation++;
  state.geo = geometry(settings.size);
  state.scores = [0, 0];
  state.match = 1;
  state.tieBreaker = false;
  state.over = false;
  state.starter = 0;
  els.newGameButton.textContent = 'New game';
  els.newGameButton.classList.remove('highlight');
  els.announce.textContent = '';

  for (const player of [0, 1]) {
    $(`#name${player}`).textContent = settings.names[player];
    $(`#badge${player}`).textContent = settings.symbols[player];
  }
  updateScores();
  updateMatchLabel();
  buildBoard();
  startMatch();
}

function startMatch() {
  state.board = emptyBoard(settings.size);
  state.turn = state.starter;
  els.board.classList.remove('clearing', 'finished', 'tied', 'thinking');
  for (const cell of els.board.querySelectorAll('.cell')) {
    cell.textContent = '';
    cell.className = 'cell';
    cell.disabled = false;
    const index = Number(cell.dataset.index);
    cell.setAttribute(
      'aria-label',
      `Row ${Math.floor(index / settings.size) + 1}, column ${(index % settings.size) + 1}, empty`,
    );
  }
  els.announce.classList.remove('show');
  state.locked = false;
  showTurn();
  if (isComputer(state.turn)) computerTurn();
}

function computerTurn() {
  state.locked = true;
  els.board.classList.add('thinking');
  later(() => {
    els.board.classList.remove('thinking');
    const move = chooseMove(state.board, settings.size, 1, settings.difficulty);
    state.locked = false;
    play(move);
  }, COMPUTER_DELAY);
}

function play(index) {
  if (state.board[index] !== null) return;
  const player = state.turn;
  state.board[index] = player;

  const cell = cellEl(index);
  const mark = document.createElement('span');
  mark.className = 'mark';
  mark.textContent = settings.symbols[player];
  cell.replaceChildren(mark);
  cell.classList.add('filled', `p${player}`);
  cell.disabled = true;
  cell.setAttribute('aria-label', cell.getAttribute('aria-label').replace('empty', settings.names[player]));

  const win = findWinner(state.board, state.geo);
  if (win) return matchWon(win);
  if (isFull(state.board)) return matchTied();

  state.turn = 1 - player;
  showTurn();
  if (isComputer(state.turn)) computerTurn();
}

function showTurn() {
  for (const el of document.querySelectorAll('.player')) {
    el.classList.toggle('waiting', Number(el.dataset.player) !== state.turn);
  }
}

function lockBoard() {
  state.locked = true;
  els.board.classList.add('finished');
  for (const cell of els.board.querySelectorAll('.cell')) cell.disabled = true;
}

function matchWon({ player, cells }) {
  lockBoard();
  for (const index of cells) cellEl(index).classList.add('win');
  flash(`${settings.names[player]} wins!`);
  state.scores[player]++;
  updateScores();

  let gameOver = false;
  if (settings.matches !== null) {
    if (state.tieBreaker || state.match >= settings.matches) gameOver = true;
    else state.match++;
  }
  if (gameOver) later(endGame, RESULT_PAUSE);
  else later(nextMatch, RESULT_PAUSE);
}

function matchTied() {
  // Ties don't use up one of the matches, same as in 2011.
  lockBoard();
  els.board.classList.add('tied');
  flash("It's a tie!");
  later(nextMatch, RESULT_PAUSE);
}

function nextMatch() {
  els.board.classList.add('clearing');
  later(() => {
    els.board.classList.remove('tied');
    state.starter = 1 - state.starter;
    updateMatchLabel();
    startMatch();
  }, CLEAR_TIME);
}

function endGame() {
  state.over = true;
  state.locked = true;
  const [a, b] = state.scores;
  if (a === b) {
    openResult('The score is:', [
      { label: 'Tie breaker', primary: true, action: startTieBreaker },
    ]);
    return;
  }
  const winner = a > b ? 0 : 1;
  els.newGameButton.textContent = 'Rematch';
  els.newGameButton.classList.add('highlight');
  openResult(`${settings.names[winner]} wins!`, [
    { label: 'Rematch', primary: true, action: newGame },
    { label: 'Menu', action: () => $('#menuButton').click() },
  ]);
}

function startTieBreaker() {
  state.tieBreaker = true;
  state.over = false;
  updateMatchLabel();
  nextMatch();
}

/* ------------------------------- Read-outs ------------------------------- */

function updateScores() {
  for (const player of [0, 1]) $(`#score${player}`).textContent = state.scores[player];
}

function updateMatchLabel() {
  if (state.tieBreaker) els.matchLabel.textContent = 'Tie breaker!';
  else if (settings.matches === null) els.matchLabel.textContent = 'Freeplay';
  else els.matchLabel.textContent = `Match ${state.match} of ${settings.matches}`;
}

function flash(message) {
  els.announce.textContent = message;
  els.announce.classList.remove('show');
  void els.announce.offsetWidth; // restart the animation
  els.announce.classList.add('show');
}

function openResult(title, buttons) {
  els.resultTitle.textContent = title;
  $('#resultScore0').textContent = state.scores[0];
  $('#resultScore1').textContent = state.scores[1];
  els.resultButtons.replaceChildren(
    ...buttons.map(({ label, primary, action }) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = primary ? 'big' : 'big secondary';
      button.textContent = label;
      button.addEventListener('click', () => {
        closeResult();
        action();
      });
      return button;
    }),
  );
  els.result.showModal();
}

function closeResult() {
  if (els.result.open) els.result.close();
}

// Escape on the result panel shouldn't strand the game with nothing to do.
els.result.addEventListener('cancel', (event) => event.preventDefault());

/* --------------------------------- Start --------------------------------- */

const prefs = loadPrefs();
setTheme(prefs.theme === 'red' ? 'red' : 'blue');
fillSetupForm(prefs.settings);
updateSetupForm();
showScreen('menu');
