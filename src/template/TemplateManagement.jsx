import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { BookOpen, Download, FileSpreadsheet, Info, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  TEMPLATE_VERSION, TEMPLATE_FILE_NAME, PARK_COLUMNS, FACILITY_COLUMNS,
  JOHOR_DISTRICTS, PARK_TYPES, PBT_CODES, FACILITY_TYPES,
  FACILITY_CONDITIONS, FIELD_GUIDE_ROWS
} from './templateSchema';


function styleSheet(ws, widths, headerRow = 1) {
  ws['!cols'] = widths.map(wch => ({ wch }));
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: headerRow - 1, c: 0 }, e: { r: Math.max(headerRow, 2), c: widths.length - 1 } }) };
  ws['!rows'] = [{ hpt: 30 }, { hpt: 24 }];
}

export function buildParkProfileTemplate() {
  const wb = XLSX.utils.book_new();
  const parkRows = [PARK_COLUMNS, Array(PARK_COLUMNS.length).fill('')];
  const facilityRows = [FACILITY_COLUMNS, Array(FACILITY_COLUMNS.length).fill('')];
  const parks = XLSX.utils.aoa_to_sheet(parkRows);
  const facilities = XLSX.utils.aoa_to_sheet(facilityRows);
  const guide = XLSX.utils.aoa_to_sheet([
    ['PANDUAN TEMPLATE IMPORT eTAMAN', '', '', ''],
    ['Versi', TEMPLATE_VERSION, 'Tarikh template', new Date().toISOString().slice(0, 10)],
    ['Tujuan', 'Menyediakan maklumat profil taman lengkap untuk proses import.', '', ''],
    ['Cara penggunaan', 'Isi satu taman bagi setiap baris dalam sheet Taman. Isi kemudahan dalam sheet Kemudahan; satu baris untuk setiap jenis kemudahan.', '', ''],
    ['Pautan rekod', 'Nama Taman dalam sheet Kemudahan mesti sama tepat dengan Nama Taman dalam sheet Taman.', '', ''],
    ['Penting', 'Jangan ubah nama lajur pada baris pertama. Jangan padam sheet atau susunan lajur.', '', ''],
    ['Boundary', 'Boundary GeoJSON adalah pilihan. Gunakan Polygon WGS84; Excel tidak menyimpan peta interaktif.', '', ''],
    ['Gambar', 'Gambar taman tidak dimasukkan terus ke dalam template. Muat naik gambar melalui profil taman selepas rekod diwujudkan.', '', ''],
    ['Tarikh', 'Gunakan format YYYY-MM-DD untuk tarikh pemeriksaan, contoh 2026-12-15.', '', ''],
    ['Koordinat', 'Latitude dan Longitude menggunakan koordinat WGS84 dalam darjah perpuluhan.', '', ''],
    ['Nilai kosong', 'Biarkan sel kosong jika maklumat tidak diketahui. Jangan masukkan N/A, -, atau 0 sebagai nilai gantian.', '', ''],
    ['', '', '', ''],
    ['NAMA MEDAN', 'KEPERLUAN', 'FORMAT', 'PENERANGAN']
  ].concat(FIELD_GUIDE_ROWS));
  const lists = XLSX.utils.aoa_to_sheet([
    ['SENARAI RUJUKAN', 'NILAI'],
    ...[['Daerah', ...JOHOR_DISTRICTS], ['Jenis Taman', ...PARK_TYPES], ['PBT', ...PBT_CODES], ['Jenis Kemudahan', ...FACILITY_TYPES], ['Keadaan', ...FACILITY_CONDITIONS]].flatMap(([label, ...values]) => values.map((v, i) => [i === 0 ? label : '', v]))
  ]);

  styleSheet(parks, [28, 42, 18, 17, 22, 18, 15, 15, 42, 52, 28]);
  styleSheet(facilities, [42, 26, 14, 20, 32, 38]);
  styleSheet(guide, [32, 18, 24, 90], 13);
  styleSheet(lists, [24, 32]);

  // Header/empty cells get readable formats; numeric fields are preformatted for user entry.
  ['D2', 'G2', 'H2'].forEach(ref => { if (parks[ref]) parks[ref].z = '0.0000000'; });
  parks['D2'] = { t: 'n', v: 0, z: '0.00' };
  parks['D2'].v = undefined;
  parks['D2'].t = 's'; parks['D2'].v = '';
  facilities['C2'] = { t: 'n', v: 1, z: '0' };
  facilities['C2'].v = undefined; facilities['C2'].t = 's'; facilities['C2'].v = '';
  XLSX.utils.book_append_sheet(wb, parks, 'Taman');
  XLSX.utils.book_append_sheet(wb, facilities, 'Kemudahan');
  XLSX.utils.book_append_sheet(wb, guide, 'Panduan Medan');
  XLSX.utils.book_append_sheet(wb, lists, 'Senarai Rujukan');
  wb.Props = { Title: 'eTaman Full Park Profile Import Template', Subject: 'Template Management v2', Author: 'eTaman' };
  return wb;
}

export default function TemplateManagement({ onClose }) {
  const [showGuide, setShowGuide] = useState(true);
  const fieldCount = useMemo(() => PARK_COLUMNS.length + FACILITY_COLUMNS.length, []);
  const downloadTemplate = () => {
    const wb = buildParkProfileTemplate();
    XLSX.writeFile(wb, TEMPLATE_FILE_NAME, { compression: true });
  };
  const downloadCsv = () => {
    const rows = [PARK_COLUMNS, Array(PARK_COLUMNS.length).fill('')];
    const csv = rows.map(row => row.map(value => `"${String(value).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url; anchor.download = 'eTaman_Taman_Profile_Template_v2.csv';
    document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/60 p-3 md:p-8 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="template-title">
      <div className="max-w-5xl mx-auto bg-white shadow-2xl rounded-xl overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-5 flex items-start justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-[0.2em] text-emerald-300 font-semibold">Template Management · v{TEMPLATE_VERSION}</div>
            <h2 id="template-title" className="text-xl md:text-2xl font-bold mt-1">Full Park Profile Import Template</h2>
            <p className="text-sm text-slate-300 mt-1">Template baharu untuk maklumat profil taman yang lebih lengkap.</p>
          </div>
          <button onClick={onClose} aria-label="Tutup" className="p-2 rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 space-y-6">
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="border border-slate-200 rounded-lg p-4"><FileSpreadsheet className="w-5 h-5 text-emerald-700"/><div className="text-2xl font-bold mt-2">4</div><div className="text-xs text-slate-500">Worksheet dalam fail Excel</div></div>
            <div className="border border-slate-200 rounded-lg p-4"><CheckCircle2 className="w-5 h-5 text-emerald-700"/><div className="text-2xl font-bold mt-2">{fieldCount}</div><div className="text-xs text-slate-500">Lajur data merentasi 2 sheet input</div></div>
            <div className="border border-slate-200 rounded-lg p-4"><BookOpen className="w-5 h-5 text-emerald-700"/><div className="text-2xl font-bold mt-2">16</div><div className="text-xs text-slate-500">Kod PBT Johor tersedia</div></div>
          </div>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="border border-emerald-200 bg-emerald-50/50 rounded-xl p-5">
              <h3 className="font-semibold text-slate-900">Excel lengkap (disyorkan)</h3>
              <p className="text-sm text-slate-600 mt-2">Mengandungi sheet Taman, Kemudahan, Panduan Medan dan Senarai Rujukan untuk memastikan format data konsisten.</p>
              <button onClick={downloadTemplate} className="mt-4 inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2.5 rounded-lg text-sm font-semibold"><Download className="w-4 h-4"/> Muat Turun Excel</button>
            </div>
            <div className="border border-slate-200 rounded-xl p-5">
              <h3 className="font-semibold text-slate-900">CSV ringkas</h3>
              <p className="text-sm text-slate-600 mt-2">Untuk aplikasi yang hanya menerima CSV. Hanya mengandungi medan profil taman; data kemudahan berbilang baris dan panduan berada dalam Excel.</p>
              <button onClick={downloadCsv} className="mt-4 inline-flex items-center gap-2 border border-slate-300 hover:bg-slate-50 text-slate-800 px-4 py-2.5 rounded-lg text-sm font-semibold"><Download className="w-4 h-4"/> Muat Turun CSV</button>
            </div>
          </div>
          <div className="border border-amber-200 bg-amber-50 rounded-lg p-4 flex gap-3 text-sm text-amber-950"><AlertTriangle className="w-5 h-5 shrink-0 mt-0.5"/><p><b>Nota integrasi:</b> versi ini membina template yang lengkap. Parser import semasa masih perlu dikemas kini dalam modul Drag & Drop Parser untuk membaca sheet Kemudahan, koordinat dan Boundary GeoJSON serta menyimpan nilai tersebut ke profil.</p></div>
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <button onClick={() => setShowGuide(v => !v)} className="w-full flex items-center justify-between px-4 py-3 bg-slate-50 text-left"><span className="font-semibold text-sm flex items-center gap-2"><Info className="w-4 h-4 text-blue-700"/> Kandungan template dan panduan</span><span className="text-xs text-slate-500">{showGuide ? 'Sembunyikan' : 'Lihat'}</span></button>
            {showGuide && <div className="p-4 grid md:grid-cols-2 gap-5 text-sm">
              <div><h4 className="font-semibold mb-2">Sheet Taman</h4><p className="text-slate-600">Nama, alamat, daerah, keluasan, jenis taman, PBT, latitude, longitude, deskripsi, boundary GeoJSON dan ID rujukan.</p></div>
              <div><h4 className="font-semibold mb-2">Sheet Kemudahan</h4><p className="text-slate-600">Satu baris bagi setiap kemudahan: nama taman, jenis, kuantiti, keadaan, tarikh pemeriksaan dan catatan. Menyokong banyak kemudahan untuk satu taman.</p></div>
              <div><h4 className="font-semibold mb-2">Sheet Panduan Medan</h4><p className="text-slate-600">Menjelaskan keperluan, format, maksud medan dan cara mengisi data.</p></div>
              <div><h4 className="font-semibold mb-2">Sheet Senarai Rujukan</h4><p className="text-slate-600">Senarai daerah, jenis taman, kod PBT, jenis kemudahan dan keadaan sebagai nilai rujukan.</p></div>
            </div>}
          </div>
          <div className="text-xs text-slate-500">Versi template: {TEMPLATE_VERSION}. Gunakan nama lajur yang disediakan dan jangan ubah nama sheet.</div>
        </div>
      </div>
    </div>
  );
}
