import { test } from 'node:test';
import assert from 'node:assert/strict';
import { geometry, emptyBoard, emptyCells, findWinner, isFull } from '../js/engine.js';
import { chooseMove } from '../js/ai.js';

const geo3 = geometry(3);

// Play every possible human line against the computer and make sure the
// computer never loses, whichever side moves first.
function exploreAllGames(board, toMove, computer, onLoss) {
  const win = findWinner(board, geo3);
  if (win) {
    if (win.player !== computer) onLoss(board.slice());
    return;
  }
  if (isFull(board)) return;
  if (toMove === computer) {
    const cell = chooseMove(board, 3, computer, 'unbeatable', () => 0);
    board[cell] = computer;
    exploreAllGames(board, 1 - toMove, computer, onLoss);
    board[cell] = null;
  } else {
    for (const cell of emptyCells(board)) {
      board[cell] = toMove;
      exploreAllGames(board, 1 - toMove, computer, onLoss);
      board[cell] = null;
    }
  }
}

test('unbeatable never loses on 3x3 when moving second', () => {
  const losses = [];
  exploreAllGames(emptyBoard(3), 0, 1, (b) => losses.push(b));
  assert.deepEqual(losses, []);
});

test('unbeatable never loses on 3x3 when moving first', () => {
  const losses = [];
  exploreAllGames(emptyBoard(3), 1, 1, (b) => losses.push(b));
  assert.deepEqual(losses, []);
});

test('unbeatable also never loses with other tie-breaking choices', () => {
  const losses = [];
  const almostOne = () => 0.999;
  const explore = (board, toMove) => {
    const win = findWinner(board, geo3);
    if (win) return void (win.player === 0 && losses.push(board.slice()));
    if (isFull(board)) return;
    if (toMove === 1) {
      const cell = chooseMove(board, 3, 1, 'unbeatable', almostOne);
      board[cell] = 1;
      explore(board, 0);
      board[cell] = null;
    } else {
      for (const cell of emptyCells(board)) {
        board[cell] = 0;
        explore(board, 1);
        board[cell] = null;
      }
    }
  };
  explore(emptyBoard(3), 0);
  assert.deepEqual(losses, []);
});

test('unbeatable takes a win instead of blocking', () => {
  // O O .
  // X X .
  // . . .   computer is O (1) to move
  const board = [1, 1, null, 0, 0, null, null, null, null];
  assert.equal(chooseMove(board, 3, 1, 'unbeatable'), 2);
});

test('medium always takes an open win and always blocks', () => {
  for (let i = 0; i < 50; i++) {
    const r = Math.random;
    assert.equal(chooseMove([1, 1, null, 0, 0, null, null, null, null], 3, 1, 'medium', r), 2);
    assert.equal(chooseMove([0, 0, null, null, 1, null, null, null, null], 3, 1, 'medium', r), 2);
  }
});

test('easy only ever picks open squares', () => {
  const board = [0, 1, 0, null, 1, null, 0, null, null];
  for (let i = 0; i < 50; i++) assert.equal(board[chooseMove(board, 3, 1, 'easy')], null);
});

for (const size of [4, 5]) {
  test(`unbeatable blocks an open threat on ${size}x${size} quickly`, () => {
    const board = emptyBoard(size);
    // Player 0 has three in a row along the top; computer must block.
    [0, 1, 2].forEach((i) => (board[i] = 0));
    board[size + 1] = 1;
    board[size * 2 + 2] = 1;
    const started = performance.now();
    const move = chooseMove(board, size, 1, 'unbeatable');
    const took = performance.now() - started;
    assert.equal(move, 3);
    assert.ok(took < 1500, `took ${took.toFixed(0)}ms`);
  });

  test(`opening move on an empty ${size}x${size} board is fast`, () => {
    const started = performance.now();
    chooseMove(emptyBoard(size), size, 0, 'unbeatable');
    const took = performance.now() - started;
    assert.ok(took < 1500, `took ${took.toFixed(0)}ms`);
  });
}
