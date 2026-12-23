import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  rectSortingStrategy,
  SortableContext,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { Download, Plus } from 'lucide-react';
import { AccountSyncModal } from './components/AccountSyncModal';
import { DoublePressButton } from './components/DoublePressButton';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HeaderBar } from './components/HeaderBar';
import { KeepListCard } from './components/KeepListCard';
import { ListDetailModal } from './components/ListDetailModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { VoiceCaptureSheet } from './components/VoiceCaptureSheet';
import { WidgetAndTriggerModal } from './components/WidgetAndTriggerModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useTodoStore } from './hooks/useTodoStore';
import { useVoiceCapture } from './hooks/useVoiceCapture';
import type { ParsedVoiceResponse } from './types/todo';
import {
  CARD_PREVIEW_LIMIT,
  evaluateDoublePress,
  getBoardItems,
  getCardPreview,
  type DoublePressState,
} from './utils/todoLogic';

function EmberListWorkspace() {
  const store = useTodoStore();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [openBoardId, setOpenBoardId] = useState<string | null>(null);
  const [voiceTargetBoardId, setVoiceTargetBoardId] = useState<string | null>(null);
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);
  const [triggerModalOpen, setTriggerModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeDragId, setActiveDragId] = useState<string | null>(null);
  const [doublePressArmed, setDoublePressArmed] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const doublePressStateRef = useRef<DoublePressState>({ lastPressAt: null });
  const armTimeoutRef = useRef<number | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = window.setTimeout(() => setToastMessage(null), 3400);
  }, []);

  const handleListParsed = useCallback(
    async (result: ParsedVoiceResponse) => {
      if (result.action === 'append_list' && result.targetBoardId) {
        await store.addItemsToBoard(result.targetBoardId, result.items, 'voice');
      } else {
        await store.createListWithItems(result.listTitle, result.items, 'voice');
      }
      showToast(result.summary);
    },
    [store, showToast]
  );

  const voice = useVoiceCapture({
    existingLists: store.boards,
    targetBoardId: voiceTargetBoardId,
    onListParsed: handleListParsed,
  });

  const launchInstantListening = useCallback(
    (targetId: string | null = null) => {
      setVoiceTargetBoardId(targetId);
      setVoiceSheetOpen(true);
      voice.startListening();
    },
    [voice]
  );

  // Support Android Home Screen Shortcut launch (`/?voice=1`)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('voice') === '1') {
      setVoiceTargetBoardId(null);
      setVoiceSheetOpen(true);
      voice.startListening();
      params.delete('voice');
      const nextUrl = params.toString()
        ? `${window.location.pathname}?${params.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, '', nextUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleVoiceTriggerPress = useCallback(() => {
    if (voice.status === 'listening') {
      voice.stopListening(true);
      return;
    }

    const res = evaluateDoublePress(
      doublePressStateRef.current,
      Date.now(),
      store.preferences.doublePressEnabled,
      store.preferences.doublePressWindowMs
    );
    doublePressStateRef.current = res.nextState;

    if (armTimeoutRef.current) {
      window.clearTimeout(armTimeoutRef.current);
      armTimeoutRef.current = null;
    }

    if (res.triggered) {
      setDoublePressArmed(false);
      launchInstantListening(openBoardId);
    } else if (res.armed) {
      setDoublePressArmed(true);
      armTimeoutRef.current = window.setTimeout(() => {
        setDoublePressArmed(false);
        doublePressStateRef.current = { lastPressAt: null };
      }, store.preferences.doublePressWindowMs);
    }
  }, [
    voice,
    store.preferences.doublePressEnabled,
    store.preferences.doublePressWindowMs,
    launchInstantListening,
    openBoardId,
  ]);

  // Global keyboard double-press listener outside text inputs
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const target = event.target as HTMLElement | null;
      const isEditable =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);
      if (isEditable) return;

      if (event.code === store.preferences.triggerKey) {
        if (event.code === 'Space') event.preventDefault();
        handleVoiceTriggerPress();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [store.preferences.triggerKey, handleVoiceTriggerPress]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 140, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const openBoard = useMemo(
    () => (openBoardId ? store.boards.find((b) => b.id === openBoardId) ?? null : null),
    [openBoardId, store.boards]
  );

  const openBoardItems = useMemo(
    () => (openBoard ? getBoardItems(store.items, openBoard.id) : []),
    [openBoard, store.items]
  );

  const voiceTargetTitle = useMemo(() => {
    if (!voiceTargetBoardId) return null;
    return store.boards.find((b) => b.id === voiceTargetBoardId)?.title ?? null;
  }, [voiceTargetBoardId, store.boards]);

  const activeDragBoard = useMemo(
    () => (activeDragId ? store.boards.find((b) => b.id === activeDragId) ?? null : null),
    [activeDragId, store.boards]
  );

  const openTaskCount = useMemo(
    () => store.items.filter((i) => !i.completed).length,
    [store.items]
  );

  const visibleBoards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return store.boards;
    return store.boards.filter((board) => {
      if (board.title.toLowerCase().includes(q)) return true;
      return store.items.some(
        (item) => item.boardId === board.id && item.text.toLowerCase().includes(q)
      );
    });
  }, [store.boards, store.items, searchQuery]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragId(null);
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    void store.reorderBoardCards(String(active.id), String(over.id));
  };

  const handleCreateNewList = async () => {
    const created = await store.createListWithItems('New List', [], 'manual');
    if (created) {
      setOpenBoardId(created.id);
    }
  };

  return (
    <div className="min-h-dvh bg-[#0e0e10] text-[#f4f4f5] flex flex-col">
      <HeaderBar
        user={store.user}
        searchQuery={searchQuery}
        searchOpen={searchOpen}
        onToggleSearch={() => setSearchOpen((prev) => !prev)}
        onSearchChange={setSearchQuery}
        onOpenTriggerSettings={() => setTriggerModalOpen(true)}
        onOpenAccount={() => setAccountModalOpen(true)}
      />

      <OfflineIndicator />

      <main className="flex-1 max-w-[540px] w-full mx-auto px-3 pt-3 pb-24">
        {/* Optional PWA install banner if browser offers install */}
        {!isInstalled && isInstallable && (
          <div className="mb-3 flex justify-end">
            <button
              type="button"
              onClick={() => void install()}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#191920] hover:bg-[#24242d] border border-[#2b2b34] text-xs font-medium text-[#f4f4f5] flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#f97316]" aria-hidden="true" />
              <span>Install App</span>
            </button>
          </div>
        )}

        {/* Transient Action Confirmation */}
        {toastMessage && (
          <div
            role="status"
            className="mb-3 px-3.5 py-2 rounded-lg bg-[#221810] border border-[#f97316]/40 text-xs text-[#fdba74]"
          >
            {toastMessage}
          </div>
        )}

        {/* Uniform Square 2-Column Google Keep-Style Todo List Grid */}
        {visibleBoards.length === 0 ? (
          <div className="rounded-[6px] bg-[#141418] border border-dashed border-[#2b2b34] py-14 px-6 text-center space-y-3">
            <p className="font-display text-base font-medium text-[#f4f4f5]">
              {searchQuery.trim() ? 'No matching lists' : 'No todo lists yet'}
            </p>
            <p className="text-xs text-[#a1a1aa] max-w-xs mx-auto">
              {searchQuery.trim()
                ? 'Try another keyword or clear your search.'
                : 'Double-press Speak below to dictate a list, or tap Take a list to start typing.'}
            </p>
            {!searchQuery.trim() && (
              <button
                type="button"
                onClick={() => void handleCreateNewList()}
                className="min-h-[40px] px-4 rounded-[6px] bg-[#f97316] hover:bg-[#fb923c] text-[#0e0e10] font-semibold text-xs inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Create First List</span>
              </button>
            )}
          </div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={visibleBoards.map((b) => b.id)}
              strategy={rectSortingStrategy}
            >
              <div
                data-testid="keep-list-grid"
                className="grid grid-cols-2 gap-2 sm:gap-2.5"
              >
                {visibleBoards.map((board) => (
                  <KeepListCard
                    key={board.id}
                    board={board}
                    allItems={store.items}
                    onOpenBoard={(id) => setOpenBoardId(id)}
                    onToggleItem={(itemId) => void store.toggleItem(itemId)}
                  />
                ))}
              </div>
            </SortableContext>

            <DragOverlay>
              {activeDragBoard ? (
                <div className="aspect-square rounded-[6px] bg-[#1e1e25] border-2 border-[#f97316] p-3.5 shadow-2xl flex flex-col overflow-hidden">
                  <p className="font-display text-[15px] font-medium text-[#f4f4f6] line-clamp-2 mb-2">
                    {activeDragBoard.title}
                  </p>
                  <div className="space-y-1.5 text-[12.5px] text-[#a1a1af]">
                    {getCardPreview(store.items, activeDragBoard.id, CARD_PREVIEW_LIMIT).previewItems.map(
                      (item) => (
                        <p key={item.id} className="line-clamp-2 leading-[1.34]">
                          {item.text}
                        </p>
                      )
                    )}
                  </div>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
        )}
      </main>

      {/* Keep-Style Bottom Dock with Double-Press Voice Trigger */}
      <DoublePressButton
        doublePressEnabled={store.preferences.doublePressEnabled}
        triggerKey={store.preferences.triggerKey}
        armed={doublePressArmed}
        listening={voice.status === 'listening'}
        onPress={handleVoiceTriggerPress}
        onCreateNewList={() => void handleCreateNewList()}
      />

      {/* Full List Editor Modal */}
      <ListDetailModal
        board={openBoard}
        items={openBoardItems}
        onClose={() => setOpenBoardId(null)}
        onRenameBoard={(id, title) => void store.renameBoard(id, title)}
        onDeleteBoard={(id) => void store.deleteBoard(id)}
        onAddItem={(boardId, text) => void store.addItemsToBoard(boardId, [text], 'manual')}
        onToggleItem={(itemId) => void store.toggleItem(itemId)}
        onEditItem={(itemId, text) => void store.editItemText(itemId, text)}
        onDeleteItem={(itemId) => void store.deleteItem(itemId)}
        onReorderItems={(boardId, activeId, overId) =>
          void store.reorderListItems(boardId, activeId, overId)
        }
        onClearCompleted={(boardId) => void store.clearCompletedInBoard(boardId)}
        onStartVoiceForBoard={(boardId) => launchInstantListening(boardId)}
      />

      {/* Voice Capture Sheet */}
      <VoiceCaptureSheet
        open={voiceSheetOpen}
        status={voice.status}
        transcript={voice.transcript}
        errorMessage={voice.errorMessage}
        lastSummary={voice.lastSummary}
        targetListTitle={voiceTargetTitle}
        onClose={() => {
          voice.reset();
          setVoiceSheetOpen(false);
          setVoiceTargetBoardId(null);
        }}
        onStartListening={voice.startListening}
        onStopListening={() => voice.stopListening(true)}
        onSubmitText={async (text) => {
          await voice.submitCommandText(text);
        }}
      />

      {/* Double-Press & Home Screen Widget Modal */}
      <WidgetAndTriggerModal
        open={triggerModalOpen}
        onClose={() => setTriggerModalOpen(false)}
        preferences={store.preferences}
        onUpdatePreferences={(patch) => void store.updatePreferences(patch)}
        listCount={store.boards.length}
        openTaskCount={openTaskCount}
        onLaunchVoiceFromWidget={() => launchInstantListening(null)}
      />

      {/* Account Sync Modal */}
      <AccountSyncModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        user={store.user}
        authError={store.authError}
        syncLoading={store.syncLoading}
        syncNotice={store.syncNotice}
        listCount={store.boards.length}
        onSignIn={store.signInWithGoogle}
        onSignOut={store.signOutUser}
        onImportLocal={store.importLocalToCloud}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EmberListWorkspace />
    </ErrorBoundary>
  );
}
