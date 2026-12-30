import React, { useEffect, useMemo, useState } from 'react';
import { GripVertical, Eye, EyeOff, Save, Loader2, AlertCircle, Trees, Map, MapPin, Move } from 'lucide-react';
import { apiJson } from '../api';

const WIDGET_DEFS = [
  { key: 'jumlah_taman', title: 'Jumlah Taman', icon: Trees, accent: 'border-l-blue-600', iconColor: 'text-blue-100' },
  { key: 'jumlah_keluasan', title: 'Jumlah Keluasan (Ekar)', icon: Map, accent: 'border-l-slate-600', iconColor: 'text-slate-100' },
  { key: 'daerah_tertinggi', title: 'Daerah Tertinggi', icon: MapPin, accent: 'border-l-amber-500', iconColor: 'text-amber-100' },
];

function defaultLayout() {
  return WIDGET_DEFS.map((w, i) => ({
    widget_key: w.key,
    position: i,
    is_visible: true,
  }));
}

// Keep only the current card keys; older saved layouts (from the previous
// 3-widget dashboard) fall back to the default arrangement.
function normalizeLayout(saved) {
  const defaults = defaultLayout();
  if (!saved?.length) return defaults;
  const known = new Set(WIDGET_DEFS.map((w) => w.key));
  const savedKnown = saved.filter((w) => known.has(w.widget_key));
  if (!savedKnown.length) return defaults;
  const ordered = [...savedKnown].sort((a, b) => a.position - b.position);
  const present = new Set(ordered.map((w) => w.widget_key));
  defaults.forEach((d) => { if (!present.has(d.widget_key)) ordered.push(d); });
  return ordered;
}

/**
 * VIS-01 — Customizable drag-and-drop dashboard (stat cards).
 *
 * The three summary cards (Jumlah Taman, Jumlah Keluasan, Daerah Tertinggi)
 * can be dragged to reorder, hidden/shown, and the arrangement is saved per
 * daerah via GET/PUT /api/dashboard-layout/?scope=<code>. The dashboard
 * follows the PBT selected on the Laporan tab, so each daerah keeps its own
 * layout and only that daerah's data is shown.
 */
export default function DashboardWidgets({ tamanList = [], selectedPBT }) {
  const [layout, setLayout] = useState(defaultLayout());
  const [dragKey, setDragKey] = useState(null);
  const [overKey, setOverKey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  const scopeCode = selectedPBT?.code || 'default';

  // All card data is scoped to the selected daerah only.
  const scopedTaman = useMemo(() => {
    if (!selectedPBT) return tamanList;
    return tamanList.filter(
      (t) => t.PBT === selectedPBT.fullName || t.PBT === selectedPBT.code
    );
  }, [tamanList, selectedPBT]);

  const jumlahTaman = scopedTaman.length;
  const jumlahKeluasan = scopedTaman.reduce((acc, t) => acc + (parseFloat(t.keluasan) || 0), 0);
  const daerahCounts = scopedTaman.reduce((acc, t) => {
    acc[t.daerah] = (acc[t.daerah] || 0) + 1;
    return acc;
  }, {});
  const daerahEntries = Object.entries(daerahCounts).sort((a, b) => b[1] - a[1]);
  const daerahTertinggi = daerahEntries[0] || null;

  // Load this daerah's saved arrangement whenever the daerah changes.
  useEffect(() => {
    let active = true;
    setLoading(true);
    (async () => {
      try {
        const result = await apiJson(`/api/dashboard-layout/?scope=${encodeURIComponent(scopeCode)}`);
        if (active) setLayout(normalizeLayout(result.data));
      } catch (e) {
        // Not logged in or no layout saved yet — keep the default arrangement.
        if (active) setLayout(defaultLayout());
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [scopeCode]);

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
          scope: scopeCode,
        },
      });
      setMsg(`✅ Susun atur disimpan untuk ${scopeCode === 'default' ? 'semua daerah' : scopeCode}.`);
      setTimeout(() => setMsg(''), 3500);
    } catch (e) {
      setMsg(`❌ Gagal menyimpan: ${e.message}`);
    } finally {
      setSaving(false);
    }
  };

  const renderCardContent = (widgetKey) => {
    if (widgetKey === 'jumlah_taman') {
      return (
        <>
          <p className="text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Jumlah Taman</p>
          <h3 className="text-3xl font-bold text-slate-800">{jumlahTaman}</h3>
        </>
      );
    }
    if (widgetKey === 'jumlah_keluasan') {
      return (
        <>
          <p className="text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Jumlah Keluasan (Ekar)</p>
          <h3 className="text-3xl font-bold text-slate-800">{jumlahKeluasan.toFixed(2)}</h3>
        </>
      );
    }
    return (
      <>
        <p className="text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Daerah Tertinggi</p>
        <h3 className="text-xl font-bold text-slate-800">{daerahTertinggi ? daerahTertinggi[0] : 'Tiada'}</h3>
        <p className="text-sm text-slate-500">{daerahTertinggi ? `${daerahTertinggi[1]} Taman` : ''}</p>
      </>
    );
  };

  if (loading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="bg-white p-6 border-l-4 border-l-slate-200 animate-pulse">
            <div className="h-3 w-24 bg-slate-200 mb-3" />
            <div className="h-8 w-20 bg-slate-200" />
          </div>
        ))}
      </div>
    );
  }

  const visibleWidgets = layout.filter((w) => w.is_visible);
  const hiddenWidgets = layout.filter((w) => !w.is_visible);

  return (
    <div>
      {/* Subtle toolbar — no title, just a hint and the save button */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <p className="text-xs text-slate-400 flex items-center gap-1.5">
          <Move className="w-3.5 h-3.5" />
          Seret kad untuk menyusun semula · susun atur disimpan untuk {scopeCode === 'default' ? 'semua daerah' : scopeCode}
        </p>
        <button
          onClick={saveLayout}
          disabled={saving}
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 transition-colors disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Menyimpan...' : 'Simpan Susun Atur'}
        </button>
      </div>

      {msg && (
        <div className="flex items-start gap-2 text-sm mb-4 bg-white border border-slate-200 p-3">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" /> {msg}
        </div>
      )}

      {/* Draggable stat cards — full width, 3 columns */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {visibleWidgets.map((widget) => {
          const def = WIDGET_DEFS.find((w) => w.key === widget.widget_key);
          if (!def) return null;
          const Icon = def.icon;
          return (
            <div
              key={widget.widget_key}
              draggable
              onDragStart={(e) => handleDragStart(e, widget.widget_key)}
              onDragOver={(e) => handleDragOver(e, widget.widget_key)}
              onDrop={(e) => handleDrop(e, widget.widget_key)}
              className={`bg-white p-6 border-l-4 ${def.accent} transition-all
                ${dragKey === widget.widget_key ? 'opacity-40' : ''}
                ${overKey === widget.widget_key ? 'ring-2 ring-blue-500' : ''}`}
            >
              {/* Card toolbar: drag handle + hide/show */}
              <div className="flex items-center justify-between mb-3">
                <GripVertical className="w-4 h-4 text-slate-300 cursor-move" />
                <button
                  onClick={() => toggleVisible(widget.widget_key)}
                  className="text-slate-300 hover:text-slate-500 transition-colors"
                  title="Sembunyikan kad ini"
                >
                  <Eye className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center justify-between">
                <div>{renderCardContent(widget.widget_key)}</div>
                <Icon className={`w-12 h-12 ${def.iconColor}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Hidden cards */}
      {hiddenWidgets.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Kad disembunyikan:</span>
          {hiddenWidgets.map((widget) => {
            const def = WIDGET_DEFS.find((w) => w.key === widget.widget_key);
            return (
              <button
                key={widget.widget_key}
                onClick={() => toggleVisible(widget.widget_key)}
                className="flex items-center gap-1.5 text-xs bg-white text-slate-600 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <EyeOff className="w-3.5 h-3.5" />
                {def?.title} — Tunjuk semula
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
