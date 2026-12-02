import { useState } from 'react';
import { CheckCircle2, Download, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../lib/usePWAInstall';

export function PWAInstallButton({
  compact = false,
  className = '',
}: {
  compact?: boolean;
  className?: string;
}) {
  const { canInstall, isInstalled, isIosSafari, install } = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) {
    if (compact) return null;
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700 ${className}`}
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        Installed as App
      </span>
    );
  }

  const handleClick = async () => {
    if (canInstall) {
      await install();
      return;
    }
    setShowInstructions((prev) => !prev);
  };

  return (
    <div className="relative inline-flex items-center">
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 ${className}`}
        title="Install SIST Student Portal on your home screen"
      >
        {canInstall ? <Download className="h-3.5 w-3.5 text-teal-600" /> : <Smartphone className="h-3.5 w-3.5 text-teal-600" />}
        <span>{compact ? 'Install App' : 'Add to Home Screen'}</span>
      </button>

      {showInstructions && !canInstall && (
        <div
          role="dialog"
          aria-label="Install app instructions"
          className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xl"
        >
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-display text-base tracking-wide text-slate-900">
              Install SIST Student Portal
            </h3>
            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Close install help"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {isIosSafari ? (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              In Safari, tap the <span className="font-semibold text-slate-800">Share</span> button at the bottom of your screen, then choose{' '}
              <span className="font-semibold text-slate-800">Add to Home Screen</span>.
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
              Open your browser menu (<span className="font-semibold text-slate-800">⋮</span> or address bar icon) and select{' '}
              <span className="font-semibold text-slate-800">Install App</span> or{' '}
              <span className="font-semibold text-slate-800">Add to Home Screen</span> for standalone mobile access.
            </p>
          )}
          <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
            Only static UI assets are cached offline. Private academic APIs and credentials are never stored in the service worker.
          </p>
        </div>
      )}
    </div>
  );
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-18 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-lg md:bottom-4"
    >
      <WifiOff className="h-4 w-4 text-amber-700" />
      <span>You are offline. Public calculators continue working; live ERP/LMS sync resumes when connected.</span>
    </div>
  );
}
