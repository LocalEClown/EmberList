import React, { useLayoutEffect, useRef, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, GripVertical } from 'lucide-react';
import type { TodoBoard, TodoItem } from '../types/todo';
import { CARD_PREVIEW_LIMIT, getCardPreview } from '../utils/todoLogic';

interface KeepListCardProps {
  board: TodoBoard;
  allItems: TodoItem[];
  onOpenBoard: (boardId: string) => void;
  onToggleItem: (itemId: string) => void;
}

export const KeepListCard: React.FC<KeepListCardProps> = ({
  board,
  allItems,
  onOpenBoard,
  onToggleItem,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: board.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const { previewItems, remainingCount } = getCardPreview(
    allItems,
    board.id,
    CARD_PREVIEW_LIMIT
  );

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const [fittingCount, setFittingCount] = useState<number>(previewItems.length);

  // Measure which preview items fit completely inside the square card so no line is ever half-clipped
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const list = listRef.current;
    if (!body || !list) return;

    const computeFit = () => {
      const items = Array.from(list.children) as HTMLElement[];
      if (items.length === 0) {
        setFittingCount(0);
        return;
      }

      const computedGap = parseFloat(getComputedStyle(list).rowGap || '4') || 4;
      const availableWithoutEllipsis = body.clientHeight - 10;
      const availableWithEllipsis = body.clientHeight - 28;

      let fitAll = 0;
      let usedAll = 0;
      for (const el of items) {
        const nextUsed = usedAll + (fitAll > 0 ? computedGap : 0) + el.offsetHeight;
        if (nextUsed <= availableWithoutEllipsis) {
          usedAll = nextUsed;
          fitAll += 1;
        } else {
          break;
        }
      }

      if (fitAll === items.length && remainingCount === 0) {
        setFittingCount(items.length);
        return;
      }

      let fitWithDots = 0;
      let usedDots = 0;
      for (const el of items) {
        const nextUsed = usedDots + (fitWithDots > 0 ? computedGap : 0) + el.offsetHeight;
        if (nextUsed <= availableWithEllipsis) {
          usedDots = nextUsed;
          fitWithDots += 1;
        } else {
          break;
        }
      }

      setFittingCount(Math.max(1, fitWithDots));
    };

    computeFit();
    const observer = new ResizeObserver(computeFit);
    observer.observe(body);
    return () => observer.disconnect();
  }, [previewItems, remainingCount]);

  const hasHiddenItems = remainingCount > 0 || fittingCount < previewItems.length;

  return (
    <article
      ref={setNodeRef}
      style={style}
      data-testid={`list-card-${board.id}`}
      data-list-card="true"
      className={`group relative aspect-square min-w-0 flex flex-col overflow-hidden rounded-[6px] bg-[#18181d] border transition-colors ${
        isDragging
          ? 'opacity-45 border-[#f97316] shadow-xl'
          : 'border-[#2c2c36] hover:border-[#f97316]/60'
      }`}
    >
      {/* Card Header: Crisp Keep-style medium-weight title + subtle drag grip */}
      <div className="px-3 sm:px-3.5 pt-2.5 sm:pt-3.5 pb-1.5 sm:pb-2 flex items-start justify-between gap-1 shrink-0">
        <button
          type="button"
          onClick={() => onOpenBoard(board.id)}
          aria-label={`Open list "${board.title}"`}
          className="flex-1 min-w-0 text-left font-display text-[14.5px] sm:text-[15.5px] font-medium leading-[1.28] tracking-[-0.01em] text-[#f4f4f6] group-hover:text-[#fb923c] transition-colors line-clamp-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] rounded-[3px]"
        >
          {board.title}
        </button>

        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Drag list "${board.title}"`}
          title="Drag to reorder list"
          className="touch-none min-h-[24px] min-w-[20px] -mt-0.5 -mr-1.5 flex items-center justify-center rounded text-[#3f3f4a] hover:text-[#f97316] group-hover:text-[#6e6e7c] cursor-grab active:cursor-grabbing shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
        >
          <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Card Body: Soft, airy Keep-style multi-line checklist items */}
      <div
        ref={bodyRef}
        className="flex-1 min-h-0 px-3 sm:px-3.5 pb-2.5 sm:pb-3 flex flex-col overflow-hidden"
      >
        {previewItems.length > 0 && (
          <ul ref={listRef} className="relative space-y-1 sm:space-y-1.5">
            {previewItems.map((item, idx) => {
              const hidden = idx >= fittingCount;
              return (
                <li
                  key={item.id}
                  aria-hidden={hidden || undefined}
                  className={`flex items-start gap-2 min-w-0 ${
                    hidden ? 'invisible pointer-events-none absolute left-0 right-0' : ''
                  }`}
                >
                  <button
                    type="button"
                    role="checkbox"
                    tabIndex={hidden ? -1 : 0}
                    aria-checked={item.completed}
                    aria-label={
                      item.completed
                        ? `Mark "${item.text}" incomplete`
                        : `Complete "${item.text}"`
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleItem(item.id);
                    }}
                    className="mt-[2.5px] sm:mt-[3px] w-3.5 h-3.5 flex items-center justify-center shrink-0 rounded-[2px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
                  >
                    <span
                      className={`w-[12px] h-[12px] rounded-[2px] border flex items-center justify-center transition-colors ${
                        item.completed
                          ? 'bg-[#f97316] border-[#f97316] text-[#0e0e10]'
                          : 'border-[#666674] bg-transparent hover:border-[#f97316]/80'
                      }`}
                    >
                      {item.completed && <Check className="w-2.5 h-2.5 stroke-[3]" aria-hidden="true" />}
                    </span>
                  </button>
                  <button
                    type="button"
                    tabIndex={hidden ? -1 : 0}
                    onClick={() => onOpenBoard(board.id)}
                    className={`flex-1 min-w-0 text-left font-sans text-[12px] sm:text-[13px] font-normal leading-[1.34] line-clamp-2 focus-visible:outline-none ${
                      item.completed ? 'line-through text-[#636370]' : 'text-[#a1a1af]'
                    }`}
                  >
                    {item.text}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {hasHiddenItems && (
          <button
            type="button"
            onClick={() => onOpenBoard(board.id)}
            aria-label={`View more items in "${board.title}"`}
            className="shrink-0 mt-1 pl-[22px] text-left text-[13px] leading-none tracking-[0.16em] text-[#787886] hover:text-[#a1a1af] focus-visible:outline-none"
          >
            ...
          </button>
        )}

        {/* Clickable filler zone so tapping empty space opens the list */}
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => onOpenBoard(board.id)}
          className="flex-1 min-h-0 w-full cursor-pointer"
        />
      </div>
    </article>
  );
};
