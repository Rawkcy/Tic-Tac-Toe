import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geometry, emptyBoard, findWinner, outcome, completesLine } from '../js/engine.js';

test('3x3 has the classic 8 winning lines', () => {
  assert.equal(geometry(3).lines.length, 8);
});

test('4x4 four-in-a-row has 10 lines, 5x5 four-in-a-row has 28', () => {
  assert.equal(geometry(4).lines.length, 10);
  assert.equal(geometry(5).lines.length, 28);
});

test('move order starts in the centre', () => {
  assert.equal(geometry(3).order[0], 4);
  assert.equal(geometry(5).order[0], 12);
});

test('finds rows, columns and both diagonals', () => {
  const geo = geometry(3);
  for (const line of geo.lines) {
    const board = emptyBoard(3);
    line.forEach((i) => (board[i] = 1));
    assert.deepEqual(findWinner(board, geo), { player: 1, cells: [...line].sort((a, b) => a - b) });
    assert.ok(completesLine(board, geo, line[1]));
  }
});

test('reports every cell when one move finishes two lines', () => {
  const geo = geometry(3);
  // X X X
  // . X .
  // . X .
  const board = [0, 0, 0, null, 0, null, null, 0, null];
  assert.deepEqual(findWinner(board, geo).cells, [0, 1, 2, 4, 7]);
});

test('detects ties and unfinished games', () => {
  const geo = geometry(3);
  assert.equal(outcome([0, 1, 0, 0, 1, 1, 1, 0, 0], geo), 'tie');
  assert.equal(outcome(emptyBoard(3), geo), null);
});

test('5x5 needs four in a row, not five', () => {
  const geo = geometry(5);
  const board = emptyBoard(5);
  [6, 7, 8].forEach((i) => (board[i] = 0));
  assert.equal(findWinner(board, geo), null);
  board[9] = 0;
  assert.equal(findWinner(board, geo).player, 0);
});
