import React, { useState } from 'react';
import { Plus, Trash2, Check, AlertCircle } from 'lucide-react';

/**
 * VIS-03 — Saved filter presets.
 *
 * Pure presentation component. State and API calls live in App.jsx
 * (the Senarai Taman filter bar) and are passed in as props:
 *
 *   criteria     : the current filter values object (to be saved)
 *   presets      : list of {id, name, criteria} from /api/filter-presets/
 *   activePreset : name of the currently applied preset
 *   error        : error message string
 *   onSave       : (name) => Promise  — saves current criteria under a name
 *   onApply      : (preset) => void   — applies a preset's criteria
 *   onDelete     : (preset) => Promise — deletes a preset
 *   onClearError : () => void
 */
export default function FilterPresets({
  criteria,
  presets,
  activePreset,
  error,
  onSave,
  onApply,
  onDelete,
  onClearError,
}) {
  const [presetName, setPresetName] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const name = presetName.trim();
    if (!name) return;
    setSaving(true);
    if (onClearError) onClearError();
    await onSave(name);
    setPresetName('');
    setSaving(false);
  };

  return (
    <div className="pt-3 border-t border-slate-100 space-y-3">
      {/* Save current filters as a preset */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-medium text-slate-500 uppercase tracking-wider">
          Simpan Tapisan:
        </label>
        <input
          type="text"
          value={presetName}
          onChange={(e) => setPresetName(e.target.value)}
          placeholder="Nama preset (contoh: Taman Kluang)"
          className="flex-1 min-w-[200px] px-3 py-1.5 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 bg-white"
        />
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !presetName.trim()}
          className="flex items-center gap-1.5 text-sm font-medium text-white bg-blue-600 px-3 py-1.5 hover:bg-blue-700 transition-colors disabled:opacity-60"
        >
          {saving ? <span className="text-xs">Menyimpan...</span> : <><Plus className="w-3.5 h-3.5" /> Simpan</>}
        </button>
      </div>

      {/* Error notice */}
      {error && (
        <div className="flex items-start gap-2 text-sm text-red-700 bg-red-50 border border-red-200 p-2.5">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      {/* Saved presets */}
      {presets.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
            Preset Tersimpan:
          </span>
          {presets.map((preset) => (
            <div
              key={preset.id}
              className={`flex items-center gap-1.5 text-sm border px-3 py-1.5 transition-colors
                ${activePreset === preset.name
                  ? 'bg-blue-50 border-blue-300 text-blue-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700'}`}
            >
              <button
                type="button"
                onClick={() => onApply(preset)}
                className="hover:underline font-medium"
                title="Gunakan preset ini"
              >
                {preset.name}
              </button>
              {activePreset === preset.name && <Check className="w-3.5 h-3.5 text-blue-600" />}
              <button
                type="button"
                onClick={() => onDelete(preset)}
                className="text-slate-400 hover:text-red-600 transition-colors"
                title="Padam preset"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
