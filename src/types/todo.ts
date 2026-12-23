export type TriggerKey = 'Space' | 'KeyV' | 'ShiftRight';
export type TaskSource = 'manual' | 'voice';

export interface UserPreferences {
  doublePressEnabled: boolean;
  doublePressWindowMs: number;
  triggerKey: TriggerKey;
  activeBoardId: string;
}

export interface TodoBoard {
  id: string;
  ownerId: string;
  title: string;
  sortOrder: number;
  source: TaskSource;
  createdAt?: number;
  updatedAt?: number;
}

export interface TodoItem {
  id: string;
  ownerId: string;
  boardId: string;
  text: string;
  order: number;
  completed: boolean;
  source: TaskSource;
  createdAt?: number;
  updatedAt?: number;
}

export interface ParsedVoiceResponse {
  transcript: string;
  action: 'create_list' | 'append_list';
  targetBoardId: string | null;
  listTitle: string;
  items: string[];
  summary: string;
}

// Synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  ID_MAX_LEN: 128,
  DISPLAY_NAME_MAX_LEN: 100,
  EMAIL_MAX_LEN: 200,
  BOARD_TITLE_MAX_LEN: 80,
  TASK_TEXT_MAX_LEN: 280,
  DOUBLE_PRESS_MIN_MS: 200,
  DOUBLE_PRESS_MAX_MS: 1000,
} as const;
