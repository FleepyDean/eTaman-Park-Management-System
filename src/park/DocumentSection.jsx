import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, FileText, Loader2, Trash2, Upload } from 'lucide-react';
import { apiFetch, apiJson } from '../api';
import { formatDate } from './constants';

const sizeLabel = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/**
 * Official park documents. With `manage`, shows upload and delete controls.
 * Without it, the section is hidden when there is nothing the viewer may see.
 */
export default function DocumentSection({ tamanId, manage = false, onChanged }) {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [title, setTitle] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const fileRef = useRef(null);

  const load = useCallback(() => apiJson(`/api/taman/${tamanId}/documents/`)
    .then((result) => setDocuments(result.data))
    .catch((e) => setError(e.message))
    .finally(() => setLoading(false)), [tamanId]);

  useEffect(() => { load(); }, [load]);

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
      await load();
      onChanged?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const upload = () => {
    const file = fileRef.current?.files?.[0];
    if (!file) { setError('Sila pilih fail dokumen.'); return; }
    run(async () => {
      const body = new FormData();
      body.append('file', file);
      body.append('title', title);
      body.append('is_public', isPublic ? '1' : '0');
      await apiJson(`/api/taman/${tamanId}/documents/`, { method: 'POST', body });
      setTitle('');
      setIsPublic(false);
      fileRef.current.value = '';
    });
  };

  const remove = (doc) => {
    if (!window.confirm(`Padam dokumen "${doc.title}"?`)) return;
    run(() => apiJson(`/api/taman/${tamanId}/documents/${doc.id}/delete/`, { method: 'DELETE' }));
  };

  const download = async (doc) => {
    setError('');
    const response = await apiFetch(`/api/taman/${tamanId}/documents/${doc.id}/download/`);
    if (!response.ok) { setError('Gagal memuat turun dokumen.'); return; }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = doc.original_name;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!manage && !documents.length && !error) return null;

  return (
    <div id={manage ? 'form-documents' : 'profile-documents'} className="space-y-3 scroll-mt-6">
      <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2 flex items-center">
        <FileText className="w-4 h-4 mr-2 text-blue-600" /> Dokumen Rasmi
      </h3>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {loading && <p className="text-sm text-slate-500 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Memuatkan dokumen</p>}
      {!loading && !documents.length && <p className="text-sm text-slate-500">Tiada dokumen dimuat naik.</p>}
      <ul className="space-y-2">
        {documents.map((doc) => (
          <li key={doc.id} className="flex items-center justify-between gap-3 border border-slate-200 bg-slate-50 p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-800 truncate">{doc.title}</p>
              <p className="text-xs text-slate-500 truncate">{doc.original_name}, {sizeLabel(doc.size)}, {formatDate(doc.uploaded_at)}{manage && `, ${doc.is_public ? 'Awam' : 'Dalaman'}`}</p>
            </div>
            <div className="flex gap-1">
              <button type="button" onClick={() => download(doc)} aria-label={`Muat turun ${doc.title}`} className="p-2 text-blue-700 hover:bg-blue-50"><Download className="w-4 h-4" /></button>
              {manage && <button type="button" disabled={busy} onClick={() => remove(doc)} aria-label={`Padam ${doc.title}`} className="p-2 text-red-600 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>}
            </div>
          </li>
        ))}
      </ul>
      {manage && (
        <div className="border border-dashed border-slate-300 p-4 grid gap-3 md:grid-cols-2">
          <label className="text-xs font-medium text-slate-600">
            Fail (PDF, Word atau Excel, maksimum 10MB)
            <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx" className="block w-full text-sm mt-1" />
          </label>
          <label className="text-xs font-medium text-slate-600">
            Tajuk (pilihan)
            <input type="text" maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); upload(); } }}
              className="w-full px-3 py-2 border border-slate-300 text-sm mt-1" />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} /> Paparkan kepada orang awam
          </label>
          <div className="flex md:justify-end">
            <button type="button" onClick={upload} disabled={busy} className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2 text-sm font-medium hover:bg-blue-800 disabled:bg-slate-400">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />} Muat Naik Dokumen
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
