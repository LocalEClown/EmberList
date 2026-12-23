import React from 'react';
import { CheckSquare, Mic, Square } from 'lucide-react';
import type { TriggerKey } from '../types/todo';

interface DoublePressButtonProps {
  doublePressEnabled: boolean;
  triggerKey: TriggerKey;
  armed: boolean;
  listening: boolean;
  onPress: () => void;
  onCreateNewList: () => void;
}

const KEY_LABELS: Record<TriggerKey, string> = {
  Space: 'Space',
  KeyV: 'V',
  ShiftRight: 'R-Shift',
};

export const DoublePressButton: React.FC<DoublePressButtonProps> = ({
  doublePressEnabled,
  triggerKey,
  armed,
  listening,
  onPress,
  onCreateNewList,
}) => {
  const voiceLabel = listening
    ? 'Stop'
    : armed
      ? 'Tap again'
      : doublePressEnabled
        ? '2× Speak'
        : 'Speak';

  const ariaLabel = listening
    ? 'Listening — tap to finish'
    : armed
      ? 'Press again to listen'
      : doublePressEnabled
        ? 'Double-press to speak'
        : 'Tap to speak';

  const keyHint = doublePressEnabled ? `2× ${KEY_LABELS[triggerKey]}` : KEY_LABELS[triggerKey];

  return (
    <div className="fixed bottom-0 inset-x-0 z-40 pb-safe bg-[#141418]/95 backdrop-blur-md border-t border-[#25252e]">
      <div className="max-w-[540px] mx-auto h-[56px] px-3 flex items-center justify-between gap-2">
        {/* Keep-style quick "Take a note..." / Create list prompt */}
        <button
          type="button"
          onClick={onCreateNewList}
          className="flex-1 min-w-0 h-10 px-2 text-left text-sm text-[#8e8e9c] hover:text-[#e4e4e7] transition-colors truncate rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
        >
          Take a list...
        </button>

        {/* Right action cluster: Checklist button + Orange Double-Press Voice Trigger */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onCreateNewList}
            aria-label="New checklist"
            title="New checklist"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#22222b] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
          >
            <CheckSquare className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onPress}
            data-testid="double-press-voice-trigger"
            data-armed={armed ? 'true' : 'false'}
            data-listening={listening ? 'true' : 'false'}
            aria-label={ariaLabel}
            title={`${ariaLabel} (${keyHint})`}
            className={`h-10 min-w-[116px] px-3.5 rounded-lg flex items-center justify-center gap-2 font-display font-semibold text-xs sm:text-sm transition-colors duration-150 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#141418] focus-visible:ring-[#f97316] ${
              listening
                ? 'bg-[#ea580c] text-white ring-2 ring-[#f97316]/50'
                : armed
                  ? 'bg-[#fb923c] text-[#0e0e10] ring-2 ring-[#f97316]/60'
                  : 'bg-[#f97316] hover:bg-[#fb923c] text-[#0e0e10]'
            }`}
          >
            {listening ? (
              <Square className="w-3.5 h-3.5 fill-current shrink-0" aria-hidden="true" />
            ) : (
              <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{voiceLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
