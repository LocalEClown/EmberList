import React, { useEffect, useRef } from 'react';
import { Cloud, CloudOff, Search, SlidersHorizontal, X } from 'lucide-react';
import type { User } from 'firebase/auth';

interface HeaderBarProps {
  user: User | null;
  searchQuery: string;
  searchOpen: boolean;
  onToggleSearch: () => void;
  onSearchChange: (value: string) => void;
  onOpenTriggerSettings: () => void;
  onOpenAccount: () => void;
}

export const HeaderBar: React.FC<HeaderBarProps> = ({
  user,
  searchQuery,
  searchOpen,
  onToggleSearch,
  onSearchChange,
  onOpenTriggerSettings,
  onOpenAccount,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (searchOpen) {
      inputRef.current?.focus();
    }
  }, [searchOpen]);

  return (
    <header className="sticky top-0 z-30 h-[52px] bg-[#0e0e10]/92 backdrop-blur-md border-b border-[#222229]">
      <div className="max-w-[540px] mx-auto h-full px-3 flex items-center justify-between gap-2">
        {searchOpen ? (
          <div className="flex-1 flex items-center gap-2 min-w-0">
            <Search className="w-4 h-4 text-[#f97316] shrink-0" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search your lists..."
              aria-label="Search your lists"
              className="flex-1 min-w-0 h-9 bg-transparent text-sm text-[#f4f4f5] placeholder:text-[#71717a] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onToggleSearch();
              }}
              aria-label="Close search"
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#1b1b22] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <>
            {/* Left: Keep-style compact wordmark */}
            <a
              href="/"
              onClick={(e) => e.preventDefault()}
              className="font-display text-[17px] font-bold tracking-tight text-[#f4f4f5] whitespace-nowrap shrink-0 flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316] rounded-md"
            >
              <span
                aria-hidden="true"
                className="inline-block w-2.5 h-2.5 rounded-[3px] bg-[#f97316]"
              />
              <span>EmberList</span>
            </a>

            {/* Right: Keep-style icon actions (Search, Widget/Trigger, Sync) */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onToggleSearch}
                aria-label="Search lists"
                title="Search lists"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#1a1a20] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
              >
                <Search className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenTriggerSettings}
                aria-label="Widget and Trigger"
                title="Widget & Double-Press Trigger"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#a1a1aa] hover:text-[#f4f4f5] hover:bg-[#1a1a20] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
              >
                <SlidersHorizontal className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={onOpenAccount}
                aria-label={user ? 'Cloud Sync Account' : 'Sign in to Sync'}
                className="min-h-[36px] ml-1 px-2.5 py-1.5 rounded-lg bg-[#191920] hover:bg-[#24242d] border border-[#2b2b34] text-xs font-medium text-[#f4f4f5] flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f97316]"
              >
                {user ? (
                  <>
                    <Cloud className="w-3.5 h-3.5 text-[#f97316] shrink-0" aria-hidden="true" />
                    <span className="max-w-[76px] truncate">
                      {user.displayName?.split(' ')[0] || 'Synced'}
                    </span>
                  </>
                ) : (
                  <>
                    <CloudOff className="w-3.5 h-3.5 text-[#a1a1aa] shrink-0" aria-hidden="true" />
                    <span>Sync</span>
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
};
