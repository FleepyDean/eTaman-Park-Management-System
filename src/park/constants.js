import { Building2, ParkingSquare, PlayCircle, Tent, Toilet } from 'lucide-react';

export const CONDITIONS = ['Baik', 'Perlu Dibaiki', 'Rosak'];

export const CONDITION_STYLES = {
  Baik: 'bg-green-50 text-green-800 border-green-300',
  'Perlu Dibaiki': 'bg-orange-50 text-orange-800 border-orange-300',
  Rosak: 'bg-red-50 text-red-800 border-red-300',
};

// ADP1 availability flags, in the order the park form has always shown them.
export const LEGACY_FACILITIES = [
  { key: 'tandas', label: 'Tandas', icon: Toilet },
  { key: 'playground', label: 'Taman Permainan', icon: PlayCircle },
  { key: 'parking', label: 'Tempat Letak Kereta', icon: ParkingSquare },
  { key: 'surau', label: 'Surau / Tempat Ibadat', icon: Building2 },
];

export const facilityIcon = (legacyKey) => LEGACY_FACILITIES.find((f) => f.key === legacyKey)?.icon || Tent;

export const todayISO = () => new Date().toLocaleDateString('en-CA');

export const formatDate = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '-');

let rowCounter = 0;
export const newFacilityRow = (values = {}) => ({
  key: `row-${++rowCounter}`,
  facility_type_id: '',
  quantity: '1',
  condition: '',
  last_inspected: '',
  remarks: '',
  ...values,
});

export const rowsFromRecords = (records = []) => records.map((r) => newFacilityRow({
  id: r.id,
  facility_type_id: String(r.facility_type_id),
  quantity: String(r.quantity),
  condition: r.condition,
  last_inspected: r.last_inspected || '',
  remarks: r.remarks || '',
}));

export const rowsToPayload = (rows) => rows.map((row) => ({
  ...(row.id ? { id: row.id } : {}),
  facility_type_id: Number(row.facility_type_id),
  quantity: Number(row.quantity),
  condition: row.condition,
  last_inspected: row.last_inspected || null,
  remarks: row.remarks,
}));

/** Mirrors the server rules so mistakes are reported before saving. */
export const validateFacilityRows = (rows) => rows.flatMap((row, index) => {
  const label = `Kemudahan #${index + 1}`;
  const errors = [];
  if (!row.facility_type_id) errors.push(`${label}: pilih jenis kemudahan.`);
  if (!/^\d+$/.test(String(row.quantity).trim()) || Number(row.quantity) < 1) {
    errors.push(`${label}: kuantiti mestilah nombor bulat positif.`);
  }
  if (!CONDITIONS.includes(row.condition)) errors.push(`${label}: pilih keadaan kemudahan.`);
  if (row.last_inspected && row.last_inspected > todayISO()) {
    errors.push(`${label}: tarikh pemeriksaan tidak boleh pada masa hadapan.`);
  }
  return errors;
});

export const scoreTone = (score) => {
  if (score >= 100) return { text: 'text-green-700', bar: 'bg-green-600', badge: 'bg-green-50 text-green-800 border-green-300', stroke: '#16a34a' };
  if (score >= 50) return { text: 'text-orange-700', bar: 'bg-orange-500', badge: 'bg-orange-50 text-orange-800 border-orange-300', stroke: '#f97316' };
  return { text: 'text-red-700', bar: 'bg-red-600', badge: 'bg-red-50 text-red-800 border-red-300', stroke: '#dc2626' };
};

export const SCORE_FILTERS = [
  { value: '', label: 'Semua Kelengkapan', test: () => true },
  { value: 'incomplete', label: 'Tidak lengkap (<100%)', test: (s) => s < 100 },
  { value: 'low', label: 'Rendah (0–49%)', test: (s) => s < 50 },
  { value: 'medium', label: 'Sederhana (50–79%)', test: (s) => s >= 50 && s < 80 },
  { value: 'high', label: 'Hampir lengkap (80–99%)', test: (s) => s >= 80 && s < 100 },
  { value: 'complete', label: 'Lengkap (100%)', test: (s) => s >= 100 },
];
