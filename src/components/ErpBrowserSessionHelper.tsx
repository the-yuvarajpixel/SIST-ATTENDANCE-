import { useMemo, useState } from 'react';
import { Check, CheckCircle2, ChevronDown, Copy, ExternalLink, ShieldCheck, Terminal } from 'lucide-react';
import {
  ERP_CONSOLE_COPY_SNIPPET,
  buildErpDirectSyncSnippet,
  extractErpAccessToken,
  formatExtractedTokenSummary,
} from '../core/erpTokenHelper';

interface ErpBrowserSessionHelperProps {
  inputId: string;
  erpHost?: string;
  targetPath?: string;
  value: string;
  onChange: (nextValue: string) => void;
  onDetectedRegisterNumber?: (regNo: string) => void;
  error?: string;
  compact?: boolean;
}

export function ErpBrowserSessionHelper({
  inputId,
  erpHost = 'erp.sathyabama.ac.in',
  targetPath = '/attendance',
  value,
  onChange,
  onDetectedRegisterNumber,
  error,
  compact = false,
}: ErpBrowserSessionHelperProps) {
  const [copiedCopyCmd, setCopiedCopyCmd] = useState(false);
  const [copiedAutoSyncCmd, setCopiedAutoSyncCmd] = useState(false);
  const [showAutoSync, setShowAutoSync] = useState(false);

  const erpLoginUrl = `https://${erpHost}/account/login`;

  const extracted = useMemo(() => extractErpAccessToken(value), [value]);
  const summary = useMemo(
    () => (value.trim() ? formatExtractedTokenSummary(extracted) : null),
    [extracted, value]
  );

  const autoSyncSnippet = useMemo(() => {
    const origin =
      typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'http://localhost:3000';
    return buildErpDirectSyncSnippet(origin, targetPath);
  }, [targetPath]);

  async function copyText(text: string, which: 'copy' | 'autosync') {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'copy') {
        setCopiedCopyCmd(true);
        window.setTimeout(() => setCopiedCopyCmd(false), 2000);
      } else {
        setCopiedAutoSyncCmd(true);
        window.setTimeout(() => setCopiedAutoSyncCmd(false), 2000);
      }
    } catch {
      // Clipboard API may be unavailable in restricted contexts; users can still select and copy the visible snippet
    }
  }

  function handleInputChange(nextRaw: string) {
    onChange(nextRaw);
    if (onDetectedRegisterNumber && nextRaw.trim()) {
      const hint = extractErpAccessToken(nextRaw);
      if (hint.registerNumber) {
        onDetectedRegisterNumber(hint.registerNumber);
      }
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/25 px-3 py-2.5 text-[11px] leading-relaxed text-emerald-900 dark:text-emerald-200 flex items-start gap-2">
        <ShieldCheck className="h-4 w-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <p>
          <strong className="font-semibold">Cloudflare Turnstile-safe login:</strong> Sign in directly on{' '}
          <span className="font-mono font-semibold">{erpHost}</span> in your browser so Cloudflare verifies you normally, then paste your verified <span className="font-mono font-semibold">Access-Token</span> below. The server validates it directly with Sathyabama ERP and stores it only in an encrypted HttpOnly cookie.
        </p>
      </div>

      {/* Step 1 + Step 2 Compact Guided Strip */}
      <ol className={`space-y-2 text-xs text-slate-700 dark:text-slate-300 ${compact ? 'text-[11px]' : ''}`}>
        <li className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-900 dark:bg-slate-100 text-[11px] font-mono font-bold text-white dark:text-slate-900">
              1
            </span>
            <span>Sign in &amp; pass Cloudflare Turnstile on official ERP</span>
          </div>
          <a
            href={erpLoginUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors whitespace-nowrap"
          >
            Open {erpHost}
            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
          </a>
        </li>

        <li className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded bg-slate-900 dark:bg-slate-100 text-[11px] font-mono font-bold text-white dark:text-slate-900">
                2
              </span>
              <span>
                On the ERP tab, press <kbd className="rounded border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 px-1 py-0.5 font-mono text-[10px]">F12</kbd> → <strong>Console</strong>, run this command, then paste below:
              </span>
            </div>
            <button
              type="button"
              onClick={() => void copyText(ERP_CONSOLE_COPY_SNIPPET, 'copy')}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedCopyCmd ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Copy Command</span>
                </>
              )}
            </button>
          </div>
          <code className="block w-full overflow-x-auto rounded-md bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] text-emerald-300 select-all">
            {ERP_CONSOLE_COPY_SNIPPET}
          </code>
        </li>
      </ol>

      {/* Paste Access-Token / cURL / Header Field */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1">
          <label
            htmlFor={inputId}
            className="block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            ERP Access-Token (or paste DevTools cURL / Authorization header)
          </label>
          {value.trim() ? (
            <button
              type="button"
              onClick={() => onChange('')}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              Clear
            </button>
          ) : null}
        </div>
        <textarea
          id={inputId}
          name="erpToken"
          rows={compact ? 2 : 3}
          value={value}
          onChange={(e) => handleInputChange(e.target.value)}
          placeholder="Paste Access-Token JWT (eyJ...), Access-Token header, JSON response, or Copy as cURL..."
          aria-invalid={Boolean(error)}
          spellCheck={false}
          autoComplete="off"
          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 resize-y"
        />
        {summary ? (
          <p
            className={`mt-1 flex items-center gap-1.5 text-[11px] font-medium ${
              extracted.token
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400'
            }`}
          >
            {extracted.token ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : null}
            <span>{summary}</span>
          </p>
        ) : null}
        {error ? (
          <p className="mt-1 text-xs text-red-700 dark:text-red-400">{error}</p>
        ) : null}
      </div>

      {/* Optional 1-Line Auto-Redirect Console Sync */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 px-3 py-2">
        <button
          type="button"
          onClick={() => setShowAutoSync((prev) => !prev)}
          aria-expanded={showAutoSync}
          className="w-full flex items-center justify-between gap-2 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Terminal className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>Or use 1-Line Auto-Redirect Sync (sends token back automatically)</span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${showAutoSync ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {showAutoSync ? (
          <div className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Paste this in the <span className="font-mono">{erpHost}</span> browser Console after signing in. It passes your token strictly in the URL fragment (<span className="font-mono">#erp-sync=</span>), which is cleared from the address bar immediately upon arrival.
            </p>
            <div className="flex items-start gap-2">
              <code className="flex-1 overflow-x-auto rounded-md bg-slate-950 px-2.5 py-1.5 font-mono text-[10px] text-sky-300 select-all">
                {autoSyncSnippet}
              </code>
              <button
                type="button"
                onClick={() => void copyText(autoSyncSnippet, 'autosync')}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 dark:text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedAutoSyncCmd ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" aria-hidden="true" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
