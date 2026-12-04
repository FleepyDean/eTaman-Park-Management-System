import React from 'react';
import { AlertTriangle, CheckCircle, Info } from 'lucide-react';

const number = (value, digits) => Number(value).toLocaleString('en-MY', { maximumFractionDigits: digits });
const area = (m2, acres) => (m2 === null || m2 === undefined ? '-' : `${number(m2, 0)} m² (${number(acres, 2)} ekar)`);

const STYLES = {
  match: { icon: CheckCircle, className: 'bg-green-50 border-green-300 text-green-900', label: 'Keluasan sepadan' },
  mismatch: { icon: AlertTriangle, className: 'bg-orange-50 border-orange-300 text-orange-900', label: 'Amaran keluasan tidak sepadan' },
  cannot_compare: { icon: Info, className: 'bg-slate-50 border-slate-300 text-slate-800', label: 'Tidak dapat dibandingkan' },
  no_boundary: { icon: Info, className: 'bg-slate-50 border-slate-300 text-slate-800', label: 'Tiada sempadan' },
};

export default function AreaVerification({ verification }) {
  const style = STYLES[verification.status];
  const Icon = style.icon;
  return (
    <div className={`border p-3 text-sm ${style.className}`}>
      <p className="font-semibold flex items-center gap-2"><Icon className="w-4 h-4" /> {style.label}</p>
      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
        <div><dt className="text-xs">Keluasan direkodkan</dt><dd className="font-medium">{area(verification.recorded_m2, verification.recorded_acres)}</dd></div>
        <div><dt className="text-xs">Keluasan sempadan</dt><dd className="font-medium">{area(verification.calculated_m2, verification.calculated_acres)}</dd></div>
        <div><dt className="text-xs">Perbezaan (had {verification.tolerance_percent}%)</dt><dd className="font-medium">{verification.difference_percent === null ? '-' : `${verification.difference_percent}%`}</dd></div>
      </dl>
      <p className="text-xs mt-2">{verification.message} Keluasan rasmi tidak diubah secara automatik.</p>
    </div>
  );
}
