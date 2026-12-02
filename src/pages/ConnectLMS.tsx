import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Unlink,
} from 'lucide-react';
import type { SessionUser } from '../core/types';
import { api } from '../lib/api';

interface ConnectLMSProps {
  user: SessionUser;
  onSessionUpdated: (user: SessionUser) => void;
  compact?: boolean;
}

export function ConnectLMS({ user, onSessionUpdated, compact = false }: ConnectLMSProps) {
  const isConnected = Boolean(user.lmsConnected);
  const [lmsMode, setLmsMode] = useState<'demo' | 'live'>(user.mode === 'live' ? 'live' : 'demo');
  const [username, setUsername] = useState(user.registerNumber);
  const [password, setPassword] = useState('');
  const [lmsToken, setLmsToken] = useState('');
  const [useToken, setUseToken] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleConnect = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const res = await api.connectLms({
        username: username.trim(),
        password: lmsMode === 'live' && !useToken ? password : undefined,
        lmsToken: lmsMode === 'live' && useToken ? lmsToken.trim() : undefined,
        mode: lmsMode === 'live' ? 'live' : 'demo',
      });
      setPassword('');
      setLmsToken('');
      setStatusMessage(
        lmsMode === 'live'
          ? 'Connected to Sathyabama Moodle LMS (sathyabama.cognibot.in).'
          : 'Connected to Demo LMS session with enrolled courses, units, and assignments.'
      );
      onSessionUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect LMS account.');
    } finally {
      setLoading(false);
    }
  };

  const handleDisconnect = async () => {
    setError(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const res = await api.disconnectLms();
      setStatusMessage('LMS disconnected. Your ERP session remains active.');
      onSessionUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to disconnect LMS.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`rounded-2xl border border-slate-200 bg-white ${compact ? 'p-4' : 'p-6'} shadow-xs`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isConnected ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
            }`}
          >
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-2xl leading-none tracking-wide text-slate-900">
              {isConnected ? 'Sathyabama Moodle LMS Connected' : 'Connect Sathyabama LMS'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Official LMS server:{' '}
              <span className="font-mono font-medium text-slate-700">sathyabama.cognibot.in</span> · Separate isolated session
            </p>
          </div>
        </div>

        {isConnected && (
          <button
            type="button"
            onClick={handleDisconnect}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Unlink className="h-3.5 w-3.5" />}
            Disconnect LMS
          </button>
        )}
      </div>

      {statusMessage && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{statusMessage}</span>
        </div>
      )}

      {error && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {!isConnected && (
        <form onSubmit={handleConnect} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setLmsMode('demo')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                lmsMode === 'demo' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Demo LMS Session
            </button>
            <button
              type="button"
              onClick={() => setLmsMode('live')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                lmsMode === 'live' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Live Moodle LMS
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                LMS Username / Register Number
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. 42110482"
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                required
              />
            </div>

            {lmsMode === 'live' && !useToken && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    LMS Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseToken(true)}
                    className="text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    Paste token
                  </button>
                </div>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Moodle LMS password"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-3 pr-9 text-xs text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide LMS password' : 'Show LMS password'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            )}

            {lmsMode === 'live' && useToken && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Moodle Web-Service Token
                  </label>
                  <button
                    type="button"
                    onClick={() => setUseToken(false)}
                    className="text-[11px] font-medium text-teal-700 hover:underline"
                  >
                    Use password
                  </button>
                </div>
                <input
                  type="password"
                  value={lmsToken}
                  onChange={(e) => setLmsToken(e.target.value)}
                  placeholder="Paste Moodle token"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20"
                  required
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <p className="text-[11px] text-slate-500">
              Disconnecting LMS never logs you out of ERP. Credentials are never stored in browser storage.
            </p>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
              {lmsMode === 'live' ? 'Connect Live LMS' : 'Reconnect Demo LMS'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default ConnectLMS;
