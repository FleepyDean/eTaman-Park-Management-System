<<<<<<< Updated upstream
import React, { useState, useMemo, useEffect } from 'react';
=======
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

>>>>>>> Stashed changes
import { 
  Trees, Plus, List, BarChart3, Search, Filter, 
  Edit, Trash2, Eye, MapPin, Map, Ruler, CheckSquare, 
  XSquare, Download, Car, Tent, Home, Baby,
  Sparkles, Bot, Loader2, AlignLeft, X, Upload, AlertCircle, ArrowLeft,
  Building2, Check, XIcon, Toilet, ParkingSquare, PlayCircle,
  TreePineIcon
} from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
<<<<<<< Updated upstream

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';
const apiUrl = (path) => `${API_BASE_URL}${path}`;

=======
import SystemAdmin from './SystemAdmin';
import { apiFetch, apiJson, apiUrl, getToken, setToken, SESSION_EXPIRED_EVENT } from './api';
import ConditionPanel from './analytics/ConditionPanel';
import DashboardWidgets from './analytics/DashboardWidgets';
import FilterPresets from './analytics/FilterPresets';
import CompletenessPanel from './park/CompletenessPanel';
import DocumentSection from './park/DocumentSection';
import FacilityManager from './park/FacilityManager';
import FacilityOverview from './park/FacilityOverview';
import { rowsFromRecords, rowsToPayload, SCORE_FILTERS, scoreTone, validateFacilityRows } from './park/constants';
import AreaVerification from './map/AreaVerification';
import BoundaryEditor from './map/BoundaryEditor';
import { EMPTY_MAP_FILTERS } from './map/filters';
import ParkLocationMap from './map/ParkLocationMap';
import ParkMapExplorer from './map/ParkMapExplorer';

>>>>>>> Stashed changes
// --- UTILITI API GEMINI ---
const callGeminiAPI = async (prompt) => {
  const apiKey = "";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
  const payload = {
    contents: [{ parts: [{ text: prompt }] }]
  };
<<<<<<< Updated upstream

  let retries = 5;
  let delay = 1000;

  while (retries > 0) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      
      const result = await response.json();
      return result.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (error) {
      retries--;
      if (retries === 0) {
        console.error("Gemini API Error:", error);
        throw new Error("Gagal menyambung ke pelayan AI. Sila cuba lagi.");
      }
      await new Promise(res => setTimeout(res, delay));
      delay *= 2;
    }
  }
=======

  let retries = 5;
  let delay = 1000;

  while (retries > 0) {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      
      const result = await response.json();
      return result.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } catch (error) {
      retries--;
      if (retries === 0) {
        console.error("Gemini API Error:", error);
        throw new Error("Gagal menyambung ke pelayan AI. Sila cuba lagi.");
      }
      await new Promise(res => setTimeout(res, delay));
      delay *= 2;
    }
  }
};

const FACILITIES = ['tandas', 'surau', 'playground', 'parking'];
const KEMUDAHAN_LABELS = {
  tandas: 'Tandas',
  playground: 'Taman Permainan',
  parking: 'Tempat Letak Kereta',
  surau: 'Surau / Tempat Ibadat'
>>>>>>> Stashed changes
};
const JENIS_TAMAN_AI = ['taman tempatan', 'taman rekreasi', 'taman botani', 'taman awam', 'taman bandar', 'hutan bandar', 'taman'];
const PBT_LOOKUP = [
  { code: 'MBJB', names: ['mbjb', 'majlis bandaraya johor bahru'] },
  { code: 'MBIP', names: ['mbip', 'majlis bandaraya iskandar puteri'] },
  { code: 'MBPG', names: ['mbpg', 'majlis bandaraya pasir gudang'] },
  { code: 'MPBP', names: ['mpbp', 'majlis perbandaran batu pahat'] },
  { code: 'MPKluang', names: ['mpkluang', 'majlis perbandaran kluang'] },
  { code: 'MPMuar', names: ['mpmuar', 'majlis perbandaran muar'] },
  { code: 'MPKulai', names: ['mpkulai', 'majlis perbandaran kulai'] },
  { code: 'MPSegamat', names: ['mpsegamat', 'majlis perbandaran segamat'] },
  { code: 'MPPengerang', names: ['mppengerang', 'majlis perbandaran pengerang'] },
  { code: 'MPPn', names: ['mppn', 'majlis perbandaran pontian'] },
  { code: 'MDKT', names: ['mdkt', 'majlis daerah kota tinggi'] },
  { code: 'MDLabis', names: ['mdlabis', 'majlis daerah labis'] },
  { code: 'MDMersing', names: ['mdmersing', 'majlis daerah mersing'] },
  { code: 'MDSR', names: ['mdsr', 'majlis daerah simpang renggam'] },
  { code: 'MDTangkak', names: ['mdtangkak', 'majlis daerah tangkak'] },
  { code: 'MDYP', names: ['mdyp', 'majlis daerah yong peng'] }
];

const QUICK_SUGGESTIONS = [
  'Berapa jumlah taman yang ada?',
  'Taman MBJB dengan parking',
  'Taman yang ada surau dan tandas',
  'Senarai taman rekreasi',
  'Apa kemudahan di Taman Merdeka?'
];

const formatFacilityText = (kemudahan) => {
  return FACILITIES
    .filter(key => kemudahan?.[key])
    .map(item => item === 'parking' ? 'parking' : item)
    .join(', ');
};

const formatParkCard = (taman) => {
  const facilities = formatFacilityText(taman.kemudahan);
  return `• ${taman.nama} (${taman.daerah}) — ${taman.jenis}${facilities ? `, kemudahan: ${facilities}` : ''}`;
};

const buildParkSummary = (filtered) => {
  if (!filtered.length) return 'Maaf, tiada taman yang sepadan dengan kriteria tersebut dalam sistem.';
  const lines = filtered.slice(0, 6).map(formatParkCard);
  const more = filtered.length > 6 ? `\nDan ${filtered.length - 6} taman lagi memenuhi kriteria.` : '';
  return `${filtered.length} taman ditemui:\n${lines.join('\n')}${more}`;
};

const findPBTMatches = (query) => {
  const match = PBT_LOOKUP.find((item) => item.names.some(name => query.includes(name)));
  return match ? [match.code] : [];
};

const findJenisMatch = (query) => {
  return JENIS_TAMAN_AI.find((jenis) => query.includes(jenis));
};

const parseFacilityFilters = (query) => {
  const filters = {};
  FACILITIES.forEach((facility) => {
    if (!query.includes(facility)) return;
    const negativePattern = new RegExp(`(?:tidak ada|tiada|tanpa)\\s+${facility}|${facility}\\s+(?:tidak ada|tiada|tanpa)`, 'i');
    filters[facility] = !negativePattern.test(query);
  });
  return filters;
};

const filterTamanList = (tamanList, query) => {
  const normalized = query.toLowerCase();
  const facilityFilters = parseFacilityFilters(normalized);
  const pbtCodes = findPBTMatches(normalized);
  const jenisFilter = findJenisMatch(normalized);

  return tamanList.filter((taman) => {
    const facilityMatch = Object.entries(facilityFilters).every(([key, required]) => {
      return required ? taman.kemudahan?.[key] : !taman.kemudahan?.[key];
    });
    const pbtMatch = pbtCodes.length
      ? pbtCodes.includes(taman.PBT) || pbtCodes.some(code => taman.PBT?.toLowerCase().includes(code.toLowerCase()))
      : true;
    const jenisMatch = jenisFilter ? taman.jenis.toLowerCase().includes(jenisFilter) : true;
    return facilityMatch && pbtMatch && jenisMatch;
  });
};

const callOpenAIReply = async (userText, tamanList) => {
  const OPENAI_KEY = import.meta.env.VITE_OPENAI_API_KEY;
  if (!OPENAI_KEY) return '';
  const prompt = `Kamu ialah chatbot untuk sistem pengurusan taman. Jawab dalam Bahasa Melayu sahaja. Gunakan data taman berikut:\n${tamanList.map((t) => `${t.nama} | ${t.daerah} | ${t.jenis} | PBT: ${t.PBT} | kemudahan: ${formatFacilityText(t.kemudahan)}`).join('\n')}\n\nSoalan: ${userText}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${OPENAI_KEY}`
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'Anda adalah pembantu Bahasa Melayu untuk sistem pengurusan taman. Gunakan maklumat taman yang tersedia dan jawab secara langsung.' },
        { role: 'user', content: prompt }
      ],
      temperature: 0.3,
      max_tokens: 350
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('OpenAI error', errorText);
    return '';
  }

  const result = await response.json();
  return result.choices?.[0]?.message?.content?.trim() || '';
};

export async function getBotReply(userText, tamanList = []) {
  const normalized = userText.trim().toLowerCase();
  const countRequest = /berapa|jumlah|berapa banyak/.test(normalized);
  const hasTamanKeyword = /taman|rekreasi|botani|awam|bandar|hutan/i.test(normalized);
  const facilityFilters = parseFacilityFilters(normalized);
  const pbtCodes = findPBTMatches(normalized);
  const jenisFilter = findJenisMatch(normalized);
  const filteredByName = tamanList.filter((taman) => normalized.includes(taman.nama.toLowerCase()));

  if (filteredByName.length > 0 && /apa|kemudahan|deskripsi|ciri|info/.test(normalized)) {
    const descriptions = filteredByName.map((taman) => `• ${taman.nama} (${taman.daerah}): ${taman.deskripsi || 'Tiada deskripsi tersedia.'}`).join('\n');
    return `Berikut ialah ringkasan taman yang anda tanya:\n${descriptions}`;
  }

  if (pbtCodes.length || Object.keys(facilityFilters).length || jenisFilter) {
    const filtered = filterTamanList(tamanList, normalized);
    if (!filtered.length) {
      return 'Maaf, saya tidak menemui taman yang sepadan dengan kriteria tersebut. Sila cuba dengan kriteria lain atau semak ejaan PBT / kemudahan anda.';
    }
    if (countRequest) {
      if (pbtCodes.length) {
        return `Terdapat ${filtered.length} taman di bawah PBT ${pbtCodes.join(', ')}.`;
      }
      if (Object.keys(facilityFilters).length) {
        const facilityText = Object.entries(facilityFilters)
          .filter(([, value]) => value)
          .map(([key]) => key)
          .join(' dan ');
        return `Terdapat ${filtered.length} taman yang mempunyai ${facilityText}.\n${buildParkSummary(filtered)}`;
      }
      if (jenisFilter) {
        return `Terdapat ${filtered.length} ${jenisFilter} dalam sistem.\n${buildParkSummary(filtered)}`;
      }
    }
    return buildParkSummary(filtered);
  }

  if (hasTamanKeyword && countRequest) {
    return `Jumlah taman dalam sistem adalah ${tamanList.length}. Anda boleh tanya tentang PBT, kemudahan, atau jenis taman.`;
  }

  if (hasTamanKeyword) {
    const filtered = filterTamanList(tamanList, normalized);
    if (filtered.length) {
      return buildParkSummary(filtered);
    }
  }

  return `Saya ialah pembantu eTaman. Anda boleh bertanya tentang jumlah taman, PBT tertentu seperti MBJB, atau kemudahan seperti tandas, surau, playground, parking. Contoh: "Taman yang ada surau" atau "Berapa banyak taman MBJB?"`;
};

// --- DATA AWAL (MOCK DATA) ---
const initialData = [
  {
    id: 1,
    nama: 'Taman Merdeka',
    lokasi: 'Jalan Kolam Ayer',
    daerah: 'Johor Bahru',
    keluasan: '30',
    jenis: 'Taman Tempatan',
    PBT: 'MBJB',
    kemudahan: { tandas: true, playground: true, parking: true, surau: true },
    deskripsi: 'Taman Merdeka merupakan sebuah taman awam yang luas dan mendamaikan di tengah bandaraya Johor Bahru. Ia menawarkan persekitaran yang sesuai untuk riadah keluarga dengan kemudahan yang lengkap.'
  },
  {
    id: 2,
    nama: 'Taman Rekreasi Gunung Lambak',
    lokasi: 'Kluang',
    daerah: 'Kluang',
    keluasan: '50',
    jenis: 'Taman Rekreasi',
    PBT: 'Rizab Hutan',
    kemudahan: { tandas: true, playground: false, parking: true, surau: true },
    deskripsi: 'Destinasi popular bagi pendaki dan pencinta alam. Taman Rekreasi Gunung Lambak di Kluang menyajikan keindahan alam semula jadi hutan simpan yang sesuai untuk aktiviti lasak dan santai.'
  },
  {
    id: 3,
    nama: 'Taman Botani Batu Pahat',
    lokasi: 'Jalan Minyak Beku',
    daerah: 'Batu Pahat',
    keluasan: '15',
    jenis: 'Taman Botani',
    PBT: 'Majlis Perbandaran',
    kemudahan: { tandas: true, playground: true, parking: true, surau: false },
    deskripsi: 'Taman Botani ini menyimpan pelbagai spesies flora yang unik. Sesuai sebagai tempat pembelajaran sambil beriadah, terutamanya bagi penduduk sekitar Batu Pahat.'
  },
  {
    id: 4,
    nama: 'Taman Tanjung Emas',
    lokasi: 'Jalan Peteri',
    daerah: 'Muar',
    keluasan: '12',
    jenis: 'Taman Awam',
    PBT: 'Majlis Perbandaran',
    kemudahan: { tandas: true, playground: true, parking: true, surau: true },
    deskripsi: 'Terletak di muara Sungai Muar, taman ini sangat sesuai untuk riadah petang sambil menikmati pemandangan matahari terbenam dan pesona bot-bot nelayan.'
  },
  {
    id: 5,
    nama: 'Hutan Bandar Putra',
    lokasi: 'Bandar Putra',
    daerah: 'Kulai',
    keluasan: '150',
    jenis: 'Taman Rekreasi',
    PBT: 'Majlis Perbandaran',
    kemudahan: { tandas: true, playground: true, parking: true, surau: true },
    deskripsi: 'Sebuah taman rekreasi berskala besar di Kulai yang mempunyai tasik buatan, trek joging yang teduh, dan pelbagai kemudahan riadah untuk semua lapisan umur.'
  },
  {
    id: 6,
    nama: 'Taman Tepi Laut Pontian',
    lokasi: 'Pusat Bandar Pontian',
    daerah: 'Pontian',
    keluasan: '5',
    jenis: 'Taman Awam',
    PBT: 'Majlis Daerah',
    kemudahan: { tandas: true, playground: true, parking: true, surau: false },
    deskripsi: 'Taman ini menawarkan pemandangan Selat Melaka yang indah. Ia merupakan kawasan tumpuan penduduk tempatan bersiar-siar sambil menikmati bayu laut pada waktu petang.'
  },
  {
    id: 7,
    nama: 'Taman Rekreasi Gunung Ledang',
    lokasi: 'Sagil',
    daerah: 'Tangkak',
    keluasan: '100',
    jenis: 'Taman Rekreasi',
    PBT: 'Rizab Hutan',
    kemudahan: { tandas: true, playground: false, parking: true, surau: true },
    deskripsi: 'Taman rekreasi terkenal dengan air terjun yang sejuk dan jernih di kaki Gunung Ledang. Sangat sesuai untuk perkelahan keluarga dan aktiviti berkhemah.'
  },
  {
    id: 8,
    nama: 'Taman Bunga Raya',
    lokasi: 'Jalan Awang',
    daerah: 'Segamat',
    keluasan: '8',
    jenis: 'Taman Awam',
    PBT: 'Majlis Perbandaran',
    kemudahan: { tandas: true, playground: true, parking: true, surau: false },
    deskripsi: 'Taman awam utama di pusat bandar Segamat. Dilengkapi dengan taman permainan kanak-kanak dan kawasan hijau yang luas untuk aktiviti komuniti setempat.'
  },
  {
    id: 9,
    nama: 'Taman Bandar Kota Tinggi',
    lokasi: 'Pusat Bandar',
    daerah: 'Kota Tinggi',
    keluasan: '10',
    jenis: 'Taman Awam',
    PBT: 'Majlis Daerah',
    kemudahan: { tandas: true, playground: true, parking: true, surau: true },
    deskripsi: 'Taman rekreasi di tebing Sungai Johor ini sering menjadi lokasi acara komuniti dan persinggahan pelancong yang berkunjung ke daerah bersejarah ini.'
  },
  {
    id: 10,
    nama: 'Taman Riadah Pantai Mersing',
    lokasi: 'Jalan Pantai',
    daerah: 'Mersing',
    keluasan: '6',
    jenis: 'Taman Awam',
    PBT: 'Majlis Daerah',
    kemudahan: { tandas: true, playground: true, parking: true, surau: true },
    deskripsi: 'Terletak berhampiran jeti utama ke pulau-pulau, taman ini menawarkan kawasan santai dengan pemandangan laut yang tenang untuk warga Mersing dan pelancong.'
  }
];

const SENARAI_DAERAH = ['Johor Bahru', 'Kluang', 'Batu Pahat', 'Muar', 'Kulai', 'Kota Tinggi', 'Segamat', 'Pontian', 'Mersing', 'Tangkak'];

// Padanan daerah → PBT (auto-isi PBT apabila daerah dipilih)
const PBT_DAERAH_MAP = {
  'Johor Bahru': 'MBJB',
  'Kluang': 'MPKluang',
  'Batu Pahat': 'MPBP',
  'Muar': 'MPMuar',
  'Kulai': 'MPKulai',
  'Kota Tinggi': 'MDKT',
  'Segamat': 'MPSegamat',
  'Pontian': 'MPPn',
  'Mersing': 'MDMersing',
  'Tangkak': 'MDTangkak',
};
const JENIS_TAMAN = ['Lot Permainan', 'Padang Permainan', 'Taman Kejiranan', 'Taman Tempatan', 'Taman Bandaran', 'Taman Wilayah', 'Taman Nasional'];

// source: https://jkt.kpkt.gov.my/data-pbt-senarai_pbt/
const SENARAI_PBT = [
  { code: 'MBJB', nama: 'Majlis Bandaraya Johor Bahru', fullName: 'Majlis Bandaraya Johor Bahru (MBJB)' },
  { code: 'MBIP', nama: 'Majlis Bandaraya Iskandar Puteri', fullName: 'Majlis Bandaraya Iskandar Puteri (MBIP)' },
  { code: 'MBPG', nama: 'Majlis Bandaraya Pasir Gudang', fullName: 'Majlis Bandaraya Pasir Gudang (MBPG)' },
  { code: 'MPBP', nama: 'Majlis Perbandaran Batu Pahat', fullName: 'Majlis Perbandaran Batu Pahat (MPBP)' },
  { code: 'MPKluang', nama: 'Majlis Perbandaran Kluang', fullName: 'Majlis Perbandaran Kluang (MPKluang)' },
  { code: 'MPMuar', nama: 'Majlis Perbandaran Muar', fullName: 'Majlis Perbandaran Muar (MPMuar)' },
  { code: 'MPKulai', nama: 'Majlis Perbandaran Kulai', fullName: 'Majlis Perbandaran Kulai (MPKulai)' },
  { code: 'MPSegamat', nama: 'Majlis Perbandaran Segamat', fullName: 'Majlis Perbandaran Segamat (MPSegamat)' },
  { code: 'MPPengerang', nama: 'Majlis Perbandaran Pengerang', fullName: 'Majlis Perbandaran Pengerang (MPPengerang)' },
  { code: 'MPPn', nama: 'Majlis Perbandaran Pontian', fullName: 'Majlis Perbandaran Pontian (MPPn)' },
  { code: 'MDKT', nama: 'Majlis Daerah Kota Tinggi', fullName: 'Majlis Daerah Kota Tinggi (MDKT)' },
  { code: 'MDLabis', nama: 'Majlis Daerah Labis', fullName: 'Majlis Daerah Labis (MDLabis)' },
  { code: 'MDMersing', nama: 'Majlis Daerah Mersing', fullName: 'Majlis Daerah Mersing (MDMersing)' },
  { code: 'MDSR', nama: 'Majlis Daerah Simpang Renggam', fullName: 'Majlis Daerah Simpang Renggam (MDSR)' },
  { code: 'MDTangkak', nama: 'Majlis Daerah Tangkak', fullName: 'Majlis Daerah Tangkak (MDTangkak)' },
  { code: 'MDYP', nama: 'Majlis Daerah Yong Peng', fullName: 'Majlis Daerah Yong Peng (MDYP)' }
];

export default function SistemPengurusanTaman() {
  const [tamanList, setTamanList] = useState([]);
  const [activeTab, setActiveTab] = useState('senarai');
  const [editingId, setEditingId] = useState(null);
  const [viewingTaman, setViewingTaman] = useState(null);
  const [tamanToDelete, setTamanToDelete] = useState(null);
  const [loading, setLoading] = useState(true);

<<<<<<< Updated upstream
=======
  // Toast State
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

  // Chatbot State
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', content: 'Hai! Saya Chatbot eTaman. Tanyakan tentang jumlah taman, PBT atau kemudahan.' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const chatScrollRef = useRef(null);

>>>>>>> Stashed changes
  // Filter & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDaerah, setFilterDaerah] = useState('');
  const [filterJenis, setFilterJenis] = useState('');
  const [filterPBT, setFilterPBT] = useState('');
  const [filterKemudahan, setFilterKemudahan] = useState({
    tandas: false, playground: false, parking: false, surau: false
  });
<<<<<<< Updated upstream
=======
  // VIS-03: tapisan berbilang kriteria + preset
  const [filterMinArea, setFilterMinArea] = useState('');
  const [filterMaxArea, setFilterMaxArea] = useState('');
  const [filterUpdatedFrom, setFilterUpdatedFrom] = useState('');
  const [filterUpdatedTo, setFilterUpdatedTo] = useState('');
  const [filterPresets, setFilterPresets] = useState([]);
  const [activePreset, setActivePreset] = useState('');
  const [filterError, setFilterError] = useState('');
>>>>>>> Stashed changes

  // Import State
  const [isImporting, setIsImporting] = useState(false);
  const [importingTaman, setImportingTaman] = useState([]);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState([]);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);

  // Fetch data from Django API
<<<<<<< Updated upstream
=======
  useEffect(() => {
    fetchTamanList();
    fetchMasterDaerah();
    fetchFilterPresets(); // VIS-03
  }, [currentUser?.username]); // data kelengkapan bergantung pada pengguna

>>>>>>> Stashed changes
  useEffect(() => {
    fetchTamanList();
  }, []);

  const fetchTamanList = async () => {
    try {
      const response = await fetch(apiUrl('/api/taman/'));
      const result = await response.json();
      if (result.success) {
        setTamanList(result.data);
      }
    } catch (error) {
      console.error('Error fetching taman list:', error);
    } finally {
      setLoading(false);
    }
  };

<<<<<<< Updated upstream
=======
  // VIS-03 — saved filter presets
  const fetchFilterPresets = async () => {
    if (!getToken()) return;
    try {
      const result = await apiJson('/api/filter-presets/');
      setFilterPresets(result.data || []);
    } catch (e) {
      console.error('Error fetching filter presets:', e);
    }
  };

  const currentFilterCriteria = {
    search: searchQuery,
    daerah: filterDaerah,
    jenis: filterJenis,
    pbt: filterPBT,
    kemudahan: filterKemudahan,
    minArea: filterMinArea,
    maxArea: filterMaxArea,
    updatedFrom: filterUpdatedFrom,
    updatedTo: filterUpdatedTo,
  };

  const saveFilterPreset = async (name) => {
    try {
      await apiJson('/api/filter-presets/', {
        method: 'POST',
        json: { name, criteria: currentFilterCriteria },
      });
      await fetchFilterPresets();
      showToast(`Preset "${name}" disimpan`);
    } catch (e) {
      setFilterError(e.message);
    }
  };

  const applyFilterPreset = (preset) => {
    const c = preset.criteria || {};
    setSearchQuery(c.search || '');
    setFilterDaerah(c.daerah || '');
    setFilterJenis(c.jenis || '');
    setFilterPBT(c.pbt || '');
    setFilterKemudahan({
      tandas: !!c.kemudahan?.tandas,
      playground: !!c.kemudahan?.playground,
      parking: !!c.kemudahan?.parking,
      surau: !!c.kemudahan?.surau,
    });
    setFilterMinArea(c.minArea || '');
    setFilterMaxArea(c.maxArea || '');
    setFilterUpdatedFrom(c.updatedFrom || '');
    setFilterUpdatedTo(c.updatedTo || '');
    setScoreFilter('');
    setScoreSort('');
    setActivePreset(preset.name);
    setFilterError('');
  };

  const deleteFilterPreset = async (preset) => {
    if (!window.confirm(`Padam preset "${preset.name}"?`)) return;
    try {
      await apiJson(`/api/filter-presets/${preset.id}/delete/`, { method: 'DELETE' });
      await fetchFilterPresets();
    } catch (e) {
      setFilterError(e.message);
    }
  };

>>>>>>> Stashed changes
  // --- FUNGSI CRUD (MODUL 1) ---
  const handleSaveTaman = async (formData) => {
    try {
      if (editingId) {
        // Update existing taman
        const response = await fetch(apiUrl(`/api/taman/${editingId}/update/`), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        const result = await response.json();
        if (result.success) {
          setTamanList(tamanList.map(t => t.id === editingId ? result.data : t));
        }
      } else {
        // Create new taman
        const response = await fetch(apiUrl('/api/taman/create/'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        const result = await response.json();
        if (result.success) {
          setTamanList([...tamanList, result.data]);
        }
      }
      setActiveTab('senarai');
      setEditingId(null);
    } catch (error) {
      console.error('Error saving taman:', error);
      alert('Ralat semasa menyimpan data taman');
    }
  };

  const handleDeleteTaman = (id) => {
    setTamanToDelete(id);
  };

  const handleBulkDelete = async () => {
    try {
      await Promise.all(selectedIds.map(id =>
        fetch(apiUrl(`/api/taman/${id}/delete/`), { method: 'DELETE' })
      ));
      setTamanList(tamanList.filter(t => !selectedIds.includes(t.id)));
      setSelectedIds([]);
      setShowBulkDeleteModal(false);
    } catch (error) {
      console.error('Error deleting taman:', error);
      alert('Ralat semasa memadam data taman');
    }
  };

  const toggleSelectAll = (filteredList) => {
    const allIds = filteredList.map(t => t.id);
    const allSelected = allIds.every(id => selectedIds.includes(id));
    setSelectedIds(allSelected ? selectedIds.filter(id => !allIds.includes(id)) : [...new Set([...selectedIds, ...allIds])]);
  };

  const toggleSelectOne = (id) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  };

  const confirmDelete = async () => {
    try {
      const response = await fetch(apiUrl(`/api/taman/${tamanToDelete}/delete/`), {
        method: 'DELETE'
      });
      const result = await response.json();
      if (result.success) {
        setTamanList(tamanList.filter(t => t.id !== tamanToDelete));
      }
      setTamanToDelete(null);
    } catch (error) {
      console.error('Error deleting taman:', error);
      alert('Ralat semasa memadam data taman');
    }
  };

  const handleEditTaman = (taman) => {
    setEditingId(taman.id);
    setViewingTaman(taman);
    setActiveTab('borang');
  };

  const handleViewProfil = (taman) => {
    setViewingTaman(taman);
    setActiveTab('profil');
  };

<<<<<<< Updated upstream
=======
  const handleViewFromMap = async (id) => {
    try {
      const result = await apiJson(`/api/taman/${id}/`);
      handleViewProfil(result.data, 'peta');
    } catch (error) {
      alert(`Gagal membuka profil taman: ${error.message}`);
    }
  };

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages, chatLoading]);

  const appendChatMessage = (message) => {
    setChatMessages((prev) => [...prev, message]);
  };

  const sendChatMessage = async (text) => {
    if (!text.trim()) return;
    appendChatMessage({ role: 'user', content: text.trim() });
    setChatInput('');
    setChatLoading(true);

    try {
      const answer = await getBotReply(text.trim(), tamanList);
      appendChatMessage({ role: 'assistant', content: answer });
    } catch (error) {
      appendChatMessage({ role: 'assistant', content: 'Maaf, terdapat masalah semasa memproses soalan. Sila cuba lagi.' });
      console.error(error);
    } finally {
      setChatLoading(false);
      setChatOpen(true);
    }
  };

  const handleChatSubmit = async (event) => {
    event.preventDefault();
    await sendChatMessage(chatInput);
  };

>>>>>>> Stashed changes
  // --- FUNGSI EKSPORT (MODUL 3) ---
  const handleExportCSV = () => {
    const headers = ['ID', 'Nama Taman', 'Lokasi', 'Daerah', 'Keluasan (Ekar)', 'Jenis', 'PBT', 'Tandas', 'Playground', 'Parking', 'Surau', 'Deskripsi'];
    const csvData = tamanList.map(t => [
      t.id, t.nama, t.lokasi, t.daerah, t.keluasan, t.jenis, t.PBT,
      t.kemudahan.tandas ? 'Ya' : 'Tidak',
      t.kemudahan.playground ? 'Ya' : 'Tidak',
      t.kemudahan.parking ? 'Ya' : 'Tidak',
      t.kemudahan.surau ? 'Ya' : 'Tidak',
      t.deskripsi ? t.deskripsi.replace(/"/g, '""') : ''
    ]);
    
    const csvContent = [headers.join(','), ...csvData.map(row => row.map(item => `"${item}"`).join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'Senarai_Taman.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // --- FUNGSI IMPORT ---
  const handleImportFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        let data = [];
        
        if (file.name.endsWith('.csv')) {
          // Parse CSV
          Papa.parse(event.target.result, {
            header: true,
            complete: (results) => {
              data = results.data.filter(row => row['Nama Taman'] || row.nama); // Filter empty rows
            },
            error: (error) => {
              alert('Ralat membaca fail CSV: ' + error.message);
            }
          });
        } else if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
          // Parse Excel
          const workbook = XLSX.read(event.target.result, { type: 'binary' });
          const worksheet = workbook.Sheets[workbook.SheetNames[0]];
          data = XLSX.utils.sheet_to_json(worksheet).filter(row => row['Nama Taman'] || row.nama);
        } else {
          alert('Sila muatnaik fail CSV atau Excel sahaja');
          return;
        }

        // Convert data to taman format
        const convertedTaman = data.map((row, idx) => ({
          tempId: `temp_${idx}_${Date.now()}`, // Temporary ID for import
          nama: row['Nama Taman'] || row.nama || '',
          lokasi: row['Lokasi'] || row.lokasi || '',
          daerah: row['Daerah'] || row.daerah || '',
          keluasan: row['Keluasan (Ekar)'] || row.keluasan || '',
          jenis: row['Jenis'] || row.jenis || 'Taman Awam',
          PBT: row['PBT'] || row.PBT || '',
          kemudahan: {
            tandas: (row['Tandas'] || row.tandas || '').toLowerCase() === 'ya',
            playground: (row['Playground'] || row.playground || '').toLowerCase() === 'ya',
            parking: (row['Parking'] || row.parking || '').toLowerCase() === 'ya',
            surau: (row['Surau'] || row.surau || '').toLowerCase() === 'ya'
          },
          deskripsi: row['Deskripsi'] || row.deskripsi || '',
          images: [],
          importMainCoverIndex: null
        }));

        if (convertedTaman.length === 0) {
          alert('Fail yang muatnaik tidak mengandungi data yang sah');
          return;
        }

        setImportingTaman(convertedTaman);
        setIsImporting(true);
      } catch (error) {
        console.error('Error parsing file:', error);
        alert('Ralat memproses fail: ' + error.message);
      }
    };

    if (file.name.endsWith('.xlsx') || file.name.endsWith('.xls')) {
      reader.readAsArrayBuffer(file);
    } else {
      reader.readAsText(file);
    }
  };

  const handleConfirmImport = async () => {
    try {
      const tamanNeedMainCoverChoice = importingTaman.find(
        (taman) => taman.images.length > 1 && (taman.importMainCoverIndex === null || taman.importMainCoverIndex === undefined)
      );

      if (tamanNeedMainCoverChoice) {
        alert(`Sila pilih gambar utama untuk ${tamanNeedMainCoverChoice.nama} sebelum import.`);
        return;
      }

      setLoading(true);
      let successCount = 0;
      let errorCount = 0;
      let errors = [];
      
      for (const taman of importingTaman) {
        try {
          // Create taman with kemudahan as nested object
          const response = await fetch(apiUrl('/api/taman/create/'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nama: taman.nama,
              lokasi: taman.lokasi,
              daerah: taman.daerah,
              keluasan: taman.keluasan,
              jenis: taman.jenis,
              PBT: taman.PBT,
              kemudahan: {
                tandas: taman.kemudahan.tandas,
                playground: taman.kemudahan.playground,
                parking: taman.kemudahan.parking,
                surau: taman.kemudahan.surau
              },
              deskripsi: taman.deskripsi
            })
          });
          
          const result = await response.json();
          if (result.success) {
            successCount++;
            // Upload images if any
            if (taman.images.length > 0) {
              const formDataImage = new FormData();
              taman.images.forEach((file) => {
                formDataImage.append('images', file);
              });

              try {
                const uploadResponse = await fetch(apiUrl(`/api/taman/${result.id}/upload-image/`), {
                  method: 'POST',
                  body: formDataImage
                });
                const uploadResult = await uploadResponse.json();

                if (uploadResult.success && Array.isArray(uploadResult.images) && uploadResult.images.length > 0) {
                  let mainCoverIndex = taman.images.length === 1 ? 0 : taman.importMainCoverIndex;

                  if (mainCoverIndex !== null && mainCoverIndex !== undefined && uploadResult.images[mainCoverIndex]) {
                    const selectedImage = uploadResult.images[mainCoverIndex];
                    await fetch(apiUrl(`/api/taman/${result.id}/image/${selectedImage.id}/set-main-cover/`), {
                      method: 'POST'
                    });
                  }
                }
              } catch (imgError) {
                console.error('Error uploading images for taman:', taman.nama, imgError);
              }
            }
          } else {
            errorCount++;
            errors.push(`${taman.nama}: ${result.error || 'Unknown error'}`);
          }
        } catch (itemError) {
          errorCount++;
          errors.push(`${taman.nama}: ${itemError.message}`);
          console.error('Error importing taman:', taman.nama, itemError);
        }
      }

      // Refresh taman list
      await fetchTamanList();
      setIsImporting(false);
      setImportingTaman([]);
      
      if (errorCount === 0) {
        alert(`✅ Semua ${successCount} taman berjaya diimport!`);
      } else {
        alert(`⚠️ Import selesai: ${successCount} berjaya, ${errorCount} gagal.\n\nGagal: ${errors.join('\n')}`);
      }
    } catch (error) {
      console.error('Error importing taman:', error);
      alert('Ralat semasa mengimport taman: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // --- FILTER & SEARCH LOGIC (MODUL 3) ---
<<<<<<< Updated upstream
=======

  // VIS-03: validation for the area / date ranges
  const areaRangeInvalid = (
    (filterMinArea && isNaN(parseFloat(filterMinArea))) ||
    (filterMaxArea && isNaN(parseFloat(filterMaxArea))) ||
    (parseFloat(filterMinArea || 0) < 0) ||
    (parseFloat(filterMaxArea || 0) < 0) ||
    (filterMinArea && filterMaxArea && parseFloat(filterMinArea) > parseFloat(filterMaxArea))
  );
  const updatedRangeInvalid = (
    (filterUpdatedFrom && filterUpdatedTo && filterUpdatedFrom > filterUpdatedTo) ||
    (filterUpdatedFrom && !/^\d{4}-\d{2}-\d{2}$/.test(filterUpdatedFrom)) ||
    (filterUpdatedTo && !/^\d{4}-\d{2}-\d{2}$/.test(filterUpdatedTo))
  );

>>>>>>> Stashed changes
  const filteredTaman = useMemo(() => {
    return tamanList.filter(t => {
      const matchSearch = t.nama.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          t.lokasi.toLowerCase().includes(searchQuery.toLowerCase());
      const matchDaerah = filterDaerah ? t.daerah === filterDaerah : true;
      const matchJenis = filterJenis ? t.jenis === filterJenis : true;
      const matchPBT = filterPBT ? (t.PBT === filterPBT || t.PBT === SENARAI_PBT.find(p => p.fullName === filterPBT)?.code) : true;
      
      const matchTandas = filterKemudahan.tandas ? t.kemudahan.tandas : true;
      const matchPlayground = filterKemudahan.playground ? t.kemudahan.playground : true;
      const matchParking = filterKemudahan.parking ? t.kemudahan.parking : true;
      const matchSurau = filterKemudahan.surau ? t.kemudahan.surau : true;

      return matchSearch && matchDaerah && matchJenis && matchPBT && matchTandas && matchPlayground && matchParking && matchSurau;
    });
  }, [tamanList, searchQuery, filterDaerah, filterJenis, filterPBT, filterKemudahan]);

  return (
    <div className="h-screen bg-slate-50 flex flex-col md:flex-row font-sans text-slate-800">
      
      {/* SIDEBAR */}
      <aside className="w-full md:w-64 md:fixed md:left-0 md:top-0 md:h-screen bg-slate-900 text-white flex flex-col border-r border-slate-800">
        <div className="p-6 flex items-center space-x-3 bg-slate-950 border-b border-slate-800">
          <TreePineIcon className="w-7 h-7 text-blue-400" />
          <div>
            <h1 className="text-lg font-semibold tracking-wide">eTaman</h1>
            <p className="text-[10px] text-slate-400 uppercase tracking-wider">Sistem Pengurusan</p>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <button 
            onClick={() => setActiveTab('senarai')}
            className={`w-full flex items-center space-x-3 px-4 py-3 text-sm transition-colors ${activeTab === 'senarai' ? 'bg-blue-900/30 text-blue-100 border-l-2 border-blue-500' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}
          >
            <List className="w-4 h-4" /> <span>Senarai Taman</span>
          </button>
          <button 
            onClick={() => setActiveTab('laporan')}
            className={`w-full flex items-center space-x-3 px-4 py-3 text-sm transition-colors ${activeTab === 'laporan' ? 'bg-blue-900/30 text-blue-100 border-l-2 border-blue-500' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}
          >
            <BarChart3 className="w-4 h-4" /> <span>Laporan & Analitik</span>
          </button>
        </nav>
        <div className="p-4 text-[10px] text-slate-500 text-center border-t border-slate-800">
          HAK CIPTA © 2026<br/>JABATAN PERANCANGAN BANDAR
        </div>
      </aside>

      {/* KANDUNGAN UTAMA */}
      <main className="flex-1 md:ml-64 h-screen md:h-screen p-6 md:p-10 overflow-y-auto">
        
        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center h-64">
            <div className="text-center">
              <Loader2 className="w-6 h-6 text-blue-700 animate-spin mx-auto mb-3" />
              <p className="text-slate-500 text-sm uppercase tracking-wide">Memuatkan data</p>
            </div>
          </div>
        )}

        {/* MODUL 1 & 3: SENARAI DAN CARIAN */}
        {!loading && activeTab === 'senarai' && !isImporting && (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-slate-200">
              <div>
                <h2 className="text-xl font-semibold text-slate-900 tracking-tight">SENARAI TAMAN</h2>
                <p className="text-sm text-slate-500 mt-1">Pengurusan rekod taman rekreasi dan awam</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => { setEditingId(null); setViewingTaman(null); setActiveTab('borang'); }} className="flex items-center space-x-2 bg-blue-700 text-white px-4 py-2 text-sm font-medium hover:bg-blue-800 transition-colors">
                  <Plus className="w-4 h-4" /> <span>Tambah Rekod</span>
                </button>
                <button onClick={() => document.getElementById('import-file-input').click()} className="flex items-center space-x-2 bg-slate-700 text-white px-4 py-2 text-sm font-medium hover:bg-slate-800 transition-colors">
                  <Upload className="w-4 h-4" /> <span>Import</span>
                </button>
                <input 
                  id="import-file-input" 
                  type="file" 
                  accept=".csv,.xlsx,.xls" 
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button onClick={handleExportCSV} className="flex items-center space-x-2 bg-white text-slate-700 border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 transition-colors">
                  <Download className="w-4 h-4" /> <span>Eksport</span>
                </button>
              </div>
            </div>

            {/* Ruangan Tapisan (Filter) */}
            <div className="bg-white p-5 border border-slate-200 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="relative">
                  <Search className="absolute left-3 top-2.5 text-slate-400 w-4 h-4" />
                  <input 
                    type="text" 
                    placeholder="Cari nama atau lokasi..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <select 
                  value={filterDaerah} 
                  onChange={(e) => setFilterDaerah(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="">Semua Daerah</option>
                  {SENARAI_DAERAH.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
                <select 
                  value={filterJenis} 
                  onChange={(e) => setFilterJenis(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="">Semua Jenis Taman</option>
                  {JENIS_TAMAN.map(j => <option key={j} value={j}>{j}</option>)}
                </select>
                <select 
                  value={filterPBT} 
                  onChange={(e) => setFilterPBT(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="">Semua PBT</option>
                  {SENARAI_PBT.map(pbt => <option key={pbt.code} value={pbt.fullName}>{pbt.fullName}</option>)}
                </select>
              </div>

              {/* Tapisan Kemudahan */}
              <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider flex items-center"><Filter className="w-3 h-3 mr-1"/> Kemudahan:</span>
                {Object.keys(filterKemudahan).map(key => (
                  <label key={key} className="flex items-center space-x-2 cursor-pointer text-sm bg-slate-50 px-3 py-1.5 border border-slate-200 hover:bg-slate-100 transition">
                    <input 
                      type="checkbox" 
                      checked={filterKemudahan[key]}
                      onChange={(e) => setFilterKemudahan({...filterKemudahan, [key]: e.target.checked})}
                      className="rounded-sm text-blue-700 focus:ring-blue-500"
                    />
                    <span className="capitalize text-slate-600">{key}</span>
                  </label>
                ))}
<<<<<<< Updated upstream
                {(searchQuery || filterDaerah || filterJenis || filterPBT || Object.values(filterKemudahan).some(Boolean)) && (
=======
                {(searchQuery || filterDaerah || filterJenis || filterPBT || scoreFilter || scoreSort ||
                  filterMinArea || filterMaxArea || filterUpdatedFrom || filterUpdatedTo ||
                  Object.values(filterKemudahan).some(Boolean)) && (
>>>>>>> Stashed changes
                  <button 
                    onClick={() => {
                      setSearchQuery(''); setFilterDaerah(''); setFilterJenis(''); setFilterPBT('');
                      setFilterKemudahan({tandas: false, playground: false, parking: false, surau: false});
                    }}
                    className="text-xs text-blue-600 hover:text-blue-800 font-medium ml-auto"
                  >
                    Reset Tapisan
                  </button>
                )}
              </div>
<<<<<<< Updated upstream
=======
            </div>

            {/* VIS-03: Tapisan berbilang kriteria (keluasan & tarikh kemas kini) */}
            <div className="flex flex-wrap items-end gap-4 pt-3 border-t border-slate-100">
              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  Keluasan Min (ekar)
                </label>
                <input
                  type="number" min="0" step="0.01"
                  value={filterMinArea}
                  onChange={(e) => setFilterMinArea(e.target.value)}
                  className="w-32 px-3 py-1.5 border border-slate-300 text-sm focus:outline-none focus:border-blue-500"
                  placeholder="0"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  Keluasan Maks (ekar)
                </label>
                <input
                  type="number" min="0" step="0.01"
                  value={filterMaxArea}
                  onChange={(e) => setFilterMaxArea(e.target.value)}
                  className="w-32 px-3 py-1.5 border border-slate-300 text-sm focus:outline-none focus:border-blue-500"
                  placeholder="∞"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  Kemas Kini Dari
                </label>
                <input
                  type="date"
                  value={filterUpdatedFrom}
                  onChange={(e) => setFilterUpdatedFrom(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 uppercase tracking-wider mb-1">
                  Kemas Kini Hingga
                </label>
                <input
                  type="date"
                  value={filterUpdatedTo}
                  onChange={(e) => setFilterUpdatedTo(e.target.value)}
                  className="px-3 py-1.5 border border-slate-300 text-sm focus:outline-none focus:border-blue-500"
                />
              </div>
              <FilterPresets
                criteria={currentFilterCriteria}
                presets={filterPresets}
                activePreset={activePreset}
                error={filterError}
                onSave={saveFilterPreset}
                onApply={applyFilterPreset}
                onDelete={deleteFilterPreset}
                onClearError={() => setFilterError('')}
              />
            </div>

            {/* VIS-03: kiraan padanan masa nyata */}
            <div className="pt-3 border-t border-slate-100 text-sm text-slate-600">
              <span className="font-semibold text-blue-700">{filteredTaman.length}</span> taman dipadankan
>>>>>>> Stashed changes
            </div>

            {/* Bulk Action Bar */}
            {selectedIds.length > 0 && (
              <div className="flex items-center justify-between bg-blue-700 text-white px-5 py-3">
                <span className="text-sm font-medium">{selectedIds.length} rekod dipilih</span>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setSelectedIds([])}
                    className="text-sm text-blue-200 hover:text-white transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    onClick={() => setShowBulkDeleteModal(true)}
                    className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-1.5 text-sm font-medium transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    Padam
                  </button>
                </div>
              </div>
            )}

            {/* Jadual Senarai */}
            <div className="bg-white border border-slate-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 text-xs uppercase tracking-wider border-b border-slate-200">
                      <th className="p-4 w-10">
                        <input
                          type="checkbox"
                          checked={filteredTaman.length > 0 && filteredTaman.every(t => selectedIds.includes(t.id))}
                          onChange={() => toggleSelectAll(filteredTaman)}
                          className="w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500"
                          title="Pilih Semua"
                        />
                      </th>
                      <th className="p-4 font-semibold">Nama Taman</th>
                      <th className="p-4 font-semibold">PBT</th>
                      <th className="p-4 font-semibold">Daerah</th>
                      <th className="p-4 font-semibold">Jenis</th>
                      <th className="p-4 font-semibold text-center">Kemudahan</th>
                      <th className="p-4 font-semibold text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTaman.length > 0 ? filteredTaman.map((taman) => (
                      <tr key={taman.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.includes(taman.id) ? 'bg-blue-50' : ''}`}>
                        <td className="p-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(taman.id)}
                            onChange={() => toggleSelectOne(taman.id)}
                            className="w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500"
                          />
                        </td>
                        <td className="p-4">
                          <div className="font-medium text-slate-900">{taman.nama}</div>
                          <div className="text-sm text-slate-500 truncate max-w-xs">{taman.lokasi}</div>
                        </td>
                        <td className="p-4">
                          <span className="text-slate-600 text-xs bg-slate-50 border border-slate-200 px-2 py-1">
                            {(taman.PBT && SENARAI_PBT.find(p => p.fullName === taman.PBT)?.code) || taman.PBT || '-'}
                          </span>
                        </td>
                        <td className="p-4 text-slate-600 text-sm">{taman.daerah}</td>
                        <td className="p-4">
                          <span className="bg-slate-100 text-slate-700 px-2 py-1 text-xs font-medium border border-slate-200">
                            {taman.jenis}
                          </span>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex justify-center gap-2">
                            {taman.kemudahan.tandas && <Toilet className="w-4 h-4 text-blue-600" title="Tandas" />}
                            {taman.kemudahan.playground && <PlayCircle className="w-4 h-4 text-blue-600" title="Taman Permainan" />}
                            {taman.kemudahan.parking && <ParkingSquare className="w-4 h-4 text-blue-600" title="Tempat Letak Kereta" />}
                            {taman.kemudahan.surau && <Building2 className="w-4 h-4 text-blue-600" title="Surau" />}
                          </div>
                        </td>
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => handleViewProfil(taman)} className="p-2 text-blue-700 hover:bg-blue-50 transition" title="Lihat Profil">
                              <Eye className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleEditTaman(taman)} className="p-2 text-slate-600 hover:bg-slate-100 transition" title="Kemaskini">
                              <Edit className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDeleteTaman(taman.id)} className="p-2 text-red-600 hover:bg-red-50 transition" title="Padam">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan="7" className="p-8 text-center text-slate-500 text-sm">
                          Tiada rekod dijumpai.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* MODUL 1 & 2: BORANG TAMBAH / KEMASKINI */}
        {!loading && activeTab === 'borang' && (
          <BorangTaman 
            tamanSediaAda={viewingTaman} 
            onSave={handleSaveTaman} 
            onCancel={() => setActiveTab('senarai')} 
          />
        )}

        {/* IMPORT TAMAN PREVIEW */}
        {isImporting && (
          <ImportTamanPreview 
            importingTaman={importingTaman}
            setImportingTaman={setImportingTaman}
            onConfirm={handleConfirmImport}
            onCancel={() => {
              setIsImporting(false);
              setImportingTaman([]);
            }}
          />
        )}

        {/* MODUL 2: PROFIL TAMAN */}
        {!loading && activeTab === 'profil' && viewingTaman && (
          <ProfilTaman taman={viewingTaman} onBack={() => setActiveTab('senarai')} />
        )}

        {/* MODUL 3: LAPORAN & STATISTIK */}
        {!loading && activeTab === 'laporan' && (
          <LaporanStatistik tamanList={tamanList} />
        )}

      </main>

      {/* Bulk Delete Confirmation Modal */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white p-6 shadow-xl max-w-sm w-full mx-4">
            <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-red-100">
              <Trash2 className="w-6 h-6 text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-center text-slate-900 mb-2">Sahkan Padaman Banyak</h3>
            <p className="text-center text-slate-600 text-sm mb-6">
              Anda akan memadam <span className="font-semibold text-red-600">{selectedIds.length} rekod taman</span>. Tindakan ini tidak boleh dipulihkan.
            </p>
            <div className="flex justify-center space-x-3">
              <button
                onClick={() => setShowBulkDeleteModal(false)}
                className="px-5 py-2 text-slate-700 font-medium bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={handleBulkDelete}
                className="px-5 py-2 text-white font-medium bg-red-600 hover:bg-red-700 transition-colors"
              >
                Padam {selectedIds.length} Rekod
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tetingkap Pengesahan Padam (Delete Modal) */}
      {tamanToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white p-6 shadow-xl max-w-sm w-full mx-4">
            <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-red-100">
              <Trash2 className="w-6 h-6 text-red-600" />
            </div>
            <h3 className="text-lg font-semibold text-center text-slate-900 mb-2">Sahkan Padaman</h3>
            <p className="text-center text-slate-600 text-sm mb-6">
              Adakah anda pasti untuk memadam rekod taman ini? Tindakan ini tidak boleh dipulihkan.
            </p>
            <div className="flex justify-center space-x-3">
              <button 
                onClick={() => setTamanToDelete(null)}
                className="px-5 py-2 text-slate-700 font-medium bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Batal
              </button>
              <button 
                onClick={confirmDelete}
                className="px-5 py-2 text-white font-medium bg-red-600 hover:bg-red-700 transition-colors"
              >
                Padam
              </button>
            </div>
          </div>
        </div>
      )}
<<<<<<< Updated upstream
=======

      {/* Toast Notification */}
      {toast.show && (
        <div className="fixed top-6 right-6 z-[60]">
          <div className="flex items-center gap-3 bg-slate-900 text-white px-5 py-3 shadow-lg">
            <CheckCircle className="w-5 h-5 text-green-400 flex-shrink-0" />
            <span className="text-sm font-medium">{toast.message}</span>
          </div>
        </div>
      )}

      {/* Profile Edit Modal */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
          <div className="bg-white shadow-xl max-w-md w-full">
            <div className="flex items-center justify-between bg-slate-100 px-6 py-4 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">Kemaskini Profil</h2>
              <button
                onClick={() => setShowProfileModal(false)}
                className="text-slate-500 hover:text-slate-700 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Nama Paparan</label>
                <input
                  type="text"
                  value={profileFormData.displayName}
                  onChange={(e) => setProfileFormData({...profileFormData, displayName: e.target.value})}
                  className="w-full px-4 py-2 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Masukkan nama paparan"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">{isAdmin ? 'Nombor Pekerja' : 'Pejabat'}</label>
                <input
                  type="text"
                  value={isAdmin ? profileFormData.employeeNumber : profileFormData.office}
                  onChange={(e) => setProfileFormData({...profileFormData, [isAdmin ? 'employeeNumber' : 'office']: e.target.value})}
                  className="w-full px-4 py-2 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder={isAdmin ? 'Masukkan nombor pekerja' : 'Masukkan pejabat'}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Nama Pengguna</label>
                <input
                  type="text"
                  value={currentUser.username}
                  disabled
                  className="w-full px-4 py-2 border border-slate-300 text-sm bg-slate-50 text-slate-600 cursor-not-allowed"
                />
                <p className="text-xs text-slate-500 mt-1">Nama pengguna tidak boleh diubah</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Emel (Pilihan)</label>
                <input
                  type="email"
                  value={profileFormData.email}
                  onChange={(e) => setProfileFormData({...profileFormData, email: e.target.value})}
                  className="w-full px-4 py-2 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Masukkan emel (pilihan)"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">Kata Laluan Baru (Pilihan)</label>
                <input
                  type="password"
                  value={profileFormData.password}
                  onChange={(e) => setProfileFormData({...profileFormData, password: e.target.value})}
                  className="w-full px-4 py-2 border border-slate-300 text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Biarkan kosong jika tidak mahu ubah"
                />
                <p className="text-xs text-slate-500 mt-1">Minimum 6 aksara jika ingin ubah</p>
              </div>
              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="flex-1 px-4 py-2 text-slate-700 font-medium bg-slate-100 hover:bg-slate-200 transition-colors text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 px-4 py-2 text-white font-medium bg-blue-700 hover:bg-blue-800 transition-colors text-sm"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <div className="fixed bottom-6 right-6 z-50 text-slate-900">
        <div className="flex flex-col items-end gap-2">
          {chatOpen && (
            <div className="w-[360px] md:w-[420px] bg-white border border-slate-200 shadow-2xl rounded-3xl overflow-hidden ring-1 ring-slate-200">
              <div className="flex items-center justify-between bg-blue-700 px-4 py-3 text-white">
                <div>
                  <h3 className="text-sm font-semibold">Chatbot eTaman</h3>
                  <p className="text-[11px] text-blue-100">Tanyakan tentang taman, PBT, jenis dan kemudahan.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setChatOpen(false)}
                  className="rounded-full bg-blue-800/90 p-2 hover:bg-blue-900 transition-colors"
                >
                  ✕
                </button>
              </div>
              <div className="max-h-[420px] overflow-y-auto bg-slate-50 p-4 space-y-4" ref={chatScrollRef}>
                {chatMessages.map((message, index) => (
                  <div key={index} className={`rounded-2xl p-3 ${message.role === 'assistant' ? 'bg-slate-100 text-slate-900' : 'bg-blue-600 text-white self-end'} text-sm`}>
                    {message.content.split('\n').map((line, idx) => (
                      <p key={idx} className="leading-6">{line}</p>
                    ))}
                  </div>
                ))}
                {chatLoading && (
                  <div className="rounded-2xl bg-slate-100 p-3 text-slate-700 text-sm">Sedang memproses...</div>
                )}
              </div>
              <div className="border-t border-slate-200 bg-white p-4">
                <form onSubmit={handleChatSubmit} className="flex gap-2">
                  <input
                    type="text"
                    aria-label="Taip soalan anda"
                    className="flex-1 rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                    placeholder="Contoh: Berapa jumlah taman MBJB?"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    disabled={chatLoading}
                  />
                  <button
                    type="submit"
                    disabled={chatLoading}
                    className="inline-flex items-center rounded-2xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                  >
                    Hantar
                  </button>
                </form>
                <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                  {QUICK_SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => sendChatMessage(suggestion)}
                      className="rounded-full border border-slate-200 bg-slate-100 px-3 py-2 text-slate-700 hover:border-blue-300 hover:bg-blue-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setChatOpen((value) => !value)}
            className="inline-flex items-center gap-3 rounded-full bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-2xl shadow-slate-900/10 ring-1 ring-blue-700/20 hover:bg-blue-700"
          >
            
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white text-blue-600">💬</span>
          </button>
        </div>
      </div>
>>>>>>> Stashed changes
    </div>
  );
}

// ==========================================
// KOMPONEN: BORANG TAMAN (MODUL 1 & 2 & AI)
// ==========================================
<<<<<<< Updated upstream
function BorangTaman({ tamanSediaAda, onSave, onCancel }) {
  const [formData, setFormData] = useState(tamanSediaAda || {
    nama: '', lokasi: '', daerah: '', keluasan: '', jenis: '', PBT: '',
    kemudahan: { tandas: false, playground: false, parking: false, surau: false },
    deskripsi: ''
=======
function BorangTamanLoader({ tamanId, ...props }) {
  const [state, setState] = useState({ taman: null, error: '' });

  useEffect(() => {
    if (!tamanId) return;
    apiJson(`/api/taman/${tamanId}/`)
      .then((result) => setState(result.data.can_manage
        ? { taman: result.data, error: '' }
        : { taman: null, error: 'Taman ini di luar bidang kuasa anda.' }))
      .catch((e) => setState({ taman: null, error: e.message }));
  }, [tamanId]);

  if (tamanId && !state.taman) {
    return state.error ? (
      <div role="alert" className="max-w-4xl mx-auto border border-red-300 bg-red-50 p-4 text-sm text-red-800">
        {state.error} <button type="button" onClick={props.onCancel} className="underline font-medium">Kembali</button>
      </div>
    ) : (
      <div className="flex items-center justify-center h-64 text-slate-500 text-sm gap-2"><Loader2 className="w-5 h-5 animate-spin text-blue-700" /> Memuatkan rekod</div>
    );
  }
  return <BorangTaman tamanSediaAda={state.taman} {...props} />;
}

const withCurrent = (options, value) => (value && !options.includes(value) ? [value, ...options] : options);

function BorangTaman({ tamanSediaAda, onSaved, onRefresh, onCancel, daerahList = [], user, section }) {
  const isOfficer = user.role === 'PBT';
  const officerPbtCode = isOfficer && user.pbtCode ? user.pbtCode : null;
  const ownPBT = officerPbtCode ? SENARAI_PBT.find(p => p.code === officerPbtCode)?.fullName || officerPbtCode : null;
  const ownDistrict = isOfficer && !user.pbtCode ? user.district : null;
  // Pegawai PBT berkod (cth MBJB) — daerah diikat kepada daerah PBT tersebut
  const lockedDaerah = officerPbtCode
    ? Object.entries(PBT_DAERAH_MAP).find(([, code]) => code === officerPbtCode)?.[0]
    : ownDistrict;

  const [formData, setFormData] = useState(() => {
    const source = tamanSediaAda || {};
    return {
            nama: source.nama || '', lokasi: source.lokasi || '', daerah: source.daerah || lockedDaerah || '',
      keluasan: source.keluasan || '', jenis: source.jenis || '', PBT: tamanSediaAda ? source.PBT || '' : ownPBT || '',
      latitude: source.latitude || '', longitude: source.longitude || '',
      kemudahan: source.kemudahan || { tandas: false, playground: false, parking: false, surau: false },
      deskripsi: source.deskripsi || ''
    };
>>>>>>> Stashed changes
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [uploadedImages, setUploadedImages] = useState(tamanSediaAda?.images || []);
  const [selectedMainCover, setSelectedMainCover] = useState(null);
  const [showMainCoverSelection, setShowMainCoverSelection] = useState(false);

    const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

<<<<<<< Updated upstream
  const handleCheckbox = (e) => {
    const { name, checked } = e.target;
    setFormData(prev => ({
      ...prev, kemudahan: { ...prev.kemudahan, [name]: checked }
    }));
=======
  // Pilih daerah → auto-isi PBT yang sepadan (elak PBT & daerah tak sepadan)
  const pbtForDaerah = (daerah) => {
    const code = PBT_DAERAH_MAP[(daerah || '').trim()];
    const pbt = SENARAI_PBT.find(p => p.code === code);
    return pbt ? pbt.fullName : '';
  };
  const handleDaerahChange = (e) => {
    const nilai = e.target.value;
    setFormData(prev => ({ ...prev, daerah: nilai, PBT: pbtForDaerah(nilai) }));
>>>>>>> Stashed changes
  };

  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files);
    setSelectedFiles(prev => [...prev, ...files]);
    
    // Create preview URLs
    const newPreviews = files.map(file => URL.createObjectURL(file));
    setPreviewUrls(prev => [...prev, ...newPreviews]);
  };

  const removeFile = (index) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index));
    setPreviewUrls(prev => prev.filter((_, i) => i !== index));
  };

  const removeUploadedImage = async (imageId) => {
    if (tamanSediaAda) {
      try {
        const response = await fetch(apiUrl(`/api/taman/${tamanSediaAda.id}/image/${imageId}/delete/`), {
          method: 'DELETE'
        });
        const result = await response.json();
        if (result.success) {
          setUploadedImages(uploadedImages.filter(img => img.id !== imageId));
        }
      } catch (error) {
        console.error('Error deleting image:', error);
        alert('Ralat semasa memadam gambar');
      }
    }
  };

  const generateAIDescription = async () => {
    if (!formData.nama || !formData.daerah) {
      alert("Sila isi sekurang-kurangnya Nama Taman dan Daerah sebelum menjana deskripsi.");
      return;
    }

    setIsGenerating(true);
    try {
      const fasiliti = Object.entries(formData.kemudahan)
        .filter(([_, isTrue]) => isTrue)
        .map(([key]) => key)
        .join(", ");
      
      const prompt = `Tulis satu perenggan deskripsi (sekitar 2-3 ayat) yang memukau dan profesional dalam Bahasa Melayu untuk sebuah profil taman. 
      Maklumat taman adalah seperti berikut:
      Nama: ${formData.nama}
      Lokasi: ${formData.lokasi || '-'}
      Daerah: ${formData.daerah}
      Jenis: ${formData.jenis}
      Kemudahan sedia ada: ${fasiliti || 'Tiada maklumat kemudahan'}.
      Jadikan ia kedengaran mengalu-alukan pengunjung untuk datang beriadah.`;

      const generatedText = await callGeminiAPI(prompt);
      setFormData(prev => ({ ...prev, deskripsi: generatedText.trim() }));
    } catch (error) {
      alert("Ralat semasa menjana deskripsi AI.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // First save the taman data
    try {
      const tamanId = tamanSediaAda?.id;
      if (tamanId) {
        // Update existing taman
        const response = await fetch(apiUrl(`/api/taman/${tamanId}/update/`), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        const result = await response.json();
        if (result.success && selectedFiles.length > 0) {
          // Upload new images if any
          await uploadImages(tamanId, null);
        } else if (result.success) {
          onSave(formData);
        }
      } else {
        // Create new taman
        const response = await fetch(apiUrl('/api/taman/create/'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(formData)
        });
        const result = await response.json();
        if (result.success) {
          const newTamanId = result.id;
          if (selectedFiles.length > 0) {
            // For new taman with images, determine main cover
            if (selectedFiles.length === 1) {
              // Auto-set first and only image as main cover
              await uploadImages(newTamanId, 0);
            } else {
              // Show selection dialog for multiple images
              setShowMainCoverSelection(true);
              // Store data for later processing
              window.pendingUploadData = { tamanId: newTamanId };
            }
          } else {
            onSave(formData);
          }
        }
      }
    } catch (error) {
      console.error('Error in handleSubmit:', error);
      alert('Ralat semasa menyimpan data');
    }
  };

  const uploadImages = async (tamanId, mainCoverIndex) => {
    if (selectedFiles.length === 0) return;

    try {
      const formDataFile = new FormData();
      selectedFiles.forEach(file => {
        formDataFile.append('images', file);
      });

      const response = await fetch(apiUrl(`/api/taman/${tamanId}/upload-image/`), {
        method: 'POST',
        body: formDataFile
      });
      const result = await response.json();
      if (result.success) {
        // If auto main cover is needed (index provided and only 1 image)
        if (mainCoverIndex !== null && result.images && result.images.length > mainCoverIndex) {
          const mainImage = result.images[mainCoverIndex];
          try {
            const setCoverResponse = await fetch(apiUrl(`/api/taman/${tamanId}/image/${mainImage.id}/set-main-cover/`), {
              method: 'POST'
            });
            const setCoverResult = await setCoverResponse.json();
            if (setCoverResult.success) {
              // Don't call onSave here - taman is already created!
              // Just refresh and go back to senarai
              window.location.reload();
            }
          } catch (error) {
            console.error('Error setting main cover:', error);
            window.location.reload();
          }
        } else {
          // Don't call onSave here - taman is already created!
          // Just refresh and go back to senarai
          window.location.reload();
        }
      }
    } catch (error) {
      console.error('Error uploading images:', error);
      alert('Ralat semasa memuat naik gambar');
    }
  };

  const confirmMainCoverSelection = async () => {
    if (selectedMainCover === null) {
      alert('Sila pilih gambar untuk dijadikan utama');
      return;
    }

    const tamanId = window.pendingUploadData?.tamanId;
    if (tamanId) {
      await uploadImages(tamanId, selectedMainCover);
      setShowMainCoverSelection(false);
      setSelectedMainCover(null);
      delete window.pendingUploadData;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">
            {tamanSediaAda ? 'KEMASKINI REKOD TAMAN' : 'DAFTAR TAMAN BARU'}
          </h2>
          <p className="text-sm text-slate-500 mt-1">
            {tamanSediaAda ? 'Pinda maklumat sedia ada' : 'Isi maklumat taman baharu'}
          </p>
        </div>
        <button onClick={onCancel} className="text-slate-500 hover:text-slate-800 text-sm font-medium">Kembali</button>
      </div>

      <form onSubmit={handleSubmit} className="bg-white p-6 md:p-8 border border-slate-200 space-y-8">
        {/* Seksyen Maklumat Asas */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-4 flex items-center">
            <MapPin className="w-4 h-4 mr-2 text-blue-600"/> Maklumat Asas
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Nama Taman <span className="text-red-500">*</span></label>
              <input required type="text" name="nama" value={formData.nama} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" placeholder="Cth: Taman Botani" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Lokasi / Alamat Lengkap <span className="text-red-500">*</span></label>
              <input required type="text" name="lokasi" value={formData.lokasi} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" placeholder="Cth: Jalan Tasek Utara" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Daerah <span className="text-red-500">*</span></label>
<<<<<<< Updated upstream
              <select required name="daerah" value={formData.daerah} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white">
=======
                            <select required name="daerah" value={formData.daerah || lockedDaerah} onChange={handleDaerahChange} disabled={Boolean(lockedDaerah)} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-50">
>>>>>>> Stashed changes
                <option value="" disabled>Pilih Daerah</option>
                {SENARAI_DAERAH.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Keluasan (Ekar)</label>
              <input type="number" step="0.01" name="keluasan" value={formData.keluasan} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" placeholder="Cth: 15.5" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Jenis Taman <span className="text-red-500">*</span></label>
              <select required name="jenis" value={formData.jenis} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white">
                <option value="" disabled>Pilih Taman</option>
                {JENIS_TAMAN.map(j => <option key={j} value={j}>{j}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">PBT</label>
<<<<<<< Updated upstream
              <select name="PBT" value={formData.PBT} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white">
                <option value="">Pilih PBT</option>
                {SENARAI_PBT.map(pbt => <option key={pbt.code} value={pbt.fullName}>{pbt.fullName}</option>)}
=======
                            <select name="PBT" value={formData.PBT || ownPBT} onChange={handleChange} disabled={Boolean(ownPBT)} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-50">
                                <option value="">Pilih PBT</option>
                {formData.PBT && !SENARAI_PBT.some(p => p.fullName === formData.PBT) && <option value={formData.PBT}>{formData.PBT}</option>}
                {SENARAI_PBT.filter((pbt) => {
                  if (!formData.daerah) return true;
                  const mappedDaerah = Object.entries(PBT_DAERAH_MAP).find(([, code]) => code === pbt.code)?.[0];
                  return mappedDaerah === formData.daerah || pbt.fullName === formData.PBT;
                }).map(pbt => <option key={pbt.code} value={pbt.fullName}>{pbt.fullName}</option>)}
>>>>>>> Stashed changes
              </select>
            </div>
          </div>
        </div>

        {/* Seksyen Kemudahan (Modul 2) */}
        <div className="pt-6 border-t border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-4 flex items-center">
            <Tent className="w-4 h-4 mr-2 text-blue-600"/> Kemudahan Sedia Ada
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <label className={`flex flex-col items-center justify-center p-4 border cursor-pointer transition-colors ${formData.kemudahan.tandas ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 hover:border-blue-300 bg-white'}`}>
              <Toilet className="w-6 h-6 mb-2" />
              <div className="flex items-center space-x-2">
                <input type="checkbox" name="tandas" checked={formData.kemudahan.tandas} onChange={handleCheckbox} className="w-4 h-4 text-blue-600 focus:ring-blue-500" />
                <span className="text-sm font-medium">Tandas</span>
              </div>
            </label>
            <label className={`flex flex-col items-center justify-center p-4 border cursor-pointer transition-colors ${formData.kemudahan.playground ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 hover:border-blue-300 bg-white'}`}>
              <PlayCircle className="w-6 h-6 mb-2" />
              <div className="flex items-center space-x-2">
                <input type="checkbox" name="playground" checked={formData.kemudahan.playground} onChange={handleCheckbox} className="w-4 h-4 text-blue-600 focus:ring-blue-500" />
                <span className="text-sm font-medium">Taman Permainan</span>
              </div>
            </label>
            <label className={`flex flex-col items-center justify-center p-4 border cursor-pointer transition-colors ${formData.kemudahan.parking ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 hover:border-blue-300 bg-white'}`}>
              <ParkingSquare className="w-6 h-6 mb-2" />
              <div className="flex items-center space-x-2">
                <input type="checkbox" name="parking" checked={formData.kemudahan.parking} onChange={handleCheckbox} className="w-4 h-4 text-blue-600 focus:ring-blue-500" />
                <span className="text-sm font-medium">Tempat Letak Kereta</span>
              </div>
            </label>
            <label className={`flex flex-col items-center justify-center p-4 border cursor-pointer transition-colors ${formData.kemudahan.surau ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 hover:border-blue-300 bg-white'}`}>
              <Building2 className="w-6 h-6 mb-2" />
              <div className="flex items-center space-x-2">
                <input type="checkbox" name="surau" checked={formData.kemudahan.surau} onChange={handleCheckbox} className="w-4 h-4 text-blue-600 focus:ring-blue-500" />
                <span className="text-sm font-medium">Surau / Tempat Ibadat</span>
              </div>
            </label>
          </div>
        </div>

        {/* Seksyen Deskripsi Taman dengan AI */}
        <div className="pt-6 border-t border-slate-200">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider flex items-center">
              <AlignLeft className="w-4 h-4 mr-2 text-blue-600"/> Deskripsi Profil Taman
            </h3>
          </div>
          <textarea 
            name="deskripsi" 
            value={formData.deskripsi} 
            onChange={handleChange} 
            rows="4" 
            className="w-full px-4 py-3 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-slate-700 bg-slate-50"
            placeholder="Taip maklumat taman..."
          />
        </div>

        {/* Seksyen Muat Naik Gambar */}
        <div className="pt-6 border-t border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-4 flex items-center">
            <Download className="w-4 h-4 mr-2 text-blue-600"/> Muat Naik Gambar Taman
          </h3>
          
          {/* File Upload Input */}
          <div className="mb-6">
            <label className="block border-2 border-dashed border-slate-300 p-8 text-center cursor-pointer hover:bg-slate-50 hover:border-blue-400 transition-colors">
              <input 
                type="file" 
                multiple 
                accept="image/*" 
                onChange={handleFileSelect} 
                className="hidden"
              />
              <div className="space-y-2">
                <Upload className="w-8 h-8 text-blue-600 mx-auto" />
                <p className="text-blue-700 font-medium text-sm">Klik untuk memilih gambar atau seret gambar ke sini</p>
                <p className="text-xs text-slate-500">PNG, JPG, GIF sehingga 5MB setiap satu</p>
              </div>
            </label>
          </div>

          {/* Preview Gambar Baru */}
          {previewUrls.length > 0 && (
            <div className="mb-6">
              <h4 className="text-sm font-medium text-slate-700 mb-3">Gambar Baharu ({previewUrls.length})</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {previewUrls.map((url, index) => (
                  <div key={index} className="relative group">
                    <img src={url} alt={`Preview ${index}`} className="w-full h-32 object-cover border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => removeFile(index)}
                      className="absolute top-1 right-1 bg-red-600 text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Gambar Sedia Ada */}
          {uploadedImages.length > 0 && (
            <div>
              <h4 className="text-sm font-medium text-slate-700 mb-3">Gambar Sedia Ada ({uploadedImages.length})</h4>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {uploadedImages.map((img) => (
                  <div key={img.id} className="relative group">
                    <img src={img.url} alt="Taman" className="w-full h-32 object-cover border-2" style={{borderColor: img.is_main_cover ? '#2563eb' : '#d1d5db'}} />
                    {img.is_main_cover && (
                      <div className="absolute top-0 left-0 bg-blue-600/30 flex items-center justify-center">
                        <CheckSquare className="w-8 h-8 text-white" />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => removeUploadedImage(img.id)}
                      className="absolute top-1 right-1 bg-red-600 text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="pt-6 border-t border-slate-200 flex justify-end space-x-3">
          <button type="button" onClick={onCancel} className="px-6 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors">
            Batal
          </button>
          <button type="submit" className="px-6 py-2 bg-blue-700 text-white hover:bg-blue-800 transition-colors">
            {tamanSediaAda ? 'Simpan Perubahan' : 'Daftar Taman'}
          </button>
        </div>
      </form>

      {/* Modal Pilih Gambar Utama */}
      {showMainCoverSelection && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white shadow-xl max-w-2xl w-full p-8">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Pilih Gambar Utama</h3>
            <p className="text-slate-600 text-sm mb-6">Anda telah memilih lebih dari satu gambar. Sila pilih gambar mana yang hendak dijadikan gambar utama taman ini.</p>

            <div className="grid grid-cols-3 gap-4 mb-6 max-h-96 overflow-y-auto">
              {previewUrls.map((url, index) => (
                <div
                  key={index}
                  onClick={() => setSelectedMainCover(index)}
                  className={`cursor-pointer relative overflow-hidden border-2 transition-all ${
                    selectedMainCover === index ? 'border-blue-600' : 'border-transparent hover:border-blue-300'
                  }`}
                >
                  <img src={url} alt={`Pilihan ${index + 1}`} className="w-full h-24 object-cover" />
                  {selectedMainCover === index && (
                    <div className="absolute inset-0 bg-blue-600/30 flex items-center justify-center">
                      <Check className="w-8 h-8 text-white" />
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="flex justify-end space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowMainCoverSelection(false);
                  setSelectedMainCover(null);
                  delete window.pendingUploadData;
                }}
                className="px-6 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={confirmMainCoverSelection}
                className="px-6 py-2 bg-blue-700 text-white hover:bg-blue-800 transition-colors"
              >
                Simpan Pilihan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// KOMPONEN: PREVIEW IMPORT TAMAN
// ==========================================
function ImportTamanPreview({ importingTaman, setImportingTaman, onConfirm, onCancel }) {
  const [editingIndex, setEditingIndex] = useState(null);
  const [editFormData, setEditFormData] = useState(null);

  const getMainCoverIndexLabel = (taman) => {
    if (!taman.images || taman.images.length === 0) return 'Tiada gambar';
    if (taman.images.length === 1) return 'Auto: Gambar 1';
    if (taman.importMainCoverIndex === null || taman.importMainCoverIndex === undefined) return 'Belum dipilih';
    return `Dipilih: Gambar ${taman.importMainCoverIndex + 1}`;
  };

  const startEditing = (index) => {
    setEditingIndex(index);
    setEditFormData({ ...importingTaman[index] });
  };

  const saveEdit = () => {
    if (editingIndex !== null && editFormData) {
      const updated = [...importingTaman];
      updated[editingIndex] = editFormData;
      setImportingTaman(updated);
      setEditingIndex(null);
      setEditFormData(null);
    }
  };

  const cancelEdit = () => {
    setEditingIndex(null);
    setEditFormData(null);
  };

  const deleteTaman = (index) => {
    setImportingTaman(importingTaman.filter((_, i) => i !== index));
  };

  const addImagesToTaman = (index, files) => {
    const updated = [...importingTaman];
    const fileArray = Array.from(files);
    const previousCount = (updated[index].images || []).length;
    updated[index].images = [...(updated[index].images || []), ...fileArray];

    if (updated[index].images.length === 1) {
      updated[index].importMainCoverIndex = 0;
    } else if (updated[index].images.length > 1) {
      // Force explicit selection when there are multiple images.
      if (previousCount <= 1) {
        updated[index].importMainCoverIndex = null;
      }
      if (updated[index].importMainCoverIndex !== null && updated[index].importMainCoverIndex >= updated[index].images.length) {
        updated[index].importMainCoverIndex = null;
      }
      if (updated[index].importMainCoverIndex === undefined) {
        updated[index].importMainCoverIndex = null;
      }
    } else {
      updated[index].importMainCoverIndex = null;
    }

    setImportingTaman(updated);
  };

  const removeImageFromTaman = (tamanIndex, imageIndex) => {
    const updated = [...importingTaman];
    const currentMainCover = updated[tamanIndex].importMainCoverIndex;
    updated[tamanIndex].images = updated[tamanIndex].images.filter((_, i) => i !== imageIndex);

    if (updated[tamanIndex].images.length === 0) {
      updated[tamanIndex].importMainCoverIndex = null;
    } else if (updated[tamanIndex].images.length === 1) {
      updated[tamanIndex].importMainCoverIndex = 0;
    } else if (currentMainCover === imageIndex) {
      updated[tamanIndex].importMainCoverIndex = null;
    } else if (currentMainCover !== null && currentMainCover > imageIndex) {
      updated[tamanIndex].importMainCoverIndex = currentMainCover - 1;
    }

    setImportingTaman(updated);
  };

  const selectMainCoverForTaman = (tamanIndex, imageIndex) => {
    const updated = [...importingTaman];
    updated[tamanIndex].importMainCoverIndex = imageIndex;
    setImportingTaman(updated);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex items-center justify-between pb-4 border-b border-slate-200">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">PREVIEW IMPORT TAMAN</h2>
          <p className="text-sm text-slate-500 mt-1">{importingTaman.length} rekod untuk diimport</p>
        </div>
        <button onClick={onCancel} className="text-slate-500 hover:text-slate-800">
          <X className="w-6 h-6" />
        </button>
      </div>

      <div className="bg-blue-50 border border-blue-200 p-4 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-blue-900 font-medium text-sm">Review sebelum import</p>
          <p className="text-blue-800 text-xs">Anda boleh mengedit, memadam, atau menambah gambar untuk setiap taman sebelum mengimport.</p>
        </div>
      </div>

      <div className="grid gap-4">
        {importingTaman.map((taman, idx) => (
          <div key={taman.tempId} className="bg-white border border-slate-200 overflow-hidden">
            {editingIndex === idx ? (
              // Edit Mode
              <div className="p-6 space-y-4">
                <h3 className="text-lg font-bold text-gray-800 mb-4">Kemaskini Taman</h3>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Nama Taman *</label>
                    <input
                      type="text"
                      value={editFormData.nama}
                      onChange={(e) => setEditFormData({ ...editFormData, nama: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Lokasi</label>
                    <input
                      type="text"
                      value={editFormData.lokasi}
                      onChange={(e) => setEditFormData({ ...editFormData, lokasi: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Daerah</label>
                    <input
                      type="text"
                      value={editFormData.daerah}
                      onChange={(e) => setEditFormData({ ...editFormData, daerah: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Keluasan (Ekar)</label>
                    <input
                      type="text"
                      value={editFormData.keluasan}
                      onChange={(e) => setEditFormData({ ...editFormData, keluasan: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Jenis</label>
                    <input
                      type="text"
                      value={editFormData.jenis}
                      onChange={(e) => setEditFormData({ ...editFormData, jenis: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">PBT</label>
                    <input
                      type="text"
                      value={editFormData.PBT}
                      onChange={(e) => setEditFormData({ ...editFormData, PBT: e.target.value })}
                      className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">Kemudahan</label>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {['tandas', 'playground', 'parking', 'surau'].map(facility => (
                      <label key={facility} className="flex items-center space-x-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editFormData.kemudahan[facility]}
                          onChange={(e) => setEditFormData({
                            ...editFormData,
                            kemudahan: { ...editFormData.kemudahan, [facility]: e.target.checked }
                          })}
                          className="rounded text-blue-600"
                        />
                        <span className="text-sm text-gray-700 capitalize">{facility}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Deskripsi</label>
                  <textarea
                    value={editFormData.deskripsi}
                    onChange={(e) => setEditFormData({ ...editFormData, deskripsi: e.target.value })}
                    className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                    rows="3"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <button
                    onClick={cancelEdit}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition"
                  >
                    Batal
                  </button>
                  <button
                    onClick={saveEdit}
                    className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                  >
                    Simpan
                  </button>
                </div>
              </div>
            ) : (
              // View Mode
              <div className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-gray-800">{taman.nama}</h3>
                    <p className="text-sm text-gray-500">{taman.lokasi}</p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => startEditing(idx)}
                      className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition"
                      title="Kemaskini"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => deleteTaman(idx)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                      title="Padam"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-4">
                  <div>
                    <p className="text-gray-500">Daerah</p>
                    <p className="font-medium text-gray-800">{taman.daerah}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Jenis</p>
                    <p className="font-medium text-gray-800">{taman.jenis}</p>
                  </div>
                  <div>
                    <p className="text-gray-500">Keluasan</p>
                    <p className="font-medium text-gray-800">{taman.keluasan} Ekar</p>
                  </div>
                  <div>
                    <p className="text-gray-500">PBT</p>
                    <p className="font-medium text-gray-800">{taman.PBT}</p>
                  </div>
                </div>

                <div className="mb-4">
                  <p className="text-sm text-slate-500 mb-2">Kemudahan</p>
                  <div className="flex gap-2">
                    {taman.kemudahan.tandas && <Toilet className="w-5 h-5 text-blue-600" title="Tandas" />}
                    {taman.kemudahan.playground && <PlayCircle className="w-5 h-5 text-blue-600" title="Taman Permainan" />}
                    {taman.kemudahan.parking && <ParkingSquare className="w-5 h-5 text-blue-600" title="Tempat Letak Kereta" />}
                    {taman.kemudahan.surau && <Building2 className="w-5 h-5 text-blue-600" title="Surau" />}
                  </div>
                </div>

                {taman.deskripsi && (
                  <div className="mb-4">
                    <p className="text-sm text-gray-500 mb-1">Deskripsi</p>
                    <p className="text-sm text-gray-700 line-clamp-2">{taman.deskripsi}</p>
                  </div>
                )}

                {/* Images Section */}
                <div className="border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-sm font-medium text-slate-700">Gambar ({taman.images.length})</p>
                    <label className="text-xs bg-blue-100 text-blue-700 px-3 py-1 cursor-pointer hover:bg-blue-200 transition">
                      + Tambah Gambar
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={(e) => addImagesToTaman(idx, e.target.files)}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <p className="text-xs text-slate-500 mb-2">Gambar utama: {getMainCoverIndexLabel(taman)}</p>
                  {taman.images.length > 0 ? (
                    <div className="grid grid-cols-4 md:grid-cols-6 gap-2">
                      {taman.images.map((img, imgIdx) => (
                        <div
                          key={imgIdx}
                          className={`relative group border-2 overflow-hidden ${
                            taman.importMainCoverIndex === imgIdx ? 'border-blue-500' : 'border-transparent'
                          }`}
                        >
                          <img
                            src={URL.createObjectURL(img)}
                            alt={`Gambar ${imgIdx + 1}`}
                            className="w-full h-16 object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => selectMainCoverForTaman(idx, imgIdx)}
                            className={`absolute top-1 left-1 px-2 py-0.5 text-[10px] ${
                              taman.importMainCoverIndex === imgIdx
                                ? 'bg-blue-600 text-white'
                                : 'bg-white/90 text-slate-700 hover:bg-blue-50'
                            }`}
                            title="Set gambar utama"
                          >
                            {taman.importMainCoverIndex === imgIdx ? 'Utama' : 'Jadi Utama'}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeImageFromTaman(idx, imgIdx)}
                            className="absolute -top-2 -right-2 bg-red-600 text-white p-1 opacity-0 group-hover:opacity-100 transition"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400 italic">Tiada gambar. Klik "Tambah Gambar" untuk menambah.</p>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex justify-end gap-3 sticky bottom-0 bg-white p-6 border-t border-slate-200">
        <button
          onClick={onCancel}
          className="px-6 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
        >
          Batal
        </button>
        <button
          onClick={onConfirm}
          className="px-6 py-2 bg-blue-700 text-white hover:bg-blue-800 transition-colors flex items-center gap-2"
        >
          <CheckSquare className="w-4 h-4" />
          Sahkan & Import ({importingTaman.length})
        </button>
      </div>
    </div>
  );
}

// ==========================================
// KOMPONEN: PROFIL TAMAN (MODUL 2)
// ==========================================
function ProfilTaman({ taman, onBack }) {
  const [viewingImage, setViewingImage] = useState(null);

  const setMainCover = async (imageId) => {
    try {
      const response = await fetch(apiUrl(`/api/taman/${taman.id}/image/${imageId}/set-main-cover/`), {
        method: 'POST'
      });
      const result = await response.json();
      if (result.success) {
        window.location.reload();
      }
    } catch (error) {
      console.error('Error setting main cover:', error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button onClick={onBack} className="text-blue-700 hover:text-blue-900 font-medium flex items-center mb-4 text-sm">
        <ArrowLeft className="w-4 h-4 mr-1"/> Kembali
      </button>

      <div className="bg-white border border-slate-200 overflow-hidden">
        {/* Header Profil */}
        <div className="bg-slate-900 p-8 text-white relative overflow-hidden">
          <div className="relative z-10">
            <span className="inline-block px-3 py-1 bg-blue-600 text-xs font-semibold tracking-wider uppercase mb-3">
              {taman.jenis}
            </span>
            <h2 className="text-2xl md:text-3xl font-semibold mb-2">{taman.nama}</h2>
            <div className="flex items-center text-slate-300 space-x-4 text-sm">
              <span className="flex items-center"><MapPin className="w-4 h-4 mr-1" /> {taman.daerah}</span>
              <span className="flex items-center"><Ruler className="w-4 h-4 mr-1" /> {taman.keluasan || 'N/A'} Ekar</span>
            </div>
          </div>
        </div>

        <div className="p-8 space-y-8">
          {/* Gambar Taman */}
          {taman.images && taman.images.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2 mb-4">Galeri Taman</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {taman.images.map((img) => (
                  <div 
                    key={img.id} 
                    onClick={() => setViewingImage(img)}
                    className="relative cursor-pointer group"
                  >
                    <img 
                      src={img.url} 
                      alt={img.caption} 
                      className="w-full h-48 object-cover border-2 group-hover:opacity-80 transition"
                      style={{borderColor: img.is_main_cover ? '#2563eb' : '#e2e8f0'}}
                    />
                    {img.is_main_cover && (
                      <div className="absolute top-0 left-0 bg-blue-600 text-white px-2 py-1 text-xs font-medium">
                        UTAMA
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Deskripsi (AI or Manual) */}
          {taman.deskripsi && (
            <div className="bg-slate-50 p-6 border border-slate-200">
              <p className="text-slate-700 leading-relaxed">{taman.deskripsi}</p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            {/* Maklumat Lengkap */}
            <div className="space-y-6">
              <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2">Maklumat Terperinci</h3>
              <div className="space-y-4">
                <div>
                  <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Lokasi Penuh</p>
                  <p className="font-medium text-slate-800 bg-slate-50 p-3 border border-slate-200 text-sm">{taman.lokasi}</p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">PBT</p>
                    <p className="font-medium text-slate-800 text-sm">{taman.PBT || 'Tidak dinyatakan'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">ID Pendaftaran</p>
                    <p className="font-medium text-slate-800 text-sm font-mono bg-slate-100 px-2 py-1 inline-block">TMN-{taman.id}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Status Kemudahan */}
            <div className="space-y-6">
              <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2">Status Kemudahan</h3>
              <ul className="space-y-3">
                {[
                  { key: 'tandas', icon: Toilet, label: 'Tandas Awam' },
                  { key: 'playground', icon: PlayCircle, label: 'Taman Permainan' },
                  { key: 'parking', icon: ParkingSquare, label: 'Tempat Letak Kereta' },
                  { key: 'surau', icon: Building2, label: 'Surau' }
                ]
                  .sort((a, b) => (taman.kemudahan[b.key] ? 1 : 0) - (taman.kemudahan[a.key] ? 1 : 0))
                  .map(({ key, icon: Icon, label }) => {
                    const isAvailable = taman.kemudahan[key];
                    return (
                      <li key={key} className={`flex items-center justify-between p-3 border ${isAvailable ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-200'}`}>
                        <div className={`flex items-center space-x-3 ${isAvailable ? 'text-slate-700' : 'text-slate-400'}`}>
                          <Icon className={`w-5 h-5 ${isAvailable ? 'text-blue-600' : 'text-slate-400'}`} />
                          <span className="font-medium text-sm">{label}</span>
                        </div>
                        {isAvailable ? <CheckSquare className="text-blue-600 w-5 h-5" /> : <XSquare className="text-slate-400 w-5 h-5" />}
                      </li>
                    );
                  })}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* Modal Gambar Penuh */}
      {viewingImage && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full">
            {/* Gambar */}
            <img 
              src={viewingImage.url} 
              alt={viewingImage.caption} 
              className="w-full h-auto shadow-2xl object-contain max-h-[85vh]"
            />

            {/* Tombol Tutup */}
            <button
              onClick={() => setViewingImage(null)}
              className="absolute top-4 right-4 bg-white text-slate-800 p-2 hover:bg-slate-100 transition shadow-lg"
              title="Tutup"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Tombol Set Main Cover (jika bukan main cover) */}
            {!viewingImage.is_main_cover && (
              <button
                onClick={() => {
                  setMainCover(viewingImage.id);
                  setViewingImage(null);
                }}
                className="absolute top-4 left-4 bg-blue-600 text-white px-4 py-2 hover:bg-blue-700 transition font-medium text-sm flex items-center shadow-lg"
                title="Tetapkan Gambar Utama"
              >
                <CheckSquare className="w-5 h-5 mr-2" />
                Tetapkan Utama
              </button>
            )}

            {/* Badge Utama (jika sudah main cover) */}
            {viewingImage.is_main_cover && (
              <div className="absolute top-4 left-4 bg-blue-600 text-white px-4 py-2 shadow-lg font-medium text-sm flex items-center">
                <CheckSquare className="w-5 h-5 mr-2" />
                Gambar Utama
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ==========================================
// KOMPONEN: LAPORAN & STATISTIK (MODUL 3 + AI)
// ==========================================
function LaporanStatistik({ tamanList }) {
  const [selectedPBT, setSelectedPBT] = useState(null);
  const [aiInsights, setAiInsights] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Filter taman berdasarkan PBT yang dipilih
  const filteredTaman = useMemo(() => {
    if (!selectedPBT) return [];
    return tamanList.filter(t => t.PBT === selectedPBT.fullName || t.PBT === selectedPBT.code);
  }, [tamanList, selectedPBT]);

  // Pengiraan Statistik
  const jumlahTaman = filteredTaman.length;
  const jumlahKeluasan = filteredTaman.reduce((acc, curr) => acc + (parseFloat(curr.keluasan) || 0), 0);
  
  // Kiraan mengikut Daerah
  const taburanDaerah = useMemo(() => {
    const counts = {};
    filteredTaman.forEach(t => {
      counts[t.daerah] = (counts[t.daerah] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [filteredTaman]);

      // Kiraan mengikut Jenis
  const taburanJenis = useMemo(() => {
    const counts = {};
    filteredTaman.forEach(t => {
      counts[t.jenis] = (counts[t.jenis] || 0) + 1;
    });
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [filteredTaman]);

  // Kedudukan taman mengikut keluasan (terbesar dahulu), untuk daerah yang dipilih
  const keluasanRanked = useMemo(() => {
    return [...filteredTaman]
      .map((t) => ({ ...t, keluasanNum: parseFloat(t.keluasan) || 0 }))
      .sort((a, b) => b.keluasanNum - a.keluasanNum);
  }, [filteredTaman]);

  const generateAIInsights = async () => {
    setIsAnalyzing(true);
    try {
      // Sediakan ringkasan data untuk AI
      const summaryData = {
        pbt: selectedPBT.fullName,
        jumlahTaman,
        jumlahKeluasan,
        taburanIkutDaerah: Object.fromEntries(taburanDaerah),
        taburanIkutJenis: Object.fromEntries(taburanJenis),
        senaraiTaman: filteredTaman.map(t => ({
          nama: t.nama, daerah: t.daerah, tandas: t.kemudahan.tandas, surau: t.kemudahan.surau
        }))
      };

      const prompt = `Sebagai seorang perunding pakar perancangan bandar dan pengurusan taman, sila analisis data taman untuk ${selectedPBT.fullName} berikut: 
      ${JSON.stringify(summaryData)}
      
      Berikan 3 pemerhatian utama atau cadangan strategik yang padat dalam Bahasa Melayu untuk pihak pengurusan ${selectedPBT.fullName} bagi meningkatkan kualiti taman-taman ini. 
      Formatkan jawapan anda dalam bentuk "bullet points" (*). Jangan berikan pengenalan yang panjang, terus kepada isi penting.`;

      const insights = await callGeminiAPI(prompt);
      setAiInsights(insights);
    } catch (error) {
      alert("Gagal menjana analisis AI.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Jika belum ada PBT dipilih, tampilkan skrin pilihan PBT
  if (!selectedPBT) {
    return (
      <div className="space-y-8">
        <div className="pb-6 border-b border-slate-200">
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">LAPORAN & ANALITIK DATA</h2>
          <p className="text-sm text-slate-500 mt-1">Sila pilih Pihak Berkuasa Tempatan (PBT) untuk analisis terperinci</p>
        </div>

        {/* Grid Senarai PBT */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {SENARAI_PBT.map((pbt) => {
            const countTaman = tamanList.filter(t => t.PBT === pbt.fullName || t.PBT === pbt.code).length;
            return (
              <button
                key={pbt.code}
                onClick={() => setSelectedPBT(pbt)}
                className={`p-5 border transition-all text-left ${
                  countTaman > 0 
                    ? 'bg-white border-slate-300 hover:border-blue-500 hover:bg-blue-50 cursor-pointer' 
                    : 'bg-slate-50 border-slate-2 opacity-60'
                }`}
                disabled={countTaman === 0}
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">

  {pbt.code === 'MBJB' && (
    <img
      src="/Crest_of_Johor_Bahru.png"
      alt="MBJB Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MPKluang' && (
    <img
      src="/mpk_3.png"
      alt="MPK Kluang Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MPPengerang' && (
    <img
      src="/mpp.png"
      alt="MPP Pengerang Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MDMersing' && (
    <img
      src="/mdmersing.png"
      alt="MD Mersing Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MBIP' && (
    <img
      src="/mbip.png"
      alt="MBIP Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MPMuar' && (
    <img
      src="/MPM-logo.png"
      alt="MP Muar Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MPPn' && (
    <img
      src="/Mp_pontian.png"
      alt="MPPontian Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MDSR' && (
    <img
      src="/mdsr.jpg"
      alt="MDSR Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MBPG' && (
    <img
      src="/mbpg.png"
      alt="MBPG Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MPKulai' && (
    <img
      src="/mpkulai.png"
      alt="MPKulai Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MDKT' && (
    <img
      src="/mdkt.png"
      alt="MDKT Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MDTangkak' && (
    <img
      src="/mdt.png"
      alt="MDT Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MPBP' && (
    <img
      src="/mpbp.png"
      alt="MPBP Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MPSegamat' && (
    <img
      src="/mps.jpg"
      alt="MPS Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MDLabis' && (
    <img
      src="/Mdlabis.png"
      alt="MPLapis Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  {pbt.code === 'MDYP' && (
    <img
      src="/mdyp.png"
      alt="MDYP Logo"
      className="w-10 h-10 object-contain"
    />
  )}

  <div>
    <h3 className="font-semibold text-slate-800">
      {pbt.nama}
    </h3>

    <p className="text-slate-500 text-sm">
      {pbt.code}
    </p>
  </div>

</div>
                  <div className="bg-blue-600 text-white w-8 h-8 flex items-center justify-center text-sm font-semibold">
                    {countTaman}
                  </div>
                </div>
                {countTaman > 0 && (
                  <div className="text-xs text-blue-600 font-medium">
                    Klik untuk lihat laporan
                  </div>
                )}
                {countTaman === 0 && (
                  <div className="text-xs text-slate-400">
                    Tiada data
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );

  }
<<<<<<< Updated upstream

  // Tampilkan dashboard untuk PBT yang dipilih
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between pb-6 border-b border-slate-200">
=======
  const generatePDFReport = async () => {
  try {
    const reportElement =
      document.getElementById('pdf-report');

    if (!reportElement) return;

    const canvas =
      await html2canvas(reportElement);

    const imgData =
      canvas.toDataURL('image/png');

    const pdf =
      new jsPDF('p', 'mm', 'a4');

    const pdfWidth =
      pdf.internal.pageSize.getWidth();

    const pdfHeight =
      (canvas.height * pdfWidth) / canvas.width;

    pdf.addImage(
      imgData,
      'PNG',
      0,
      0,
      pdfWidth,
      pdfHeight
    );

    pdf.save(
      `${selectedPBT.code}_Laporan_Tahunan.pdf`
    );

  } catch (error) {
    console.error(error);
    alert("Gagal menjana PDF");
  }
};

const daerahChartData = {
  labels: taburanDaerah.map(([daerah]) => daerah),

  datasets: [
    {
      label: 'Bilangan Taman',
      data: taburanDaerah.map(([, count]) => count),
      backgroundColor: '#2563eb',
    },
  ],
};

const keluasanChartData = {
  labels: keluasanRanked.slice(0, 10).map((t) => t.nama),

  datasets: [
    {
      label: 'Keluasan (Ekar)',
      data: keluasanRanked.slice(0, 10).map((t) => t.keluasanNum),
      backgroundColor: '#2563eb',
    },
  ],
};

const jenisChartData = {
  labels: taburanJenis.map(([jenis]) => jenis),

  datasets: [
    {
      label: 'Jenis Taman',
      data: taburanJenis.map(([, count]) => count),
      backgroundColor: [
        '#2563eb',
        '#16a34a',
        '#f59e0b',
        '#dc2626',
        '#9333ea',
      ],
    },
  ],
};

const PBT_LOGOS = {
  MBJB: "/Crest_of_Johor_Bahru.png",
  MPKluang: "/mpk_3.png",
  MPPengerang: "/mpp.png",
  MDMersing: "/mdmersing.png",
  MBIP: "/mbip.png",
  MPMuar: "/MPM-logo.png",
  MPPn: "/Mp_pontian.png",
  MDSR: "/mdsr.jpg",
  MBPG: "/mbpg.png",
  MPKulai: "/mpkulai.png",
  MDKT: "/mdkt.png",
  MDTangkak: "/mdt.png",
  MPBP: "/mpbp.png",
  MPSegamat: "/mps.jpg",
  MDLabis: "/Mdlabis.png",
  MDYP: "/mdyp.png",
};

  // Tampilkan dashboard untuk PBT yang dipilih
  return (
    <>
    
    <div id="dashboard-report" className="space-y-8">
            <div className="flex items-center justify-between pb-6 border-b border-slate-200">
>>>>>>> Stashed changes
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">{selectedPBT.fullName}</h2>
          <p className="text-sm text-slate-500 mt-1">Laporan & Analitik Data</p>
        </div>
<<<<<<< Updated upstream
        <button
          onClick={() => {
            setSelectedPBT(null);
            setAiInsights("");
          }}
          className="flex items-center space-x-2 bg-slate-100 text-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-200 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Senarai PBT</span>
        </button>
      </div>
      
      {/* Kad Ringkasan */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 border-l-4 border-l-blue-600 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Jumlah Taman</p>
            <h3 className="text-3xl font-bold text-slate-800">{jumlahTaman}</h3>
          </div>
          <Trees className="w-12 h-12 text-blue-100" />
        </div>
        <div className="bg-white p-6 border-l-4 border-l-slate-600 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Jumlah Keluasan (Ekar)</p>
            <h3 className="text-3xl font-bold text-slate-800">{jumlahKeluasan.toFixed(2)}</h3>
          </div>
          <Map className="w-12 h-12 text-slate-100" />
        </div>
        <div className="bg-white p-6 border-l-4 border-l-amber-500 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 mb-1 uppercase tracking-wider">Daerah Tertinggi</p>
            <h3 className="text-xl font-bold text-slate-800">{taburanDaerah.length > 0 ? taburanDaerah[0][0] : 'Tiada'}</h3>
            <p className="text-sm text-slate-500">{taburanDaerah.length > 0 ? `${taburanDaerah[0][1]} Taman` : ''}</p>
          </div>
          <MapPin className="w-12 h-12 text-amber-100" />
        </div>
      </div>

=======
        <div className="flex items-center gap-2">
          <button
            onClick={generatePDFReport}
            className="bg-blue-600 text-white px-4 py-2 text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            Jana PDF Report
          </button>
          <button
            onClick={() => {
              setSelectedPBT(null);
              setAiInsights("");
            }}
            className="flex items-center space-x-2 bg-slate-100 text-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-200 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Senarai PBT</span>
          </button>
        </div>
      </div>

          {/* VIS-01 — customizable drag-and-drop dashboard (stat cards) */}
          <DashboardWidgets tamanList={tamanList} selectedPBT={selectedPBT} />

          {/* VIS-02 — facility condition & maintenance priority (this daerah only) */}
          <ConditionPanel selectedPBT={selectedPBT} />

>>>>>>> Stashed changes
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Carta Bar: Kedudukan Taman Mengikut Keluasan (Ekar) */}
        <div className="bg-white p-6 border border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-6 border-b border-slate-200 pb-2">Kedudukan Taman Mengikut Keluasan</h3>
          <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
            {keluasanRanked.map((t, idx) => {
              const peratus = jumlahKeluasan > 0 ? (t.keluasanNum / jumlahKeluasan) * 100 : 0;
              return (
                <div key={t.id}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-slate-700">
                      <span className="text-slate-400 mr-1">{idx + 1}.</span>{t.nama}
                    </span>
                    <span className="text-slate-500">{t.keluasanNum.toFixed(2)} ekar ({peratus.toFixed(1)}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2">
                    <div className="bg-blue-600 h-2" style={{ width: `${peratus}%` }}></div>
                  </div>
                </div>
              );
            })}
            {keluasanRanked.length === 0 && <p className="text-slate-400 text-center py-4 text-sm">Tiada data direkodkan.</p>}
          </div>
<<<<<<< Updated upstream
=======
          <div className="mt-8">
            <Bar data={keluasanChartData} />
          </div>
>>>>>>> Stashed changes
        </div>

        {/* Taburan Mengikut Jenis */}
        <div className="bg-white p-6 border border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-6 border-b border-slate-200 pb-2">Pecahan Mengikut Jenis Taman</h3>
          <div className="space-y-4">
            {taburanJenis.map(([jenis, count]) => {
              const peratus = (count / jumlahTaman) * 100;
              return (
                <div key={jenis} className="flex items-center p-3 hover:bg-slate-50 transition border border-slate-100">
                  <div className="w-10 h-10 bg-blue-100 text-blue-600 flex items-center justify-center mr-4">
                    <Trees className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-medium text-slate-800 text-sm">{jenis}</h4>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-bold text-slate-800">{count}</div>
                  </div>
                </div>
              );
            })}
            {taburanJenis.length === 0 && <p className="text-slate-400 text-center py-4 text-sm">Tiada data direkodkan.</p>}
          </div>
        </div>
      </div>

    </div>
  );

}

import {
  Chart as ChartJS,
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';

import { Pie, Bar, Line } from 'react-chartjs-2';

ChartJS.register(
  ArcElement,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Tooltip,
  Legend
);

// THEN continue your code
function App() {

  // states
  // calculations
  // functions
}