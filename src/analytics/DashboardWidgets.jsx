import React, { useEffect, useState } from 'react';
import { GripVertical, Eye, EyeOff, Save, Loader2, AlertCircle, Trees, Wrench, MapPinned } from 'lucide-react';
import { Chart as ChartJS, ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend } from 'chart.js';
import { Doughnut, Bar } from 'react-chartjs-2';
import { apiFetch, apiJson } from '../api';

ChartJS.register(ArcElement, CategoryScale, LinearScale, BarElement, Tooltip, Legend);

const WIDGET_DEFS = [
  { key: 'park_stats', title: 'Statistik Taman', icon: Trees },
  { key: 'facility_dist', title: 'Taburan Kemudahan', icon: Wrench },
  { key: 'district_overview', title: 'Gambaran Daerah', icon: MapPinned },
];

const CONDITION_COLORS = {
  'Baik': '#16a34a',
  'Perlu Dibaiki': '#f59e0b',
  'Rosak': '#dc2626',
};

function defaultLayout() {
  return WIDGET_DEFS.map((w, i) => ({
    widget_key: w.key,
    position: i,
    is_visible: true,
  }));
}

/**
 * VIS-01 — Customizable drag-and-drop dashboard.
 *
 * Widgets can be reordered (native HTML5 drag & drop — no new library),
 * hidden/shown, and the whole layout is saved per user via
 * GET/PUT /api/dashboard-layout/. A new user with no saved layout
 * automatically sees the default arrangement.
 */
export default function DashboardWidgets() {
  const [layout, setLayout] = useState(defaultLayout());
  const [dragKey, setDragKey] = useState(null);
  const [overKey, setOverKey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [tamanList, setTamanList] = useState([]);
  const [aggregate, setAggregate] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await apiFetch('/api/taman/');
        const result = await res.json();
        if (active && result.success) setTamanList(result.data);
      } catch (e) {
        if (active) setMsg('Gagal memuat data taman.');
      }
      try {
        const result = await apiJson('/api/facilities/aggregate/');
        if (active) setAggregate(result.data);
      } catch (e) {
        if (active) setMsg('Gagal memuat data kemudahan.');
      }
      try {
        const result = await apiJson('/api/dashboard-layout/');
        if (active && result.data?.length) {
          setLayout([...result.data].sort((a, b) => a.position - b.position));
        }
      } catch (e) {
        // Not logged in or layout not created yet — keep the default layout.
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  // --- Drag & drop handlers ---
  const handleDragStart = (e, key) => {
    setDragKey(key);
    e.dataTransfer.effectAllowed = 'move';
  };
  const handleDragOver = (e, key) => {
    e.preventDefault();
    setOverKey(key);
  };
  const handleDrop = (e, targetKey) => {
    e.preventDefault();
    if (!dragKey || dragKey === targetKey) {
      setOverKey(null);
      return;
    }
    setLayout((prev) => {
      const next = [...prev];
      const from = next.findIndex((w) => w.widget_key === dragKey);
      const to = next.findIndex((w) => w.widget_key === targetKey);
      if (from === -1 || to === -1) return prev;
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDragKey(null);
    setOverKey(null);
  };

  const toggleVisible = (key) => {
    setLayout((prev) =>
      prev.map((w) => (w.widget_key === key ? { ...w, is_visible: !w.is_visible } : w))
    );
  };

  const saveLayout = async () => {
    setSaving(true);
    setMsg('');
    try {
      await apiJson('/api/dashboard-layout/save/', {
        method: 'PUT',
        json: {
          widgets: layout.map((w, i) => ({
            widget_key: w.widget_key,
            position: i,
            is_visible: w.is_visible,
          })),
        },
      });
      setMsg('✅ Susun atur disimpan untuk akaun anda.');
      setTimeout(() => setMsg(''), 3500);
    } catch (e) {
      setMsg(`❌ Gagal menyimpan: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const visibleWidgets = layout.filter((w) => w.is_visible);
  const hiddenWidgets = layout.filter((w) => !w.is_visible);
  const totalKeluasan = tamanList.reduce((acc, t) => acc + (parseFloat(t.keluasan) || 0), 0);
  const districtCounts = tamanList.reduce((acc, t) => {
    acc[t.daerah] = (acc[t.daerah] || 0) + 1;
    return acc;
  }, {});

  const renderWidget = (widget) => {
    if (widget.widget_key === 'park_stats') {
      return (
        <div className="grid grid-cols-3 gap-4 text-center">
          <div className="bg-blue-50 p-4 rounded-lg">
            <div className="text-2xl font-bold text-blue-700">{tamanList.length}</div>
            <div className="text-xs text-slate-500 uppercase tracking-wider">Jumlah Taman</div>
          </div>
          <div className="bg-slate-50 p-4 rounded-lg">
            <div className="text-2xl font-bold text-slate-700">{totalKeluasan.toFixed(2)}</div>
            <div className="text-xs text-slate-500 uppercase tracking-wider">Keluasan (Ekar)</div>
          </div>
          <div className="bg-amber-50 p-4 rounded-lg">
            <div className="text-2xl font-bold text-amber-700">{Object.keys(districtCounts).length}</div>
            <div className="text-xs text-slate-500 uppercase tracking-wider">Daerah</div>
          </div>
        </div>
      );
    }

    if (widget.widget_key === 'facility_dist') {
      const totals = aggregate?.totals;
      return (
        <div className="flex flex-col items-center gap-4">
          <div className="relative w-52 h-52">
            <Doughnut
              data={{
                labels: Object.keys(CONDITION_COLORS),
                datasets: [{
                  data: Object.keys(CONDITION_COLORS).map((c) => totals?.by_condition?.[c] || 0),
                  backgroundColor: Object.values(CONDITION_COLORS),
                  borderWidth: 2,
                }],
              }}
              options={{
                cutout: '60%',
                responsive: true,
                maintainAspectRatio: true,
                plugins: {
                  legend: { display: false },
                  tooltip: { callbacks: { label: (ctx) => `${ctx.label}: ${ctx.parsed} unit` } },
                },
              }}
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-bold text-slate-800">{totals?.total_quantity ?? 0}</span>
              <span className="text-xs text-slate-500 uppercase">Unit</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 justify-center text-xs">
            {Object.keys(CONDITION_COLORS).map((c) => (
              <span key={c} className="flex items-center gap-1.5 text-slate-600">
                <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: CONDITION_COLORS[c] }} />
                {c} ({totals?.by_condition?.[c] || 0})
              </span>
            ))}
          </div>
        </div>
      );
    }

    // district_overview
    const entries = Object.entries(districtCounts).sort((a, b) => b[1] - a[1]);
    return (
      <div>
        <div className="h-52">
          <Bar
            data={{
              labels: entries.map((e) => e[0]),
              datasets: [{
                label: 'Bilangan Taman',
                data: entries.map((e) => e[1]),
                backgroundColor: '#3b82f6',
              }],
            }}
            options={{
              responsive: true,
              maintainAspectRatio: false,
              plugins: { legend: { display: false } },
            }}
          />
        </div>
        {entries.length > 0 && (
          <p className="text-xs text-slate-500 mt-2">
            Daerah teratas: <span className="font-semibold text-slate-700">{entries[0][0]}</span> ({entries[0][1]} taman)
          </p>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="bg-white p-6 border border-slate-200 flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin" /> Memuatkan papan pemuka...
      </div>
    );
  }

  return (
    <div className="bg-white p-6 border border-slate-200">
      <div className="flex items-center justify-between mb-1">
        <div className="flex items-center gap-2">
          <MapPinned className="w-5 h-5 text-blue-600" />
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">
            Papan Pemuka Boleh Susun Secara Seret
          </h3>
        </div>
        <button
          onClick={saveLayout}
          disabled={saving}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Menyimpan...' : 'Simpan Susun Atur'}
        </button>
      </div>
      <p className="text-xs text-slate-500 mb-5">
        Seret kad untuk menyusun semula, gunakan butang mata untuk menyembunyikan atau memaparkan kad.
        Susun atur disimpan mengikut akaun pengguna.
      </p>

      {msg && (
        <div className="flex items-start gap-2 text-sm mb-4 bg-slate-50 border border-slate-200 p-3">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> {msg}
        </div>
      )}

      {/* Visible widgets */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {visibleWidgets.map((widget) => {
          const def = WIDGET_DEFS.find((w) => w.key === widget.widget_key);
          return (
            <div
              key={widget.widget_key}
              onDragStart={(e) => handleDragStart(e, widget.widget_key)}
              onDragOver={(e) => handleDragOver(e, widget.widget_key)}
              onDrop={(e) => handleDrop(e, widget.widget_key)}
              className={`bg-slate-50 border-2 transition-all rounded-lg
                ${dragKey === widget.widget_key ? 'opacity-40 border-blue-400' : ''}
                ${overKey === widget.widget_key ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}
            >
              {/* Card header = drag handle + title + toggle */}
              <div
                className="flex items-center justify-between px-4 py-2 bg-white rounded-t-lg cursor-move border-b border-slate-200"
                draggable
              >
                <div className="flex items-center gap-2 text-slate-600">
                  <GripVertical className="w-4 h-4" />
                  {def?.icon && <def.icon className="w-4 h-4" />}
                  <span className="text-sm font-semibold">{def?.title || widget.widget_key}</span>
                </div>
                <button
                  onClick={() => toggleVisible(widget.widget_key)}
                  className="text-slate-400 hover:text-slate-600 transition-colors"
                  title="Sembunyikan kad ini"
                >
                  {widget.is_visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
              <div className="p-5">{renderWidget(widget)}</div>
            </div>
          );
        })}
      </div>

      {/* Hidden widgets */}
      {hiddenWidgets.length > 0 && (
        <div className="mt-5 pt-4 border-t border-slate-200">
          <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
            Kad disembunyikan ({hiddenWidgets.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {hiddenWidgets.map((widget) => {
              const def = WIDGET_DEFS.find((w) => w.key === widget.widget_key);
              return (
                <button
                  key={widget.widget_key}
                  onClick={() => toggleVisible(widget.widget_key)}
                  className="flex items-center gap-2 text-sm bg-slate-100 text-slate-600 px-3 py-1.5 border border-slate-200 hover:bg-slate-200 transition-colors"
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  {def?.title} — Tunjuk semula
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
