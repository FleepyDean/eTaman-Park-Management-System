export const TEMPLATE_VERSION = '2.0';
export const TEMPLATE_FILE_NAME = 'eTaman_Full_Park_Profile_Template_v2.xlsx';

export const PARK_COLUMNS = [
  'Nama Taman', 'Lokasi / Alamat Lengkap', 'Daerah', 'Keluasan (Ekar)',
  'Jenis Taman', 'PBT', 'Latitude', 'Longitude', 'Deskripsi Profil Taman',
  'Boundary GeoJSON (optional)', 'Kod Rujukan / ID Luaran (optional)'
];

export const FACILITY_COLUMNS = [
  'Nama Taman (mesti sama seperti sheet Taman)', 'Jenis Kemudahan', 'Kuantiti',
  'Keadaan', 'Tarikh Pemeriksaan Terakhir (YYYY-MM-DD)', 'Catatan (optional)'
];

export const JOHOR_DISTRICTS = [
  'Johor Bahru', 'Batu Pahat', 'Kluang', 'Kota Tinggi', 'Kulai', 'Mersing',
  'Muar', 'Pontian', 'Segamat', 'Tangkak'
];

export const PARK_TYPES = [
  'Taman Tempatan', 'Taman Rekreasi', 'Taman Botani', 'Taman Awam',
  'Taman Bandar', 'Hutan Bandar', 'Lain-lain'
];

export const PBT_CODES = [
  'MBJB', 'MBIP', 'MBPG', 'MPBP', 'MPKluang', 'MPMuar', 'MPKulai',
  'MPSegamat', 'MPPengerang', 'MPPn', 'MDKT', 'MDLabis', 'MDMersing',
  'MDSR', 'MDTangkak', 'MDYP'
];

export const FACILITY_TYPES = [
  'Tandas', 'Taman Permainan', 'Tempat Letak Kereta', 'Surau / Tempat Ibadat',
  'Laluan Joging', 'Gelanggang Sukan', 'Dewan', 'Lampu', 'Bangku', 'Lain-lain'
];

export const FACILITY_CONDITIONS = ['Baik', 'Perlu Dibaiki', 'Rosak'];

export const FIELD_GUIDE_ROWS = [
  ['Nama Taman', 'Wajib', 'Teks', 'Nama rasmi taman. Gunakan nama yang konsisten dalam kedua-dua sheet.'],
  ['Lokasi / Alamat Lengkap', 'Wajib', 'Teks', 'Alamat atau lokasi penuh taman.'],
  ['Daerah', 'Wajib', 'Pilihan senarai', 'Pilih salah satu daripada 10 daerah di Johor.'],
  ['Keluasan (Ekar)', 'Disyorkan', 'Nombor positif', 'Masukkan nombor sahaja, contoh 22.00. Jangan masukkan unit dalam sel.'],
  ['Jenis Taman', 'Wajib', 'Pilihan senarai', 'Pilih jenis taman daripada senarai.'],
  ['PBT', 'Wajib', 'Kod PBT', 'Gunakan kod PBT, contoh MBJB.'],
  ['Latitude', 'Disyorkan', 'Nombor perpuluhan', 'Koordinat latitud WGS84, contoh 1.4794717.'],
  ['Longitude', 'Disyorkan', 'Nombor perpuluhan', 'Koordinat longitud WGS84, contoh 103.7358966.'],
  ['Deskripsi Profil Taman', 'Pilihan', 'Teks', 'Penerangan ringkas tentang taman.'],
  ['Boundary GeoJSON (optional)', 'Pilihan', 'GeoJSON Polygon', 'Simpan koordinat sempadan sebagai GeoJSON WGS84. Excel tidak boleh menyimpan peta interaktif.'],
  ['Kod Rujukan / ID Luaran (optional)', 'Pilihan', 'Teks', 'ID daripada sistem sumber jika ada; jangan gunakan ID pangkalan data eTaman.'],
  ['Jenis Kemudahan', 'Pilihan', 'Pilihan senarai', 'Setiap kemudahan dimasukkan sebagai satu baris dalam sheet Kemudahan.'],
  ['Kuantiti', 'Disyorkan', 'Integer ≥ 1', 'Bilangan kemudahan bagi jenis tersebut.'],
  ['Keadaan', 'Disyorkan', 'Pilihan senarai', 'Baik, Perlu Dibaiki atau Rosak.'],
  ['Tarikh Pemeriksaan Terakhir', 'Pilihan', 'YYYY-MM-DD', 'Tarikh pemeriksaan terakhir. Contoh 2026-12-15.'],
  ['Catatan', 'Pilihan', 'Teks', 'Catatan dalaman berkaitan keadaan atau penyelenggaraan.']
];
