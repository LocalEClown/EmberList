import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BLUEPRINT_LIMITS,
  type TaskSource,
  type TodoBoard,
  type TodoItem,
  type UserPreferences,
} from '../types/todo';
import {
  clampDoublePressWindow,
  createStarterBoards,
  createStarterItems,
  DEFAULT_PREFERENCES,
  generateSafeId,
  getNextOrderForBoard,
  getSortedBoards,
  isValidBlueprintId,
  isValidTriggerKey,
  reorderBoards,
  reorderItemsInBoard,
  sanitizeBoardTitle,
  sanitizeTaskText,
} from '../utils/todoLogic';

const STORAGE_KEYS = {
  BOARDS: 'emberlist_keep_boards_v2',
  ITEMS: 'emberlist_keep_items_v2',
  PREFS: 'emberlist_keep_prefs_v2',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore restricted frame storage errors
  }
}

export function useTodoStore() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [boards, setBoards] = useState<TodoBoard[]>(() =>
    getSortedBoards(readStorage(STORAGE_KEYS.BOARDS, createStarterBoards('local')))
  );
  const [items, setItems] = useState<TodoItem[]>(() =>
    readStorage(STORAGE_KEYS.ITEMS, createStarterItems('local'))
  );
  const [preferences, setPreferences] = useState<UserPreferences>(() =>
    readStorage(STORAGE_KEYS.PREFS, DEFAULT_PREFERENCES)
  );

  const initializedUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user && authReady) writeStorage(STORAGE_KEYS.BOARDS, boards);
  }, [boards, user, authReady]);

  useEffect(() => {
    if (!user && authReady) writeStorage(STORAGE_KEYS.ITEMS, items);
  }, [items, user, authReady]);

  useEffect(() => {
    if (!user && authReady) writeStorage(STORAGE_KEYS.PREFS, preferences);
  }, [preferences, user, authReady]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        initializedUidRef.current = null;
        setBoards(getSortedBoards(readStorage(STORAGE_KEYS.BOARDS, createStarterBoards('local'))));
        setItems(readStorage(STORAGE_KEYS.ITEMS, createStarterItems('local')));
        setPreferences(readStorage(STORAGE_KEYS.PREFS, DEFAULT_PREFERENCES));
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid ?? null;

  // Bootstrap user profile & starter cards once on first cloud login
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    if (initializedUidRef.current === uid) return;
    initializedUidRef.current = uid;

    let cancelled = false;
    const bootstrapUserCloud = async () => {
      setSyncLoading(true);
      const userPath = `users/${uid}`;
      try {
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
          const data = userSnap.data();
          if (!cancelled) {
            setPreferences({
              doublePressEnabled:
                typeof data.doublePressEnabled === 'boolean'
                  ? data.doublePressEnabled
                  : DEFAULT_PREFERENCES.doublePressEnabled,
              doublePressWindowMs: clampDoublePressWindow(
                typeof data.doublePressWindowMs === 'number'
                  ? data.doublePressWindowMs
                  : DEFAULT_PREFERENCES.doublePressWindowMs
              ),
              triggerKey: isValidTriggerKey(String(data.triggerKey))
                ? (data.triggerKey as UserPreferences['triggerKey'])
                : DEFAULT_PREFERENCES.triggerKey,
              activeBoardId: isValidBlueprintId(String(data.activeBoardId))
                ? String(data.activeBoardId)
                : DEFAULT_PREFERENCES.activeBoardId,
            });
          }
        } else {
          await setDoc(userRef, {
            uid,
            displayName: (user.displayName ?? 'EmberList User').slice(
              0,
              BLUEPRINT_LIMITS.DISPLAY_NAME_MAX_LEN
            ),
            email: (user.email ?? '').slice(0, BLUEPRINT_LIMITS.EMAIL_MAX_LEN),
            doublePressEnabled: preferences.doublePressEnabled,
            doublePressWindowMs: clampDoublePressWindow(preferences.doublePressWindowMs),
            triggerKey: preferences.triggerKey,
            activeBoardId: 'list_today',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const existingBoardsSnap = await getDocs(
          query(collection(db, 'users', uid, 'boards'), where('ownerId', '==', uid), limit(50))
        );
        if (existingBoardsSnap.empty) {
          const starterBoards = createStarterBoards(uid).slice(0, 2);
          const starterBoardIds = new Set(starterBoards.map((b) => b.id));
          const starterItems = createStarterItems(uid)
            .filter((i) => starterBoardIds.has(i.boardId))
            .slice(0, 8);

          const batch = writeBatch(db);
          for (const b of starterBoards) {
            batch.set(doc(db, 'users', uid, 'boards', b.id), {
              ownerId: uid,
              title: b.title,
              sortOrder: b.sortOrder,
              source: b.source,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          for (const item of starterItems) {
            batch.set(doc(db, 'users', uid, 'items', item.id), {
              ownerId: uid,
              boardId: item.boardId,
              text: item.text,
              order: item.order,
              completed: item.completed,
              source: item.source,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      } catch (error) {
        if (!cancelled) handleFirestoreError(error, OperationType.WRITE, userPath);
      } finally {
        if (!cancelled) setSyncLoading(false);
      }
    };

    bootstrapUserCloud();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, user]);

  // Live Firestore listener for all user's todo list cards
  useEffect(() => {
    if (!authReady || !uid) return;
    const boardsPath = `users/${uid}/boards`;
    const q = query(
      collection(db, 'users', uid, 'boards'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const nextBoards: TodoBoard[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId),
              title: String(data.title),
              sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 1000,
              source: (data.source === 'voice' ? 'voice' : 'manual') as TaskSource,
            };
          })
          .sort((a, b) => a.sortOrder - b.sortOrder);
        setBoards(nextBoards);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, boardsPath);
      }
    );
    return unsub;
  }, [authReady, uid]);

  // Live Firestore listener for all user's checklist items (powers every card preview!)
  useEffect(() => {
    if (!authReady || !uid) return;
    const itemsPath = `users/${uid}/items`;
    const q = query(
      collection(db, 'users', uid, 'items'),
      where('ownerId', '==', uid),
      limit(250)
    );
    const unsub = onSnapshot(
      q,
      (snapshot) => {
        const nextItems: TodoItem[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId),
              boardId: String(data.boardId),
              text: String(data.text),
              order: typeof data.order === 'number' ? data.order : 1000,
              completed: Boolean(data.completed),
              source: (data.source === 'voice' ? 'voice' : 'manual') as TaskSource,
            };
          })
          .sort((a, b) => a.order - b.order);
        setItems(nextItems);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, itemsPath);
      }
    );
    return unsub;
  }, [authReady, uid]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setSyncNotice('Connected to Google. Lists now sync across devices.');
    } catch (error: unknown) {
      setAuthError(error instanceof Error ? error.message : 'Google sign-in failed.');
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      await signOut(auth);
      setSyncNotice('Signed out. Switched back to local device lists.');
    } catch (error: unknown) {
      setAuthError(error instanceof Error ? error.message : 'Sign-out failed.');
    }
  }, []);

  const importLocalToCloud = useCallback(async () => {
    if (!uid) return;
    const localBoards = readStorage<TodoBoard[]>(STORAGE_KEYS.BOARDS, []);
    const localItems = readStorage<TodoItem[]>(STORAGE_KEYS.ITEMS, []);
    if (localBoards.length === 0) {
      setSyncNotice('No local lists found to import.');
      return;
    }
    const existingTitles = new Set(boards.map((b) => b.title.toLowerCase()));
    const toImport = localBoards.filter((b) => !existingTitles.has(b.title.toLowerCase())).slice(0, 10);
    if (toImport.length === 0) {
      setSyncNotice('All local lists are already synced in your cloud account.');
      return;
    }

    const path = `users/${uid}/boards`;
    try {
      setSyncLoading(true);
      const batch = writeBatch(db);
      let nextSort = (boards.length + 1) * 1000;
      for (const lb of toImport) {
        const newBoardId = generateSafeId('list');
        batch.set(doc(db, 'users', uid, 'boards', newBoardId), {
          ownerId: uid,
          title: sanitizeBoardTitle(lb.title) || 'Imported List',
          sortOrder: nextSort,
          source: lb.source === 'voice' ? 'voice' : 'manual',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        nextSort += 1000;

        const lbItems = localItems.filter((i) => i.boardId === lb.id).slice(0, 30);
        let order = 1000;
        for (const li of lbItems) {
          const cleanText = sanitizeTaskText(li.text);
          if (!cleanText) continue;
          const newItemId = generateSafeId('item');
          batch.set(doc(db, 'users', uid, 'items', newItemId), {
            ownerId: uid,
            boardId: newBoardId,
            text: cleanText,
            order,
            completed: Boolean(li.completed),
            source: li.source === 'voice' ? 'voice' : 'manual',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          order += 1000;
        }
      }
      await batch.commit();
      setSyncNotice(`Imported ${toImport.length} local ${toImport.length === 1 ? 'list' : 'lists'} to cloud.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      setSyncLoading(false);
    }
  }, [uid, boards]);

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next: UserPreferences = {
        ...preferences,
        ...patch,
        doublePressWindowMs: clampDoublePressWindow(
          patch.doublePressWindowMs ?? preferences.doublePressWindowMs
        ),
        triggerKey:
          patch.triggerKey && isValidTriggerKey(patch.triggerKey)
            ? patch.triggerKey
            : preferences.triggerKey,
        activeBoardId:
          patch.activeBoardId && isValidBlueprintId(patch.activeBoardId)
            ? patch.activeBoardId
            : preferences.activeBoardId,
      };
      setPreferences(next);

      if (uid) {
        const path = `users/${uid}`;
        try {
          await updateDoc(doc(db, 'users', uid), {
            doublePressEnabled: next.doublePressEnabled,
            doublePressWindowMs: next.doublePressWindowMs,
            triggerKey: next.triggerKey,
            activeBoardId: next.activeBoardId,
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, path);
        }
      }
    },
    [preferences, uid]
  );

  /**
   * Creates a new todo list card at the top of the 2-column grid (optionally pre-populated with items).
   */
  const createListWithItems = useCallback(
    async (
      rawTitle: string,
      rawItems: string[] = [],
      source: TaskSource = 'manual'
    ): Promise<TodoBoard | null> => {
      const title = sanitizeBoardTitle(rawTitle) || 'Untitled List';
      const id = generateSafeId('list');
      const sorted = getSortedBoards(boards);
      const minSort = sorted.length > 0 ? sorted[0].sortOrder : 2000;
      const newSortOrder = minSort > 10 ? Math.floor(minSort / 2) : 500;
      const now = Date.now();

      const newBoard: TodoBoard = {
        id,
        ownerId: uid ?? 'local',
        title,
        sortOrder: newSortOrder,
        source,
        createdAt: now,
        updatedAt: now,
      };

      const cleanTexts = rawItems
        .map((t) => sanitizeTaskText(t))
        .filter((t) => t.length > 0)
        .slice(0, 20);

      const createdItems: TodoItem[] = cleanTexts.map((text, idx) => ({
        id: generateSafeId('item'),
        ownerId: uid ?? 'local',
        boardId: id,
        text,
        order: (idx + 1) * 1000,
        completed: false,
        source,
        createdAt: now,
        updatedAt: now,
      }));

      // If sortOrder would collide/drop too low, normalize all board sortOrders cleanly
      const needsRebalance = minSort <= 10;

      if (!uid) {
        setBoards((prev) => {
          const next = [newBoard, ...getSortedBoards(prev)];
          return next.map((b, i) => ({ ...b, sortOrder: (i + 1) * 1000 }));
        });
        if (createdItems.length > 0) {
          setItems((prev) => [...prev, ...createdItems]);
        }
        return newBoard;
      }

      const path = `users/${uid}/boards/${id}`;
      try {
        const batch = writeBatch(db);
        const targetSort = needsRebalance ? 1000 : newSortOrder;
        batch.set(doc(db, 'users', uid, 'boards', id), {
          ownerId: uid,
          title,
          sortOrder: targetSort,
          source,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        if (needsRebalance) {
          sorted.forEach((b, idx) => {
            batch.update(doc(db, 'users', uid, 'boards', b.id), {
              sortOrder: (idx + 2) * 1000,
              updatedAt: serverTimestamp(),
            });
          });
        }

        for (const item of createdItems) {
          batch.set(doc(db, 'users', uid, 'items', item.id), {
            ownerId: uid,
            boardId: id,
            text: item.text,
            order: item.order,
            completed: false,
            source: item.source,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        return newBoard;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [boards, uid]
  );

  const renameBoard = useCallback(
    async (boardId: string, rawTitle: string) => {
      const title = sanitizeBoardTitle(rawTitle);
      if (!title) return;
      const existing = boards.find((b) => b.id === boardId);
      if (!existing || existing.title === title) return;

      setBoards((prev) => prev.map((b) => (b.id === boardId ? { ...b, title } : b)));

      if (!uid) return;
      const path = `users/${uid}/boards/${boardId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'boards', boardId), {
          title,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [boards, uid]
  );

  const reorderBoardCards = useCallback(
    async (activeId: string, overId: string) => {
      const { nextBoards, changedBoards } = reorderBoards(boards, activeId, overId);
      if (changedBoards.length === 0) return;

      setBoards(nextBoards);

      if (!uid) return;
      const path = `users/${uid}/boards`;
      try {
        const batch = writeBatch(db);
        for (const b of changedBoards) {
          batch.update(doc(db, 'users', uid, 'boards', b.id), {
            sortOrder: b.sortOrder,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [boards, uid]
  );

  const deleteBoard = useCallback(
    async (boardId: string) => {
      const boardItems = items.filter((i) => i.boardId === boardId);
      setBoards((prev) => prev.filter((b) => b.id !== boardId));
      setItems((prev) => prev.filter((i) => i.boardId !== boardId));

      if (!uid) return;
      const path = `users/${uid}/boards/${boardId}`;
      try {
        const batch = writeBatch(db);
        for (const item of boardItems) {
          batch.delete(doc(db, 'users', uid, 'items', item.id));
        }
        batch.delete(doc(db, 'users', uid, 'boards', boardId));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [items, uid]
  );

  const addItemsToBoard = useCallback(
    async (boardId: string, rawTexts: string[], source: TaskSource = 'manual') => {
      const cleanTexts = rawTexts
        .map((t) => sanitizeTaskText(t))
        .filter((t) => t.length > 0)
        .slice(0, 20);
      if (cleanTexts.length === 0) return [];

      let nextOrder = getNextOrderForBoard(items, boardId);
      const now = Date.now();
      const created: TodoItem[] = cleanTexts.map((text) => {
        const order = nextOrder;
        nextOrder += 1000;
        return {
          id: generateSafeId('item'),
          ownerId: uid ?? 'local',
          boardId,
          text,
          order,
          completed: false,
          source,
          createdAt: now,
          updatedAt: now,
        };
      });

      if (!uid) {
        setItems((prev) => [...prev, ...created]);
        return created;
      }

      const path = `users/${uid}/items`;
      try {
        const batch = writeBatch(db);
        for (const item of created) {
          batch.set(doc(db, 'users', uid, 'items', item.id), {
            ownerId: uid,
            boardId: item.boardId,
            text: item.text,
            order: item.order,
            completed: false,
            source: item.source,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        return created;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [items, uid]
  );

  const toggleItem = useCallback(
    async (itemId: string) => {
      const target = items.find((i) => i.id === itemId);
      if (!target) return;
      const nextCompleted = !target.completed;
      setItems((prev) =>
        prev.map((i) => (i.id === itemId ? { ...i, completed: nextCompleted } : i))
      );

      if (!uid) return;
      const path = `users/${uid}/items/${itemId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'items', itemId), {
          completed: nextCompleted,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [items, uid]
  );

  const editItemText = useCallback(
    async (itemId: string, rawText: string) => {
      const clean = sanitizeTaskText(rawText);
      if (!clean) return;
      const target = items.find((i) => i.id === itemId);
      if (!target || target.text === clean) return;

      setItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, text: clean } : i)));

      if (!uid) return;
      const path = `users/${uid}/items/${itemId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'items', itemId), {
          text: clean,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [items, uid]
  );

  const deleteItem = useCallback(
    async (itemId: string) => {
      setItems((prev) => prev.filter((i) => i.id !== itemId));

      if (!uid) return;
      const path = `users/${uid}/items/${itemId}`;
      try {
        await deleteDoc(doc(db, 'users', uid, 'items', itemId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [uid]
  );

  const reorderListItems = useCallback(
    async (boardId: string, activeId: string, overId: string) => {
      const { nextItems, changedItems } = reorderItemsInBoard(items, boardId, activeId, overId);
      if (changedItems.length === 0) return;

      setItems(nextItems);

      if (!uid) return;
      const path = `users/${uid}/items`;
      try {
        const batch = writeBatch(db);
        for (const item of changedItems) {
          batch.update(doc(db, 'users', uid, 'items', item.id), {
            order: item.order,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [items, uid]
  );

  const clearCompletedInBoard = useCallback(
    async (boardId: string) => {
      const done = items.filter((i) => i.boardId === boardId && i.completed);
      if (done.length === 0) return;

      setItems((prev) => prev.filter((i) => !(i.boardId === boardId && i.completed)));

      if (!uid) return;
      const path = `users/${uid}/items`;
      try {
        const batch = writeBatch(db);
        for (const item of done) {
          batch.delete(doc(db, 'users', uid, 'items', item.id));
        }
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [items, uid]
  );

  return {
    user,
    authReady,
    authError,
    syncLoading,
    syncNotice,
    boards: getSortedBoards(boards),
    items,
    preferences,
    signInWithGoogle,
    signOutUser,
    importLocalToCloud,
    updatePreferences,
    createListWithItems,
    renameBoard,
    reorderBoardCards,
    deleteBoard,
    addItemsToBoard,
    toggleItem,
    editItemText,
    deleteItem,
    reorderListItems,
    clearCompletedInBoard,
  };
}
