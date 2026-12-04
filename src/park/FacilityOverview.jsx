import React from 'react';
import { CheckSquare, XSquare } from 'lucide-react';
import { CONDITIONS, CONDITION_STYLES, LEGACY_FACILITIES, facilityIcon, formatDate } from './constants';

/** Facility status on the park profile. Remarks only arrive from the API for authorised officers. */
export default function FacilityOverview({ taman }) {
  const summary = taman.facility_summary || { types: [], total_quantity: 0 };
  const records = taman.facility_records || [];
  const detailedKeys = new Set(summary.types.map((t) => t.legacy_key));
  const flagsOnly = LEGACY_FACILITIES
    .filter(({ key }) => !detailedKeys.has(key))
    .map((f) => ({ ...f, available: Boolean(taman.kemudahan?.[f.key]) }))
    .sort((a, b) => b.available - a.available);

  return (
    <section id="profile-facilities" className="space-y-4">
      <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2">Status Kemudahan</h3>

      {summary.total_quantity > 0 && (
        <dl className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            ['Jumlah Kemudahan', summary.total_quantity, 'bg-slate-50 text-slate-900 border-slate-300'],
            ...CONDITIONS.map((c) => [c, summary.by_condition[c], CONDITION_STYLES[c]]),
            ['Perlu Penyelenggaraan', summary.needs_maintenance, 'bg-blue-50 text-blue-900 border-blue-300'],
          ].map(([label, value, style]) => (
            <div key={label} className={`border p-3 flex flex-col-reverse justify-end ${style}`}>
              <dt className="text-[11px] font-medium uppercase tracking-wide">{label}</dt>
              <dd className="text-2xl font-bold">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      <ul className="space-y-3">
        {summary.types.map((type) => {
          const Icon = facilityIcon(type.legacy_key);
          return (
            <li key={type.facility_type_id} className="border border-slate-200">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-slate-50">
                <div className="flex items-center gap-3 text-slate-800">
                  <Icon className="w-5 h-5 text-blue-600" />
                  <span className="font-medium text-sm">{type.facility_type}</span>
                  <span className="text-xs text-slate-600">Jumlah: <strong>{type.total_quantity}</strong></span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {CONDITIONS.filter((c) => type.by_condition[c] > 0).map((c) => (
                    <span key={c} className={`px-2 py-0.5 text-xs border ${CONDITION_STYLES[c]}`}>{type.by_condition[c]} {c}</span>
                  ))}
                </div>
              </div>
              <ul className="divide-y divide-slate-100">
                {records.filter((r) => r.facility_type_id === type.facility_type_id).map((r) => (
                  <li key={r.id} className="px-3 py-2 text-xs text-slate-600">
                    {r.quantity} unit, {r.condition}. Pemeriksaan terakhir: {formatDate(r.last_inspected)}
                    {r.remarks && <span className="block text-slate-500">Catatan dalaman: {r.remarks}</span>}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}

        {flagsOnly.map(({ key, label, available }) => {
          const Icon = facilityIcon(key);
          return (
          <li key={key} className={`flex items-center justify-between gap-3 p-3 border border-slate-200 ${available ? 'bg-slate-50' : 'bg-white'}`}>
            <div className={`flex items-center gap-3 ${available ? 'text-slate-700' : 'text-slate-500'}`}>
              <Icon className={`w-5 h-5 ${available ? 'text-blue-600' : 'text-slate-400'}`} />
              <div>
                <span className="font-medium text-sm block">{label}</span>
                <span className="text-xs">{available ? 'Tersedia (kuantiti dan keadaan belum direkodkan)' : 'Tiada'}</span>
              </div>
            </div>
            {available ? <CheckSquare className="text-blue-600 w-5 h-5" /> : <XSquare className="text-slate-400 w-5 h-5" />}
          </li>
          );
        })}
      </ul>
    </section>
  );
}
