import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  MoreVertical,
  Pause,
  Play,
  PlusSquare,
  RotateCcw,
  Share,
  Share2,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { usePWAInstall } from '../lib/usePWAInstall';

type PlatformId = 'android' | 'ios';

interface InstallStep {
  stepNumber: number;
  title: string;
  shortTitle: string;
  description: string;
  highlightLabel: string;
  phoneCaption: string;
}

const ANDROID_STEPS: ReadonlyArray<InstallStep> = [
  {
    stepNumber: 1,
    title: 'Open the portal in Google Chrome',
    shortTitle: 'Open in Chrome',
    description:
      'Visit SIST Student Portal in Google Chrome on your Android phone. Make sure you are not inside an in-app browser like WhatsApp or Instagram.',
    highlightLabel: 'Address bar ready',
    phoneCaption: 'Open sist-student-portal in Chrome',
  },
  {
    stepNumber: 2,
    title: 'Tap the three-dot menu (⋮)',
    shortTitle: 'Tap menu (⋮)',
    description:
      'Tap the vertical three-dot browser menu in the top-right corner of Chrome next to the address bar.',
    highlightLabel: 'Top-right ⋮ menu',
    phoneCaption: 'Chrome browser options menu',
  },
  {
    stepNumber: 3,
    title: 'Choose "Add to Home screen" or "Install app"',
    shortTitle: 'Install app',
    description:
      'Scroll down the Chrome menu and tap "Install app" (or "Add to Home screen" on older Chrome versions).',
    highlightLabel: 'Install app option',
    phoneCaption: 'Select Install app from the menu',
  },
  {
    stepNumber: 4,
    title: 'Confirm the install prompt',
    shortTitle: 'Confirm install',
    description:
      'Tap "Install" in the confirmation sheet. Chrome adds an app icon directly to your home screen and app drawer.',
    highlightLabel: 'Tap Install',
    phoneCaption: 'Confirm adding SIST Portal icon',
  },
  {
    stepNumber: 5,
    title: 'Launch fullscreen from your Home Screen',
    shortTitle: 'Open like an app',
    description:
      'Open SIST Student Portal anytime from your home screen in clean standalone mode without browser toolbars.',
    highlightLabel: 'Ready on Home Screen',
    phoneCaption: 'Full-screen app experience ready',
  },
];

const IOS_STEPS: ReadonlyArray<InstallStep> = [
  {
    stepNumber: 1,
    title: 'Open the portal in Apple Safari',
    shortTitle: 'Open in Safari',
    description:
      'Open SIST Student Portal directly in Safari on your iPhone. Home Screen installation on iOS requires Safari rather than in-app browsers.',
    highlightLabel: 'Safari required',
    phoneCaption: 'Open sist-student-portal in Safari',
  },
  {
    stepNumber: 2,
    title: 'Tap the Share icon at the bottom',
    shortTitle: 'Tap Share',
    description:
      'Tap the Share button (square with an upward arrow) centered in Safari’s bottom toolbar.',
    highlightLabel: 'Bottom Share icon',
    phoneCaption: 'Safari bottom navigation toolbar',
  },
  {
    stepNumber: 3,
    title: 'Scroll down and tap "Add to Home Screen"',
    shortTitle: 'Add to Home Screen',
    description:
      'In the iOS Share Sheet, scroll down the list of actions and tap "Add to Home Screen" with the plus square icon.',
    highlightLabel: 'Add to Home Screen',
    phoneCaption: 'Choose Add to Home Screen',
  },
  {
    stepNumber: 4,
    title: 'Confirm the name and tap "Add"',
    shortTitle: 'Tap Add',
    description:
      'Keep "SIST Portal" as the shortcut label and tap "Add" in the top-right corner of the sheet.',
    highlightLabel: 'Tap Add',
    phoneCaption: 'Confirm Home Screen app shortcut',
  },
  {
    stepNumber: 5,
    title: 'Launch fullscreen from your iPhone Home Screen',
    shortTitle: 'Open like an app',
    description:
      'Tap the SIST Portal icon on your iPhone Home Screen to open your attendance, marks, timetable, and courses like a native app.',
    highlightLabel: 'Ready on Home Screen',
    phoneCaption: 'Standalone iPhone web app ready',
  },
];

export interface InstallGuideViewProps {
  isAuthenticated?: boolean;
  onNavigateWelcome?: () => void;
  onNavigateLogin?: () => void;
  onNavigateAttendance?: () => void;
  onNavigateCgpa?: () => void;
  onNavigateGradePoints?: () => void;
}

export function InstallGuideView({
  isAuthenticated = false,
  onNavigateWelcome,
  onNavigateLogin,
  onNavigateAttendance,
  onNavigateCgpa,
  onNavigateGradePoints,
}: InstallGuideViewProps) {
  const { isIosSafari } = usePWAInstall();
  const [platform, setPlatform] = useState<PlatformId>(() => (isIosSafari ? 'ios' : 'android'));
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  const steps = platform === 'android' ? ANDROID_STEPS : IOS_STEPS;
  const currentStep = steps[stepIndex] ?? steps[0];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= steps.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 2600);
    return () => window.clearInterval(timer);
  }, [isPlaying, steps.length]);

  const handlePlatformChange = (next: PlatformId) => {
    setPlatform(next);
    setStepIndex(0);
    setIsPlaying(false);
  };

  const handleShareGuide = async () => {
    const shareUrl = typeof window !== 'undefined' ? `${window.location.origin}/install` : '/install';
    const shareData = {
      title: 'Install SIST Student Portal on your phone',
      text: 'Step-by-step guide to add SIST Student Portal to your Android or iPhone Home Screen.',
      url: shareUrl,
    };

    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share(shareData);
        setShareStatus('Shared install guide.');
      } else if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareStatus('Guide link copied to clipboard.');
      } else {
        setShareStatus(shareUrl);
      }
    } catch {
      setShareStatus('Share cancelled.');
    }

    window.setTimeout(() => setShareStatus(null), 3200);
  };

  const content = (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              Mobile PWA Installation Guide
            </div>
            <h1 className="mt-1.5 font-display text-3xl leading-tight tracking-wide text-slate-900 dark:text-slate-50 sm:text-4xl">
              Add SIST Student Portal to your Home Screen
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Install the portal in under 20 seconds with zero App Store download. Check your attendance margin, next lecture room, CAE internal marks, and LMS notes in clean fullscreen mode.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => void handleShareGuide()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>Share this guide</span>
            </button>
          </div>
        </div>

        {shareStatus && (
          <p
            role="status"
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            {shareStatus}
          </p>
        )}

        {/* Platform Switcher */}
        <div
          role="tablist"
          aria-label="Choose mobile platform"
          className="mt-5 inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
        >
          <button
            type="button"
            role="tab"
            aria-selected={platform === 'android'}
            onClick={() => handlePlatformChange('android')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              platform === 'android'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Download className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            Android (Chrome)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={platform === 'ios'}
            onClick={() => handlePlatformChange('ios')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition cursor-pointer ${
              platform === 'ios'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Compass className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" aria-hidden="true" />
            iPhone (Safari)
          </button>
        </div>
      </section>

      {/* Main Split: Interactive Phone Preview + 5-Step Written Walkthrough */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Interactive Phone Mockup Preview */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-5 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Interactive Preview · Step {currentStep.stepNumber} of {steps.length}
            </span>
            <span className="rounded-md bg-teal-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
              {platform === 'android' ? 'Chrome' : 'Safari'}
            </span>
          </div>

          {/* Phone Frame */}
          <div className="my-5 w-full max-w-[270px] rounded-[2rem] border-4 border-slate-800 bg-slate-950 p-3 shadow-lg dark:border-slate-700">
            {/* Notch / status bar */}
            <div className="flex items-center justify-between px-2 pb-2 text-[10px] font-mono text-slate-400">
              <span>9:41</span>
              <span className="h-1.5 w-12 rounded-full bg-slate-800" aria-hidden="true" />
              <span>5G</span>
            </div>

            {/* Simulated Browser Screen */}
            <div className="relative overflow-hidden rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-h-[300px] flex flex-col justify-between">
              {/* Top Address Bar for Android Chrome */}
              {platform === 'android' && stepIndex < 4 && (
                <div className="flex items-center justify-between gap-1.5 border-b border-slate-200 bg-white px-2.5 py-2 dark:border-slate-800 dark:bg-slate-950">
                  <div
                    className={`flex-1 truncate rounded-full px-2.5 py-1 text-[10px] font-mono ${
                      stepIndex === 0
                        ? 'bg-teal-50 text-teal-800 ring-2 ring-teal-500 dark:bg-teal-950/60 dark:text-teal-200'
                        : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    sist-portal.app
                  </div>
                  <div
                    className={`rounded-md p-1 ${
                      stepIndex === 1
                        ? 'bg-teal-600 text-white ring-2 ring-teal-300'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <MoreVertical className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                </div>
              )}

              {/* Screen Body */}
              <div className="flex-1 p-3.5 flex flex-col justify-between gap-3">
                {/* Mini Portal Preview Header */}
                <div className="rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-950">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-bold tracking-wide text-slate-900 dark:text-slate-100">
                      SIST Portal
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                      84.6% Avg
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full w-4/5 rounded-full bg-teal-600" />
                  </div>
                </div>

                {/* Step-specific interactive visual highlight */}
                {stepIndex === 0 && (
                  <div className="rounded-xl border border-teal-200 bg-teal-50/90 p-3 text-center dark:border-teal-800/60 dark:bg-teal-950/40">
                    <p className="text-[11px] font-bold text-teal-900 dark:text-teal-200">
                      {currentStep.highlightLabel}
                    </p>
                    <p className="mt-0.5 text-[10px] text-teal-700 dark:text-teal-300">
                      {currentStep.phoneCaption}
                    </p>
                  </div>
                )}

                {stepIndex === 1 && (
                  <div className="rounded-xl border border-teal-300 bg-white p-3 text-center shadow-sm dark:border-teal-700 dark:bg-slate-950">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      {platform === 'android' ? 'Tap ⋮ in the top-right corner' : 'Tap Share in Safari’s bottom bar'}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">
                      {currentStep.phoneCaption}
                    </p>
                  </div>
                )}

                {stepIndex === 2 && (
                  <div className="rounded-xl border border-slate-200 bg-white p-2 shadow-md dark:border-slate-700 dark:bg-slate-950 space-y-1">
                    <div className="rounded-lg px-2 py-1 text-[10px] text-slate-400">New tab / Bookmark</div>
                    <div className="flex items-center justify-between rounded-lg bg-teal-600 px-2.5 py-1.5 text-[11px] font-bold text-white">
                      <span>{platform === 'android' ? 'Install app' : 'Add to Home Screen'}</span>
                      <PlusSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                    <div className="rounded-lg px-2 py-1 text-[10px] text-slate-400">Desktop site</div>
                  </div>
                )}

                {stepIndex === 3 && (
                  <div className="rounded-xl border border-teal-300 bg-white p-3 shadow-md dark:border-teal-700 dark:bg-slate-950">
                    <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                      {platform === 'android' ? 'Install SIST Portal?' : 'Add to Home Screen'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                      SIST Student Portal · Read-only companion
                    </p>
                    <div className="mt-2.5 flex justify-end gap-1.5">
                      <span className="rounded-md bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        Cancel
                      </span>
                      <span className="rounded-md bg-teal-600 px-2.5 py-1 text-[10px] font-bold text-white">
                        {platform === 'android' ? 'Install' : 'Add'}
                      </span>
                    </div>
                  </div>
                )}

                {stepIndex === 4 && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center dark:border-emerald-800/60 dark:bg-emerald-950/50">
                    <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 font-display text-sm font-bold text-white shadow-sm">
                      SP
                    </div>
                    <p className="mt-2 text-[11px] font-bold text-emerald-900 dark:text-emerald-200">
                      SIST Portal Installed
                    </p>
                    <p className="mt-0.5 text-[10px] text-emerald-700 dark:text-emerald-300">
                      Launches fullscreen from your Home Screen
                    </p>
                  </div>
                )}
              </div>

              {/* Bottom Safari Toolbar for iPhone */}
              {platform === 'ios' && stepIndex < 4 && (
                <div className="flex items-center justify-around border-t border-slate-200 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
                  <ChevronLeft className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <div
                    className={`rounded-md px-2 py-1 ${
                      stepIndex === 1
                        ? 'bg-teal-600 text-white ring-2 ring-teal-300'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Share className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                </div>
              )}
            </div>
          </div>

          {/* Interactive Stepper Controls */}
          <div className="w-full space-y-3">
            <div className="flex items-center justify-center gap-1.5">
              {steps.map((s, idx) => (
                <button
                  key={s.stepNumber}
                  type="button"
                  onClick={() => {
                    setStepIndex(idx);
                    setIsPlaying(false);
                  }}
                  aria-label={`Step ${s.stepNumber}: ${s.shortTitle}`}
                  aria-current={idx === stepIndex ? 'step' : undefined}
                  className={`h-7 w-7 rounded-lg font-mono text-xs font-bold transition cursor-pointer ${
                    idx === stepIndex
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {s.stepNumber}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((prev) => Math.max(0, prev - 1));
                }}
                disabled={stepIndex === 0}
                aria-label="Previous step"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </button>

              <button
                type="button"
                onClick={() => {
                  if (stepIndex >= steps.length - 1) setStepIndex(0);
                  setIsPlaying((prev) => !prev);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Play Steps
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
                }}
                disabled={stepIndex >= steps.length - 1}
                aria-label="Next step"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setStepIndex(0);
                  setIsPlaying(false);
                }}
                aria-label="Restart guide"
                className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* Full 5-Step Written Instructions */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 lg:col-span-7 flex flex-col justify-between gap-5">
          <div>
            <h2 className="font-display text-2xl tracking-wide text-slate-900 dark:text-slate-100">
              {platform === 'android'
                ? 'Android (Google Chrome) — 5 Steps'
                : 'iPhone (Apple Safari) — 5 Steps'}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Click any step below to highlight it on the interactive phone preview.
            </p>

            <ol className="mt-4 space-y-2.5">
              {steps.map((s, idx) => {
                const active = idx === stepIndex;
                return (
                  <li key={s.stepNumber}>
                    <button
                      type="button"
                      onClick={() => {
                        setStepIndex(idx);
                        setIsPlaying(false);
                      }}
                      className={`w-full rounded-xl border p-3.5 text-left transition cursor-pointer ${
                        active
                          ? 'border-teal-500 bg-teal-50/70 dark:border-teal-500/70 dark:bg-teal-950/35'
                          : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-bold ${
                            active
                              ? 'bg-teal-600 text-white'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {s.stepNumber}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {s.title}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                            {s.description}
                          </p>
                        </div>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400"
                aria-hidden="true"
              />
              <div className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                <strong className="font-semibold text-slate-900 dark:text-slate-100">
                  Privacy &amp; offline boundary:
                </strong>{' '}
                Only static interface assets are cached for fast loading. Your university passwords are never saved on your phone, and private ERP/LMS API responses are never cached in the service worker.
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );

  if (isAuthenticated) {
    return content;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {onNavigateWelcome && (
              <button
                type="button"
                onClick={onNavigateWelcome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Welcome
              </button>
            )}
            <span className="font-display text-lg font-bold tracking-wide text-slate-900 dark:text-slate-50">
              SIST Student Portal
            </span>
          </div>

          <nav aria-label="Public tools navigation" className="flex flex-wrap items-center gap-2">
            {onNavigateAttendance && (
              <button
                type="button"
                onClick={onNavigateAttendance}
                className="hidden sm:inline-flex rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                Attendance Calc
              </button>
            )}
            {onNavigateCgpa && (
              <button
                type="button"
                onClick={onNavigateCgpa}
                className="hidden sm:inline-flex rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                CGPA Calc
              </button>
            )}
            {onNavigateGradePoints && (
              <button
                type="button"
                onClick={onNavigateGradePoints}
                className="hidden md:inline-flex rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                Grade Points
              </button>
            )}
            {onNavigateLogin && (
              <button
                type="button"
                onClick={onNavigateLogin}
                className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
              >
                Sign in
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{content}</main>
    </div>
  );
}

export default InstallGuideView;
