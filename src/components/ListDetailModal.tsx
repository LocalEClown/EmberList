import React, { useEffect, useState } from 'react';
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, CheckCheck, GripVertical, Mic, Plus, Trash2, X } from 'lucide-react';
import type { TodoBoard, TodoItem } from '../types/todo';

interface SortableDetailItemProps {
  item: TodoItem;
  onToggle: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
}

const SortableDetailItem: React.FC<SortableDetailItemProps> = ({
  item,
  onToggle,
  onEdit,
  onDelete,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.text);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== item.text) {
      onEdit(item.id, trimmed);
    } else {
      setDraft(item.text);
    }
    setEditing(false);
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 rounded-xl px-2 py-1.5 border transition-colors ${
        isDragging
          ? 'opacity-50 bg-[#1e1e24] border-[#f97316]'
          : 'bg-[#121216] border-[#22222a] hover:border-[#32323d]'
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reorder "${item.text}"`}
        className="touch-none min-h-[38px] min-w-[28px] flex items-center justify-center text-[#686876] hover:text-[#f97316] cursor-grab active:cursor-grabbing rounded-lg shrink-0"
      >
        <GripVertical className="w-4 h-4" aria-hidden="true" />
      </button>

      <button
        type="button"
        role="checkbox"
        aria-checked={item.completed}
        aria-label={
          item.completed ? `Mark "${item.text}" incomplete` : `Complete "${item.text}"`
        }
        onClick={() => onToggle(item.id)}
        className="min-h-[38px] min-w-[34px] flex items-center justify-center shrink-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
      >
        <span
          className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
            item.completed
              ? 'bg-[#f97316] border-[#f97316] text-[#0e0e10]'
              : 'border-[#4a4a57] bg-[#0e0e10] hover:border-[#f97316]/80'
          }`}
        >
          {item.completed && <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />}
        </span>
      </button>

      <div className="flex-1 min-w-0">
        {editing ? (
          <input
            type="text"
            value={draft}
            maxLength={280}
            autoFocus
            aria-label={`Edit item "${item.text}"`}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
              if (e.key === 'Escape') {
                setDraft(item.text);
                setEditing(false);
              }
            }}
            className="w-full bg-[#0e0e10] border border-[#f97316] rounded-lg px-2.5 py-1 text-sm text-[#f4f4f5] focus:outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(item.text);
              setEditing(true);
            }}
            className={`w-full text-left py-1 text-sm leading-snug break-words focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] rounded ${
              item.completed ? 'line-through text-[#71717a]' : 'text-[#f4f4f5]'
            }`}
          >
            {item.text}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onDelete(item.id)}
        aria-label={`Delete "${item.text}"`}
        className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#71717a] hover:text-[#fb7185] hover:bg-[#23232a] transition-colors shrink-0"
      >
        <Trash2 className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};

interface ListDetailModalProps {
  board: TodoBoard | null;
  items: TodoItem[];
  onClose: () => void;
  onRenameBoard: (boardId: string, title: string) => void;
  onDeleteBoard: (boardId: string) => void;
  onAddItem: (boardId: string, text: string) => void;
  onToggleItem: (itemId: string) => void;
  onEditItem: (itemId: string, text: string) => void;
  onDeleteItem: (itemId: string) => void;
  onReorderItems: (boardId: string, activeId: string, overId: string) => void;
  onClearCompleted: (boardId: string) => void;
  onStartVoiceForBoard: (boardId: string) => void;
}

export const ListDetailModal: React.FC<ListDetailModalProps> = ({
  board,
  items,
  onClose,
  onRenameBoard,
  onDeleteBoard,
  onAddItem,
  onToggleItem,
  onEditItem,
  onDeleteItem,
  onReorderItems,
  onClearCompleted,
  onStartVoiceForBoard,
}) => {
  const [titleDraft, setTitleDraft] = useState(board?.title ?? '');
  const [newItemText, setNewItemText] = useState('');

  useEffect(() => {
    setTitleDraft(board?.title ?? '');
    setNewItemText('');
  }, [board?.id, board?.title]);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 120, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  if (!board) return null;

  const completedCount = items.filter((i) => i.completed).length;

  const commitTitle = () => {
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== board.title) {
      onRenameBoard(board.id, trimmed);
    } else {
      setTitleDraft(board.title);
    }
  };

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newItemText.trim();
    if (!trimmed) return;
    onAddItem(board.id, trimmed);
    setNewItemText('');
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    onReorderItems(board.id, String(active.id), String(over.id));
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="list-detail-title"
      data-testid="list-detail-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-xl max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#16161b] border border-[#2a2a33] shadow-2xl overflow-hidden">
        {/* Top Grabber on mobile */}
        <div className="sm:hidden pt-3 pb-1 flex justify-center shrink-0">
          <span className="w-10 h-1 rounded-full bg-[#32323c]" aria-hidden="true" />
        </div>

        {/* Editable Title Header */}
        <div className="px-5 pt-4 pb-3 border-b border-[#23232b] flex items-center gap-3 shrink-0">
          <label htmlFor="list-detail-title" className="sr-only">
            List title
          </label>
          <input
            id="list-detail-title"
            type="text"
            value={titleDraft}
            maxLength={80}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={commitTitle}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitTitle();
                (e.target as HTMLInputElement).blur();
              }
            }}
            className="flex-1 min-w-0 bg-transparent font-display text-xl font-bold tracking-tight text-[#f4f4f5] focus:outline-none focus:ring-2 focus:ring-[#f97316] rounded-lg px-1.5 py-0.5 -ml-1.5"
          />

          <button
            type="button"
            onClick={() => onStartVoiceForBoard(board.id)}
            aria-label={`Add items to ${board.title} by voice`}
            className="min-h-[42px] px-3 rounded-xl bg-[#f97316] hover:bg-[#fb923c] text-[#0e0e10] font-semibold text-xs flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Mic className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Voice Add</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close list editor"
            className="min-h-[42px] min-w-[42px] rounded-xl text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#222229] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Add Item Row */}
        <form
          onSubmit={handleAddSubmit}
          className="px-5 py-3.5 border-b border-[#202028] flex items-center gap-2 shrink-0"
        >
          <label htmlFor="detail-add-item" className="sr-only">
            Add item to {board.title}
          </label>
          <input
            id="detail-add-item"
            type="text"
            value={newItemText}
            maxLength={280}
            onChange={(e) => setNewItemText(e.target.value)}
            placeholder="Add checklist item..."
            className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#0e0e10] border border-[#2a2a33] focus:border-[#f97316] px-3.5 text-sm text-[#f4f4f5] placeholder:text-[#686876] focus:outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={!newItemText.trim()}
            aria-label="Add checklist item"
            className="min-h-[44px] px-4 rounded-xl bg-[#24242d] hover:bg-[#f97316] hover:text-[#0e0e10] disabled:opacity-40 text-[#f4f4f5] text-sm font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add</span>
          </button>
        </form>

        {/* Scrollable Full Checklist */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-2">
          {items.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#71717a]">
              No items yet. Type above or tap Voice Add to dictate tasks.
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={items.map((i) => i.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {items.map((item) => (
                    <SortableDetailItem
                      key={item.id}
                      item={item}
                      onToggle={onToggleItem}
                      onEdit={onEditItem}
                      onDelete={onDeleteItem}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-[#23232b] flex items-center justify-between gap-3 bg-[#131317] shrink-0">
          <span className="text-xs font-mono tabular-nums text-[#a1a1aa]">
            {items.length - completedCount} open · {completedCount} done
          </span>
          <div className="flex items-center gap-2">
            {completedCount > 0 && (
              <button
                type="button"
                onClick={() => onClearCompleted(board.id)}
                className="min-h-[38px] px-3 rounded-xl bg-[#1e1e24] hover:bg-[#282832] text-xs font-medium text-[#d4d4d8] flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear Done</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onDeleteBoard(board.id);
                onClose();
              }}
              aria-label={`Delete list "${board.title}"`}
              className="min-h-[38px] px-3 rounded-xl bg-transparent hover:bg-[#2a171a] border border-[#352226] text-xs font-medium text-[#fda4af] flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Delete List</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
