import React, { useState } from 'react';
import { Check, Copy, Download, Mic, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { TriggerKey, UserPreferences } from '../types/todo';

interface WidgetAndTriggerModalProps {
  open: boolean;
  onClose: () => void;
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => void;
  listCount: number;
  openTaskCount: number;
  onLaunchVoiceFromWidget: () => void;
}

const TRIGGER_OPTIONS: Array<{ value: TriggerKey; label: string }> = [
  { value: 'Space', label: 'Spacebar' },
  { value: 'KeyV', label: 'V Key' },
  { value: 'ShiftRight', label: 'Right Shift' },
];

export const WidgetAndTriggerModal: React.FC<WidgetAndTriggerModalProps> = ({
  open,
  onClose,
  preferences,
  onUpdatePreferences,
  listCount,
  openTaskCount,
  onLaunchVoiceFromWidget,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (!open) return null;

  const quickVoiceUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/?voice=1` : '/?voice=1';

  const handleCopyShortcut = async () => {
    try {
      await navigator.clipboard.writeText(quickVoiceUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trigger-modal-title"
      data-testid="widget-trigger-modal"
    >
      <div className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#16161a] border border-[#2a2a32] shadow-2xl">
        <div className="px-5 pt-5 pb-3.5 flex items-center justify-between gap-4 border-b border-[#232329] sticky top-0 bg-[#16161a] z-10">
          <div>
            <h2
              id="trigger-modal-title"
              className="font-display text-lg font-bold text-[#f4f4f5]"
            >
              Double-Press & Home Widget
            </h2>
            <p className="text-xs text-[#a1a1aa] mt-0.5">
              Configure instant voice capture and Android home screen shortcuts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trigger settings"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#222228] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-6">
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#f4f4f5]">
                  Double-Press Voice Trigger
                </h3>
                <p className="text-xs text-[#a1a1aa] mt-0.5">
                  Require two quick taps on the mic button or shortcut key to start listening
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.doublePressEnabled}
                aria-label="Toggle double-press mode"
                onClick={() =>
                  onUpdatePreferences({
                    doublePressEnabled: !preferences.doublePressEnabled,
                  })
                }
                className={`relative w-12 h-7 rounded-full transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] ${
                  preferences.doublePressEnabled ? 'bg-[#f97316]' : 'bg-[#2c2c35]'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-[#0e0e10] transition-transform ${
                    preferences.doublePressEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {preferences.doublePressEnabled && (
              <div className="space-y-4 pt-1">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <label htmlFor="double-press-window" className="text-[#a1a1aa]">
                      Double-press speed window
                    </label>
                    <span className="font-mono tabular-nums text-[#f97316]">
                      {preferences.doublePressWindowMs} ms
                    </span>
                  </div>
                  <input
                    id="double-press-window"
                    type="range"
                    min={250}
                    max={800}
                    step={50}
                    value={preferences.doublePressWindowMs}
                    onChange={(e) =>
                      onUpdatePreferences({ doublePressWindowMs: Number(e.target.value) })
                    }
                    className="w-full accent-[#f97316]"
                  />
                </div>

                <div>
                  <p className="text-xs text-[#a1a1aa] mb-2">Hardware / Keyboard Trigger Key</p>
                  <div className="grid grid-cols-3 gap-2">
                    {TRIGGER_OPTIONS.map((opt) => {
                      const active = preferences.triggerKey === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onUpdatePreferences({ triggerKey: opt.value })}
                          className={`min-h-[42px] px-3 rounded-xl text-xs font-medium border transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] ${
                            active
                              ? 'bg-[#f97316]/15 border-[#f97316] text-[#fb923c]'
                              : 'bg-[#101013] border-[#27272e] text-[#a1a1aa] hover:text-[#f4f4f5]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          <hr className="border-[#232329]" />

          <section className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-semibold text-[#f4f4f5]">
                  Android Home Screen Widget & App
                </h3>
                <p className="text-xs text-[#a1a1aa] mt-0.5">
                  Install EmberList to your Android home screen, then long-press its icon to pin the
                  Quick Voice Capture shortcut.
                </p>
              </div>
              <Smartphone className="w-5 h-5 text-[#f97316] shrink-0 mt-0.5" aria-hidden="true" />
            </div>

            <div className="rounded-2xl bg-[#0e0e10] border border-[#2a2a33] p-4 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold text-[#f4f4f5] truncate">EmberList</p>
                <p className="text-xs font-mono tabular-nums text-[#a1a1aa] mt-1">
                  {listCount} {listCount === 1 ? 'list' : 'lists'} · {openTaskCount} open items
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLaunchVoiceFromWidget();
                }}
                aria-label="Test quick voice widget launch"
                className="min-h-[44px] px-4 rounded-xl bg-[#f97316] hover:bg-[#fb923c] text-[#0e0e10] font-semibold text-xs flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>Quick Voice</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isInstalled && isInstallable && (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="min-h-[44px] px-4 rounded-xl bg-[#f97316] hover:bg-[#fb923c] text-[#0e0e10] font-semibold text-xs flex items-center gap-2 transition-colors whitespace-nowrap"
                >
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>Install Android App</span>
                </button>
              )}

              {!isInstalled && isIOS && (
                <button
                  type="button"
                  onClick={() => setShowIOSGuide((v) => !v)}
                  className="min-h-[44px] px-4 rounded-xl bg-[#222228] hover:bg-[#2c2c34] text-[#f4f4f5] font-medium text-xs transition-colors whitespace-nowrap"
                >
                  Install on iPhone / iPad
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleCopyShortcut()}
                className="min-h-[44px] px-4 rounded-xl bg-[#1e1e24] hover:bg-[#282830] border border-[#2c2c35] text-[#f4f4f5] font-medium text-xs flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-4 h-4 text-[#f97316]" aria-hidden="true" />
                    <span>Copied Shortcut URL</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#a1a1aa]" aria-hidden="true" />
                    <span>Copy /?voice=1 Shortcut</span>
                  </>
                )}
              </button>
            </div>

            {showIOSGuide && (
              <p className="text-xs text-[#a1a1aa] bg-[#101013] border border-[#24242c] rounded-xl p-3">
                In Safari, tap Share then choose Add to Home Screen for standalone full-screen mode.
              </p>
            )}

            {isInstalled && (
              <p className="text-xs text-[#a1a1aa]">Running in installed standalone app mode.</p>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
