// Board rules for Tic Tac Toe Extreme.
//
// A board is a flat array of length size * size. Each cell holds null
// (empty) or a player index (0 or 1). Symbols are only a display concern.
//
// The 2011 version checked eight hard-coded combos; this builds every
// winning line with a loop, so 4x4 and 5x5 boards come for free.

/** How many in a row wins on each supported board size. */
export const WIN_LENGTH = { 3: 3, 4: 4, 5: 4 };

export const SIZES = Object.keys(WIN_LENGTH).map(Number);

const DIRECTIONS = [
  [0, 1], // across
  [1, 0], // down
  [1, 1], // diagonal
  [1, -1], // anti-diagonal
];

const geometryCache = new Map();

/**
 * Everything about a board shape that never changes: all winning lines,
 * which lines pass through each cell, and a centre-first move order.
 */
export function geometry(size, winLength = WIN_LENGTH[size]) {
  const key = `${size}:${winLength}`;
  if (geometryCache.has(key)) return geometryCache.get(key);

  const lines = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      for (const [dr, dc] of DIRECTIONS) {
        const endRow = row + dr * (winLength - 1);
        const endCol = col + dc * (winLength - 1);
        if (endRow < 0 || endRow >= size || endCol < 0 || endCol >= size) continue;
        const line = [];
        for (let k = 0; k < winLength; k++) line.push((row + dr * k) * size + (col + dc * k));
        lines.push(line);
      }
    }
  }

  const linesThrough = Array.from({ length: size * size }, () => []);
  for (const line of lines) for (const cell of line) linesThrough[cell].push(line);

  const centre = (size - 1) / 2;
  const order = [...Array(size * size).keys()].sort((a, b) => {
    const da = Math.abs(Math.floor(a / size) - centre) + Math.abs((a % size) - centre);
    const db = Math.abs(Math.floor(b / size) - centre) + Math.abs((b % size) - centre);
    return da - db || a - b;
  });

  const geo = { size, winLength, lines, linesThrough, order };
  geometryCache.set(key, geo);
  return geo;
}

export function emptyBoard(size) {
  return Array(size * size).fill(null);
}

export function emptyCells(board) {
  const cells = [];
  for (let i = 0; i < board.length; i++) if (board[i] === null) cells.push(i);
  return cells;
}

export function isFull(board) {
  return board.every((cell) => cell !== null);
}

/** True if the piece just placed at `cell` completes a line. */
export function completesLine(board, geo, cell) {
  const player = board[cell];
  if (player === null) return false;
  return geo.linesThrough[cell].some((line) => line.every((i) => board[i] === player));
}

/**
 * Who has won, if anyone. Returns { player, cells } where cells holds every
 * cell in every completed line (a move can finish two lines at once), or null.
 */
export function findWinner(board, geo) {
  let player = null;
  const cells = new Set();
  for (const line of geo.lines) {
    const first = board[line[0]];
    if (first === null || !line.every((i) => board[i] === first)) continue;
    player = first;
    line.forEach((i) => cells.add(i));
  }
  return player === null ? null : { player, cells: [...cells].sort((a, b) => a - b) };
}

/** 'win', 'tie' or null (game still going). */
export function outcome(board, geo) {
  if (findWinner(board, geo)) return 'win';
  if (isFull(board)) return 'tie';
  return null;
}
