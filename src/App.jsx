<<<<<<< Updated upstream
=======
@ -1,4172 +1,4193 @@
>>>>>>> Stashed changes

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

import { 
  Trees, Plus, List, BarChart3, Search, Filter, 
  Edit, Trash2, Eye, MapPin, Map, Ruler, CheckSquare, 
  XSquare, Download, Car, Tent, Home, Baby,
  Sparkles, Bot, Loader2, AlignLeft, X, Upload, AlertCircle, ArrowLeft,
  Building2, Check, XIcon, Toilet, ParkingSquare, PlayCircle,
  TreePineIcon, Settings, LogIn, LogOut, User, Shield, Lock, CheckCircle,
  MapPinned, ArrowUpDown
} from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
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
import AIChatbot from './components/AIChatbot';
import TemplateManagement from './template/TemplateManagement';

<<<<<<< Updated upstream
// --- AI requests go through Django; no Gemini key is exposed in the browser. ---
const callGeminiAPI = async (prompt) => {
  const result = await apiJson('/api/ai/admin-generate/', { method: 'POST', json: { prompt } });
  return result.answer || '';
=======
// --- UTILITI API GEMINI ---
const callGeminiAPI = async (prompt) => {
  const apiKey = "";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`;
  const payload = {
    contents: [{ parts: [{ text: prompt }] }]
  };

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
>>>>>>> Stashed changes
};

const KEMUDAHAN_LABELS = {
  tandas: 'Tandas',
  playground: 'Taman Permainan',
  parking: 'Tempat Letak Kereta',
  surau: 'Surau / Tempat Ibadat'
<<<<<<< Updated upstream
=======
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
>>>>>>> Stashed changes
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

// ==========================================
// SENARAI PENGGUNA SISTEM
// ==========================================
// Kata laluan akaun rasmi disahkan oleh pelayan (/api/auth/login/).
const USERS = [
  { username: 'adminjlnj', role: 'JLNJ_ADMIN', displayName: 'Admin JLNJ', pbtCode: null },
  { username: 'pbtmbjb',      role: 'PBT', displayName: 'MBJB',       pbtCode: 'MBJB' },
  { username: 'pbtmbip',      role: 'PBT', displayName: 'MBIP',       pbtCode: 'MBIP' },
  { username: 'pbtmbpg',      role: 'PBT', displayName: 'MBPG',       pbtCode: 'MBPG' },
  { username: 'pbtmpbp',      role: 'PBT', displayName: 'MPBP',       pbtCode: 'MPBP' },
  { username: 'pbtmpkluang',  role: 'PBT', displayName: 'MPKluang',   pbtCode: 'MPKluang' },
  { username: 'pbtmpmuar',    role: 'PBT', displayName: 'MPMuar',     pbtCode: 'MPMuar' },
  { username: 'pbtmpkulai',   role: 'PBT', displayName: 'MPKulai',    pbtCode: 'MPKulai' },
  { username: 'pbtmpsegamat', role: 'PBT', displayName: 'MPSegamat',  pbtCode: 'MPSegamat' },
  { username: 'pbtmppengerang', role: 'PBT', displayName: 'MPPengerang', pbtCode: 'MPPengerang' },
  { username: 'pbtmppn',      role: 'PBT', displayName: 'MPPn',       pbtCode: 'MPPn' },
  { username: 'pbtmdkt',      role: 'PBT', displayName: 'MDKT',       pbtCode: 'MDKT' },
  { username: 'pbtmdlabis',   role: 'PBT', displayName: 'MDLabis',    pbtCode: 'MDLabis' },
  { username: 'pbtmdmersing', role: 'PBT', displayName: 'MDMersing',  pbtCode: 'MDMersing' },
  { username: 'pbtmdsr',      role: 'PBT', displayName: 'MDSR',       pbtCode: 'MDSR' },
  { username: 'pbtmdtangkak', role: 'PBT', displayName: 'MDTangkak',  pbtCode: 'MDTangkak' },
  { username: 'pbtmdyp',      role: 'PBT', displayName: 'MDYP',       pbtCode: 'MDYP' },
];

const loadStoredUsers = () => {
  try {
    const stored = JSON.parse(localStorage.getItem('etaman_users') || 'null') || [];
    return stored.filter((storedUser) => !USERS.some((existing) => existing.username === storedUser.username));
  } catch {
    return [];
  }
};

const saveUserToLocalStorage = (user) => {
  try {
    const stored = JSON.parse(localStorage.getItem('etaman_users') || 'null') || [];
    const nextUsers = [...stored.filter((existing) => existing.username !== user.username), user];
    localStorage.setItem('etaman_users', JSON.stringify(nextUsers));
  } catch (e) {
    console.error('Could not save user to localStorage', e);
  }
};

const generateVerificationCode = () => Math.floor(100000 + Math.random() * 900000).toString();

const updateUserObject = (identifier, updates) => {
  const index = USERS.findIndex((u) => u.username === identifier || u.email?.toLowerCase() === identifier?.toLowerCase());
  if (index === -1) return null;
  USERS[index] = { ...USERS[index], ...updates };
  saveUserToLocalStorage(USERS[index]);
  return USERS[index];
};

// Akaun rasmi (dimiliki pelayan), berbanding akaun yang didaftar sendiri dalam pelayar ini.
const BUILTIN_USERNAMES = new Set(USERS.map((u) => u.username));
USERS.push(...loadStoredUsers());

// ==========================================
// KOMPONEN: HALAMAN LOG MASUK
// ==========================================
function LoginPage({ onLogin, onGuest, notice, onSwitchToRegister, onSwitchToForgot, onSwitchToVerify, onSwitchToResend }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const finishLogin = (user, token) => {
    setToken(token);
    sessionStorage.setItem('etaman_user', JSON.stringify(user));
    onLogin(user);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const name = username.trim();
    try {
      const response = await fetch(apiUrl('/api/auth/login/'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: name, password })
      });
      const result = await response.json().catch(() => null);
      if (response.ok && result?.success) {
        finishLogin(result.user, result.token);
        return;
      }
<<<<<<< Updated upstream
      setError(result?.error || (response.status === 401 ? 'Nama pengguna atau kata laluan tidak sah.' : 'Ralat pelayan. Sila cuba lagi.'));
=======
      // Akaun yang didaftar sendiri tiada rekod pelayan: akses paparan sahaja.
      const local = USERS.find(u => !BUILTIN_USERNAMES.has(u.username) && u.username === name && u.password === password);
      if (!local) {
        setError(response.status === 401 ? result.error : 'Ralat pelayan. Sila cuba lagi.');
      } else if (local.email && local.emailVerified === false) {
        setError('Sila sahkan emel anda terlebih dahulu.');
      } else {
        const user = { ...local, pbtCode: null };
        delete user.password;
        finishLogin(user, null);
        return;
      }
>>>>>>> Stashed changes
    } catch {
      setError('Tidak dapat menghubungi pelayan. Sila cuba lagi.');
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo & Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 mb-4">
            <TreePineIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wide">eTaman</h1>
          <p className="text-slate-400 text-sm mt-1 uppercase tracking-wider">Sistem Pengurusan Taman</p>
          <p className="text-slate-500 text-xs mt-1">Jabatan Perancangan Bandar Johor</p>
        </div>

        {/* Login Card */}
        <div className="bg-white p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-600" /> Log Masuk
          </h2>

          {notice && <p role="status" className="mb-4 border border-orange-300 bg-orange-50 text-orange-900 px-3 py-2 text-sm">{notice}</p>}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Nama Pengguna</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                  placeholder="Masukkan nama pengguna"
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Kata Laluan</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                  placeholder="Masukkan kata laluan"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(v => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                >
                  {showPassword ? 'Sembunyikan' : 'Tunjuk'}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 text-white py-2.5 text-sm font-semibold transition-colors disabled:bg-slate-400"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
              {loading ? 'Mengesahkan...' : 'Log Masuk'}
            </button>

            {/* Register Link */}

            <button
              type="button"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 text-white py-2.5 text-sm font-semibold transition-colors disabled:bg-slate-400"
              onClick={onSwitchToRegister}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <User className="w-4 h-4" />}
              {loading ? '...' : 'Daftar Akaun Baru'}
            </button>

            <button
              type="button"
              onClick={onGuest}
              className="w-full flex items-center justify-center gap-2 border border-blue-700 text-blue-700 hover:bg-blue-50 py-2.5 text-sm font-semibold transition-colors"
            >
              <MapPinned className="w-4 h-4" /> Lihat Taman Awam (Tanpa Log Masuk)
            </button>
          </form>
          <div className="mt-4 text-center text-xs text-slate-500 space-y-2">
            <button type="button" onClick={onSwitchToForgot} className="underline text-blue-600 hover:text-blue-800">Terlupa Kata Laluan?</button>
            <button type="button" onClick={onSwitchToVerify} className="underline text-blue-600 hover:text-blue-800">Sahkan Emel</button>
            <button type="button" onClick={onSwitchToResend} className="underline text-blue-600 hover:text-blue-800">Hantar Semula Kod Pengesahan</button>
          </div>
          

        </div>

        <p className="text-center text-slate-600 text-xs mt-6">
          Hak Cipta © 2026 Jabatan Perancangan Bandar Johor
        </p>
      </div>
    </div>
  );
}

function RegisterPage({ onBack }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [registered, setRegistered] = useState(false);
  const [loading, setLoading] = useState(false);

<<<<<<< Updated upstream
  const handleSubmit = async (e) => {
=======
  const handleSubmit = (e) => {
>>>>>>> Stashed changes
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    if (!username.trim() || !email.trim() || !password || !confirmPassword) {
      setError('Sila lengkapkan semua medan.');
      return;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setError('Sila masukkan emel yang sah.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Kata laluan tidak sepadan.');
      return;
    }
<<<<<<< Updated upstream
    if (password.length < 8) {
      setError('Kata laluan mestilah sekurang-kurangnya 8 aksara.');
      return;
    }
    setLoading(true);
    try {
      const uname = username.trim();
      const emailAddress = email.trim().toLowerCase();
      const response = await apiFetch('/api/auth/register/', {
        method: 'POST',
        json: { username: uname, email: emailAddress, password },
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        setError(result?.error || 'Pendaftaran gagal. Sila cuba lagi.');
        return;
      }
      setRegistered(true);
      setSuccessMessage('Pendaftaran berjaya! Akaun anda sedang menunggu kelulusan Pentadbir JLNJ. Anda boleh log masuk selepas akaun diluluskan.');
    } catch {
      setError('Tidak dapat menghubungi pelayan. Sila cuba lagi.');
    } finally {
      setLoading(false);
    }
=======
    setLoading(true);
    setTimeout(async () => {
      const uname = username.trim();
      const emailAddress = email.trim().toLowerCase();
      
      const exists = USERS.some(u => u.username === uname || (u.email && u.email.toLowerCase() === emailAddress));
      if (exists) {
        setError('Nama pengguna atau emel telah wujud. Sila pilih yang lain.');
        setLoading(false);
        return;
      }

      const verificationCode = generateVerificationCode();
      const newUser = {
        username: uname,
        password,
        role: 'PBT',
        displayName: uname,
        pbtCode: null,
        email: emailAddress,
        office: '',
        employeeNumber: '',
        emailVerified: false,
        verificationCode
      };
      let persistedUser = newUser;
      let savedToDb = false;

      try {
        const response = await fetch(apiUrl('/api/users/create/'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newUser)
        });
        const result = await response.json();
        if (response.ok && result.success) {
          persistedUser = { ...newUser, ...result.data, emailVerified: false, verificationCode };
          savedToDb = true;
        } else {
          console.warn('User registration API failed', result);
        }
      } catch (err) {
        console.warn('User registration API unavailable, falling back to local storage', err);
      }

      USERS.push(persistedUser);
      saveUserToLocalStorage(persistedUser);

      setLoading(false);
      setRegistered(true);
      setSuccessMessage(`Pendaftaran berjaya! Kod pengesahan emel anda ialah ${verificationCode}. Sila sahkan emel sebelum log masuk.`);
    }, 500);
>>>>>>> Stashed changes
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 mb-4">
            <TreePineIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wide">eTaman</h1>
          <p className="text-slate-400 text-sm mt-1 uppercase tracking-wider">Daftar Akaun</p>
        </div>
        <div className="bg-white p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-slate-800 mb-6 flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600" /> Daftar Akaun Baru
          </h2>
          {successMessage && <div className="text-sm text-green-600 mb-4">{successMessage}</div>}
          {error && <div className="text-sm text-red-600 mb-4">{error}</div>}
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Nama Pengguna</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                  placeholder="Masukkan nama pengguna"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Emel</label>
              <div className="relative">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-4 pr-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                  placeholder="Masukkan emel anda"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Kata Laluan</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                  placeholder="Masukkan kata laluan"
                  required
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Sahkan Kata Laluan</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                  placeholder="Ulang kata laluan"
                  required
                />
              </div>
            </div>
            {error && (
              <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 px-3 py-2 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}
            <div className="grid gap-3">
              <button
                type="submit"
                disabled={loading || registered}
                id="register-button"
                className="w-full flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 text-white py-2.5 text-sm font-semibold transition-colors disabled:bg-slate-400"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <User className="w-4 h-4" />}
                {loading ? 'Memproses...' : registered ? 'Terdaftar' : 'Daftar'}
              </button>
              <button
                type="button"
                onClick={onBack}
                className="w-full flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 text-sm font-semibold transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Kembali ke Log Masuk
              </button>
            </div>
          </form>
        </div>
        <p className="text-center text-slate-600 text-xs mt-6">Hak Cipta © 2026 Jabatan Perancangan Bandar Johor</p>
      </div>
    </div>
  );
}

function VerifyEmailPage({ onBack }) {
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [message, setMessage] = useState('');
  const [step, setStep] = useState('request');

  const handleSendCode = (e) => {
    e.preventDefault();
    setMessage('');
    const match = USERS.find((u) => u.username === usernameOrEmail.trim() || u.email?.toLowerCase() === usernameOrEmail.trim().toLowerCase());
    if (!match) {
      setMessage('Nama pengguna atau emel tidak dijumpai.');
      return;
    }
    if (!match.email) {
      setMessage('Akaun ini tidak mempunyai emel berdaftar.');
      return;
    }
    const code = generateVerificationCode();
    updateUserObject(match.username, { verificationCode: code, emailVerified: false });
    setVerificationCode('');
    setMessage(`Kod pengesahan dihantar ke emel anda. Kod sementara: ${code}`);
    setStep('verify');
  };

  const handleVerify = (e) => {
    e.preventDefault();
    setMessage('');
    const match = USERS.find((u) => u.username === usernameOrEmail.trim() || u.email?.toLowerCase() === usernameOrEmail.trim().toLowerCase());
    if (!match) {
      setMessage('Nama pengguna atau emel tidak dijumpai.');
      return;
    }
    if (!verificationCode.trim()) {
      setMessage('Sila masukkan kod pengesahan.');
      return;
    }
    if (match.verificationCode !== verificationCode.trim()) {
      setMessage('Kod pengesahan tidak sah.');
      return;
    }
    updateUserObject(match.username, { emailVerified: true, verificationCode: null });
    setMessage('Emel anda telah disahkan. Sila log masuk.');
    setStep('done');
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 mb-4">
            <TreePineIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wide">eTaman</h1>
          <p className="text-slate-400 text-sm mt-1 uppercase tracking-wider">Sahkan Emel</p>
        </div>
        <div className="bg-white p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-slate-800 mb-6">Sahkan Emel Akaun</h2>
          {message && <div className="text-sm text-slate-700 mb-4">{message}</div>}
          <form onSubmit={step === 'request' ? handleSendCode : handleVerify} className="space-y-5">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Nama Pengguna atau Emel</label>
              <input
                type="text"
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                placeholder="Masukkan nama pengguna atau emel"
                required
              />
            </div>
            {step === 'verify' && (
              <div className="space-y-1">
                <label className="text-sm font-medium text-slate-700">Kod Pengesahan</label>
                <input
                  type="text"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  className="w-full px-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                  placeholder="Masukkan kod pengesahan"
                  required
                />
              </div>
            )}
            <div className="grid gap-3">
              <button type="submit" className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 text-sm font-semibold transition-colors">
                {step === 'request' ? 'Hantar Kod Pengesahan' : 'Sahkan Emel'}
              </button>
              <button type="button" onClick={onBack} className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 text-sm font-semibold transition-colors">
                Kembali ke Log Masuk
              </button>
            </div>
          </form>
        </div>
        <p className="text-center text-slate-600 text-xs mt-6">Hak Cipta © 2026 Jabatan Perancangan Bandar Johor</p>
      </div>
    </div>
  );
}

function ResendVerificationPage({ onBack }) {
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleResend = (e) => {
    e.preventDefault();
    setMessage('');
    setError('');
    setLoading(true);

    setTimeout(() => {
      const match = USERS.find((u) => u.username === usernameOrEmail.trim() || u.email?.toLowerCase() === usernameOrEmail.trim().toLowerCase());
      if (!match) {
        setError('Nama pengguna atau emel tidak dijumpai.');
        setLoading(false);
        return;
      }
      if (!match.email) {
        setError('Akaun ini tidak mempunyai emel berdaftar.');
        setLoading(false);
        return;
      }
      if (match.emailVerified) {
        setMessage('Emel anda telah disahkan. Sila log masuk.');
        setLoading(false);
        return;
      }

      const code = generateVerificationCode();
      updateUserObject(match.username, { verificationCode: code, emailVerified: false });
      setMessage(`Kod pengesahan baru dihantar ke emel anda. Kod sementara: ${code}`);
      setLoading(false);
    }, 500);
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 mb-4">
            <TreePineIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wide">eTaman</h1>
          <p className="text-slate-400 text-sm mt-1 uppercase tracking-wider">Hantar Semula Kod</p>
        </div>
        <div className="bg-white p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-slate-800 mb-6">Hantar Semula Kod Pengesahan Emel</h2>
          {message && <div className="text-sm text-slate-700 mb-4">{message}</div>}
          {error && <div className="text-sm text-red-600 mb-4">{error}</div>}
          <form onSubmit={handleResend} className="space-y-5">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Nama Pengguna atau Emel</label>
              <input
                type="text"
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                placeholder="Masukkan nama pengguna atau emel"
                required
              />
            </div>
            <div className="grid gap-3">
              <button type="submit" disabled={loading} className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 text-sm font-semibold transition-colors disabled:bg-slate-400">
                {loading ? 'Menghantar...' : 'Hantar Semula Kod'}
              </button>
              <button type="button" onClick={onBack} className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 text-sm font-semibold transition-colors">
                Kembali ke Log Masuk
              </button>
            </div>
          </form>
        </div>
        <p className="text-center text-slate-600 text-xs mt-6">Hak Cipta © 2026 Jabatan Perancangan Bandar Johor</p>
      </div>
    </div>
  );
}

function ForgotPasswordPage({ onBack }) {
  const [usernameOrEmail, setUsernameOrEmail] = useState('');
  const [message, setMessage] = useState('');
  const [step, setStep] = useState('request');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleRequestReset = (e) => {
    e.preventDefault();
    setMessage('');
    const match = USERS.find((u) => u.username === usernameOrEmail.trim() || u.email?.toLowerCase() === usernameOrEmail.trim().toLowerCase());
    if (!match) {
      setMessage('Nama pengguna atau emel tidak dijumpai.');
      return;
    }
    if (BUILTIN_USERNAMES.has(match.username)) {
      setMessage('Kata laluan akaun rasmi diurus oleh pelayan. Sila hubungi Pentadbir JLNJ.');
      return;
    }
    const code = generateVerificationCode();
    updateUserObject(match.username, { resetCode: code });
    setMessage(`Kod tetapan semula dihantar. Kod sementara: ${code}`);
    setStep('reset');
  };

  const handleResetPassword = (e) => {
    e.preventDefault();
    setMessage('');
    if (!resetCode.trim()) {
      setMessage('Sila masukkan kod tetapan semula.');
      return;
    }
    if (newPassword.length < 6) {
      setMessage('Kata laluan baru mestilah sekurang-kurangnya 6 aksara.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage('Kata laluan tidak sepadan.');
      return;
    }
    const match = USERS.find((u) => u.username === usernameOrEmail.trim() || u.email?.toLowerCase() === usernameOrEmail.trim().toLowerCase());
    if (!match || match.resetCode !== resetCode.trim()) {
      setMessage('Kod tetapan semula tidak sah atau tidak dijumpai.');
      return;
    }
    updateUserObject(match.username, { password: newPassword, resetCode: null });
    setMessage('Kata laluan anda berjaya ditetapkan semula. Sila log masuk.');
    setStep('done');
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-600 mb-4">
            <TreePineIcon className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white tracking-wide">eTaman</h1>
          <p className="text-slate-400 text-sm mt-1 uppercase tracking-wider">Tukar Kata Laluan</p>
        </div>
        <div className="bg-white p-8 shadow-2xl">
          <h2 className="text-lg font-semibold text-slate-800 mb-6">Tetapan Semula Kata Laluan</h2>
          {message && <div className="text-sm text-slate-700 mb-4">{message}</div>}
          <form onSubmit={step === 'request' ? handleRequestReset : step === 'reset' ? handleResetPassword : (e) => e.preventDefault()} className="space-y-5">
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Nama Pengguna atau Emel</label>
              <input
                type="text"
                value={usernameOrEmail}
                onChange={(e) => setUsernameOrEmail(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                placeholder="Masukkan nama pengguna atau emel"
                required
                disabled={step !== 'request'}
              />
            </div>
            {step === 'reset' && (
              <>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Kod Tetapan Semula</label>
                  <input
                    type="text"
                    value={resetCode}
                    onChange={(e) => setResetCode(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                    placeholder="Masukkan kod tetapan semula"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Kata Laluan Baru</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                    placeholder="Masukkan kata laluan baru"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-sm font-medium text-slate-700">Sahkan Kata Laluan Baru</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm"
                    placeholder="Ulang kata laluan baru"
                    required
                  />
                </div>
              </>
            )}
            <div className="grid gap-3">
              {step !== 'done' && (
                <button type="submit" className="w-full bg-blue-700 hover:bg-blue-800 text-white py-2.5 text-sm font-semibold transition-colors">
                  {step === 'request' ? 'Hantar Kod Tetapan Semula' : 'Tetapkan Semula Kata Laluan'}
                </button>
              )}
              <button type="button" onClick={onBack} className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 text-sm font-semibold transition-colors">
                Kembali ke Log Masuk
              </button>
            </div>
          </form>
        </div>
        <p className="text-center text-slate-600 text-xs mt-6">Hak Cipta © 2026 Jabatan Perancangan Bandar Johor</p>
      </div>
    </div>
  );
}

export default function SistemPengurusanTaman() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const stored = JSON.parse(sessionStorage.getItem('etaman_user'));
      // Sesi lama tanpa token perlu log masuk semula.
      return stored && BUILTIN_USERNAMES.has(stored.username) && !getToken() ? null : stored;
    } catch { return null; }
  });
  const [sessionNotice, setSessionNotice] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [tamanList, setTamanList] = useState([]);
  const [activeTab, setActiveTab] = useState('senarai');
  const [editingId, setEditingId] = useState(null);
  const [viewingTaman, setViewingTaman] = useState(null);
  const [formSection, setFormSection] = useState(null);
  const [profileReturnTab, setProfileReturnTab] = useState('senarai');
  const [mapFilters, setMapFilters] = useState(EMPTY_MAP_FILTERS);
  const [scoreFilter, setScoreFilter] = useState('');
  const [scoreSort, setScoreSort] = useState('');
  const [tamanToDelete, setTamanToDelete] = useState(null);
  const [loading, setLoading] = useState(true);

  // Toast State
  const [toast, setToast] = useState({ show: false, message: '', type: 'success' });


  // Filter & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDaerah, setFilterDaerah] = useState('');
  const [filterJenis, setFilterJenis] = useState('');
  const [filterPBT, setFilterPBT] = useState('');
  const [filterKemudahan, setFilterKemudahan] = useState({
    tandas: false, playground: false, parking: false, surau: false
  });
<<<<<<< Updated upstream

    // VIS-03: tapisan berbilang kriteria + preset
=======
  // VIS-03: tapisan berbilang kriteria + preset
>>>>>>> Stashed changes
  const [filterMinArea, setFilterMinArea] = useState('');
  const [filterMaxArea, setFilterMaxArea] = useState('');
  const [filterUpdatedFrom, setFilterUpdatedFrom] = useState('');
  const [filterUpdatedTo, setFilterUpdatedTo] = useState('');
  const [filterPresets, setFilterPresets] = useState([]);
  const [activePreset, setActivePreset] = useState('');
  const [filterError, setFilterError] = useState('');

  // Import State
  const [isImporting, setIsImporting] = useState(false);
  const [importingTaman, setImportingTaman] = useState([]);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importContext, setImportContext] = useState({});
  const [showTemplateManagement, setShowTemplateManagement] = useState(false);

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState([]);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);

  // Master Data State
  const [masterDaerahList, setMasterDaerahList] = useState([]);

  // Profile Edit State
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [profileFormData, setProfileFormData] = useState({displayName: '', email: '', password: '', employeeNumber: '', office: ''});

  // Fetch data from Django API
<<<<<<< Updated upstream
    useEffect(() => {
=======
  useEffect(() => {
>>>>>>> Stashed changes
    fetchTamanList();
    fetchMasterDaerah();
    fetchFilterPresets(); // VIS-03
  }, [currentUser?.username]); // data kelengkapan bergantung pada pengguna

  useEffect(() => {
    const onExpired = () => {
      setToken(null);
      sessionStorage.removeItem('etaman_user');
      setSessionNotice('Sesi anda telah tamat. Sila log masuk semula.');
      setCurrentUser(null);
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const fetchMasterDaerah = async () => {
    try {
      const res = await fetch(apiUrl('/api/master/daerah/'));
      const result = await res.json();
      if (result.success) setMasterDaerahList(result.data.map(d => d.nama));
    } catch (e) {
      console.error('Error fetching master daerah:', e);
    }
  };

  const fetchTamanList = async () => {
    try {
      const response = await apiFetch('/api/taman/');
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
    // VIS-03 — saved filter presets
=======
  // VIS-03 — saved filter presets
>>>>>>> Stashed changes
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

  // --- FUNGSI CRUD (MODUL 1) ---
  const handleFormSaved = async (message) => {
    await fetchTamanList();
    showToast(message);
    setActiveTab('senarai');
    setEditingId(null);
  };

  const handleDeleteTaman = (id) => {
    setTamanToDelete(id);
  };

  const handleBulkDelete = async () => {
    const results = await Promise.allSettled(selectedIds.map(id => apiJson(`/api/taman/${id}/delete/`, { method: 'DELETE' })));
    const deleted = selectedIds.filter((_, i) => results[i].status === 'fulfilled');
    const failed = results.find(r => r.status === 'rejected');
    setTamanList(list => list.filter(t => !deleted.includes(t.id)));
    setSelectedIds([]);
    setShowBulkDeleteModal(false);
    if (deleted.length) showToast(`${deleted.length} rekod taman telah berjaya dipadam`);
    if (failed) alert(`${results.length - deleted.length} rekod gagal dipadam: ${failed.reason.message}`);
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
      await apiJson(`/api/taman/${tamanToDelete}/delete/`, { method: 'DELETE' });
      setTamanList(list => list.filter(t => t.id !== tamanToDelete));
      showToast('Rekod taman telah berjaya dipadam');
    } catch (error) {
      console.error('Error deleting taman:', error);
      alert(`Ralat semasa memadam data taman: ${error.message}`);
    }
    setTamanToDelete(null);
  };

  const handleEditTaman = (taman, section = null) => {
    setEditingId(taman.id);
    setFormSection(section);
    setActiveTab('borang');
  };

  const handleViewProfil = (taman, from = 'senarai') => {
    setViewingTaman(taman);
    setProfileReturnTab(from);
    setActiveTab('profil');
  };

  const handleViewFromMap = async (id) => {
    try {
      const result = await apiJson(`/api/taman/${id}/`);
      handleViewProfil(result.data, 'peta');
    } catch (error) {
      alert(`Gagal membuka profil taman: ${error.message}`);
    }
  };

<<<<<<< Updated upstream
=======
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

  // --- FUNGSI IMPORT (AD2: structured workbook + full park profile) ---
  const handleImportFile = (e) => {
    const file = e?.target?.files?.[0] || e;
    if (!file) return;
    setImportDialogOpen(false);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        let parkRows = [];
        let facilityRows = [];
        let sheetNames = [];
        let sourceColumns = [];
        if (/\.csv$/i.test(file.name)) {
          const parsed = Papa.parse(event.target.result, { header: true, skipEmptyLines: true });
          parkRows = parsed.data;
          sheetNames = ['CSV'];
          sourceColumns = parsed.meta?.fields || Object.keys(parkRows[0] || {});
        } else if (/\.(xlsx|xls)$/i.test(file.name)) {
          const workbook = XLSX.read(event.target.result, { type: 'array', cellDates: true });
          sheetNames = workbook.SheetNames;
          const parkSheetName = workbook.SheetNames.find(n => ['Taman', 'Park', 'Maklumat Taman'].includes(n.trim())) || workbook.SheetNames[0];
          parkRows = XLSX.utils.sheet_to_json(workbook.Sheets[parkSheetName], { defval: '' });
          sourceColumns = Object.keys(parkRows[0] || {});
          const facilitySheetName = workbook.SheetNames.find(n => ['Kemudahan', 'Facilities', 'Rekod Kemudahan'].includes(n.trim()));
          if (facilitySheetName) facilityRows = XLSX.utils.sheet_to_json(workbook.Sheets[facilitySheetName], { defval: '' });
        } else {
          alert('Sila muat naik fail CSV atau Excel (.xlsx/.xls).'); return;
        }
        const normaliseHeader = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const pick = (row, keys, fallback = '') => {
          for (const key of keys) if (row[key] !== undefined && row[key] !== null && String(row[key]).trim() !== '') return row[key];
          const wanted = new Set(keys.map(normaliseHeader));
          const actual = Object.keys(row).find(key => wanted.has(normaliseHeader(key)));
          return actual && String(row[actual]).trim() !== '' ? row[actual] : fallback;
        };
        const yes = value => ['ya','yes','true','1','available'].includes(String(value).trim().toLowerCase());
        const converted = parkRows.filter(r => pick(r, ['Nama Taman','nama','Park Name','Nama Park','Taman Name'])).map((row, idx) => {
          const nama = String(pick(row, ['Nama Taman','nama','Park Name','Nama Park','Taman Name'])).trim();
          const records = facilityRows.filter(f => String(pick(f, ['Nama Taman','Park Name','nama','Nama Park','Taman Name'])).trim().toLowerCase() === nama.toLowerCase()).map(f => ({
            facility_type_id: Number(pick(f, ['ID Kemudahan','Facility ID','facility_type_id','ID Facility'], 0)) || null,
            facility_type: String(pick(f, ['Jenis Kemudahan','Facility Type','Kemudahan','Nama Kemudahan'])).trim(),
            quantity: Number(pick(f, ['Kuantiti','Quantity','Bilangan'], 1)) || 1,
            condition: String(pick(f, ['Keadaan','Condition','Status Keadaan'], 'Baik')).trim(),
            last_inspected: pick(f, ['Tarikh Pemeriksaan Terakhir','Last Inspected','last_inspected','Tarikh Pemeriksaan']),
            remarks: String(pick(f, ['Catatan','Remarks','remarks','Nota'])).trim()
          }));
          let boundary = pick(row, ['Sempadan GeoJSON','Boundary GeoJSON','boundary_geojson']);
          if (typeof boundary === 'string' && boundary.trim()) { try { boundary = JSON.parse(boundary); } catch { /* surfaced by validation */ } }
          return {
            tempId: `temp_${idx}_${Date.now()}`,
            nama,
            lokasi: String(pick(row, ['Lokasi / Alamat Lengkap','Lokasi','lokasi','Full Address','Address','Alamat'])).trim(),
            daerah: String(pick(row, ['Daerah','daerah','District'])).trim(),
            keluasan: pick(row, ['Keluasan (Ekar)','Keluasan','keluasan','Land Area (Acre)','Area (Acre)','Acres']),
            jenis: String(pick(row, ['Jenis Taman','Jenis','jenis','Park Type','Type of Park'], 'Taman Awam')).trim(),
            PBT: String(pick(row, ['PBT','PBT Code'])).trim(),
            latitude: pick(row, ['Latitud','Latitude','latitude','Lat']),
            longitude: pick(row, ['Longitud','Longitude','longitude','Long','Lng']),
            boundary_geojson: boundary || null,
            facility_records: records,
            kemudahan: {
              tandas: yes(pick(row, ['Tandas','Tandas Awam','tandas'])),
              playground: yes(pick(row, ['Taman Permainan','Playground','playground'])),
              parking: yes(pick(row, ['Tempat Letak Kereta','Parking','parking'])),
              surau: yes(pick(row, ['Surau / Tempat Ibadat','Surau','surau']))
            },
            deskripsi: String(pick(row, ['Deskripsi Profil Taman','Deskripsi','deskripsi','Park Description','Description'])).trim(),
            images: [], importMainCoverIndex: null
          };
        });
        if (!converted.length) { alert('Tiada rekod taman dijumpai. Pastikan lajur "Nama Taman" wujud.'); return; }
        const parserIssues = [];
        converted.forEach((park, index) => {
          if (!park.lokasi) parserIssues.push({ row: index + 2, field: 'Lokasi / Alamat', issue: 'Alamat belum diisi' });
          if (!park.daerah) parserIssues.push({ row: index + 2, field: 'Daerah', issue: 'Daerah belum diisi' });
          if (!park.PBT) parserIssues.push({ row: index + 2, field: 'PBT', issue: 'PBT belum diisi' });
          if (park.keluasan !== '' && !Number.isFinite(Number(park.keluasan))) parserIssues.push({ row: index + 2, field: 'Keluasan', issue: 'Nilai keluasan bukan nombor' });
          if (park.latitude !== '' && (Number(park.latitude) < -90 || Number(park.latitude) > 90)) parserIssues.push({ row: index + 2, field: 'Latitude', issue: 'Latitude di luar julat -90 hingga 90' });
          if (park.longitude !== '' && (Number(park.longitude) < -180 || Number(park.longitude) > 180)) parserIssues.push({ row: index + 2, field: 'Longitude', issue: 'Longitude di luar julat -180 hingga 180' });
          if (park.boundary_geojson && typeof park.boundary_geojson !== 'object') parserIssues.push({ row: index + 2, field: 'Boundary GeoJSON', issue: 'Format GeoJSON tidak sah' });
        });
        const recognised = new Set(['namataman','nama','parkname','namapark','tamanname','lokasialamatlengkap','lokasi','fullladdress','fulladdress','address','alamat','daerah','district','keluasanekar','keluasan','landareaacre','areaacre','acres','jenistaman','jenis','parktype','typeofpark','pbt','pbtcode','latitud','latitude','lat','longitud','longitude','long','lng','tandas','tandasma','tamanpermainan','playground','tempatletakkereta','parking','surautempatibadat','surau','deskripsiprofiltaman','deskripsi','parkdescription','description','sempadangeojson','boundarygeojson']);
        const unmappedColumns = sourceColumns.filter(column => !recognised.has(normaliseHeader(column)));
        setImportContext({ file_name: file.name, total_rows: parkRows.length, parsed_rows: converted.length, issues: parserIssues.slice(0, 80), unmapped_columns: unmappedColumns, sheet_names: sheetNames });
        setImportingTaman(converted);
        setIsImporting(true);
      } catch (error) {
        console.error('Error parsing file:', error);
        alert('Ralat memproses fail: ' + error.message);
      }
    };
    if (/\.(xlsx|xls)$/i.test(file.name)) reader.readAsArrayBuffer(file); else reader.readAsText(file);
    if (e?.target) e.target.value = '';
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
          const response = await apiFetch('/api/taman/create/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nama: taman.nama,
              lokasi: taman.lokasi,
              daerah: taman.daerah,
              keluasan: taman.keluasan,
              jenis: taman.jenis,
              PBT: taman.PBT,
              latitude: taman.latitude || null,
              longitude: taman.longitude || null,
              boundary_geojson: taman.boundary_geojson || null,
              facility_records: (taman.facility_records || []).filter(f => f.facility_type_id).map(f => ({ facility_type_id: Number(f.facility_type_id), quantity: Number(f.quantity), condition: f.condition, last_inspected: f.last_inspected || null, remarks: f.remarks || '' })),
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
                const uploadResponse = await apiFetch(`/api/taman/${result.id}/upload-image/`, {
                  method: 'POST',
                  body: formDataImage
                });
                const uploadResult = await uploadResponse.json();

                if (uploadResult.success && Array.isArray(uploadResult.images) && uploadResult.images.length > 0) {
                  let mainCoverIndex = taman.images.length === 1 ? 0 : taman.importMainCoverIndex;

                  if (mainCoverIndex !== null && mainCoverIndex !== undefined && uploadResult.images[mainCoverIndex]) {
                    const selectedImage = uploadResult.images[mainCoverIndex];
                    await apiFetch(`/api/taman/${result.id}/image/${selectedImage.id}/set-main-cover/`, {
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
        setToast({ show: true, message: `${successCount} taman berjaya diimport`, type: 'success' });
        setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000);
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

>>>>>>> Stashed changes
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

  const filteredTaman = useMemo(() => {
    if (areaRangeInvalid || updatedRangeInvalid) return [];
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

      // VIS-03: keluasan (ekar) dalam julat min–max
      const matchArea = (() => {
        const area = parseFloat(t.keluasan) || 0;
        const min = filterMinArea ? parseFloat(filterMinArea) : -Infinity;
        const max = filterMaxArea ? parseFloat(filterMaxArea) : Infinity;
        return area >= min && area <= max;
      })();

      // VIS-03: tarikh kemas kini rekod dalam julat from–to
      const matchUpdated = (() => {
        const d = (t.updated_at || '').slice(0, 10);
        const min = filterUpdatedFrom || '';
        const max = filterUpdatedTo || '';
        if (!d) return !min && !max;
        return (!min || d >= min) && (!max || d <= max);
      })();

      const scoreRule = SCORE_FILTERS.find(f => f.value === scoreFilter);
      const matchScore = !scoreFilter || (t.quality ? scoreRule.test(t.quality.score) : false);

      return matchSearch && matchDaerah && matchJenis && matchPBT && matchTandas &&
             matchPlayground && matchParking && matchSurau && matchScore &&
             matchArea && matchUpdated;
    }).sort((a, b) => {
      if (!scoreSort) return 0;
      // Rekod tanpa skor (di luar bidang kuasa) sentiasa di bawah.
      if (!a.quality || !b.quality) return (a.quality ? 0 : 1) - (b.quality ? 0 : 1);
      return scoreSort === 'asc' ? a.quality.score - b.quality.score : b.quality.score - a.quality.score;
    });
  }, [tamanList, searchQuery, filterDaerah, filterJenis, filterPBT, filterKemudahan,
      scoreFilter, scoreSort, filterMinArea, filterMaxArea, filterUpdatedFrom, filterUpdatedTo,
      areaRangeInvalid, updatedRangeInvalid]);

  if (!currentUser) {
    if (authMode === 'register') {
      return <RegisterPage onBack={() => setAuthMode('login')} />;
    }
    if (authMode === 'forgot') {
      return <ForgotPasswordPage onBack={() => setAuthMode('login')} />;
    }
    if (authMode === 'verify') {
      return <VerifyEmailPage onBack={() => setAuthMode('login')} />;
    }
    if (authMode === 'resend') {
      return <ResendVerificationPage onBack={() => setAuthMode('login')} />;
    }

    const handleLogin = (user) => {
      setSessionNotice('');
      setLoading(true);
      setActiveTab('senarai');
      setCurrentUser(user);
    };

    return (
      <LoginPage
        notice={sessionNotice}
        onLogin={handleLogin}
        onGuest={() => {
          const guest = { username: 'pelawat', role: 'GUEST', displayName: 'Pelawat' };
          sessionStorage.setItem('etaman_user', JSON.stringify(guest));
          handleLogin(guest);
        }}
        onSwitchToRegister={() => setAuthMode('register')}
        onSwitchToForgot={() => setAuthMode('forgot')}
        onSwitchToVerify={() => setAuthMode('verify')}
        onSwitchToResend={() => setAuthMode('resend')}
      />
    );
  }

  const isAdmin = currentUser.role === 'JLNJ_ADMIN';
  const isGuest = currentUser.role === 'GUEST';
  const canEdit = !isGuest && Boolean(getToken());
  const manageable = filteredTaman.filter(t => t.can_manage);
  const incompleteCount = tamanList.filter(t => t.quality && !t.quality.is_complete).length;

  const handleLogout = () => {
    setToken(null);
    sessionStorage.removeItem('etaman_user');
    setSelectedIds([]);
    setScoreFilter('');
    setScoreSort('');
    setTamanList([]);
    setCurrentUser(null);
  };

  const handleOpenProfileModal = () => {
    setProfileFormData({
      displayName: currentUser.displayName || '',
      email: currentUser.email || '',
      password: '',
      employeeNumber: currentUser.employeeNumber || '',
      office: currentUser.office || ''
    });
    setShowProfileModal(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      if (!profileFormData.displayName.trim()) {
        alert('Sila masukkan nama paparan.');
        return;
      }

      if (currentUser.role === 'JLNJ_ADMIN' && !profileFormData.employeeNumber.trim()) {
        alert('Sila masukkan nombor pekerja.');
        return;
      }

      if (currentUser.role === 'PBT' && !profileFormData.office.trim()) {
        alert('Sila masukkan pejabat.');
        return;
      }
      
      const updatedUser = {
        ...currentUser,
        displayName: profileFormData.displayName,
        email: profileFormData.email || currentUser.email,
        employeeNumber: profileFormData.employeeNumber || currentUser.employeeNumber,
        office: profileFormData.office || currentUser.office
      };
      
      if (profileFormData.password && profileFormData.password.length >= 6 && getToken()) {
        const result = await apiJson('/api/auth/change-password/', { method: 'POST', json: { password: profileFormData.password } });
        setToken(result.token);
      }
      
      sessionStorage.setItem('etaman_user', JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);
      setToast({ show: true, message: 'Profil berjaya dikemaskini', type: 'success' });
      setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000);
      setShowProfileModal(false);
    } catch (error) {
      console.error('Error saving profile:', error);
      alert(`Ralat semasa mengemaskini profil: ${error.message}`);
    }
  };

  // Helper function to show toast from child components
  const showToast = (message) => {
    setToast({ show: true, message, type: 'success' });
    setTimeout(() => setToast(prev => ({ ...prev, show: false })), 3000);
  };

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
            onClick={() => setActiveTab('peta')}
            className={`w-full flex items-center space-x-3 px-4 py-3 text-sm transition-colors ${activeTab === 'peta' ? 'bg-blue-900/30 text-blue-100 border-l-2 border-blue-500' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}
          >
            <MapPinned className="w-4 h-4" /> <span>Peta Taman</span>
          </button>
          {!isGuest && (
          <button
            onClick={() => setActiveTab('laporan')}
            className={`w-full flex items-center space-x-3 px-4 py-3 text-sm transition-colors ${activeTab === 'laporan' ? 'bg-blue-900/30 text-blue-100 border-l-2 border-blue-500' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}
          >
            <BarChart3 className="w-4 h-4" /> <span>Laporan & Analitik</span>
          </button>
          )}
          {isAdmin && (
            <button
              onClick={() => setActiveTab('admin')}
              className={`w-full flex items-center space-x-3 px-4 py-3 text-sm transition-colors ${activeTab === 'admin' ? 'bg-purple-900/30 text-purple-100 border-l-2 border-purple-500' : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'}`}
            >
              <Settings className="w-4 h-4" /> <span>Pentadbiran Sistem</span>
            </button>
          )}
        </nav>
        {/* User Info & Logout */}
        <div className="p-4 border-t border-slate-800 space-y-3">
          <button
            onClick={handleOpenProfileModal}
            disabled={isGuest}
            className="w-full flex items-center gap-3 p-2 hover:bg-slate-800/50 transition-colors rounded group"
          >
            <div className={`w-8 h-8 flex items-center justify-center flex-shrink-0 ${isAdmin ? 'bg-blue-600' : 'bg-slate-600'}`}>
              {isAdmin ? <Shield className="w-4 h-4 text-white" /> : <User className="w-4 h-4 text-white" />}
            </div>
            <div className="min-w-0 text-left">
              <p className="text-xs font-semibold text-slate-200 truncate group-hover:text-blue-100">{currentUser.displayName}</p>
              <p className="text-[10px] text-slate-500 group-hover:text-slate-400">{isAdmin ? 'Admin JLNJ' : isGuest ? 'Akses Awam' : 'Pegawai PBT'}</p>
            </div>
          </button>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs text-slate-400 hover:text-red-400 hover:bg-red-900/20 border border-slate-700 hover:border-red-800 transition-colors"
          >
            {isGuest ? <><LogIn className="w-3.5 h-3.5" /> Log Masuk</> : <><LogOut className="w-3.5 h-3.5" /> Log Keluar</>}
          </button>
          <p className="text-[10px] text-slate-600 text-center">HAK CIPTA © 2026<br/>JABATAN PERANCANGAN BANDAR</p>
        </div>
      </aside>

      {/* KANDUNGAN UTAMA */}
      <main className="flex-1 md:ml-64 h-screen md:h-screen p-6 md:p-10 overflow-y-auto">
        
        {/* Loading State */}
        {loading && activeTab !== 'peta' && (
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
                <p className="text-sm text-slate-500 mt-1">{isGuest ? 'Carian rekod taman rekreasi dan awam' : 'Pengurusan rekod taman rekreasi dan awam'}</p>
              </div>
              {canEdit && (
              <div className="flex flex-wrap gap-3">
                <button onClick={() => { setEditingId(null); setFormSection(null); setActiveTab('borang'); }} className="flex items-center space-x-2 bg-blue-700 text-white px-4 py-2 text-sm font-medium hover:bg-blue-800 transition-colors">
                  <Plus className="w-4 h-4" /> <span>Tambah Rekod</span>
                </button>
                <button onClick={() => setImportDialogOpen(true)} className="flex items-center space-x-2 bg-slate-700 text-white px-4 py-2 text-sm font-medium hover:bg-slate-800 transition-colors">
                  <Upload className="w-4 h-4" /> <span>Import</span>
                </button>
                <button onClick={() => setShowTemplateManagement(true)} className="flex items-center space-x-2 bg-white text-slate-700 border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 transition-colors">
                  <Download className="w-4 h-4" /> <span>Template Import</span>
                </button>
                <button onClick={handleExportCSV} className="flex items-center space-x-2 bg-white text-slate-700 border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 transition-colors">
                  <Download className="w-4 h-4" /> <span>Eksport</span>
                </button>
              </div>
              )}
            </div>

            {!isGuest && !canEdit && (
              <p role="status" className="border border-orange-300 bg-orange-50 text-orange-900 px-4 py-3 text-sm">
                Akaun ini belum diberi kuasa pengurusan. Paparan sahaja. Sila hubungi Pentadbir JLNJ.
              </p>
            )}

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
                  {(masterDaerahList.length ? masterDaerahList : SENARAI_DAERAH).map(d => <option key={d} value={d}>{d}</option>)}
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

              {canEdit && (
                <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Kelengkapan:
                    <select value={scoreFilter} onChange={(e) => setScoreFilter(e.target.value)} className="px-3 py-1.5 border border-slate-300 text-sm normal-case bg-white text-slate-700">
                      {SCORE_FILTERS.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-500 uppercase tracking-wider">
                    Susun:
                    <select value={scoreSort} onChange={(e) => setScoreSort(e.target.value)} className="px-3 py-1.5 border border-slate-300 text-sm normal-case bg-white text-slate-700">
                      <option value="">Nama (A–Z)</option>
                      <option value="asc">Skor: rendah ke tinggi</option>
                      <option value="desc">Skor: tinggi ke rendah</option>
                    </select>
                  </label>
                  {incompleteCount > 0 && (
                    <button type="button" onClick={() => setScoreFilter('incomplete')} className="text-xs font-medium text-orange-800 border border-orange-300 bg-orange-50 px-3 py-1.5 hover:bg-orange-100">
                      {incompleteCount} profil tidak lengkap
                    </button>
                  )}
                </div>
              )}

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
                    <span className="text-slate-600">{KEMUDAHAN_LABELS[key]}</span>
                  </label>
                ))}
<<<<<<< Updated upstream
                  {(searchQuery || filterDaerah || filterJenis || filterPBT || scoreFilter || scoreSort ||
=======
                {(searchQuery || filterDaerah || filterJenis || filterPBT || scoreFilter || scoreSort ||
>>>>>>> Stashed changes
                  filterMinArea || filterMaxArea || filterUpdatedFrom || filterUpdatedTo ||
                  Object.values(filterKemudahan).some(Boolean)) && (
                  <button 
                    onClick={() => {
                      setSearchQuery(''); setFilterDaerah(''); setFilterJenis(''); setFilterPBT('');
                      setFilterKemudahan({tandas: false, playground: false, parking: false, surau: false});
                      setScoreFilter(''); setScoreSort('');
                      setFilterMinArea(''); setFilterMaxArea('');
                      setFilterUpdatedFrom(''); setFilterUpdatedTo('');
                      setActivePreset('');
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
>>>>>>> Stashed changes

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

<<<<<<< Updated upstream
              {/* VIS-03: kiraan padanan masa nyata */}
              <div className="pt-3 border-t border-slate-100 text-sm text-slate-600">
                <span className="font-semibold text-blue-700">{filteredTaman.length}</span> taman dipadankan
              </div>

=======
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
                      {canEdit && (
                      <th className="p-4 w-10">
                        <input
                          type="checkbox"
                          checked={manageable.length > 0 && manageable.every(t => selectedIds.includes(t.id))}
                          onChange={() => toggleSelectAll(manageable)}
                          className="w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500"
                          title="Pilih Semua"
                          aria-label="Pilih semua rekod yang boleh diurus"
                        />
                      </th>
                      )}
                      <th className="p-4 font-semibold">Nama Taman</th>
                      <th className="p-4 font-semibold">PBT</th>
                      <th className="p-4 font-semibold">Daerah</th>
                      <th className="p-4 font-semibold">Jenis</th>
                      <th className="p-4 font-semibold text-center">Kemudahan</th>
                      {canEdit && (
                        <th className="p-4 font-semibold" aria-sort={scoreSort === 'asc' ? 'ascending' : scoreSort === 'desc' ? 'descending' : 'none'}>
                          <button type="button" onClick={() => setScoreSort(scoreSort === 'asc' ? 'desc' : 'asc')} className="flex items-center gap-1 uppercase tracking-wider font-semibold">
                            Kelengkapan <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                      )}
                      <th className="p-4 font-semibold text-right">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTaman.length > 0 ? filteredTaman.map((taman) => (
                      <tr key={taman.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.includes(taman.id) ? 'bg-blue-50' : ''}`}>
                        {canEdit && (
                        <td className="p-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(taman.id)}
                            onChange={() => toggleSelectOne(taman.id)}
                            disabled={!taman.can_manage}
                            aria-label={`Pilih ${taman.nama}`}
                            className="w-4 h-4 text-blue-600 border-slate-300 focus:ring-blue-500 disabled:opacity-30"
                          />
                        </td>
                        )}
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
                            {taman.kemudahan.tandas && <Toilet className="w-4 h-4 text-blue-600" title={KEMUDAHAN_LABELS.tandas} />}
                            {taman.kemudahan.playground && <PlayCircle className="w-4 h-4 text-blue-600" title={KEMUDAHAN_LABELS.playground} />}
                            {taman.kemudahan.parking && <ParkingSquare className="w-4 h-4 text-blue-600" title={KEMUDAHAN_LABELS.parking} />}
                            {taman.kemudahan.surau && <Building2 className="w-4 h-4 text-blue-600" title={KEMUDAHAN_LABELS.surau} />}
                          </div>
                        </td>
                        {canEdit && (
                          <td className="p-4">
                            {taman.quality ? (
                              <div className="space-y-1">
                                <span className={`inline-block border px-2 py-0.5 text-xs font-semibold ${scoreTone(taman.quality.score).badge}`}>{taman.quality.score}%</span>
                                {!taman.quality.is_complete && <span className="block text-[11px] text-slate-600">Tidak lengkap</span>}
                                {taman.quality.flags.some(f => f.code === 'area_mismatch') && <span className="block text-[11px] text-orange-800">Keluasan tidak sepadan</span>}
                              </div>
                            ) : <span className="text-slate-400 text-xs" title="Di luar bidang kuasa">-</span>}
                          </td>
                        )}
                        <td className="p-4 text-right">
                          <div className="flex justify-end gap-1">
                            <button onClick={() => handleViewProfil(taman)} className="p-2 text-blue-700 hover:bg-blue-50 transition" title="Lihat Profil">
                              <Eye className="w-4 h-4" />
                            </button>
                            {taman.can_manage && (
                              <button onClick={() => handleEditTaman(taman)} className="p-2 text-slate-600 hover:bg-slate-100 transition" title="Kemaskini">
                                <Edit className="w-4 h-4" />
                              </button>
                            )}
                            {taman.can_manage && (
                              <button onClick={() => handleDeleteTaman(taman.id)} className="p-2 text-red-600 hover:bg-red-50 transition" title="Padam">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <tr>
                        <td colSpan={canEdit ? 8 : 6} className="p-8 text-center text-slate-500 text-sm">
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
        {!loading && activeTab === 'borang' && canEdit && (
          <BorangTamanLoader
            key={editingId || 'baru'}
            tamanId={editingId}
            section={formSection}
            user={currentUser}
            daerahList={masterDaerahList}
            onSaved={handleFormSaved}
            onRefresh={fetchTamanList}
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
          <ProfilTaman
            key={viewingTaman.id}
            taman={viewingTaman}
            onBack={() => setActiveTab(profileReturnTab)}
            onEdit={handleEditTaman}
            onChanged={fetchTamanList}
          />
        )}

        {/* PARK-03: PETA TAMAN */}
        {activeTab === 'peta' && (
          <ParkMapExplorer filters={mapFilters} onFiltersChange={setMapFilters} onViewProfile={handleViewFromMap} />
        )}

        {/* MODUL 3: LAPORAN & STATISTIK */}
        {!loading && activeTab === 'laporan' && !isGuest && (
          <LaporanStatistik tamanList={tamanList} />
        )}
        {!loading && activeTab === 'admin' && isAdmin && (
          <SystemAdmin onMasterDataChange={fetchMasterDaerah} staticUsers={USERS} showToast={showToast} />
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
      {importDialogOpen && <ImportDropzone onClose={() => setImportDialogOpen(false)} onFile={handleImportFile} />}
      {showTemplateManagement && <TemplateManagement onClose={() => setShowTemplateManagement(false)} />}
      <AIChatbot userRole={currentUser.role} importContext={importContext} />
    </div>
  );
}

function ImportDropzone({ onClose, onFile }) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef(null);
  const acceptFile = file => { if (file) onFile(file); };
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/50 p-4" onClick={onClose}>
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl" onClick={event => event.stopPropagation()}>
        <div className="mb-5 flex items-start justify-between"><div><h2 className="text-lg font-semibold text-slate-900">Import Data Taman</h2><p className="mt-1 text-sm text-slate-500">Muat naik fail Excel atau CSV untuk diproses.</p></div><button onClick={onClose} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100" aria-label="Tutup">✕</button></div>
        <div onDragOver={event => { event.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={event => { event.preventDefault(); setDragging(false); acceptFile(event.dataTransfer.files?.[0]); }} className={`flex min-h-56 flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${dragging ? 'border-blue-600 bg-blue-50' : 'border-slate-300 bg-slate-50'}`}>
          <Upload className="mb-3 h-10 w-10 text-blue-600"/><h3 className="font-semibold text-slate-800">Seret dan lepaskan fail di sini</h3><p className="mt-1 text-sm text-slate-500">atau pilih fail daripada komputer anda</p>
          <button type="button" onClick={() => inputRef.current?.click()} className="mt-4 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">Pilih Fail</button>
          <input ref={inputRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={event => { acceptFile(event.target.files?.[0]); event.target.value = ''; }}/>
          <p className="mt-4 text-xs text-slate-400">Format disokong: .xlsx, .xls dan .csv</p>
        </div>
        <div className="mt-4 flex justify-end"><button type="button" onClick={onClose} className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700">Batal</button></div>
      </div>
    </div>
  );
}

// ==========================================
// KOMPONEN: BORANG TAMAN (MODUL 1 & 2 & AI)
// ==========================================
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
  const ownPBT = isOfficer && user.pbtCode ? SENARAI_PBT.find(p => p.code === user.pbtCode)?.fullName || user.pbtCode : null;
  const ownDistrict = isOfficer && !user.pbtCode ? user.district : null;

  const [formData, setFormData] = useState(() => {
    const source = tamanSediaAda || {};
    return {
      nama: source.nama || '', lokasi: source.lokasi || '', daerah: source.daerah || ownDistrict || '',
      keluasan: source.keluasan || '', jenis: source.jenis || '', PBT: tamanSediaAda ? source.PBT || '' : ownPBT || '',
      latitude: source.latitude || '', longitude: source.longitude || '',
      kemudahan: source.kemudahan || { tandas: false, playground: false, parking: false, surau: false },
      deskripsi: source.deskripsi || ''
    };
  });
  const [facilityRows, setFacilityRows] = useState(() => rowsFromRecords(tamanSediaAda?.facility_records));
  const savedBoundary = tamanSediaAda?.boundary_geojson || null;
  const [boundary, setBoundary] = useState({ value: savedBoundary, zoom: tamanSediaAda?.zoom_level || null, changed: false });
  const [errors, setErrors] = useState([]);
  const [saving, setSaving] = useState(false);
  const [drawingBoundary, setDrawingBoundary] = useState(false);
  const [newTamanId, setNewTamanId] = useState(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [uploadedImages, setUploadedImages] = useState(tamanSediaAda?.images || []);
  const [selectedMainCover, setSelectedMainCover] = useState(null);
  const [showMainCoverSelection, setShowMainCoverSelection] = useState(false);
  const errorRef = useRef(null);
<<<<<<< Updated upstream
=======

  // Pautan "betulkan" daripada panel kelengkapan.
  useEffect(() => {
    if (!section) return undefined;
    const id = section === 'record' ? 'form-basic' : `form-${section}`;
    const timer = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    return () => clearTimeout(timer);
  }, [section]);

  useEffect(() => {
    if (errors.length) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [errors]);
>>>>>>> Stashed changes

  // Pautan "betulkan" daripada panel kelengkapan.
  useEffect(() => {
    if (!section) return undefined;
    const id = section === 'record' ? 'form-basic' : `form-${section}`;
    const timer = setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
    return () => clearTimeout(timer);
  }, [section]);

  useEffect(() => {
    if (errors.length) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [errors]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

<<<<<<< Updated upstream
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
  };

>>>>>>> Stashed changes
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
    try {
      await apiJson(`/api/taman/${tamanSediaAda.id}/image/${imageId}/delete/`, { method: 'DELETE' });
      setUploadedImages(images => images.filter(img => img.id !== imageId));
      onRefresh();
    } catch (error) {
      console.error('Error deleting image:', error);
      alert(`Ralat semasa memadam gambar: ${error.message}`);
    }
  };

  const setExistingCover = async (imageId) => {
    try {
      const result = await apiJson(`/api/taman/${tamanSediaAda.id}/image/${imageId}/set-main-cover/`, { method: 'POST' });
      setUploadedImages(result.data.images);
      onRefresh();
    } catch (error) {
      alert(`Ralat semasa menetapkan gambar utama: ${error.message}`);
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

  const successMessage = tamanSediaAda ? 'Rekod taman telah berjaya dikemaskini' : 'Rekod taman baharu telah berjaya ditambah';

  const uploadImages = async (tamanId, mainCoverIndex) => {
    try {
      const body = new FormData();
      selectedFiles.forEach(file => body.append('images', file));
      const result = await apiJson(`/api/taman/${tamanId}/upload-image/`, { method: 'POST', body });
      const mainImage = mainCoverIndex === null ? null : result.images[mainCoverIndex];
      if (mainImage) await apiJson(`/api/taman/${tamanId}/image/${mainImage.id}/set-main-cover/`, { method: 'POST' });
    } catch (error) {
      console.error('Error uploading images:', error);
      alert(`Rekod disimpan, tetapi ralat semasa memuat naik gambar: ${error.message}`);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const formErrors = validateFacilityRows(facilityRows);
    // Saving mid-draw would silently remove the existing boundary.
    if (drawingBoundary) formErrors.push('Lukisan sempadan belum selesai. Klik titik pertama untuk menutup poligon, atau tekan "Set Semula" untuk membatalkan.');
    if (formErrors.length) {
      setErrors(formErrors);
      return;
    }
    setErrors([]);
    setSaving(true);
    const payload = {
      ...formData,
      facility_records: rowsToPayload(facilityRows),
      ...(boundary.changed ? { boundary_geojson: boundary.value, zoom_level: boundary.zoom } : {})
    };
    const tamanId = tamanSediaAda?.id;
    try {
      const result = tamanId
        ? await apiJson(`/api/taman/${tamanId}/update/`, { method: 'PUT', json: payload })
        : await apiJson('/api/taman/create/', { method: 'POST', json: payload });
      const savedId = tamanId || result.id;
      if (!tamanId && selectedFiles.length > 1) {
        // Show selection dialog for multiple images
        setNewTamanId(savedId);
        setShowMainCoverSelection(true);
        return;
      }
      // Auto-set first and only image of a new park as main cover
      if (selectedFiles.length) await uploadImages(savedId, tamanId ? null : 0);
      await onSaved(successMessage);
    } catch (error) {
      console.error('Error saving taman:', error);
      setErrors([error.message]);
      setSaving(false);
    }
  };

  const confirmMainCoverSelection = async () => {
    if (selectedMainCover === null) {
      alert('Sila pilih gambar untuk dijadikan utama');
      return;
    }
    setShowMainCoverSelection(false);
    await uploadImages(newTamanId, selectedMainCover);
    await onSaved(successMessage);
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
        {errors.length > 0 && (
          <div ref={errorRef} role="alert" className="flex items-start gap-3 border border-red-300 bg-red-50 p-4 text-sm text-red-800">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <ul className="space-y-1">{errors.map((message) => <li key={message}>{message}</li>)}</ul>
          </div>
        )}

        {/* Seksyen Maklumat Asas */}
        <div id="form-basic" className="scroll-mt-6">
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
              <select required name="daerah" value={formData.daerah} onChange={handleChange} disabled={Boolean(ownDistrict)} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-50">
=======
                            <select required name="daerah" value={formData.daerah || lockedDaerah} onChange={handleDaerahChange} disabled={Boolean(lockedDaerah)} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-50">
>>>>>>> Stashed changes
                <option value="" disabled>Pilih Daerah</option>
                {withCurrent(daerahList.length ? daerahList : SENARAI_DAERAH, formData.daerah).map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Keluasan (Ekar)</label>
              <input type="number" step="0.01" min="0" name="keluasan" value={formData.keluasan} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" placeholder="Cth: 15.5" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Jenis Taman <span className="text-red-500">*</span></label>
              <select required name="jenis" value={formData.jenis} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white">
                <option value="" disabled>Pilih Taman</option>
                {withCurrent(JENIS_TAMAN, formData.jenis).map(j => <option key={j} value={j}>{j}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">PBT</label>
<<<<<<< Updated upstream
              <select name="PBT" value={formData.PBT} onChange={handleChange} disabled={Boolean(ownPBT)} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 bg-white disabled:bg-slate-50">
                <option value="">Pilih PBT</option>
                {formData.PBT && !SENARAI_PBT.some(p => p.fullName === formData.PBT) && <option value={formData.PBT}>{formData.PBT}</option>}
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
            <div id="form-coordinates" className="space-y-1 scroll-mt-6">
              <label className="text-sm font-medium text-slate-700">Latitud</label>
              <input type="number" step="any" name="latitude" value={formData.latitude || ''} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" placeholder="Cth: 1.4927" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium text-slate-700">Longitud</label>
              <input type="number" step="any" name="longitude" value={formData.longitude || ''} onChange={handleChange} className="w-full px-4 py-2 border border-slate-300 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500" placeholder="Cth: 103.7414" />
            </div>
          </div>
        </div>

        {/* PARK-04: Sempadan taman */}
        <BoundaryEditor
          parkId={tamanSediaAda?.id}
          latitude={formData.latitude}
          longitude={formData.longitude}
          daerah={formData.daerah}
          keluasan={formData.keluasan}
          value={boundary.value}
          savedBoundary={savedBoundary}
          zoom={boundary.zoom}
          onChange={(value, zoom) => setBoundary(prev => ({ value, zoom: zoom || prev.zoom, changed: JSON.stringify(value) !== JSON.stringify(savedBoundary) }))}
          onPinMove={(latitude, longitude) => setFormData(prev => ({ ...prev, latitude, longitude }))}
          onDrawingChange={setDrawingBoundary}
        />

        {/* Seksyen Kemudahan (Modul 2) */}
        <FacilityManager
          rows={facilityRows}
          kemudahan={formData.kemudahan}
          onChange={(rows, kemudahan) => { setFacilityRows(rows); setFormData(prev => ({ ...prev, kemudahan })); }}
        />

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
        <div id="form-media" className="pt-6 border-t border-slate-200 scroll-mt-6">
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
                    {!img.is_main_cover && (
                      <button type="button" onClick={() => setExistingCover(img.id)} className="absolute bottom-1 left-1 bg-white/95 border border-slate-300 px-2 py-0.5 text-[11px] text-slate-800 hover:bg-blue-50">
                        Jadikan Utama
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeUploadedImage(img.id)}
                      aria-label="Padam gambar"
                      className="absolute top-1 right-1 bg-red-600 text-white p-1 md:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* UC035: Dokumen rasmi */}
        <div className="pt-6 border-t border-slate-200">
          {tamanSediaAda
            ? <DocumentSection tamanId={tamanSediaAda.id} manage onChanged={onRefresh} />
            : <p id="form-documents" className="text-sm text-slate-500">Dokumen rasmi boleh dimuat naik selepas taman didaftarkan.</p>}
        </div>

        <div className="pt-6 border-t border-slate-200 flex justify-end space-x-3">
          <button type="button" onClick={onCancel} className="px-6 py-2 border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors">
            Batal
          </button>
          <button type="submit" disabled={saving} className="flex items-center gap-2 px-6 py-2 bg-blue-700 text-white hover:bg-blue-800 transition-colors disabled:bg-slate-400">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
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
                  // Rekod sudah disimpan; keluar tanpa memuat naik gambar.
                  setShowMainCoverSelection(false);
                  onSaved('Rekod taman disimpan tanpa gambar');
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
  const [serverValidation, setServerValidation] = useState(null);
  const [validating, setValidating] = useState(false);
  const runServerValidation = async () => {
    setValidating(true);
    try {
      const records = importingTaman.map(({ images, tempId, importMainCoverIndex, ...record }) => record);
      const result = await apiJson('/api/import/validate/', { method: 'POST', json: { records } });
      setServerValidation(result);
    } catch (error) {
      alert(`Ralat pengesahan server: ${error.message}`);
    } finally { setValidating(false); }
  };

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

      <details className="bg-white border border-slate-200 p-4" open>
        <summary className="cursor-pointer font-semibold text-sm text-slate-800">Panduan medan import (DG-01)</summary>
        <div className="flex justify-end mt-2"><button type="button" onClick={() => {
          const wb = XLSX.utils.book_new();
          const parkHeaders = ['Nama Taman','Lokasi / Alamat Lengkap','Daerah','Keluasan (Ekar)','Jenis Taman','PBT','Latitud','Longitud','Tandas','Taman Permainan','Tempat Letak Kereta','Surau / Tempat Ibadat','Deskripsi Profil Taman','Sempadan GeoJSON'];
          const parkExample = ['Taman Merdeka','Jln Datin Halimah, 80200 Johor Bahru','Johor Bahru',22,'Taman Tempatan','MBJB',1.4794717,103.7358966,'Ya','Ya','Ya','Tidak','Taman rekreasi untuk komuniti',''];
          XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([parkHeaders, parkExample]), 'Taman');
          XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Nama Taman','ID Kemudahan','Jenis Kemudahan','Kuantiti','Keadaan','Tarikh Pemeriksaan Terakhir','Catatan'],['Taman Merdeka',1,'Tandas',2,'Baik','2026-12-01','Contoh rekod; gunakan ID daripada Data Induk']]), 'Kemudahan');
          XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Medan','Wajib?','Format / Contoh','Penerangan'],['Nama Taman','Ya','Taman Merdeka','Nama rasmi taman'],['Lokasi / Alamat Lengkap','Disaran','Jalan, poskod, bandar','Alamat penuh taman'],['Daerah','Ya','Johor Bahru','Daerah berdaftar'],['Keluasan (Ekar)','Tidak','22.00','Nombor positif dalam ekar'],['Jenis Taman','Ya','Taman Tempatan','Kategori taman'],['PBT','Ya','MBJB','Kod atau nama PBT'],['Latitud','Tidak','1.4794717','Koordinat latitud -90 hingga 90'],['Longitud','Tidak','103.7358966','Koordinat longitud -180 hingga 180'],['Sempadan GeoJSON','Tidak','GeoJSON Polygon','Sempadan dalam format GeoJSON'],['Kemudahan','Tidak','ID, kuantiti, keadaan','ID mesti wujud dalam Data Induk Kemudahan; keadaan: Baik / Perlu Dibaiki / Rosak'],['Tarikh Pemeriksaan Terakhir','Tidak','YYYY-MM-DD','Tidak boleh tarikh masa hadapan']]), 'Panduan Medan');
          XLSX.writeFile(wb, 'Template_Import_Taman_AD2.xlsx');
        }} className="px-3 py-2 text-xs bg-blue-700 text-white hover:bg-blue-800 rounded">Muat turun template AD2 (.xlsx)</button></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-3 text-xs text-slate-600">
          <p><b>Wajib:</b> Nama Taman, Lokasi, Daerah, Jenis Taman dan PBT. Pastikan ejaan konsisten dengan data rujukan.</p>
          <p><b>Nombor:</b> Keluasan (Ekar) mestilah nombor positif. Latitud -90 hingga 90; Longitud -180 hingga 180.</p>
          <p><b>Opsyen:</b> Sempadan GeoJSON, rekod kuantiti/keadaan kemudahan, deskripsi dan gambar. Tarikh pemeriksaan guna YYYY-MM-DD.</p>
        </div>
      </details>
      <div className="border border-indigo-200 bg-indigo-50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h3 className="text-sm font-semibold text-indigo-950">Pengesahan Server & Pengesanan Duplikasi (AD2)</h3><p className="text-xs text-indigo-800 mt-1">Semak data menggunakan peraturan Django dan bandingkan dengan rekod sedia ada sebelum import.</p></div>
          <button type="button" disabled={validating || importingTaman.length === 0} onClick={runServerValidation} className="px-4 py-2 text-xs font-semibold bg-indigo-700 text-white rounded disabled:opacity-50">{validating ? 'Sedang menyemak…' : 'Jalankan Pengesahan Server'}</button>
        </div>
        {serverValidation && <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <div className="bg-white border p-2"><b className="text-red-700">{serverValidation.summary.errors}</b><div>Ralat</div></div>
            <div className="bg-white border p-2"><b className="text-amber-700">{serverValidation.summary.warnings}</b><div>Amaran</div></div>
            <div className="bg-white border p-2"><b className="text-indigo-700">{serverValidation.summary.duplicates}</b><div>Padanan / duplikasi</div></div>
            <div className="bg-white border p-2"><b>{serverValidation.checked}</b><div>Rekod diperiksa</div></div>
          </div>
          {serverValidation.issues.length > 0 && <div className="bg-white border overflow-x-auto"><table className="w-full text-xs"><thead className="bg-slate-100"><tr><th className="p-2 text-left">Baris</th><th className="p-2 text-left">Medan</th><th className="p-2 text-left">Tahap</th><th className="p-2 text-left">Isu / Cadangan</th></tr></thead><tbody>{serverValidation.issues.map((issue, i) => <tr key={i} className="border-t"><td className="p-2">{issue.row}</td><td className="p-2">{issue.field}</td><td className={`p-2 font-semibold ${issue.severity === 'error' ? 'text-red-700' : 'text-amber-700'}`}>{issue.severity === 'error' ? 'Ralat' : 'Amaran'}</td><td className="p-2">{issue.message}<div className="text-slate-500 mt-1">Cadangan: {issue.suggestion}</div></td></tr>)}</tbody></table></div>}
          {serverValidation.duplicates.length > 0 && (
            <div className="bg-white border p-3">
              <h4 className="font-semibold text-xs mb-2">Rekod yang mungkin bertindih — semak sebelum import</h4>
              {serverValidation.duplicates.map((duplicate, i) => (
                <div key={i} className="text-xs border-t py-2">
                  <b>Baris {duplicate.row}: {duplicate.name || duplicate.existing_name}</b>
                  <div className="text-slate-600">
                    {duplicate.message}
                    {duplicate.park_id
                      ? ` Rekod sedia ada #${duplicate.park_id} (${duplicate.existing_district}).`
                      : ` Padanan dalam fail: baris ${duplicate.matched_row}.`}
                  </div>
                  {duplicate.differences?.length > 0 && (
                    <div className="mt-2 overflow-x-auto">
                      <table className="w-full text-[11px]">
                        <thead>
                          <tr className="text-slate-500">
                            <th className="text-left p-1">Medan</th>
                            <th className="text-left p-1">Nilai sedia ada</th>
                            <th className="text-left p-1">Nilai import</th>
                          </tr>
                        </thead>
                        <tbody>
                          {duplicate.differences.map((diff, j) => (
                            <tr key={j} className="border-t">
                              <td className="p-1">{diff.field}</td>
                              <td className="p-1">{diff.existing}</td>
                              <td className="p-1 font-semibold text-indigo-800">{diff.incoming}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
          {serverValidation.summary.errors > 0 && <p className="text-xs font-medium text-red-800">Import disekat sehingga semua ralat diperbetulkan dan pengesahan dijalankan semula.</p>}
        </>}
      </div>
      {(() => {
        const issues = [];
        importingTaman.forEach((t, i) => {
          const row = i + 2;
          const add = (field, category, description, suggestion) => issues.push({ row, field, category, description, suggestion });
          if (!String(t.nama || '').trim()) add('Nama Taman','Ralat','Nama taman wajib diisi.','Masukkan nama taman.');
          if (!String(t.lokasi || '').trim()) add('Lokasi / Alamat Lengkap','Amaran','Alamat taman belum diisi.','Masukkan alamat penuh jika tersedia.');
          if (!String(t.daerah || '').trim()) add('Daerah','Ralat','Daerah wajib diisi.','Pilih daerah yang sah.');
          if (!String(t.jenis || '').trim()) add('Jenis Taman','Ralat','Jenis taman wajib diisi.','Masukkan kategori taman.');
          if (!String(t.PBT || '').trim()) add('PBT','Ralat','PBT wajib diisi.','Masukkan kod atau nama PBT yang sah.');
          if (t.keluasan !== '' && t.keluasan !== null && (!Number.isFinite(Number(t.keluasan)) || Number(t.keluasan) <= 0)) add('Keluasan (Ekar)','Ralat','Keluasan mestilah nombor positif.','Contoh: 22.00');
          if (t.latitude !== '' && t.latitude !== null && (!Number.isFinite(Number(t.latitude)) || Number(t.latitude) < -90 || Number(t.latitude) > 90)) add('Latitud','Ralat','Latitud di luar julat -90 hingga 90.','Semak koordinat latitud.');
          if (t.longitude !== '' && t.longitude !== null && (!Number.isFinite(Number(t.longitude)) || Number(t.longitude) < -180 || Number(t.longitude) > 180)) add('Longitud','Ralat','Longitud di luar julat -180 hingga 180.','Semak koordinat longitud.');
          if ((t.latitude && !t.longitude) || (!t.latitude && t.longitude)) add('Koordinat','Amaran','Latitud dan longitud perlu dibekalkan bersama.','Lengkapkan kedua-dua koordinat.');
          if (t.boundary_geojson && (typeof t.boundary_geojson !== 'object' || !['Polygon','MultiPolygon'].includes(t.boundary_geojson.type))) add('Sempadan GeoJSON','Ralat','GeoJSON sempadan tidak sah atau bukan Polygon/MultiPolygon.','Betulkan struktur GeoJSON.');
          (t.facility_records || []).forEach((f, fi) => { if (!f.facility_type_id) add(`Kemudahan #${fi+1} – ID Jenis`,'Amaran','ID jenis kemudahan belum dipadankan dengan Data Induk.','Isi ID jenis kemudahan yang sah.'); if (!Number.isInteger(Number(f.quantity)) || Number(f.quantity)<1) add(`Kemudahan #${fi+1} – Kuantiti`,'Ralat','Kuantiti mesti nombor bulat sekurang-kurangnya 1.','Masukkan kuantiti positif.'); if (f.last_inspected && new Date(f.last_inspected) > new Date()) add(`Kemudahan #${fi+1} – Tarikh Pemeriksaan`,'Ralat','Tarikh pemeriksaan tidak boleh pada masa hadapan.','Gunakan tarikh hari ini atau lebih awal.'); });
        });
        const errors = issues.filter(x => x.category === 'Ralat').length;
        const download = () => { const rows = [['Baris','Medan','Kategori','Isu','Cadangan'], ...issues.map(x => [x.row,x.field,x.category,x.description,x.suggestion])]; const csv = rows.map(r => r.map(v => `"${String(v).replace(/"/g,'""')}"`).join(',')).join('\n'); const url = URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'})); const a=document.createElement('a'); a.href=url; a.download='Laporan_Validasi_Import_Taman.csv'; a.click(); URL.revokeObjectURL(url); };
        return <div className={`border p-4 ${errors ? 'border-red-200 bg-red-50' : 'border-emerald-200 bg-emerald-50'}`}><div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="font-semibold text-sm">Laporan Validasi Import (DG-05)</h3><p className="text-xs mt-1">{errors} ralat · {issues.length-errors} amaran · {importingTaman.length} rekod diperiksa</p></div>{issues.length>0 && <button type="button" onClick={download} className="px-3 py-2 text-xs border bg-white rounded">Muat turun laporan CSV</button>}</div>{issues.length>0 ? <div className="overflow-x-auto mt-3"><table className="w-full text-xs bg-white"><thead className="bg-slate-100"><tr><th className="p-2 text-left">Baris</th><th className="p-2 text-left">Medan</th><th className="p-2 text-left">Kategori</th><th className="p-2 text-left">Isu & Cadangan</th></tr></thead><tbody>{issues.slice(0,100).map((x,i)=><tr key={i} className="border-t"><td className="p-2">{x.row}</td><td className="p-2">{x.field}</td><td className={`p-2 font-semibold ${x.category==='Ralat'?'text-red-700':'text-amber-700'}`}>{x.category}</td><td className="p-2">{x.description}<div className="text-slate-500 mt-1">Cadangan: {x.suggestion}</div></td></tr>)}</tbody></table>{issues.length>100 && <p className="text-xs text-slate-500 mt-2">100 isu pertama dipaparkan. Muat turun CSV untuk senarai penuh.</p>}</div> : <p className="text-xs mt-2 text-emerald-800">Tiada isu dikesan dalam semakan asas. Pengesahan server masih dijalankan semasa import.</p>}</div>;
      })()}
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
                    <label className="block text-sm font-medium text-gray-700 mb-1">PBT *</label>
                    <input type="text" value={editFormData.PBT || ''} onChange={(e) => setEditFormData({ ...editFormData, PBT: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Latitud</label>
                    <input type="number" step="any" value={editFormData.latitude ?? ''} onChange={(e) => setEditFormData({ ...editFormData, latitude: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="1.4794717" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Longitud</label>
                    <input type="number" step="any" value={editFormData.longitude ?? ''} onChange={(e) => setEditFormData({ ...editFormData, longitude: e.target.value })} className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 outline-none" placeholder="103.7358966" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Sempadan Taman (GeoJSON Polygon)</label>
                  <textarea rows="4" value={typeof editFormData.boundary_geojson === 'string' ? editFormData.boundary_geojson : (editFormData.boundary_geojson ? JSON.stringify(editFormData.boundary_geojson, null, 2) : '')} onChange={(e) => { let value = e.target.value; try { value = value.trim() ? JSON.parse(value) : null; } catch { /* retain text so validation can explain it */ } setEditFormData({ ...editFormData, boundary_geojson: value }); }} className="w-full px-3 py-2 border rounded-lg font-mono text-xs focus:ring-2 focus:ring-blue-500 outline-none" placeholder='{"type":"Polygon","coordinates":[...]}' />
                  <p className="text-xs text-slate-500 mt-1">Optional. Masukkan GeoJSON yang sah; peta interaktif boleh digunakan selepas rekod disimpan.</p>
                </div>
                <div className="border rounded-lg p-3 space-y-2">
                  <div className="flex items-center justify-between"><h4 className="font-semibold text-sm">Rekod Kemudahan Terperinci</h4><button type="button" onClick={() => setEditFormData({ ...editFormData, facility_records: [...(editFormData.facility_records || []), { facility_type_id: '', facility_type: '', quantity: 1, condition: 'Baik', last_inspected: '', remarks: '' }] })} className="text-xs text-blue-700 font-medium">+ Tambah kemudahan</button></div>
                  {(editFormData.facility_records || []).map((f, fi) => <div key={fi} className="grid grid-cols-1 md:grid-cols-5 gap-2 border-t pt-2">
                    <input aria-label="ID Jenis Kemudahan" type="number" placeholder="ID Jenis" value={f.facility_type_id || ''} onChange={e => { const rows=[...editFormData.facility_records]; rows[fi]={...f,facility_type_id:e.target.value}; setEditFormData({...editFormData,facility_records:rows}); }} className="border rounded px-2 py-1 text-sm" />
                    <input aria-label="Nama Kemudahan" placeholder="Nama kemudahan" value={f.facility_type || ''} onChange={e => { const rows=[...editFormData.facility_records]; rows[fi]={...f,facility_type:e.target.value}; setEditFormData({...editFormData,facility_records:rows}); }} className="border rounded px-2 py-1 text-sm" />
                    <input aria-label="Kuantiti" type="number" min="1" placeholder="Kuantiti" value={f.quantity ?? 1} onChange={e => { const rows=[...editFormData.facility_records]; rows[fi]={...f,quantity:e.target.value}; setEditFormData({...editFormData,facility_records:rows}); }} className="border rounded px-2 py-1 text-sm" />
                    <select aria-label="Keadaan" value={f.condition || 'Baik'} onChange={e => { const rows=[...editFormData.facility_records]; rows[fi]={...f,condition:e.target.value}; setEditFormData({...editFormData,facility_records:rows}); }} className="border rounded px-2 py-1 text-sm"><option>Baik</option><option>Perlu Dibaiki</option><option>Rosak</option></select>
                    <button type="button" onClick={() => setEditFormData({...editFormData,facility_records:editFormData.facility_records.filter((_,i)=>i!==fi)})} className="text-red-600 text-xs">Padam rekod</button>
                    <input aria-label="Tarikh pemeriksaan" type="date" value={f.last_inspected || ''} onChange={e => { const rows=[...editFormData.facility_records]; rows[fi]={...f,last_inspected:e.target.value}; setEditFormData({...editFormData,facility_records:rows}); }} className="border rounded px-2 py-1 text-sm md:col-span-2" />
                    <input aria-label="Catatan kemudahan" placeholder="Catatan" value={f.remarks || ''} onChange={e => { const rows=[...editFormData.facility_records]; rows[fi]={...f,remarks:e.target.value}; setEditFormData({...editFormData,facility_records:rows}); }} className="border rounded px-2 py-1 text-sm md:col-span-3" />
                  </div>)}
                  <p className="text-xs text-slate-500">ID Jenis Kemudahan mesti sepadan dengan ID dalam Pentadbiran Sistem → Data Induk Kemudahan.</p>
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
                    <p className="font-medium text-gray-800">{taman.PBT || '—'}</p>
                  </div>
                  <div><p className="text-gray-500">Latitud</p><p className="font-medium text-gray-800">{taman.latitude || '—'}</p></div>
                  <div><p className="text-gray-500">Longitud</p><p className="font-medium text-gray-800">{taman.longitude || '—'}</p></div>
                  <div><p className="text-gray-500">Sempadan</p><p className="font-medium text-gray-800">{taman.boundary_geojson ? 'GeoJSON tersedia' : 'Belum direkodkan'}</p></div>
                </div>
                {(taman.facility_records || []).length > 0 && <div className="mb-4"><p className="text-sm text-slate-500 mb-2">Kuantiti & Keadaan Kemudahan</p><div className="overflow-x-auto"><table className="w-full text-xs border"><thead className="bg-slate-50"><tr><th className="p-2 text-left">Kemudahan</th><th className="p-2">Kuantiti</th><th className="p-2">Keadaan</th><th className="p-2">Pemeriksaan</th></tr></thead><tbody>{taman.facility_records.map((f, fi)=><tr key={fi} className="border-t"><td className="p-2">{f.facility_type || `ID ${f.facility_type_id || '—'}`}</td><td className="p-2 text-center">{f.quantity}</td><td className="p-2 text-center">{f.condition}</td><td className="p-2 text-center">{f.last_inspected || '—'}</td></tr>)}</tbody></table></div></div>}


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
          disabled={Boolean(serverValidation && serverValidation.summary.errors > 0)}
          className="px-6 py-2 bg-blue-700 text-white hover:bg-blue-800 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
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
function ProfilTaman({ taman: summary, onBack, onEdit, onChanged }) {
  const [viewingImage, setViewingImage] = useState(null);
  const [detail, setDetail] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [version, setVersion] = useState(0);
  const taman = detail || summary;

  useEffect(() => {
    apiJson(`/api/taman/${summary.id}/`)
      .then((result) => { setDetail(result.data); setLoadError(''); })
      .catch((e) => setLoadError(e.message));
  }, [summary.id, version]);

  const refresh = () => {
    setVersion((v) => v + 1);
    onChanged();
  };

  const setMainCover = async (imageId) => {
    try {
      await apiJson(`/api/taman/${taman.id}/image/${imageId}/set-main-cover/`, { method: 'POST' });
      refresh();
    } catch (error) {
      console.error('Error setting main cover:', error);
      alert(`Gagal menetapkan gambar utama: ${error.message}`);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <button onClick={onBack} className="text-blue-700 hover:text-blue-900 font-medium flex items-center text-sm">
          <ArrowLeft className="w-4 h-4 mr-1"/> Kembali
        </button>
        {taman.can_manage && (
          <button onClick={() => onEdit(taman)} className="flex items-center gap-2 border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Edit className="w-4 h-4" /> Kemaskini
          </button>
        )}
      </div>
      {loadError && <p role="alert" className="border border-red-300 bg-red-50 p-3 text-sm text-red-800">Maklumat terkini gagal dimuatkan: {loadError}</p>}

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

        <div className="p-4 md:p-8 space-y-8">
          {/* PARK-01: Kelengkapan profil (pegawai berkuasa sahaja) */}
          {taman.quality && <CompletenessPanel quality={taman.quality} onFix={(section) => onEdit(taman, section)} />}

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

          <div className="space-y-10">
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
                    <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Latitud</p>
                    <p className="font-medium text-slate-800 text-sm font-mono bg-slate-100 px-2 py-1 inline-block">{taman.latitude || '-'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1 uppercase tracking-wider">Longitud</p>
                    <p className="font-medium text-slate-800 text-sm font-mono bg-slate-100 px-2 py-1 inline-block">{taman.longitude || '-'}</p>
                  </div>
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
            <FacilityOverview taman={taman} />
          </div>

          {/* Lokasi Peta */}
          <div className="mt-10 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider border-b border-slate-200 pb-2 flex items-center">
              <MapPin className="w-4 h-4 mr-2 text-blue-600" /> Lokasi Peta
            </h3>
            <ParkLocationMap taman={taman} />
            {taman.quality && taman.has_boundary && <AreaVerification verification={taman.quality.area_verification} />}
          </div>

          {/* UC034: Dokumen */}
          <DocumentSection tamanId={taman.id} />
        </div>
      </div>

      {/* Modal Gambar Penuh */}
      {viewingImage && createPortal(
        <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-sm">
          {/* Header dengan butang - absolute positioning */}
          <div className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-6 py-4">
            {/* Badge/Tombol Kiri */}
            <div>
              {!viewingImage.is_main_cover ? taman.can_manage && (
                <button
                  onClick={() => {
                    setMainCover(viewingImage.id);
                    setViewingImage(null);
                  }}
                  className="bg-blue-600 text-white px-4 py-2 hover:bg-blue-700 transition font-medium text-sm flex items-center shadow-lg"
                  title="Tetapkan Gambar Utama"
                >
                  <CheckSquare className="w-5 h-5 mr-2" />
                  Tetapkan Utama
                </button>
              ) : (
                <div className="bg-blue-600 text-white px-4 py-2 shadow-lg font-medium text-sm flex items-center">
                  <CheckSquare className="w-5 h-5 mr-2" />
                  Gambar Utama
                </div>
              )}
            </div>

            {/* Butang Tutup */}
            <button
              onClick={() => setViewingImage(null)}
              className="bg-white text-slate-800 p-2 hover:bg-slate-100 transition shadow-lg"
              title="Tutup"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Container Gambar - centered with padding for header */}
          <div className="h-screen w-screen flex items-center justify-center p-6 pt-20">
            <img 
              src={viewingImage.url} 
              alt={viewingImage.caption} 
              className="object-contain shadow-2xl"
              style={{ 
                maxWidth: 'calc(100vw - 48px)', 
                maxHeight: 'calc(100vh - 120px)'
              }}
            />
          </div>
        </div>
      , document.body)}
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
<<<<<<< Updated upstream
      <div className="flex items-center justify-between pb-6 border-b border-slate-200">
=======
            <div className="flex items-center justify-between pb-6 border-b border-slate-200">
>>>>>>> Stashed changes
        <div>
          <h2 className="text-xl font-semibold text-slate-900 tracking-tight">{selectedPBT.fullName}</h2>
          <p className="text-sm text-slate-500 mt-1">Laporan & Analitik Data</p>
        </div>
<<<<<<< Updated upstream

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

      {/* VIS-01 — customizable drag-and-drop dashboard */}
      <DashboardWidgets />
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
>>>>>>> Stashed changes

      {/* VIS-02 — facility condition & maintenance priority */}
      <ConditionPanel />

<<<<<<< Updated upstream
=======
          {/* VIS-02 — facility condition & maintenance priority (this daerah only) */}
          <ConditionPanel selectedPBT={selectedPBT} />

>>>>>>> Stashed changes
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Carta Bar Mudah: Taburan Mengikut Daerah */}
        <div className="bg-white p-6 border border-slate-200">
          <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-6 border-b border-slate-200 pb-2">Bilangan Taman Mengikut Daerah</h3>
          <div className="space-y-4">
            {taburanDaerah.map(([daerah, count]) => {
              const peratus = (count / jumlahTaman) * 100;
              return (
                <div key={daerah}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-slate-700">{daerah}</span>
                    <span className="text-slate-500">{count} taman ({peratus.toFixed(1)}%)</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2">
                    <div className="bg-blue-600 h-2" style={{ width: `${peratus}%` }}></div>
                  </div>
                </div>
              );
            })}
            {taburanDaerah.length === 0 && <p className="text-slate-400 text-center py-4 text-sm">Tiada data direkodkan.</p>}
          </div>
          <div className="mt-8">
<<<<<<< Updated upstream
  <Bar data={daerahChartData} />
</div>
=======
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

    {/* Modern Doughnut Chart with Stats */}
    <div className="mt-8 bg-white p-6 border border-slate-200">
      <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-6 border-b border-slate-200 pb-2">Taburan Mengikut Jenis Taman</h3>
      
      <div className="flex flex-col lg:flex-row items-center gap-8">
        {/* Doughnut Chart */}
        <div className="relative w-64 h-64 flex-shrink-0">
          <Doughnut 
            data={jenisChartData} 
            options={{
              cutout: '60%',
              responsive: true,
              maintainAspectRatio: true,
              plugins: {
                legend: { display: false },
                tooltip: {
                  callbacks: {
                    label: (context) => `${context.label}: ${context.parsed} (${((context.parsed / jumlahTaman) * 100).toFixed(1)}%)`
                  }
                }
              }
            }}
          />
          {/* Center Stats */}
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold text-slate-800">{jumlahTaman}</span>
            <span className="text-xs text-slate-500 uppercase tracking-wider">Jumlah</span>
          </div>
        </div>
        
        {/* Legend with percentages */}
        <div className="flex-1 w-full">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {taburanJenis.map(([jenis, count], idx) => {
              const percentage = ((count / jumlahTaman) * 100).toFixed(1);
              const colors = ['bg-blue-600', 'bg-green-600', 'bg-amber-500', 'bg-red-600', 'bg-purple-600'];
              return (
                <div key={jenis} className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-100">
                  <div className={`w-4 h-4 ${colors[idx % colors.length]}`}></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">{jenis}</p>
                    <p className="text-xs text-slate-500">{count} taman</p>
                  </div>
                  <span className="text-lg font-bold text-slate-800">{percentage}%</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>

    {/* Senarai Taman untuk PBT ini */}
    <div className="mt-8 bg-white p-6 border border-slate-200">
      <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-6 border-b border-slate-200 pb-2">Senarai Taman - {selectedPBT.code}</h3>
      
      {filteredTaman.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-600 text-xs uppercase tracking-wider">
                <th className="p-4 font-semibold">Nama Taman</th>
                <th className="p-4 font-semibold">Daerah</th>
                <th className="p-4 font-semibold">Jenis</th>
                <th className="p-4 font-semibold text-right">Keluasan (Ekar)</th>
                <th className="p-4 font-semibold">Kemudahan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTaman.map((taman) => (
                <tr key={taman.id} className="hover:bg-slate-50 transition-colors">
                  <td className="p-4 font-medium text-slate-800 text-sm">{taman.nama}</td>
                  <td className="p-4 text-sm text-slate-600">{taman.daerah || '-'}</td>
                  <td className="p-4 text-sm text-slate-600">
                    <span className="px-2 py-1 bg-blue-50 text-blue-700 text-xs">{taman.jenis || '-'}</span>
                  </td>
                  <td className="p-4 text-sm text-slate-800 text-right font-medium">
                    {taman.keluasan ? parseFloat(taman.keluasan).toFixed(2) : '-'}
                  </td>
                  <td className="p-4">
                    <div className="flex gap-1.5">
                      {taman.kemudahan?.tandas && <span className="px-2 py-0.5 bg-green-50 text-green-700 text-[10px]" title="Tandas">Tandas</span>}
                      {taman.kemudahan?.surau && <span className="px-2 py-0.5 bg-green-50 text-green-700 text-[10px]" title="Surau">Surau</span>}
                      {taman.kemudahan?.playground && <span className="px-2 py-0.5 bg-green-50 text-green-700 text-[10px]" title="Playground">Play</span>}
                      {taman.kemudahan?.parking && <span className="px-2 py-0.5 bg-green-50 text-green-700 text-[10px]" title="Parking">Park</span>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-center py-8 text-slate-500">
          <Trees className="w-12 h-12 mx-auto mb-3 text-slate-300" />
          <p>Tiada rekod taman untuk {selectedPBT.code}</p>
        </div>
      )}
    </div>
    </div>
    
    <div
  id="pdf-report"
  className="bg-white p-10 fixed top-[-9999px] left-[-9999px] w-[1200px]"
>

  {/* HEADER */}
  <div className="text-center border-b pb-6 mb-8">

    <img
  src={PBT_LOGOS[selectedPBT.code]}
  alt={`${selectedPBT.code} Logo`}
  className="w-24 h-24 mx-auto mb-4 object-contain"
/>

    <h1 className="text-3xl font-bold text-slate-800">
      LAPORAN ANALITIK TAMAN
    </h1>

    <p className="text-lg text-slate-600 mt-2">
      {selectedPBT.fullName}
    </p>

    <p className="text-sm text-slate-400 mt-2">
      Dijana pada:
      {new Date().toLocaleDateString()}
    </p>

  </div>


  {/* SUMMARY */}
  <div className="mb-10">

    <h2 className="text-xl font-bold mb-6">
      Ringkasan Statistik
    </h2>

    <div className="grid grid-cols-3 gap-4">

      <div className="border p-4 rounded-lg">
        <p className="text-sm text-slate-500">
          Jumlah Taman
        </p>

        <h3 className="text-3xl font-bold">
          {jumlahTaman}
        </h3>
      </div>

      <div className="border p-4 rounded-lg">
        <p className="text-sm text-slate-500">
          Jumlah Keluasan
        </p>

        <h3 className="text-3xl font-bold">
          {jumlahKeluasan.toFixed(2)}
        </h3>
      </div>

      <div className="border p-4 rounded-lg">
        <p className="text-sm text-slate-500">
          Daerah Tertinggi
        </p>

        <h3 className="text-2xl font-bold">
          {taburanDaerah.length > 0
            ? taburanDaerah[0][0]
            : 'Tiada'}
        </h3>
      </div>

    </div>

  </div>


  {/* CHARTS */}
  <div className="mb-10">

    <h2 className="text-xl font-bold mb-6">
      Analisis Grafik
    </h2>

    <div className="mb-10">
      <Bar data={daerahChartData} />
    </div>

    <div className="w-96 mx-auto">
      <Pie data={jenisChartData} />
    </div>

  </div>


  {/* AI ANALYSIS */}
  <div>

    <h2 className="text-xl font-bold mb-4">
      Rumusan Analisis
    </h2>

    <div className="bg-slate-50 p-6 rounded-lg whitespace-pre-line">
      {aiInsights || "Tiada analisis direkodkan."}
    </div>

  </div>

</div>
</>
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

import { Pie, Bar, Line, Doughnut } from 'react-chartjs-2';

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
