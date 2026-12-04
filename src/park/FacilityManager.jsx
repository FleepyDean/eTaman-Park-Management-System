import React, { useEffect, useState } from 'react';
import { AlertCircle, Plus, Tent, Trash2 } from 'lucide-react';
import { apiJson } from '../api';
import { CONDITIONS, LEGACY_FACILITIES, newFacilityRow, todayISO } from './constants';

const inputClass = 'w-full mt-1 px-3 py-2 border border-slate-300 text-sm bg-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500';

/** Facility section of the park form: availability flags plus quantity/condition records. */
export default function FacilityManager({ rows, kemudahan, onChange }) {
  const [types, setTypes] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    apiJson('/api/master/facility/')
      .then((result) => setTypes(result.data))
      .catch(() => setError('Gagal memuatkan jenis kemudahan daripada data induk.'));
  }, []);

  const typeById = (id) => types.find((t) => String(t.id) === String(id));
  const typeByKey = (key) => types.find((t) => t.legacy_key === key);
  const keyOfRow = (row) => typeById(row.facility_type_id)?.legacy_key || '';
  const hasRows = (key) => rows.some((row) => keyOfRow(row) === key);

  // A type with records is available; removing its last record clears the flag.
  const emit = (nextRows) => {
    const flags = { ...kemudahan };
    LEGACY_FACILITIES.forEach(({ key }) => {
      if (nextRows.some((row) => keyOfRow(row) === key)) flags[key] = true;
      else if (hasRows(key)) flags[key] = false;
    });
    onChange(nextRows, flags);
  };

  const addRow = (values) => emit([...rows, newFacilityRow(values)]);
  const updateRow = (rowKey, field, value) => emit(rows.map((r) => (r.key === rowKey ? { ...r, [field]: value } : r)));
  const removeRow = (rowKey) => emit(rows.filter((r) => r.key !== rowKey));

  const total = rows.reduce((sum, r) => sum + (Number(r.quantity) > 0 ? Number(r.quantity) : 0), 0);

  return (
    <div id="form-facilities" className="pt-6 border-t border-slate-200 space-y-6 scroll-mt-6">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-4 flex items-center">
          <Tent className="w-4 h-4 mr-2 text-blue-600" /> Kemudahan Sedia Ada
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {LEGACY_FACILITIES.map(({ key, label, icon }) => {
            const Icon = icon;
            const locked = hasRows(key);
            const checked = Boolean(kemudahan[key]) || locked;
            const type = typeByKey(key);
            return (
              <div key={key} className={`flex flex-col items-center p-4 border transition-colors ${checked ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white'}`}>
                <label className="flex flex-col items-center cursor-pointer">
                  <Icon className="w-6 h-6 mb-2" />
                  <span className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={(e) => onChange(rows, { ...kemudahan, [key]: e.target.checked })}
                      className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-sm font-medium text-center">{label}</span>
                  </span>
                </label>
                {locked && <span className="mt-2 text-[11px] text-slate-600">Ditentukan oleh butiran</span>}
                {checked && !locked && type?.status === 'Active' && (
                  <button type="button" onClick={() => addRow({ facility_type_id: String(type.id) })} className="mt-2 text-[11px] font-medium text-orange-800 underline">
                    Butiran belum direkodkan. Tambah
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-800">Pengurusan Kemudahan: Kuantiti &amp; Keadaan</h4>
            <p className="text-xs text-slate-500">Satu jenis boleh mempunyai beberapa baris mengikut keadaan. Jumlah unit: {total}</p>
          </div>
          <button type="button" onClick={() => addRow()} className="flex items-center gap-2 bg-slate-700 text-white px-3 py-2 text-sm font-medium hover:bg-slate-800">
            <Plus className="w-4 h-4" /> Tambah Kemudahan
          </button>
        </div>

        {error && <p role="alert" className="flex items-center gap-2 text-sm text-red-700 mb-3"><AlertCircle className="w-4 h-4" /> {error}</p>}
        {rows.length === 0 && <p className="text-sm text-slate-500 border border-dashed border-slate-300 p-4 text-center">Tiada butiran kemudahan direkodkan.</p>}

        <ul className="space-y-3">
          {rows.map((row, index) => (
            <li key={row.key} className="border border-slate-200 bg-slate-50 p-3">
              <div className="grid grid-cols-2 md:grid-cols-12 gap-3">
                <label className="col-span-2 md:col-span-4 text-xs font-medium text-slate-600">
                  Jenis Kemudahan
                  <select required value={row.facility_type_id} onChange={(e) => updateRow(row.key, 'facility_type_id', e.target.value)} className={inputClass}>
                    <option value="" disabled>Pilih jenis</option>
                    {types
                      .filter((t) => t.status === 'Active' || String(t.id) === row.facility_type_id)
                      .map((t) => <option key={t.id} value={t.id}>{t.nama}{t.status === 'Active' ? '' : ' (tidak aktif)'}</option>)}
                  </select>
                </label>
                <label className="col-span-1 md:col-span-2 text-xs font-medium text-slate-600">
                  Kuantiti
                  <input required type="number" min="1" step="1" inputMode="numeric" value={row.quantity} onChange={(e) => updateRow(row.key, 'quantity', e.target.value)} className={inputClass} />
                </label>
                <label className="col-span-1 md:col-span-3 text-xs font-medium text-slate-600">
                  Keadaan
                  <select required value={row.condition} onChange={(e) => updateRow(row.key, 'condition', e.target.value)} className={inputClass}>
                    <option value="" disabled>Pilih keadaan</option>
                    {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                <label className="col-span-2 md:col-span-3 text-xs font-medium text-slate-600">
                  Tarikh Pemeriksaan Terakhir
                  <input type="date" max={todayISO()} value={row.last_inspected} onChange={(e) => updateRow(row.key, 'last_inspected', e.target.value)} className={inputClass} />
                </label>
                <label className="col-span-2 md:col-span-11 text-xs font-medium text-slate-600">
                  Catatan (dalaman)
                  <input type="text" maxLength={1000} value={row.remarks} onChange={(e) => updateRow(row.key, 'remarks', e.target.value)} className={inputClass} placeholder="Cth: buaian perlu diganti" />
                </label>
                <div className="col-span-2 md:col-span-1 flex items-end justify-end">
                  <button type="button" onClick={() => removeRow(row.key)} aria-label={`Buang kemudahan #${index + 1}`} className="p-2 text-red-600 border border-red-200 bg-white hover:bg-red-50">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
