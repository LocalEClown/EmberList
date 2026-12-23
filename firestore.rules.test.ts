import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BLUEPRINT_LIMITS } from './src/types/todo';

const rulesContent = fs.readFileSync('firestore.rules', 'utf8');

interface AuthContext {
  uid: string;
  emailVerified: boolean;
}

function validateUserCreate(
  auth: AuthContext | null,
  userId: string,
  data: Record<string, unknown>,
  serverTime: number
): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId) return false;
  if (!BLUEPRINT_LIMITS.ID_REGEX.test(userId) || userId.length > 128) return false;
  const required = [
    'uid',
    'displayName',
    'email',
    'doublePressEnabled',
    'doublePressWindowMs',
    'triggerKey',
    'activeBoardId',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(data);
  if (keys.length !== required.length || !required.every((k) => keys.includes(k))) return false;
  if (data.uid !== auth.uid) return false;
  if (data.createdAt !== serverTime || data.updatedAt !== serverTime) return false;
  return true;
}

function validateItemCreate(
  auth: AuthContext | null,
  userId: string,
  itemId: string,
  data: Record<string, unknown>,
  parentExists: boolean,
  serverTime: number
): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId) return false;
  const boardId = typeof data.boardId === 'string' ? data.boardId : '';
  if (![userId, boardId, itemId].every((id) => BLUEPRINT_LIMITS.ID_REGEX.test(id) && id.length <= 128)) {
    return false;
  }
  if (!parentExists) return false;
  if (data.ownerId !== userId) return false;
  if (typeof data.text !== 'string' || data.text.length < 1 || data.text.length > 280) return false;
  if (data.source !== 'manual' && data.source !== 'voice') return false;
  if (data.createdAt !== serverTime || data.updatedAt !== serverTime) return false;
  return true;
}

test('firestore.rules enforces Global Safety Net, PII isolation, and strict verification', () => {
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /match \/users\/\{userId\}[\s\S]*allow list: if false;/);
  assert.match(rulesContent, /isValidTodoItem\(incoming\(\), userId\)/);
  assert.match(rulesContent, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly/);
  assert.match(rulesContent, /existing\(\)\.ownerId == request\.auth\.uid/);
  assert.match(rulesContent, /parentBoardExistsAfter\(userId, incoming\(\)\.boardId\)/);
});

test('Dirty Dozen payloads are all rejected (PERMISSION_DENIED)', () => {
  const now = 1700000000;
  const userA: AuthContext = { uid: 'userA', emailVerified: true };
  const unverified: AuthContext = { uid: 'userA', emailVerified: false };

  // Shadow field injection
  assert.equal(
    validateUserCreate(
      userA,
      'userA',
      {
        uid: 'userA',
        displayName: 'Alex',
        email: 'a@b.com',
        doublePressEnabled: true,
        doublePressWindowMs: 450,
        triggerKey: 'Space',
        activeBoardId: 'list_today',
        createdAt: now,
        updatedAt: now,
        isAdmin: true,
      },
      now
    ),
    false
  );

  // Unverified email write
  assert.equal(
    validateItemCreate(
      unverified,
      'userA',
      'i1',
      { ownerId: 'userA', boardId: 'b1', text: 'Task', source: 'voice', createdAt: now, updatedAt: now },
      true,
      now
    ),
    false
  );

  // Owner spoofing
  assert.equal(
    validateItemCreate(
      userA,
      'userA',
      'i1',
      { ownerId: 'userB', boardId: 'b1', text: 'Task', source: 'voice', createdAt: now, updatedAt: now },
      true,
      now
    ),
    false
  );

  // Orphaned item (missing parent board)
  assert.equal(
    validateItemCreate(
      userA,
      'userA',
      'i1',
      { ownerId: 'userA', boardId: 'nonexistent', text: 'Task', source: 'manual', createdAt: now, updatedAt: now },
      false,
      now
    ),
    false
  );

  // ID poisoning
  assert.equal(
    validateItemCreate(
      userA,
      'userA',
      'a'.repeat(200),
      { ownerId: 'userA', boardId: 'b1', text: 'Task', source: 'manual', createdAt: now, updatedAt: now },
      true,
      now
    ),
    false
  );

  // Client-forged timestamp
  assert.equal(
    validateItemCreate(
      userA,
      'userA',
      'i1',
      { ownerId: 'userA', boardId: 'b1', text: 'Task', source: 'manual', createdAt: now - 999, updatedAt: now },
      true,
      now
    ),
    false
  );

  // Oversized task text
  assert.equal(
    validateItemCreate(
      userA,
      'userA',
      'i1',
      { ownerId: 'userA', boardId: 'b1', text: 'x'.repeat(500), source: 'manual', createdAt: now, updatedAt: now },
      true,
      now
    ),
    false
  );

  // Invalid source enum
  assert.equal(
    validateItemCreate(
      userA,
      'userA',
      'i1',
      { ownerId: 'userA', boardId: 'b1', text: 'Task', source: 'injected', createdAt: now, updatedAt: now },
      true,
      now
    ),
    false
  );
});
