// The computer opponent.
//
// easy        picks any open square.
// medium      takes a win or blocks one when it sees it, otherwise plays the
//             best move about half the time.
// unbeatable  full minimax (negamax with alpha-beta pruning) on 3x3, so it
//             never loses. Bigger boards have too many positions to solve in
//             a browser, so there it searches a few moves ahead and scores
//             the position by how many open lines each side is building.

import { geometry, emptyCells, completesLine } from './engine.js';

export const DIFFICULTIES = ['easy', 'medium', 'unbeatable'];

const WIN = 1_000_000;

/** How many moves ahead the unbeatable computer looks on each board size. */
export const SEARCH_DEPTH = { 3: Infinity, 4: 6, 5: 5 };

/**
 * Pick a cell for `player` to play.
 * @param {Array<number|null>} board
 * @param {number} size
 * @param {0|1} player
 * @param {'easy'|'medium'|'unbeatable'} difficulty
 * @param {() => number} [random] injectable for tests
 */
export function chooseMove(board, size, player, difficulty, random = Math.random) {
  const geo = geometry(size);
  const open = emptyCells(board);
  if (open.length === 0) return null;
  const pick = (cells) => cells[Math.floor(random() * cells.length)];

  if (difficulty === 'easy') return pick(open);

  if (difficulty === 'medium') {
    const win = findCompletingMove(board, geo, player);
    if (win !== null) return win;
    const block = findCompletingMove(board, geo, 1 - player);
    if (block !== null) return block;
    return random() < 0.5 ? pick(open) : pick(bestMoves(board, geo, player));
  }

  return pick(bestMoves(board, geo, player));
}

/** A cell that completes a line for `player` right now, or null. */
export function findCompletingMove(board, geo, player) {
  for (const cell of geo.order) {
    if (board[cell] !== null) continue;
    board[cell] = player;
    const wins = completesLine(board, geo, cell);
    board[cell] = null;
    if (wins) return cell;
  }
  return null;
}

/** Every move that scores as well as the best one, so play isn't robotic. */
export function bestMoves(board, geo, player) {
  const work = board.slice();
  const depth = SEARCH_DEPTH[geo.size] ?? 3;
  let best = -Infinity;
  let moves = [];
  for (const cell of geo.order) {
    if (work[cell] !== null) continue;
    work[cell] = player;
    const score = completesLine(work, geo, cell)
      ? WIN
      : -negamax(work, geo, 1 - player, depth - 1, 1, -Infinity, Infinity);
    work[cell] = null;
    if (score > best) {
      best = score;
      moves = [cell];
    } else if (score === best) {
      moves.push(cell);
    }
  }
  return moves;
}

/**
 * Score of the position for `player`, who is about to move. Wins found
 * sooner score higher (and losses later), so the computer finishes games
 * quickly and drags out lost ones.
 *
 * Forcing moves are handled before the depth limit: if the side to move can
 * complete a line it has won, if the other side has two different squares
 * that each complete a line it has lost, and if the other side has exactly
 * one, blocking it is the only sensible move and doesn't count against the
 * depth. That lets the search follow threat sequences well past its horizon.
 */
function negamax(board, geo, player, depth, ply, alpha, beta) {
  const { score, mine, theirs, open } = scan(board, geo, player);
  if (mine >= 0) return WIN - ply;
  if (theirs === -2) return -(WIN - ply - 1);
  if (!open) return 0; // board full: a tie
  if (theirs >= 0) {
    board[theirs] = player;
    const result = -negamax(board, geo, 1 - player, depth, ply + 1, -beta, -alpha);
    board[theirs] = null;
    return result;
  }
  if (depth <= 0) return score;

  let best = -Infinity;
  for (const cell of geo.order) {
    if (board[cell] !== null) continue;
    board[cell] = player;
    const result = -negamax(board, geo, 1 - player, depth - 1, ply + 1, -beta, -alpha);
    board[cell] = null;
    if (result > best) best = result;
    if (best > alpha) alpha = best;
    if (alpha >= beta) break;
  }
  return best;
}

/**
 * One pass over every line, from the view of `player`.
 *   score   heuristic: open lines count for more the fuller they are
 *   mine    a square that completes a line for `player`, or -1
 *   theirs  a square that completes a line for the opponent, -1 if none,
 *           -2 if there are two or more different ones
 *   open    whether any square is empty
 */
function scan(board, geo, player) {
  const need = geo.winLength - 1;
  let score = 0;
  let mine = -1;
  let theirs = -1;
  for (const line of geo.lines) {
    let me = 0;
    let them = 0;
    let gap = -1;
    for (const i of line) {
      if (board[i] === player) me++;
      else if (board[i] === null) gap = i;
      else them++;
    }
    if (them === 0 && me > 0) {
      score += 10 ** me;
      if (me === need) mine = gap;
    } else if (me === 0 && them > 0) {
      score -= 10 ** them;
      if (them === need) theirs = theirs === -1 || theirs === gap ? gap : -2;
    }
  }
  return { score, mine, theirs, open: board.includes(null) };
}
