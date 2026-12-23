import React from 'react';
import { Cloud, LogIn, LogOut, Upload, X } from 'lucide-react';
import type { User } from 'firebase/auth';

interface AccountSyncModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  authError: string | null;
  syncLoading: boolean;
  syncNotice: string | null;
  listCount: number;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onImportLocal: () => Promise<void>;
}

export const AccountSyncModal: React.FC<AccountSyncModalProps> = ({
  open,
  onClose,
  user,
  authError,
  syncLoading,
  syncNotice,
  listCount,
  onSignIn,
  onSignOut,
  onImportLocal,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      data-testid="account-sync-modal"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#16161a] border border-[#2a2a32] shadow-2xl overflow-hidden">
        <div className="px-5 pt-5 pb-3.5 flex items-center justify-between gap-4 border-b border-[#232329]">
          <div>
            <h2 id="account-modal-title" className="font-display text-lg font-bold text-[#f4f4f5]">
              Cross-Device Sync
            </h2>
            <p className="text-xs text-[#a1a1aa] mt-0.5">
              Save and sync all {listCount} todo {listCount === 1 ? 'list' : 'lists'} across Android
              and desktop
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account sync"
            className="min-h-[44px] min-w-[44px] rounded-xl text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#222228] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="rounded-2xl bg-[#101013] border border-[#25252e] p-4 space-y-4">
            {user ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-[#f4f4f5] truncate">
                      {user.displayName || 'Connected Account'}
                    </p>
                    <p className="text-xs text-[#a1a1aa] truncate">{user.email}</p>
                  </div>
                  <span className="text-xs font-medium text-[#f97316] flex items-center gap-1.5 shrink-0">
                    <Cloud className="w-4 h-4" aria-hidden="true" />
                    <span>Synced</span>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={syncLoading}
                    onClick={() => void onImportLocal()}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#22222a] hover:bg-[#2c2c36] text-xs font-medium text-[#f4f4f5] flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#f97316]" aria-hidden="true" />
                    <span>Import Local Lists</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="min-h-[42px] px-3.5 rounded-xl bg-transparent hover:bg-[#25181a] border border-[#322226] text-xs font-medium text-[#fda4af] flex items-center gap-2 transition-colors whitespace-nowrap"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className="text-xs sm:text-sm text-[#a1a1aa] leading-relaxed">
                  Currently storing lists locally on this device. Link your Google account to sync
                  your todo list cards automatically across all your devices.
                </p>
                <button
                  type="button"
                  onClick={() => void onSignIn()}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[#f97316] hover:bg-[#fb923c] text-[#0e0e10] font-semibold text-sm flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
                >
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Continue with Google</span>
                </button>
              </>
            )}

            {authError && (
              <p role="alert" className="text-xs text-[#fda4af]">
                {authError}
              </p>
            )}
            {syncNotice && (
              <p role="status" className="text-xs text-[#fdba74]">
                {syncNotice}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
