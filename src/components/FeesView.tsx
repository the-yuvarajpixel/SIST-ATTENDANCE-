import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Info,
  Receipt,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import type { FeeRecord } from '../core/types';
import { api } from '../lib/api';

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function FeesView() {
  const [fees, setFees] = useState<FeeRecord[]>([]);
  const [notice, setNotice] = useState<string>(
    'Read-only fees ledger. Proposed/demo structure shown until an official Sathyabama ERP fees endpoint is verified.'
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFees = useCallback(async (refresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const env = await api.getFees(refresh);
      setFees(env.data.fees ?? []);
      setNotice(env.data.notice);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load fees summary.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFees(false);
  }, [loadFees]);

  const totals = useMemo(() => {
    let totalBilled = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;
    for (const f of fees) {
      totalBilled += f.amountInr;
      totalPaid += f.paidInr;
      totalOutstanding += f.outstandingInr;
    }
    return { totalBilled, totalPaid, totalOutstanding };
  }, [fees]);

  return (
    <div className="space-y-6">
      {/* Transparent Proposed / Read-Only Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div className="space-y-1">
          <p className="font-bold">Read-Only Fees Ledger (No Payment Gateway)</p>
          <p className="leading-relaxed text-amber-900">{notice}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-700">
              <Receipt className="h-3.5 w-3.5" />
              Read-Only Academic Fee Statement
            </div>
            <h2 className="mt-1 font-display text-3xl leading-none tracking-wide text-slate-900">
              Tuition, Exam &amp; Campus Fee Ledger
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadFees(true)}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <a
              href="https://erp.sathyabama.ac.in/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Official ERP Portal
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        {/* Totals */}
        <div className="mt-5 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Billed
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
              {formatInr(totals.totalBilled)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Total Paid
            </p>
            <p className="mt-1 font-mono text-2xl font-bold text-emerald-900">
              {formatInr(totals.totalPaid)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Outstanding Balance
            </p>
            <p
              className={`mt-1 font-mono text-2xl font-bold ${
                totals.totalOutstanding > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {formatInr(totals.totalOutstanding)}
            </p>
          </div>
        </div>

        {/* Ledger Table */}
        <div className="mt-5 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Fee Item</th>
                <th className="px-4 py-3 font-semibold">Academic Term</th>
                <th className="px-4 py-3 font-semibold">Amount</th>
                <th className="px-4 py-3 font-semibold">Paid</th>
                <th className="px-4 py-3 font-semibold">Due Date</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold">Receipt Ref</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {fees.map((fee) => (
                <tr key={fee.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{fee.description}</td>
                  <td className="px-4 py-3 text-slate-600">{fee.academicTerm}</td>
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                    {formatInr(fee.amountInr)}
                  </td>
                  <td className="px-4 py-3 font-mono text-emerald-700">{formatInr(fee.paidInr)}</td>
                  <td className="px-4 py-3 font-mono text-slate-600">{fee.dueDate}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        fee.status === 'Paid'
                          ? 'bg-emerald-100 text-emerald-800'
                          : fee.status === 'Partially Paid'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {fee.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                    {fee.receiptRef ?? '—'}
                  </td>
                </tr>
              ))}
              {fees.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No fee records returned for this session. Visit erp.sathyabama.ac.in directly to view official fee statements and make payments.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
          <ShieldCheck className="h-4 w-4 text-teal-600" />
          <span>
            SIST Student Portal never processes payments or collects card/UPI details. Always complete fee payments exclusively on the official university ERP.
          </span>
        </div>
      </div>
    </div>
  );
}

export default FeesView;
