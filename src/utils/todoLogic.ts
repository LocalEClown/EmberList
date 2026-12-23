import {
  BLUEPRINT_LIMITS,
  type TodoBoard,
  type TodoItem,
  type TriggerKey,
  type UserPreferences,
} from '../types/todo';

export const CARD_PREVIEW_LIMIT = 4;

export const DEFAULT_PREFERENCES: UserPreferences = {
  doublePressEnabled: true,
  doublePressWindowMs: 450,
  triggerKey: 'Space',
  activeBoardId: 'list_today',
};

export function createStarterBoards(ownerId = 'local'): TodoBoard[] {
  const now = Date.now();
  return [
    {
      id: 'list_today',
      ownerId,
      title: 'Today',
      sortOrder: 1000,
      source: 'voice',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'list_groceries',
      ownerId,
      title: 'Groceries',
      sortOrder: 2000,
      source: 'voice',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'list_work',
      ownerId,
      title: 'Work Sprint',
      sortOrder: 3000,
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'list_weekend',
      ownerId,
      title: 'Weekend Errands',
      sortOrder: 4000,
      source: 'voice',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'list_trip',
      ownerId,
      title: 'Packing List',
      sortOrder: 5000,
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'list_home',
      ownerId,
      title: 'Home Fixes',
      sortOrder: 6000,
      source: 'manual',
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createStarterItems(ownerId = 'local'): TodoItem[] {
  const now = Date.now();
  const make = (
    id: string,
    boardId: string,
    text: string,
    order: number,
    completed = false,
    source: 'manual' | 'voice' = 'voice'
  ): TodoItem => ({
    id,
    ownerId,
    boardId,
    text,
    order,
    completed,
    source,
    createdAt: now,
    updatedAt: now,
  });

  return [
    // Today (5 items -> tests "+1 more" preview clipping)
    make('item_1', 'list_today', 'Confirm dentist appointment', 1000, false, 'voice'),
    make('item_2', 'list_today', 'Send revised notes to Alex', 2000, false, 'manual'),
    make('item_3', 'list_today', 'Call Mom before dinner', 3000, false, 'voice'),
    make('item_4', 'list_today', 'Water indoor plants', 4000, false, 'voice'),
    make('item_5', 'list_today', 'Pick up running shoes', 5000, true, 'voice'),

    // Groceries (6 items)
    make('item_6', 'list_groceries', 'Oat milk', 1000, false, 'voice'),
    make('item_7', 'list_groceries', 'Espresso roast beans', 2000, false, 'voice'),
    make('item_8', 'list_groceries', 'Avocados & limes', 3000, false, 'voice'),
    make('item_9', 'list_groceries', 'Sourdough loaf', 4000, false, 'voice'),
    make('item_10', 'list_groceries', 'Greek yogurt', 5000, false, 'manual'),
    make('item_11', 'list_groceries', 'Sparkling water', 6000, true, 'voice'),

    // Work Sprint (3 items)
    make('item_12', 'list_work', 'Review Q1 design deck', 1000, false, 'manual'),
    make('item_13', 'list_work', 'Publish release changelog', 2000, false, 'manual'),
    make('item_14', 'list_work', 'Sync with mobile team', 3000, true, 'manual'),

    // Weekend Errands (4 items)
    make('item_15', 'list_weekend', 'Drop off dry cleaning', 1000, false, 'voice'),
    make('item_16', 'list_weekend', 'Schedule car oil change', 2000, false, 'voice'),
    make('item_17', 'list_weekend', 'Return library books', 3000, false, 'voice'),
    make('item_18', 'list_weekend', 'Pick up birthday card', 4000, false, 'manual'),

    // Packing List (5 items)
    make('item_19', 'list_trip', 'Passport & boarding pass', 1000, true, 'manual'),
    make('item_20', 'list_trip', 'USB-C travel charger', 2000, false, 'manual'),
    make('item_21', 'list_trip', 'Noise-canceling earbuds', 3000, false, 'manual'),
    make('item_22', 'list_trip', 'Rain shell jacket', 4000, false, 'manual'),
    make('item_23', 'list_trip', 'Running shorts', 5000, false, 'manual'),

    // Home Fixes (2 items)
    make('item_24', 'list_home', 'Replace porch LED bulb', 1000, false, 'manual'),
    make('item_25', 'list_home', 'Tighten kitchen cabinet hinge', 2000, false, 'manual'),
  ];
}

export function isValidBlueprintId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= BLUEPRINT_LIMITS.ID_MAX_LEN &&
    BLUEPRINT_LIMITS.ID_REGEX.test(id)
  );
}

export function sanitizeTaskText(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, BLUEPRINT_LIMITS.TASK_TEXT_MAX_LEN);
}

export function sanitizeBoardTitle(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, BLUEPRINT_LIMITS.BOARD_TITLE_MAX_LEN);
}

export function clampDoublePressWindow(ms: number): number {
  if (!Number.isFinite(ms)) return DEFAULT_PREFERENCES.doublePressWindowMs;
  return Math.max(
    BLUEPRINT_LIMITS.DOUBLE_PRESS_MIN_MS,
    Math.min(BLUEPRINT_LIMITS.DOUBLE_PRESS_MAX_MS, Math.round(ms))
  );
}

export function isValidTriggerKey(key: string): key is TriggerKey {
  return key === 'Space' || key === 'KeyV' || key === 'ShiftRight';
}

export function generateSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 9);
  const stamp = Date.now().toString(36);
  return `${prefix}_${stamp}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function getSortedBoards(boards: TodoBoard[]): TodoBoard[] {
  return [...boards].sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getBoardItems(items: TodoItem[], boardId: string): TodoItem[] {
  return items
    .filter((item) => item.boardId === boardId)
    .sort((a, b) => a.order - b.order);
}

/**
 * Returns the first `limit` items for a card preview (unchecked items prioritized first,
 * followed by completed items if slots remain), plus how many extra items are hidden.
 */
export function getCardPreview(
  items: TodoItem[],
  boardId: string,
  maxPreview = CARD_PREVIEW_LIMIT
): {
  previewItems: TodoItem[];
  remainingCount: number;
  totalCount: number;
  completedCount: number;
} {
  const boardItems = getBoardItems(items, boardId);
  const openItems = boardItems.filter((i) => !i.completed);
  const doneItems = boardItems.filter((i) => i.completed);
  const orderedForPreview = [...openItems, ...doneItems];
  const previewItems = orderedForPreview.slice(0, maxPreview);
  return {
    previewItems,
    remainingCount: Math.max(0, orderedForPreview.length - previewItems.length),
    totalCount: boardItems.length,
    completedCount: doneItems.length,
  };
}

export function getNextOrderForBoard(items: TodoItem[], boardId: string): number {
  const listItems = getBoardItems(items, boardId);
  if (listItems.length === 0) return 1000;
  return listItems[listItems.length - 1].order + 1000;
}

/**
 * Reorders todo list cards in the 2-column Keep-style grid.
 * Returns the updated board list and only the boards whose sortOrder actually changed.
 */
export function reorderBoards(
  boards: TodoBoard[],
  activeId: string,
  overId: string
): { nextBoards: TodoBoard[]; changedBoards: TodoBoard[] } {
  if (activeId === overId) {
    return { nextBoards: boards, changedBoards: [] };
  }
  const sorted = getSortedBoards(boards);
  const oldIndex = sorted.findIndex((b) => b.id === activeId);
  const newIndex = sorted.findIndex((b) => b.id === overId);
  if (oldIndex === -1 || newIndex === -1) {
    return { nextBoards: boards, changedBoards: [] };
  }

  const moved = [...sorted];
  const [removed] = moved.splice(oldIndex, 1);
  moved.splice(newIndex, 0, removed);

  const now = Date.now();
  const changedBoards: TodoBoard[] = [];
  const nextBoards = moved.map((board, index) => {
    const nextOrder = (index + 1) * 1000;
    if (board.sortOrder !== nextOrder) {
      const updated = { ...board, sortOrder: nextOrder, updatedAt: now };
      changedBoards.push(updated);
      return updated;
    }
    return board;
  });

  return { nextBoards, changedBoards };
}

/**
 * Reorders checklist items inside a single todo list.
 */
export function reorderItemsInBoard(
  allItems: TodoItem[],
  boardId: string,
  activeId: string,
  overId: string
): { nextItems: TodoItem[]; changedItems: TodoItem[] } {
  if (activeId === overId) {
    return { nextItems: allItems, changedItems: [] };
  }
  const listItems = getBoardItems(allItems, boardId);
  const oldIndex = listItems.findIndex((i) => i.id === activeId);
  const newIndex = listItems.findIndex((i) => i.id === overId);
  if (oldIndex === -1 || newIndex === -1) {
    return { nextItems: allItems, changedItems: [] };
  }

  const reordered = [...listItems];
  const [removed] = reordered.splice(oldIndex, 1);
  reordered.splice(newIndex, 0, removed);

  const updates = new Map<string, number>();
  reordered.forEach((item, index) => {
    const nextOrder = (index + 1) * 1000;
    if (item.order !== nextOrder) {
      updates.set(item.id, nextOrder);
    }
  });

  if (updates.size === 0) {
    return { nextItems: allItems, changedItems: [] };
  }

  const now = Date.now();
  const changedItems: TodoItem[] = [];
  const nextItems = allItems.map((item) => {
    const nextOrder = updates.get(item.id);
    if (nextOrder === undefined) return item;
    const updated = { ...item, order: nextOrder, updatedAt: now };
    changedItems.push(updated);
    return updated;
  });

  return { nextItems, changedItems };
}

export interface DoublePressState {
  lastPressAt: number | null;
}

export interface DoublePressResult {
  triggered: boolean;
  armed: boolean;
  nextState: DoublePressState;
}

export function evaluateDoublePress(
  state: DoublePressState,
  nowMs: number,
  doublePressEnabled: boolean,
  windowMs: number
): DoublePressResult {
  if (!doublePressEnabled) {
    return {
      triggered: true,
      armed: false,
      nextState: { lastPressAt: null },
    };
  }

  const clampedWindow = clampDoublePressWindow(windowMs);
  if (
    state.lastPressAt !== null &&
    nowMs - state.lastPressAt <= clampedWindow &&
    nowMs >= state.lastPressAt
  ) {
    return {
      triggered: true,
      armed: false,
      nextState: { lastPressAt: null },
    };
  }

  return {
    triggered: false,
    armed: true,
    nextState: { lastPressAt: nowMs },
  };
}
