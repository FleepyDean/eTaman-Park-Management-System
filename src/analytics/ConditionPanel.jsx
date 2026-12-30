import React, { useEffect, useState } from 'react';
import { Loader2, AlertCircle, Wrench, ListChecks } from 'lucide-react';
import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import { apiJson } from '../api';

ChartJS.register(ArcElement, Tooltip, Legend);

const CONDITION_COLORS = {
  'Baik': '#16a34a',
  'Perlu Dibaiki': '#f59e0b',
  'Rosak': '#dc2626',
};

function priorityOf(units) {
  if (units >= 4) return { label: 'Urusan Segera', style: 'bg-red-100 text-red-700' };
  if (units > 0) return { label: 'Biasa', style: 'bg-amber-100 text-amber-700' };
  return { label: 'Tiada tindakan', style: 'bg-green-100 text-green-700' };
}

/**
 * VIS-02 — Facility Condition & Maintenance-Priority Panel.
 *
 * Shows only the daerah/PBT opened on the Laporan tab, the same scope as the
 * Jumlah Taman, Jumlah Keluasan and Daerah Tertinggi cards:
 *   GET /api/facilities/aggregate/?pbt=<code>
 *   1. condition donut (Baik / Perlu Dibaiki / Rosak) for that daerah,
 *   2. repair-priority ranking of the taman inside that daerah.
 * Without selectedPBT it falls back to all data, ranked by row.
 */
export default function ConditionPanel({ selectedPBT }) {
  const pbtCode = selectedPBT?.code || '';
  const [result, setResult] = useState({ scope: null, data: null, error: '' });

  useEffect(() => {
    let active = true;
    const query = pbtCode ? `?pbt=${encodeURIComponent(pbtCode)}` : '';
    apiJson(`/api/facilities/aggregate/${query}`)
      .then((res) => { if (active) setResult({ scope: pbtCode, data: res.data, error: '' }); })
      .catch((e) => { if (active) setResult({ scope: pbtCode, data: null, error: e.message }); });
    return () => { active = false; };
  }, [pbtCode]);

  // Never show the previous daerah's numbers while the next one is loading.
  const loading = result.scope !== pbtCode;
  const { data, error } = result;
  const totals = data?.totals;
  const hasRecords = (totals?.total_quantity || 0) > 0;

  // Most units needing action first.
  const prioritised = (pbtCode ? data?.by_park || [] : data?.by_district || [])
    .map((row) => ({
      ...row,
      id: pbtCode ? row.taman_id : row.daerah,
      name: (pbtCode ? row.taman : row.daerah) || '-',
    }))
    .sort((a, b) => (b.needs_maintenance || 0) - (a.needs_maintenance || 0));

  const doughnutData = {
    labels: Object.keys(CONDITION_COLORS),
    datasets: [{
      data: Object.keys(CONDITION_COLORS).map(c => totals?.by_condition?.[c] || 0),
      backgroundColor: Object.values(CONDITION_COLORS),
      borderWidth: 2,
    }],
  };

  return (
    <div className="bg-white p-6 border border-slate-200">
      <div className="flex items-center gap-2 mb-1">
        <Wrench className="w-5 h-5 text-blue-600" />
        <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
          Panel Keadaan Kemudahan & Keutamaan Penyelenggaraan
        </h3>
      </div>
      <p className="text-xs text-slate-500 mb-6">
        {pbtCode
          ? `Data untuk ${selectedPBT.nama || pbtCode} sahaja: keadaan kemudahan dan taman yang perlu diselenggara dahulu.`
          : 'Data semua daerah: keadaan kemudahan dan daerah yang perlu diselenggara dahulu.'}
      </p>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin" /> Memuatkan data kemudahan...
        </div>
      )}

      {!loading && error && (
        <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 p-4">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {!loading && !error && !hasRecords && (
        <div className="text-center py-10 border border-dashed border-slate-200">
          <Wrench className="w-8 h-8 mx-auto mb-3 text-slate-300" />
          <p className="text-sm font-medium text-slate-700">
            Tiada rekod keadaan kemudahan{pbtCode ? ` untuk ${pbtCode}` : ''}.
          </p>
          <p className="text-xs text-slate-500 mt-1">Tambah rekod kemudahan pada profil taman untuk melihat analisis ini.</p>
        </div>
      )}

      {!loading && !error && hasRecords && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Condition donut */}
          <div>
            <div className="relative w-52 h-52 mx-auto">
              <Doughnut
                data={doughnutData}
                options={{
                  cutout: '60%',
                  responsive: true,
                  maintainAspectRatio: true,
                  plugins: {
                    legend: { display: false },
                    tooltip: {
                      callbacks: {
                        label: (context) => `${context.label}: ${context.parsed} unit`,
                      },
                    },
                  },
                }}
              />
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold text-slate-800">
                  {totals?.total_quantity ?? 0}
                </span>
                <span className="text-xs text-slate-500 uppercase tracking-wider">Jumlah Unit</span>
              </div>
            </div>

            {/* Legend with counts and percentages */}
            <div className="mt-4 space-y-2">
              {Object.keys(CONDITION_COLORS).map((condition) => {
                const count = totals?.by_condition?.[condition] || 0;
                const pct = totals?.total_quantity
                  ? ((count / totals.total_quantity) * 100).toFixed(1)
                  : 0;
                return (
                  <div key={condition} className="flex items-center gap-3 text-sm">
                    <span className={`w-4 h-4 rounded-sm`} style={{ backgroundColor: CONDITION_COLORS[condition] }} />
                    <span className="flex-1 text-slate-700">{condition}</span>
                    <span className="font-semibold text-slate-800">{count}</span>
                    <span className="text-slate-500 w-16 text-right">{pct}%</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Repair priority ranking */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <ListChecks className="w-5 h-5 text-amber-600" />
              <h4 className="text-sm font-semibold text-slate-800">
                Kedudukan Keutamaan Penyelenggaraan ({pbtCode ? `Taman di ${pbtCode}` : 'Daerah'})
              </h4>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {prioritised.map((row, idx) => (
                <div
                  key={row.id}
                  className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-100"
                >
                  <span className={`w-8 h-8 flex-shrink-0 rounded-full flex items-center justify-center text-sm font-bold
                    ${idx === 0 && row.needs_maintenance > 0 ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-600'}`}>
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{row.name}</p>
                    <p className="text-xs text-slate-500 flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CONDITION_COLORS['Baik'] }} />
                        Baik {row.by_condition['Baik']}
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CONDITION_COLORS['Perlu Dibaiki'] }} />
                        Perlu Dibaiki {row.by_condition['Perlu Dibaiki']}
                      </span>
                      <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CONDITION_COLORS['Rosak'] }} />
                        Rosak {row.by_condition['Rosak']}
                      </span>
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0 flex flex-col items-end gap-1">
                    <div>
                      <span className="text-lg font-bold text-slate-800">{row.needs_maintenance}</span>
                      <span className="text-xs text-slate-500 ml-1">perlu tindakan</span>
                    </div>
                    <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full
                      ${priorityOf(row.needs_maintenance).style}`}>
                      {priorityOf(row.needs_maintenance).label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
