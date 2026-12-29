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

/**
 * VIS-02 — Facility Condition & Maintenance-Priority Panel.
 * Reads the existing backend endpoint GET /api/facilities/aggregate/
 * (built for the Visualization and Analytics subsystem) and shows:
 *   1. a condition donut (Baik / Perlu Dibaiki / Rosak),
 *   2. a repair-priority ranking of districts (most damage first).
 */
export default function ConditionPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const result = await apiJson('/api/facilities/aggregate/');
        if (active) setData(result.data);
      } catch (e) {
        if (active) setError(e.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const totals = data?.totals;
  const byDistrict = data?.by_district || [];

  // Repair priority: the API already sorts by (-needs_maintenance, -total_quantity).
  const prioritised = [...byDistrict].sort(
    (a, b) => (b.needs_maintenance || 0) - (a.needs_maintenance || 0)
  );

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
        Pecahan keadaan kemudahan (Baik / Perlu Dibaiki / Rosak) dan kedudukan daerah mengikut keutamaan kerja penyelenggaraan.
      </p>

      {loading && (
        <div className="flex items-center gap-2 text-sm text-slate-500 py-8">
          <Loader2 className="w-4 h-4 animate-spin" /> Memuatkan data kemudahan...
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 p-4">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> {error}
        </div>
      )}

      {!loading && !error && (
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
                Kedudukan Keutamaan Penyelenggaraan (Daerah)
              </h4>
            </div>
            <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
              {prioritised.map((district, idx) => (
                <div
                  key={district.daerah}
                  className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-100"
                >
                  <span className={`w-8 h-8 flex-shrink-0 rounded-full flex items-center justify-center text-sm font-bold
                    ${idx === 0 ? 'bg-red-100 text-red-700' : 'bg-slate-200 text-slate-600'}`}>
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{district.daerah || '-'}</p>
                    <p className="text-xs text-slate-500">
                      Baik {district.by_condition['Baik']} · Perlu Dibaiki {district.by_condition['Perlu Dibaiki']} · Rosak {district.by_condition['Rosak']}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-lg font-bold text-slate-800">{district.needs_maintenance}</div>
                    <div className="text-xs text-slate-500">perlu tindakan</div>
                  </div>
                  <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full flex-shrink-0
                    ${district.needs_maintenance >= 4 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'}`}>
                    {district.needs_maintenance >= 4 ? 'Urusan Segera' : 'Biasa'}
                  </span>
                </div>
              ))}
              {prioritised.length === 0 && (
                <p className="text-slate-400 text-center py-6 text-sm">
                  Tiada data keadaan kemudahan direkodkan.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
