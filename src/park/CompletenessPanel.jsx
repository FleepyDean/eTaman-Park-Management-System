import React from 'react';
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';
import { scoreTone } from './constants';

const STATUS = {
  complete: { icon: CheckCircle, colour: 'text-green-700', label: 'Lengkap' },
  warning: { icon: AlertTriangle, colour: 'text-orange-700', label: 'Amaran' },
  missing: { icon: XCircle, colour: 'text-red-700', label: 'Tiada' },
};

const ACTIONS = {
  basic: 'Lengkapkan maklumat',
  coordinates: 'Tetapkan koordinat',
  media: 'Urus gambar',
  documents: 'Muat naik dokumen',
  facilities: 'Rekod kemudahan',
  record: 'Semak & simpan rekod',
  boundary: 'Semak sempadan',
};

const RADIUS = 34;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Profile completeness score and checklist. Rendered only when the API returns `quality`. */
export default function CompletenessPanel({ quality, onFix }) {
  const tone = scoreTone(quality.score);
  const extraFlags = quality.flags.filter((flag) => !quality.criteria.some((c) => c.key === flag.code));
  const items = [
    ...quality.criteria.filter((c) => c.weight > 0 || c.status !== 'complete'),
    ...extraFlags.map((f) => ({ key: f.code, label: f.label, status: f.severity, message: f.message, fix: f.fix, weight: 0 })),
  ];

  return (
    <section aria-label="Kelengkapan profil" className="border border-slate-200 p-5 space-y-4">
      <div className="flex items-center gap-5">
        <svg viewBox="0 0 80 80" className="w-20 h-20 flex-shrink-0" aria-hidden="true">
          <circle cx="40" cy="40" r={RADIUS} fill="none" stroke="#e2e8f0" strokeWidth="8" />
          <circle cx="40" cy="40" r={RADIUS} fill="none" stroke={tone.stroke} strokeWidth="8"
            strokeDasharray={`${(quality.score / 100) * CIRCUMFERENCE} ${CIRCUMFERENCE}`} transform="rotate(-90 40 40)" />
          <text x="40" y="46" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0f172a">{quality.score}%</text>
        </svg>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Kelengkapan Profil: <span className={tone.text}>{quality.score}%</span></h3>
          <div role="progressbar" aria-valuenow={quality.score} aria-valuemin={0} aria-valuemax={100} aria-label="Skor kelengkapan profil" className="w-full bg-slate-200 h-2 mt-2">
            <div className={`h-2 ${tone.bar}`} style={{ width: `${quality.score}%` }} />
          </div>
          <p className="text-xs text-slate-500 mt-2">Hanya dipaparkan kepada pegawai yang diberi kuasa.</p>
        </div>
      </div>

      <ul className="divide-y divide-slate-100 border-t border-slate-100">
        {items.map((item) => {
          const status = STATUS[item.status];
          const Icon = status.icon;
          return (
            <li key={item.key} className="flex flex-wrap items-start justify-between gap-2 py-3">
              <div className="flex items-start gap-3 min-w-0">
                <Icon className={`w-5 h-5 flex-shrink-0 ${status.colour}`} />
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    {item.label}: <span className={status.colour}>{status.label}</span>
                    {item.weight > 0 && <span className="text-xs font-normal text-slate-500"> ({item.earned}/{item.weight} mata)</span>}
                  </p>
                  <p className="text-xs text-slate-600">{item.message}</p>
                </div>
              </div>
              {item.status !== 'complete' && (
                <button type="button" onClick={() => onFix(item.fix)} className="text-xs font-medium text-blue-700 border border-blue-200 px-3 py-1.5 hover:bg-blue-50">
                  {ACTIONS[item.fix]}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
