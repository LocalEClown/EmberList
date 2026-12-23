import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDoublePressWindow,
  createStarterBoards,
  createStarterItems,
  evaluateDoublePress,
  getBoardItems,
  getCardPreview,
  isValidBlueprintId,
  reorderBoards,
  reorderItemsInBoard,
  sanitizeTaskText,
} from './todoLogic';

test('double-press triggers within window and resets state', () => {
  const first = evaluateDoublePress({ lastPressAt: null }, 1000, true, 450);
  assert.equal(first.triggered, false);
  assert.equal(first.armed, true);

  const second = evaluateDoublePress(first.nextState, 1320, true, 450);
  assert.equal(second.triggered, true);
  assert.equal(second.armed, false);
  assert.equal(second.nextState.lastPressAt, null);
});

test('double-press does not trigger when interval exceeds window', () => {
  const first = evaluateDoublePress({ lastPressAt: null }, 1000, true, 400);
  const late = evaluateDoublePress(first.nextState, 1500, true, 400);
  assert.equal(late.triggered, false);
  assert.equal(late.armed, true);
  assert.equal(late.nextState.lastPressAt, 1500);
});

test('single press triggers immediately when doublePressEnabled is false', () => {
  const res = evaluateDoublePress({ lastPressAt: null }, 1000, false, 450);
  assert.equal(res.triggered, true);
  assert.equal(res.armed, false);
});

test('reorderBoards drags a list card to a new slot in the 2-column grid', () => {
  const boards = createStarterBoards('u1');
  const { nextBoards, changedBoards } = reorderBoards(boards, 'list_weekend', 'list_today');

  assert.equal(nextBoards[0].id, 'list_weekend');
  assert.equal(nextBoards[1].id, 'list_today');
  assert.ok(changedBoards.length >= 2);
});

test('reorderItemsInBoard reorders items inside a list card', () => {
  const items = createStarterItems('u1');
  const { nextItems } = reorderItemsInBoard(items, 'list_work', 'item_12', 'item_14');

  const workItems = getBoardItems(nextItems, 'list_work');
  assert.deepEqual(
    workItems.map((i) => i.id),
    ['item_13', 'item_14', 'item_12']
  );
});

test('getCardPreview caps visible items and reports remaining count', () => {
  const items = createStarterItems('u1');
  const groceriesPreview = getCardPreview(items, 'list_groceries', 4);
  assert.equal(groceriesPreview.previewItems.length, 4);
  assert.equal(groceriesPreview.remainingCount, 2);
  assert.equal(groceriesPreview.totalCount, 6);
  assert.equal(groceriesPreview.completedCount, 1);

  const homePreview = getCardPreview(items, 'list_home', 4);
  assert.equal(homePreview.previewItems.length, 2);
  assert.equal(homePreview.remainingCount, 0);
});

test('blueprint validation enforces ID regex, task length, and double-press bounds', () => {
  assert.equal(isValidBlueprintId('list_today-1'), true);
  assert.equal(isValidBlueprintId('bad/id$!'), false);
  assert.equal(isValidBlueprintId('a'.repeat(129)), false);
  assert.equal(sanitizeTaskText('  Buy   milk  ').length, 8);
  assert.equal(sanitizeTaskText('x'.repeat(350)).length, 280);
  assert.equal(clampDoublePressWindow(100), 200);
  assert.equal(clampDoublePressWindow(2000), 1000);
});
