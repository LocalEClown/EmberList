import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-[60px] left-1/2 -translate-x-1/2 z-40 rounded-xl bg-[#291b0e] border border-[#f97316]/50 px-3.5 py-2 text-xs font-medium text-[#fdba74] shadow-lg flex items-center gap-2 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#f97316]" aria-hidden="true" />
      <span>Offline mode — edits saved locally</span>
    </div>
  );
};
