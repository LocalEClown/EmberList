import React, { useState } from 'react';
import { Loader2, Mic, Send, Square, X } from 'lucide-react';
import type { VoiceStatus } from '../hooks/useVoiceCapture';

interface VoiceCaptureSheetProps {
  open: boolean;
  status: VoiceStatus;
  transcript: string;
  errorMessage: string | null;
  lastSummary: string | null;
  targetListTitle: string | null;
  onClose: () => void;
  onStartListening: () => void;
  onStopListening: () => void;
  onSubmitText: (text: string) => Promise<void>;
}

const SAMPLE_VOICE_COMMANDS = [
  'Hardware store list: painter tape, wood glue, sandpaper, and 9V batteries',
  'Add avocados, dark chocolate, and sparkling water to Groceries',
];

export const VoiceCaptureSheet: React.FC<VoiceCaptureSheetProps> = ({
  open,
  status,
  transcript,
  errorMessage,
  lastSummary,
  targetListTitle,
  onClose,
  onStartListening,
  onStopListening,
  onSubmitText,
}) => {
  const [commandInput, setCommandInput] = useState('');

  if (!open) return null;

  const isListening = status === 'listening';
  const isProcessing = status === 'processing';

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed || isProcessing) return;
    await onSubmitText(trimmed);
    setCommandInput('');
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-sheet-title"
      data-testid="voice-capture-sheet"
      data-voice-status={status}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#16161a] border border-[#2a2a32] shadow-2xl overflow-hidden">
        <div className="sm:hidden pt-3 pb-1 flex justify-center">
          <span className="w-10 h-1 rounded-full bg-[#32323c]" aria-hidden="true" />
        </div>

        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-4 border-b border-[#232329]">
          <div>
            <h2 id="voice-sheet-title" className="font-display text-lg font-bold text-[#f4f4f5]">
              {targetListTitle ? `Voice Add to "${targetListTitle}"` : 'Voice Capture'}
            </h2>
            <p className="text-xs text-[#a1a1aa] mt-0.5">
              {targetListTitle
                ? 'Speak items to add directly to this checklist'
                : 'Speak naturally — AI creates a new list card or adds to an existing list'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close voice capture"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#222228] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="rounded-2xl bg-[#101013] border border-[#24242c] p-5 flex flex-col items-center text-center gap-4">
            <div className="h-10 flex items-center justify-center gap-1.5" aria-hidden="true">
              {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
                <span
                  key={idx}
                  style={{
                    animationDelay: `${idx * 95}ms`,
                    height: idx === 3 ? '36px' : idx === 2 || idx === 4 ? '28px' : '18px',
                  }}
                  className={`w-1.5 rounded-full transition-colors ${
                    isListening
                      ? 'bg-[#f97316] animate-voice-bar'
                      : isProcessing
                        ? 'bg-[#fb923c]/70 animate-voice-bar'
                        : 'bg-[#2c2c35]'
                  }`}
                />
              ))}
            </div>

            <div className="min-h-[40px] flex items-center justify-center">
              {isProcessing ? (
                <p className="text-sm text-[#fb923c] flex items-center gap-2 font-medium">
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Creating your checklist card with AI...</span>
                </p>
              ) : transcript ? (
                <p className="text-sm text-[#f4f4f5] leading-relaxed">“{transcript}”</p>
              ) : isListening ? (
                <p className="text-sm text-[#a1a1aa]">
                  Listening now — name your list and speak the items...
                </p>
              ) : (
                <p className="text-sm text-[#a1a1aa]">
                  Tap the mic to speak, or type a natural voice phrase below.
                </p>
              )}
            </div>

            <div className="flex items-center gap-3">
              {isListening ? (
                <button
                  type="button"
                  onClick={onStopListening}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#f97316] hover:bg-[#fb923c] text-[#0e0e10] font-semibold text-sm flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
                >
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Finish & Create List</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={onStartListening}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#f97316] hover:bg-[#fb923c] disabled:opacity-50 text-[#0e0e10] font-semibold text-sm flex items-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
                >
                  <Mic className="w-4 h-4" aria-hidden="true" />
                  <span>Start Microphone</span>
                </button>
              )}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl bg-[#2a1518] border border-[#5c232a] px-4 py-3 text-xs sm:text-sm text-[#fda4af]"
            >
              {errorMessage}
            </div>
          )}

          {status === 'success' && lastSummary && (
            <div
              role="status"
              className="rounded-xl bg-[#241910] border border-[#f97316]/40 px-4 py-3 text-xs sm:text-sm text-[#fdba74]"
            >
              {lastSummary}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-2.5">
            <label
              htmlFor="voice-command-input"
              className="block text-xs font-medium text-[#a1a1aa]"
            >
              Or type a spoken phrase for AI list creation
            </label>
            <div className="flex items-center gap-2">
              <input
                id="voice-command-input"
                type="text"
                value={commandInput}
                maxLength={600}
                disabled={isProcessing}
                onChange={(e) => setCommandInput(e.target.value)}
                placeholder="e.g. Camping list: tent, headlamp, matches, and coffee mug"
                className="flex-1 min-h-[44px] rounded-xl bg-[#0e0e10] border border-[#2a2a32] focus:border-[#f97316] px-3.5 text-sm text-[#f4f4f5] placeholder:text-[#686876] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!commandInput.trim() || isProcessing}
                aria-label="Parse voice command with AI"
                className="min-h-[44px] px-4 rounded-xl bg-[#24242b] hover:bg-[#f97316] hover:text-[#0e0e10] disabled:opacity-40 text-[#f4f4f5] text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Create</span>
              </button>
            </div>
          </form>

          {!targetListTitle && (
            <div className="space-y-2">
              <p className="text-xs text-[#71717a]">Try a sample voice command</p>
              <div className="flex flex-col gap-2">
                {SAMPLE_VOICE_COMMANDS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={isProcessing}
                    onClick={() => void onSubmitText(sample)}
                    className="text-left min-h-[40px] px-3.5 py-2 rounded-xl bg-[#111114] hover:bg-[#1e1e24] border border-[#25252d] text-xs text-[#d4d4d8] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
                  >
                    “{sample}”
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
