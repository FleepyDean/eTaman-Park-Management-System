import React, { useState, useEffect, useMemo } from 'react';
import {
    Settings, Database, Users, Shield, FileText,
    Plus, Edit, Trash2, Search, Filter,
    X, Check, AlertCircle, Eye, EyeOff,
    MapPin, Building2, Toilet, ParkingSquare, PlayCircle,
    ArrowLeft, Loader2, Save, XCircle, ChevronDown, ChevronRight, RotateCcw, AlertTriangle
} from 'lucide-react';

// import { callGeminiAPI } from './gemini';

import { apiFetch, apiJson } from './api';

// Demo dependency counts for Daerah (ADM-01). Facility usage is counted by the
// backend; Status Tanah has one backend-only hard-coded rule for "Test".
const MOCK_PARK_USAGE = {
    daerah: { 1: 5, 2: 12 }, // District ID 1 used by 5 parks, ID 2 by 12 parks
};

const isInactiveEntity = (entity) => entity.status === 'Inactive' || entity.is_active === false;

export default function SystemAdmin({ onMasterDataChange, staticUsers, showToast }) {
    const [activeModule, setActiveModule] = useState('master-data'); // master-data | user-accounts | audit-log
    const [loading, setLoading] = useState(false);

    // ==================== MASTER DATA STATE ====================
    const [daerahList, setDaerahList] = useState([]);
    const [statusTanahList, setStatusTanahList] = useState([]);
    const [facilityList, setFacilityList] = useState([]);
    const [activeEntity, setActiveEntity] = useState('daerah'); // daerah | status-tanah | facility
    const [editingEntity, setEditingEntity] = useState(null);
    const [entityToDelete, setEntityToDelete] = useState(null);
    
    // ADM-01: Dependency check state
    const [dependencyWarning, setDependencyWarning] = useState(null);

    // ==================== USER ACCOUNT STATE ====================
    const [userList, setUserList] = useState([]);
    const [userSearchQuery, setUserSearchQuery] = useState('');
    const [userFilterDistrict, setUserFilterDistrict] = useState('');
    const [userFilterRole, setUserFilterRole] = useState('');
    const [userFilterStatus, setUserFilterStatus] = useState('');
    const [editingUser, setEditingUser] = useState(null);
    const [userToToggle, setUserToToggle] = useState(null);
    
    // ADM-02: Approval Queue state
    const [userTab, setUserTab] = useState('active'); // active | pending

    // ==================== AUDIT LOG STATE ====================
    const [auditLogs, setAuditLogs] = useState([]);
    const [auditPage, setAuditPage] = useState(1);
    const [auditTotalPages, setAuditTotalPages] = useState(1);
    const [auditFilterUser, setAuditFilterUser] = useState('');
    const [auditFilterAction, setAuditFilterAction] = useState('');
    const [auditFilterStartDate, setAuditFilterStartDate] = useState('');
    const [auditFilterEndDate, setAuditFilterEndDate] = useState('');
    
    // ADM-03: Field-level history state
    const [expandedLogId, setExpandedLogId] = useState(null);

    // ==================== FETCH DATA ON MOUNT ====================
    useEffect(() => {
        fetchMasterData();
        fetchUserList();
        fetchAuditLogs();
    }, []);

    // ==================== MASTER DATA FUNCTIONS ====================
    const fetchMasterData = async () => {
        try {
            const [daerahRes, statusRes, facilityRes] = await Promise.all([
                apiFetch('/api/master/daerah/'),
                apiFetch('/api/master/status-tanah/'),
                apiFetch('/api/master/facility/')
            ]);
            const daerahData = await daerahRes.json();
            const statusData = await statusRes.json();
            const facilityData = await facilityRes.json();

            if (daerahData.success) setDaerahList(daerahData.data);
            if (statusData.success) setStatusTanahList(statusData.data);
            if (facilityData.success) setFacilityList(facilityData.data);
        } catch (error) {
            console.error('Error fetching master data:', error);
            // Mock fallback for UI testing if API fails
            setDaerahList([{ id: 1, nama: 'Johor Bahru', is_active: true }, { id: 2, nama: 'Kluang', is_active: true }]);
        }
    };

    const getActiveEntityList = () => {
        switch (activeEntity) {
            case 'daerah': return daerahList;
            case 'status-tanah': return statusTanahList;
            case 'facility': return facilityList;
            default: return [];
        }
    };

    const getEntityLabel = (entity) => {
        switch (entity) {
            case 'daerah': return 'Daerah';
            case 'status-tanah': return 'Status Pemilikan Tanah';
            case 'facility': return 'Jenis Kemudahan';
            default: return '';
        }
    };

    const handleSaveEntity = async (formData) => {
        setLoading(true);
        try {
            const endpoint = editingEntity
                ? `/api/master/${activeEntity}/${editingEntity.id}/update/`
                : `/api/master/${activeEntity}/create/`;
            const method = editingEntity ? 'PUT' : 'POST';

            const response = await apiFetch(endpoint, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const result = await response.json();

            if (result.success) {
                await fetchMasterData();
                setEditingEntity(null);
                if (activeEntity === 'daerah' && onMasterDataChange) onMasterDataChange();
                if (showToast) showToast(editingEntity ? 'Data berjaya dikemaskini' : 'Data baharu berjaya ditambah');
            } else {
                alert(result.error || 'Ralat menyimpan data');
            }
        } catch (error) {
            console.error('Error saving entity:', error);
            alert('Ralat semasa menyimpan data');
        } finally {
            setLoading(false);
        }
    };

    // ADM-01: Dependency Lock Implementation
    const handleDeleteEntityAttempt = (entity) => {
        const usageCount = MOCK_PARK_USAGE[activeEntity]?.[entity.id] ?? entity.usage_count ?? 0;
        
        if (usageCount > 0) {
            // Block deletion, show warning
            setDependencyWarning({ entity, usageCount });
        } else {
            // Proceed to normal delete confirmation
            setEntityToDelete(entity);
        }
    };

    const handleConfirmDelete = async () => {
        if (!entityToDelete) return;
        setLoading(true);
        try {
            const response = await apiFetch(`/api/master/${activeEntity}/${entityToDelete.id}/delete/`, {
                method: 'DELETE'
            });
            const result = await response.json().catch(() => null);

            if (response.ok && result?.success) {
                await fetchMasterData();
                setEntityToDelete(null);
                if (showToast) showToast('Data berjaya dipadam');
            } else if (response.status === 409 && result?.usage_count) {
                const blockedEntity = entityToDelete;
                setEntityToDelete(null);
                setDependencyWarning({ entity: blockedEntity, usageCount: result.usage_count });
            } else {
                alert(result?.error || 'Ralat memadam data');
            }
        } catch (error) {
            console.error('Error deleting entity:', error);
            alert('Ralat semasa memadam data. Sila cuba lagi.');
        } finally {
            setLoading(false);
        }
    };

    const handleDeactivateEntity = async (entity) => {
        setLoading(true);
        try {
            const response = await apiFetch(`/api/master/${activeEntity}/${entity.id}/deactivate/`, {
                method: 'POST'
            });
            const result = await response.json().catch(() => null);

            if (response.ok && result?.success) {
                await fetchMasterData();
                setDependencyWarning(null);
                if (showToast) showToast('Data dinyahaktifkan');
            } else {
                alert(result?.error || 'Ralat menyahaktifkan data');
            }
        } catch (error) {
            console.error('Error deactivating entity:', error);
            alert('Ralat semasa menyahaktifkan data. Sila cuba lagi.');
        } finally {
            setLoading(false);
        }
    };

    // ==================== USER ACCOUNT FUNCTIONS ====================
    const fetchUserList = async () => {
        try {
            const result = await apiJson('/api/admin/users/');
            if (result.success) setUserList(result.data);
        } catch (error) {
            console.error('Error fetching users:', error);
            setUserList([]);
        }
    };

    const filteredUsers = useMemo(() => {
        return userList.filter(user => {
            // ADM-02: Tab filtering
            const matchTab = userTab === 'pending' ? user.approval_status === 'PENDING' : user.approval_status === 'ACTIVE';
            
            const matchSearch = userSearchQuery === '' ||
                user.name?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                user.username?.toLowerCase().includes(userSearchQuery.toLowerCase()) ||
                user.email?.toLowerCase().includes(userSearchQuery.toLowerCase());
            const matchDistrict = userFilterDistrict === '' || user.pbt === userFilterDistrict || user.district === userFilterDistrict;
            const matchRole = userFilterRole === '' || user.role === userFilterRole;
            const matchStatus = userFilterStatus === '' || user.status === userFilterStatus;
            
            return matchTab && matchSearch && matchDistrict && matchRole && matchStatus;
        });
    }, [userList, userSearchQuery, userFilterDistrict, userFilterRole, userFilterStatus, userTab]);

    const handleToggleUserStatus = (user) => {
        setUserToToggle(user);
    };

    const confirmToggleUserStatus = async () => {
        if (!userToToggle) return;
        const newStatus = userToToggle.status === 'active' ? 'inactive' : 'active';
        try {
            await apiJson(`/api/admin/users/${userToToggle.id}/${newStatus === 'active' ? 'activate' : 'deactivate'}/`, {
                method: 'POST'
            });
            await fetchUserList();
            if (showToast) showToast(`Akaun ${newStatus === 'active' ? 'diaktifkan' : 'dinyahaktifkan'}`);
            setUserToToggle(null);
        } catch (error) {
            alert(error.message || 'Ralat mengubah status akaun');
        }
    };

    const handleAssignUserRole = async (userId, district, role) => {
        try {
            await apiJson(`/api/admin/users/${userId}/assign/`, {
                method: 'POST',
                json: { district, role }
            });
            await fetchUserList();
            setEditingUser(null);
            if (showToast) showToast('Daerah & peranan berjaya dikemaskini');
        } catch (error) {
            alert(error.message || 'Ralat mengemas kini daerah dan peranan');
        }
    };

    // ADM-02: Approve & Reject Functions
    const handleApproveUser = async (userId, district, role) => {
        try {
            await apiJson(`/api/admin/users/${userId}/approve/`, {
                method: 'POST',
                json: { district, role }
            });
            await fetchUserList();
            setEditingUser(null);
            if (showToast) showToast('Pendaftaran pengguna berjaya diluluskan');
        } catch (error) {
            alert(error.message || 'Ralat meluluskan pendaftaran');
        }
    };

    const handleRejectUser = async (userId, reason) => {
        try {
            await apiJson(`/api/admin/users/${userId}/reject/`, {
                method: 'POST',
                json: { reason }
            });
            await fetchUserList();
            setEditingUser(null);
            if (showToast) showToast('Pendaftaran pengguna ditolak');
        } catch (error) {
            alert(error.message || 'Ralat menolak pendaftaran');
        }
    };

    // ==================== AUDIT LOG FUNCTIONS ====================
    const fetchAuditLogs = async (page = 1) => {
        setLoading(true);

        // ---------- MOCK DATA with Field Changes (ADM-03) ----------
        const mockData = [
            {
                id: 1, user_email: 'nadia@jlnj.gov.my', action_type: 'CREATE', description: 'Menambah daerah baharu: Iskandar Puteri', ip_address: '192.168.1.10', timestamp: '2026-06-27 09:15:32', is_sensitive: false,
                field_changes: [{ field: 'nama', old_value: '-', new_value: 'Iskandar Puteri' }]
            },
            {
                id: 2, user_email: 'nadia@jlnj.gov.my', action_type: 'UPDATE', description: 'Mengemaskini kemudahan "Tandas Awam"', ip_address: '192.168.1.10', timestamp: '2026-06-27 09:18:05', is_sensitive: false,
                field_changes: [{ field: 'nama', old_value: 'Tandas Awam', new_value: 'Tandas Awam (Dinaik Taraf)' }]
            },
            {
                id: 3, user_email: 'ahmad@mbjb.gov.my', action_type: 'LOGIN', description: 'Log masuk berjaya', ip_address: '10.0.0.55', timestamp: '2026-06-27 09:20:44', is_sensitive: false, field_changes: []
            },
            {
                id: 4, user_email: 'nadia@jlnj.gov.my', action_type: 'DEACTIVATE', description: 'Menyahaktifkan akaun PBT Officer: rahim@mdkl.gov.my', ip_address: '192.168.1.10', timestamp: '2026-06-27 09:30:00', is_sensitive: true,
                field_changes: [{ field: 'status', old_value: 'active', new_value: 'inactive' }]
            },
            {
                id: 5, user_email: 'nadia@jlnj.gov.my', action_type: 'UPDATE', description: 'Menukar kata laluan pengguna', ip_address: '192.168.1.10', timestamp: '2026-06-27 09:40:55', is_sensitive: true,
                field_changes: [{ field: 'password', old_value: '********', new_value: '********' }]
            },
            {
                id: 6, user_email: 'nadia@jlnj.gov.my', action_type: 'ROLLBACK', description: 'Membatalkan tindakan ID: 4', ip_address: '192.168.1.10', timestamp: '2026-06-27 09:45:30', is_sensitive: true,
                field_changes: [{ field: 'status', old_value: 'inactive', new_value: 'active' }]
            }
        ];

        // Real database logs are merged with the retained demo entries.
        let realData = [];
        try {
            let currentPage = 1;
            let totalPages = 1;
            do {
                const result = await apiJson(`/api/admin/audit-logs/?page=${currentPage}`);
                realData = realData.concat((result.data || []).map(log => ({
                    ...log,
                    id: `real-${log.id}`,
                })));
                totalPages = result.total_pages || 1;
                currentPage += 1;
            } while (currentPage <= totalPages && currentPage <= 100);
        } catch (error) {
            console.error('Error fetching audit logs:', error);
        }

        const combined = [...realData, ...mockData].sort(
            (a, b) => String(b.timestamp).localeCompare(String(a.timestamp))
        );

        // Apply client-side filtering
        let filtered = combined;
        if (auditFilterUser) {
            const search = auditFilterUser.toLowerCase();
            filtered = filtered.filter(log => String(log.user_email).toLowerCase().includes(search));
        }
        if (auditFilterAction) filtered = filtered.filter(log => log.action_type === auditFilterAction);
        if (auditFilterStartDate) filtered = filtered.filter(log => log.timestamp >= auditFilterStartDate);
        if (auditFilterEndDate) filtered = filtered.filter(log => log.timestamp <= auditFilterEndDate + ' 23:59:59');

        // Pagination
        const perPage = 5;
        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / perPage));
        const start = (page - 1) * perPage;
        const pagedData = filtered.slice(start, start + perPage);

        setAuditLogs(pagedData);
        setAuditPage(page);
        setAuditTotalPages(totalPages);
        setLoading(false);
    };

    const handleRollback = (logId) => {
        const newLog = {
            id: Date.now(), user_email: 'nadia@jlnj.gov.my', action_type: 'ROLLBACK',
            description: `Membatalkan tindakan ID: ${logId}`, ip_address: '192.168.1.10', 
            timestamp: new Date().toLocaleString('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' }),
            is_sensitive: true,
            field_changes: [{ field: 'rollback_status', old_value: 'applied', new_value: 'reverted' }]
        };
        setAuditLogs(prev => [newLog, ...prev]);
        if (showToast) showToast('Perubahan telah di-rollback');
    };

    const handleAuditFilter = () => { fetchAuditLogs(1); };
    const handleAuditReset = () => {
        setAuditFilterUser(''); setAuditFilterAction(''); setAuditFilterStartDate(''); setAuditFilterEndDate('');
        fetchAuditLogs(1);
    };

    // ==================== RENDER ====================
    return (
        <div className="min-h-screen bg-slate-50">
            {/* Header */}
            <div className="space-y-8">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pb-6 border-b border-slate-200">
                    <div>
                        <h2 className="text-xl font-semibold text-slate-900 tracking-tight">PENTADBIRAN SISTEM</h2>
                        <p className="text-sm text-slate-500 mt-1">Pengurusan data utama, akaun pengguna dan log audit</p>
                    </div>
                    <div className="flex gap-0">
                        {[
                            { key: 'master-data', icon: Database, label: 'Data Utama' },
                            { key: 'user-accounts', icon: Users, label: 'Akaun Pengguna' },
                            { key: 'audit-log', icon: Shield, label: 'Log Audit' }
                        ].map(tab => (
                            <button key={tab.key} onClick={() => setActiveModule(tab.key)}
                                className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeModule === tab.key ? 'border-blue-600 text-blue-700 bg-blue-50' : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>
                                <tab.icon className="w-4 h-4" /> {tab.label}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* Content Area */}
            <div className="max-w-7xl mx-auto p-6">
                {loading && (
                    <div className="flex items-center justify-center h-64">
                        <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
                    </div>
                )}

                {/* ==================== MODULE: MASTER DATA ==================== */}
                {!loading && activeModule === 'master-data' && (
                    <MasterDataManagement
                        activeEntity={activeEntity}
                        setActiveEntity={setActiveEntity}
                        entityList={getActiveEntityList()}
                        entityLabel={getEntityLabel(activeEntity)}
                        editingEntity={editingEntity}
                        setEditingEntity={setEditingEntity}
                        onDeleteAttempt={handleDeleteEntityAttempt}
                        onSave={handleSaveEntity}
                    />
                )}

                {/* ==================== MODULE: USER ACCOUNTS ==================== */}
                {!loading && activeModule === 'user-accounts' && (
                    <UserAccountManagement
                        users={filteredUsers}
                        userTab={userTab}
                        setUserTab={setUserTab}
                        userSearchQuery={userSearchQuery}
                        setUserSearchQuery={setUserSearchQuery}
                        userFilterDistrict={userFilterDistrict}
                        setUserFilterDistrict={setUserFilterDistrict}
                        userFilterRole={userFilterRole}
                        setUserFilterRole={setUserFilterRole}
                        userFilterStatus={userFilterStatus}
                        setUserFilterStatus={setUserFilterStatus}
                        editingUser={editingUser}
                        setEditingUser={setEditingUser}
                        userToToggle={userToToggle}
                        setUserToToggle={setUserToToggle}
                        onToggleStatus={handleToggleUserStatus}
                        onConfirmToggle={confirmToggleUserStatus}
                        onAssignRole={handleAssignUserRole}
                        onApprove={handleApproveUser}
                        onReject={handleRejectUser}
                        daerahList={daerahList}
                    />
                )}

                {/* ==================== MODULE: AUDIT LOG ==================== */}
                {!loading && activeModule === 'audit-log' && (
                    <AuditLogModule
                        auditLogs={auditLogs}
                        expandedLogId={expandedLogId}
                        setExpandedLogId={setExpandedLogId}
                        onRollback={handleRollback}
                        auditPage={auditPage}
                        auditTotalPages={auditTotalPages}
                        auditFilterUser={auditFilterUser}
                        setAuditFilterUser={setAuditFilterUser}
                        auditFilterAction={auditFilterAction}
                        setAuditFilterAction={setAuditFilterAction}
                        auditFilterStartDate={auditFilterStartDate}
                        setAuditFilterStartDate={setAuditFilterStartDate}
                        auditFilterEndDate={auditFilterEndDate}
                        setAuditFilterEndDate={setAuditFilterEndDate}
                        onFilter={handleAuditFilter}
                        onReset={handleAuditReset}
                        onPageChange={fetchAuditLogs}
                    />
                )}
            </div>

            {/* Delete Confirmation Modal */}
            {entityToDelete && (
                <DeleteConfirmationModal
                    title="Sahkan Padaman"
                    message={`Adakah anda pasti mahu memadam ${getEntityLabel(activeEntity).toLowerCase()} "${entityToDelete.nama}"?`}
                    onConfirm={handleConfirmDelete}
                    onCancel={() => setEntityToDelete(null)}
                />
            )}

            {/* ADM-01: Dependency Warning Modal */}
            {dependencyWarning && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-white p-6 shadow-xl max-w-md w-full mx-4">
                        <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-orange-100 rounded-full">
                            <AlertTriangle className="w-6 h-6 text-orange-600" />
                        </div>
                        <h3 className="text-lg font-semibold text-center text-slate-900 mb-2">Ralat Kebersandaran Data</h3>
                        <p className="text-center text-slate-600 text-sm mb-6">
                            Tidak boleh memadam <strong>{dependencyWarning.entity.nama}</strong> kerana ia sedang digunakan oleh <strong>{dependencyWarning.usageCount}</strong> rekod taman. 
                            Anda boleh menyahaktifkannya supaya tidak muncul dalam borang baharu.
                        </p>
                        <div className="flex justify-center gap-3">
                            <button onClick={() => setDependencyWarning(null)} className="px-4 py-2 border border-slate-300 text-slate-700 text-sm hover:bg-slate-50">Batal</button>
                            <button onClick={() => handleDeactivateEntity(dependencyWarning.entity)} className="px-4 py-2 bg-orange-600 text-white text-sm hover:bg-orange-700">Nyahaktifkan Sahaja</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ==========================================
// KOMPONEN: MASTER DATA MANAGEMENT
// ==========================================
function MasterDataManagement({
    activeEntity, setActiveEntity, entityList, entityLabel,
    editingEntity, setEditingEntity, onDeleteAttempt, onSave
}) {
    const [formData, setFormData] = useState({ nama: '', keterangan: '', kategori: '' });
    const [searchQuery, setSearchQuery] = useState('');
    const [showAddForm, setShowAddForm] = useState(false);

    const filteredList = useMemo(() => {
        if (!searchQuery) return entityList;
        return entityList.filter(item => item.nama?.toLowerCase().includes(searchQuery.toLowerCase()));
    }, [entityList, searchQuery]);

    const handleEdit = (entity) => {
        setShowAddForm(true);
        setEditingEntity(entity);
        setFormData({ nama: entity.nama || '', keterangan: entity.keterangan || '', kategori: entity.kategori || '' });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(formData);
        setFormData({ nama: '', keterangan: '', kategori: '' });
        setShowAddForm(false);
    };

    const entityTabs = [
        { key: 'daerah', label: 'Daerah', icon: MapPin },
        { key: 'status-tanah', label: 'Status Tanah', icon: FileText },
        { key: 'facility', label: 'Kemudahan', icon: Building2 }
    ];

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">Pengurusan Data Utama</h2>
                <button onClick={() => { setEditingEntity(null); setFormData({ nama: '', keterangan: '', kategori: '' }); setShowAddForm(true); }} className="flex items-center gap-2 bg-blue-700 text-white px-4 py-2 text-sm font-medium hover:bg-blue-800">
                    <Plus className="w-4 h-4" /> Tambah {entityLabel}
                </button>
            </div>

            <div className="flex border-b border-slate-200">
                {entityTabs.map(tab => (
                    <button key={tab.key} onClick={() => { setActiveEntity(tab.key); setEditingEntity(null); setFormData({ nama: '', keterangan: '', kategori: '' }); setShowAddForm(false); setSearchQuery(''); }}
                        className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 ${activeEntity === tab.key ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>
                        <tab.icon className="w-4 h-4" /> {tab.label}
                    </button>
                ))}
            </div>

            <div className={`grid grid-cols-1 gap-6 ${showAddForm ? 'lg:grid-cols-3' : ''}`}>
                <div className="lg:col-span-2 bg-white border border-slate-200">
                    <div className="p-4 border-b border-slate-200">
                        <div className="relative">
                            <Search className="absolute left-3 top-2.5 text-slate-400 w-4 h-4" />
                            <input type="text" placeholder={`Cari ${entityLabel.toLowerCase()}...`} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-9 pr-4 py-2 border border-slate-300 text-sm" />
                        </div>
                    </div>
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-100 text-slate-600 text-xs uppercase border-b">
                                <th className="p-4">{entityLabel}</th>
                                <th className="p-4">Status</th>
                                <th className="p-4 text-right">Tindakan</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {filteredList.map((entity, idx) => (
                                <tr key={entity.id || idx} className={`hover:bg-slate-50 ${isInactiveEntity(entity) ? 'opacity-50' : ''}`}>
                                    <td className="p-4 font-medium text-slate-800 text-sm">
                                        {entity.nama}
                                        {activeEntity === 'status-tanah' && <p className="text-xs text-slate-500">{entity.keterangan}</p>}
                                    </td>
                                    <td className="p-4 text-sm">
                                        {isInactiveEntity(entity) ? <span className="text-red-600 text-xs font-bold bg-red-50 px-2 py-1 rounded">Tidak Aktif</span> : <span className="text-green-600 text-xs font-bold bg-green-50 px-2 py-1 rounded">Aktif</span>}
                                    </td>
                                    <td className="p-4 text-right">
                                        <div className="flex justify-end gap-1">
                                            <button onClick={() => handleEdit(entity)} className="p-1.5 text-slate-400 hover:text-blue-600"><Edit className="w-4 h-4" /></button>
                                            <button onClick={() => onDeleteAttempt(entity)} className="p-1.5 text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {showAddForm && (
                    <div className="bg-white border border-slate-200 p-6 h-fit">
                        <h3 className="text-sm font-semibold mb-4">{editingEntity ? `Kemaskini` : `Tambah`} {entityLabel}</h3>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm mb-1">Nama *</label>
                                <input required type="text" value={formData.nama} onChange={(e) => setFormData({ ...formData, nama: e.target.value })} className="w-full px-3 py-2 border text-sm" />
                            </div>
                            {activeEntity === 'status-tanah' && (
                                <div>
                                    <label className="block text-sm mb-1">Keterangan</label>
                                    <textarea value={formData.keterangan} onChange={(e) => setFormData({ ...formData, keterangan: e.target.value })} className="w-full px-3 py-2 border text-sm" rows="2" />
                                </div>
                            )}
                            <div className="flex gap-2 pt-2">
                                <button type="submit" className="flex-1 bg-blue-700 text-white px-4 py-2 text-sm">Simpan</button>
                                <button type="button" onClick={() => { setEditingEntity(null); setFormData({ nama: '', keterangan: '', kategori: '' }); setShowAddForm(false); }} className="px-4 py-2 border text-sm">Batal</button>
                            </div>
                        </form>
                    </div>
                )}
            </div>
        </div>
    );
}

// ==========================================
// KOMPONEN: USER ACCOUNT MANAGEMENT
// ==========================================
function UserAccountManagement({
    users, userTab, setUserTab, userSearchQuery, setUserSearchQuery,
    userFilterDistrict, setUserFilterDistrict, userFilterRole, setUserFilterRole,
    userFilterStatus, setUserFilterStatus, editingUser, setEditingUser, userToToggle, setUserToToggle,
    onToggleStatus, onConfirmToggle, onAssignRole, onApprove, onReject, daerahList
}) {
    const [assignForm, setAssignForm] = useState({ district: '', role: '' });
    const [aiScanningUser, setAiScanningUser] = useState(null);
    const [aiResult, setAiResult] = useState(null);
    
    // ADM-02: Calculate pending count
    const pendingCount = users.filter(u => u.approval_status === 'PENDING').length;

    const handleOpenAssign = (user) => {
        setEditingUser(user);
        setAssignForm({ district: user.district || '', role: user.role || 'PBT_OFFICER' });
    };

    const handleApproveSubmit = (e) => {
        e.preventDefault();
        onApprove(editingUser.id, assignForm.district, assignForm.role);
    };

    const handleAiScan = async (user) => {
        setAiScanningUser(user);
        try {
            await new Promise(resolve => setTimeout(resolve, 1500));
            let verdict = 'NORMAL';
            let reason = 'Akaun ini menunjukkan corak penggunaan yang normal.';
            
            if (user.status === 'inactive') {
                verdict = 'SUSPICIOUS';
                reason = 'Akaun telah dinyahaktifkan. Perlu semakan lanjut.';
            } else if (user.last_login === '-' || !user.last_login) {
                verdict = 'SUSPICIOUS';
                reason = 'Pengguna tidak pernah log masuk. Akaun mungkin tidak digunakan.';
            }
            setAiResult({ user, verdict, reason });
        } catch (error) {
            alert('Gagal mengimbas dengan AI.');
        } finally {
            setAiScanningUser(null);
        }
    };

    return (
        <div className="space-y-6">
            <h2 className="text-lg font-semibold text-slate-900">Pengurusan Akaun Pengguna</h2>

            {/* ADM-02: Tabs */}
            <div className="flex border-b border-slate-200">
                <button onClick={() => setUserTab('active')} className={`px-4 py-3 text-sm font-medium border-b-2 ${userTab === 'active' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>
                    Pengguna Aktif
                </button>
                <button onClick={() => setUserTab('pending')} className={`px-4 py-3 text-sm font-medium border-b-2 flex items-center gap-2 ${userTab === 'pending' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>
                    Menunggu Kelulusan
                    {pendingCount > 0 && <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">{pendingCount}</span>}
                </button>
            </div>

            {/* Filters */}
            <div className="bg-white p-4 border border-slate-200">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="relative">
                        <Search className="absolute left-3 top-2.5 text-slate-400 w-4 h-4" />
                        <input type="text" placeholder="Cari nama atau emel..." value={userSearchQuery} onChange={(e) => setUserSearchQuery(e.target.value)} className="w-full pl-9 pr-4 py-2 border border-slate-300 text-sm" />
                    </div>
                    <select value={userFilterDistrict} onChange={(e) => setUserFilterDistrict(e.target.value)} className="w-full px-3 py-2 border text-sm bg-white">
                        <option value="">Semua PBT/Daerah</option>
                        {[...new Set(users.map(u => u.pbt || u.district).filter(Boolean))].sort().map(pbt => <option key={pbt} value={pbt}>{pbt}</option>)}
                    </select>
                    <select value={userFilterRole} onChange={(e) => setUserFilterRole(e.target.value)} className="w-full px-3 py-2 border text-sm bg-white">
                        <option value="">Semua Peranan</option>
                        <option value="JLNJ_ADMIN">JLNJ Administrator</option>
                        <option value="PBT_OFFICER">PBT Officer</option>
                    </select>
                    <select value={userFilterStatus} onChange={(e) => setUserFilterStatus(e.target.value)} className="w-full px-3 py-2 border text-sm bg-white">
                        <option value="">Semua Status</option>
                        <option value="active">Aktif</option>
                        <option value="inactive">Tidak Aktif</option>
                    </select>
                </div>
            </div>

            {/* Users Table */}
            <div className="bg-white border border-slate-200 overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-100 text-slate-600 text-xs uppercase">
                            <th className="p-4">Nama Pengguna</th>
                            <th className="p-4">PBT / Daerah</th>
                            <th className="p-4">Peranan</th>
                            <th className="p-4">Status</th>
                            <th className="p-4 text-right">Tindakan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {users.length > 0 ? users.map(user => (
                            <tr key={user.id} className="hover:bg-slate-50">
                                <td className="p-4">
                                    <p className="font-mono text-sm text-slate-800 font-medium">{user.username || user.email}</p>
                                    <p className="text-xs text-slate-500">
                                        {user.name && user.name !== user.username ? user.name : user.email}
                                    </p>
                                </td>
                                <td className="p-4 text-sm text-slate-600">{user.pbt || '-'} <br/><span className="text-xs">{user.district || '-'}</span></td>
                                <td className="p-4">
                                    <span className={`px-2 py-0.5 text-xs font-medium ${user.role === 'JLNJ_ADMIN' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                                        {user.role === 'JLNJ_ADMIN' ? 'JLNJ Admin' : 'PBT Officer'}
                                    </span>
                                </td>
                                <td className="p-4">
                                    <span className={`px-2 py-0.5 text-xs font-medium ${user.status === 'active' ? 'bg-green-100 text-green-700' : user.status === 'pending' ? 'bg-orange-100 text-orange-700' : 'bg-red-100 text-red-700'}`}>
                                        {user.status === 'active' ? 'Aktif' : user.status === 'pending' ? 'Pending' : 'Tidak Aktif'}
                                    </span>
                                </td>
                                <td className="p-4 text-right">
                                    <div className="flex justify-end gap-1">
                                        {user.approval_status === 'PENDING' ? (
                                            /* ADM-02: Approve/Reject buttons for pending users */
                                            <div className="flex gap-2">
                                                <button onClick={() => { setEditingUser(user); setAssignForm({ district: '', role: 'PBT_OFFICER' }); }} className="px-3 py-1 bg-green-600 text-white text-xs rounded hover:bg-green-700">Luluskan</button>
                                                <button onClick={() => { const reason = prompt("Sebab penolakan:"); if(reason) onReject(user.id, reason); }} className="px-3 py-1 bg-red-100 text-red-700 text-xs rounded hover:bg-red-200">Tolak</button>
                                            </div>
                                        ) : user.isSystemUser ? (
                                            <span className="px-2 py-1 text-xs text-slate-400 bg-slate-50 border"><Shield className="w-3 h-3 inline mr-1" />Sistem</span>
                                        ) : (
                                            /* Original Features */
                                            <>
                                                <button onClick={() => handleAiScan(user)} disabled={aiScanningUser?.id === user.id} className="p-2 text-purple-600 hover:bg-purple-50 rounded" title="Imbas AI">
                                                    {aiScanningUser?.id === user.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
                                                </button>
                                                <button onClick={() => handleOpenAssign(user)} className="p-2 text-blue-600 hover:bg-blue-50 rounded" title="Tukar Daerah & Peranan"><Edit className="w-4 h-4" /></button>
                                                <button onClick={() => onToggleStatus(user)} className={`p-2 ${user.status === 'active' ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'} rounded`} title={user.status === 'active' ? 'Nyahaktifkan' : 'Aktifkan'}>
                                                    {user.status === 'active' ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </td>
                            </tr>
                        )) : (
                            <tr><td colSpan="5" className="p-8 text-center text-slate-400 text-sm">Tiada akaun pengguna ditemui.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            {/* Assign District/Role / Approve Modal */}
            {editingUser && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-white p-6 shadow-xl max-w-md w-full mx-4">
                        <h3 className="text-lg font-semibold mb-4">{editingUser.approval_status === 'PENDING' ? 'Luluskan Pendaftaran' : 'Tukar Daerah & Peranan'}</h3>
                        <p className="text-sm text-slate-600 mb-4">Pengguna: <span className="font-medium">{editingUser.name || editingUser.email}</span></p>
                        <form onSubmit={editingUser.approval_status === 'PENDING' ? handleApproveSubmit : (e) => { e.preventDefault(); onAssignRole(editingUser.id, assignForm.district, assignForm.role); }} className="space-y-4">
                            <div>
                                <label className="block text-sm mb-1">Daerah</label>
                                <select required value={assignForm.district} onChange={(e) => setAssignForm({ ...assignForm, district: e.target.value })} className="w-full px-3 py-2 border text-sm">
                                    <option value="">Pilih Daerah</option>
                                    {daerahList.map(d => <option key={d.id} value={d.nama}>{d.nama}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm mb-1">Peranan</label>
                                <select required value={assignForm.role} onChange={(e) => setAssignForm({ ...assignForm, role: e.target.value })} className="w-full px-3 py-2 border text-sm">
                                    <option value="PBT_OFFICER">PBT Officer</option>
                                    <option value="JLNJ_ADMIN">JLNJ Administrator</option>
                                </select>
                            </div>
                            <div className="flex justify-end gap-3 pt-2">
                                <button type="button" onClick={() => setEditingUser(null)} className="px-4 py-2 border text-sm">Batal</button>
                                <button type="submit" className="px-4 py-2 bg-blue-700 text-white text-sm">Simpan</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Toggle Status Modal */}
            {userToToggle && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-white p-6 shadow-xl max-w-sm w-full mx-4">
                        <h3 className="text-lg font-semibold text-center mb-2">{userToToggle.status === 'active' ? 'Nyahaktifkan Akaun' : 'Aktifkan Akaun'}</h3>
                        <p className="text-center text-slate-600 text-sm mb-6">Adakah anda pasti untuk {userToToggle.name}?</p>
                        <div className="flex justify-center gap-3">
                            <button onClick={() => setUserToToggle(null)} className="px-5 py-2 border text-sm">Batal</button>
                            <button onClick={onConfirmToggle} className={`px-5 py-2 text-white text-sm ${userToToggle.status === 'active' ? 'bg-red-600' : 'bg-green-600'}`}>Sahkan</button>
                        </div>
                    </div>
                </div>
            )}

            {/* AI Result Modal */}
            {aiResult && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className="bg-white p-6 shadow-xl max-w-md w-full mx-4">
                        <h3 className="text-lg font-semibold text-center mb-2">Hasil Imbasan AI</h3>
                        <p className="text-center text-slate-600 text-sm mb-4">Pengguna: {aiResult.user.name}</p>
                        <div className={`p-4 mb-4 text-center ${aiResult.verdict === 'SUSPICIOUS' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200'} border`}>
                            <p className={`text-lg font-bold ${aiResult.verdict === 'SUSPICIOUS' ? 'text-red-700' : 'text-green-700'}`}>{aiResult.verdict}</p>
                            <p className="text-sm text-slate-600 mt-1">{aiResult.reason}</p>
                        </div>
                        <div className="flex justify-center gap-3">
                            <button onClick={() => setAiResult(null)} className="px-5 py-2 border text-sm">Tutup</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// ==========================================
// KOMPONEN: AUDIT LOG MODULE
// ==========================================
function AuditLogModule({
    auditLogs, expandedLogId, setExpandedLogId, onRollback, auditPage, auditTotalPages,
    auditFilterUser, setAuditFilterUser, auditFilterAction, setAuditFilterAction,
    auditFilterStartDate, setAuditFilterStartDate, auditFilterEndDate, setAuditFilterEndDate,
    onFilter, onReset, onPageChange
}) {
    const actionTypes = [
        { value: '', label: 'Semua Tindakan' },
        { value: 'CREATE', label: 'Cipta' },
        { value: 'UPDATE', label: 'Kemaskini' },
        { value: 'DELETE', label: 'Padam' },
        { value: 'DEACTIVATE', label: 'Nyahaktifkan' },
        { value: 'ACTIVATE', label: 'Aktifkan' },
        { value: 'APPROVE', label: 'Luluskan' },
        { value: 'REJECT', label: 'Tolak' },
        { value: 'LOGIN', label: 'Log Masuk' },
        { value: 'ROLLBACK', label: 'Rollback' },
    ];

    return (
        <div className="space-y-6">
            <h2 className="text-lg font-semibold text-slate-900">Log Audit & Aktiviti</h2>

            {/* Filters */}
            <div className="bg-white p-4 border border-slate-200">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div>
                        <label className="block text-xs text-slate-500 mb-1">Pengguna</label>
                        <input type="text" placeholder="Emel..." value={auditFilterUser} onChange={(e) => setAuditFilterUser(e.target.value)} className="w-full px-3 py-2 border text-sm" />
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 mb-1">Tindakan</label>
                        <select value={auditFilterAction} onChange={(e) => setAuditFilterAction(e.target.value)} className="w-full px-3 py-2 border text-sm bg-white">
                            {actionTypes.map(at => <option key={at.value} value={at.value}>{at.label}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 mb-1">Mula</label>
                        <input type="date" value={auditFilterStartDate} onChange={(e) => setAuditFilterStartDate(e.target.value)} className="w-full px-3 py-2 border text-sm" />
                    </div>
                    <div>
                        <label className="block text-xs text-slate-500 mb-1">Tamat</label>
                        <input type="date" value={auditFilterEndDate} onChange={(e) => setAuditFilterEndDate(e.target.value)} className="w-full px-3 py-2 border text-sm" />
                    </div>
                </div>
                <div className="flex justify-end gap-3 mt-4 pt-3 border-t">
                    <button onClick={onReset} className="px-4 py-2 border text-sm hover:bg-slate-50">Reset</button>
                    <button onClick={onFilter} className="px-4 py-2 bg-blue-700 text-white text-sm hover:bg-blue-800 flex items-center gap-2"><Filter className="w-4 h-4" /> Tapis</button>
                </div>
            </div>

            {/* Audit Log Table with ADM-03 Expansion */}
            <div className="bg-white border border-slate-200 overflow-hidden">
                <table className="w-full text-left border-collapse">
                    <thead>
                        <tr className="bg-slate-100 text-slate-600 text-xs uppercase">
                            <th className="p-4 w-10"></th>
                            <th className="p-4">Tarikh & Masa</th>
                            <th className="p-4">Pengguna</th>
                            <th className="p-4">Tindakan</th>
                            <th className="p-4">Penerangan</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                        {auditLogs.map((log) => (
                            <React.Fragment key={log.id}>
                                <tr 
                                    onClick={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}
                                    className={`cursor-pointer transition-colors ${log.is_sensitive ? 'bg-orange-50/40 hover:bg-orange-50' : 'hover:bg-slate-50'} ${expandedLogId === log.id ? 'bg-slate-100' : ''}`}
                                >
                                    <td className="p-4 text-slate-400">
                                        {expandedLogId === log.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                    </td>
                                    <td className="p-4 text-sm whitespace-nowrap">{log.timestamp}</td>
                                    <td className="p-4 text-sm">{log.user_email}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-0.5 text-xs font-medium ${getActionBadgeColor(log.action_type)}`}>
                                            {log.action_type}
                                        </span>
                                        {log.is_sensitive && <Shield className="w-3 h-3 text-orange-500 inline ml-2" title="Sensitive Operation" />}
                                    </td>
                                    <td className="p-4 text-sm text-slate-600 max-w-xs truncate">{log.description}</td>
                                </tr>
                                
                                {/* ADM-03: Expanded Before/After View */}
                                {expandedLogId === log.id && Array.isArray(log.field_changes) && log.field_changes.length > 0 && (
                                    <tr className="bg-slate-50 border-l-4 border-blue-500">
                                        <td colSpan="5" className="p-4">
                                            <div className="mb-3 flex justify-between items-center">
                                                <h4 className="text-xs font-bold text-slate-700 uppercase">Perubahan Medan (Before / After)</h4>
                                                {log.action_type !== 'ROLLBACK' && (
                                                    <button 
                                                        onClick={(e) => { e.stopPropagation(); onRollback(log.id); }}
                                                        className="flex items-center gap-1 text-xs text-purple-600 hover:text-purple-800 font-medium"
                                                    >
                                                        <RotateCcw className="w-3 h-3" /> Rollback Perubahan
                                                    </button>
                                                )}
                                            </div>
                                            <table className="w-full text-left bg-white border text-sm">
                                                <thead>
                                                    <tr className="bg-slate-100 border-b text-xs">
                                                        <th className="p-2">Medan</th>
                                                        <th className="p-2 text-red-600">Nilai Lama</th>
                                                        <th className="p-2 text-green-600">Nilai Baharu</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {log.field_changes.map((change, idx) => (
                                                        <tr key={idx} className="border-b last:border-0">
                                                            <td className="p-2 font-mono text-xs">{change.field}</td>
                                                            <td className="p-2 font-mono text-xs text-red-500 line-through">{change.old_value}</td>
                                                            <td className="p-2 font-mono text-xs text-green-600">{change.new_value}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </td>
                                    </tr>
                                )}
                            </React.Fragment>
                        ))}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {auditTotalPages > 1 && (
                <div className="flex items-center justify-center gap-2">
                    <button onClick={() => onPageChange(auditPage - 1)} disabled={auditPage <= 1} className="px-3 py-1 border text-sm disabled:opacity-50">Sebelum</button>
                    <span className="text-sm text-slate-600">Halaman {auditPage} / {auditTotalPages}</span>
                    <button onClick={() => onPageChange(auditPage + 1)} disabled={auditPage >= auditTotalPages} className="px-3 py-1 border text-sm disabled:opacity-50">Seterusnya</button>
                </div>
            )}
        </div>
    );
}

// ==========================================
// KOMPONEN: DELETE CONFIRMATION MODAL
// ==========================================
function DeleteConfirmationModal({ title, message, onConfirm, onCancel }) {
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-white p-6 shadow-xl max-w-sm w-full mx-4">
                <div className="flex items-center justify-center w-12 h-12 mx-auto mb-4 bg-red-100 rounded-full">
                    <Trash2 className="w-6 h-6 text-red-600" />
                </div>
                <h3 className="text-lg font-semibold text-center mb-2">{title}</h3>
                <p className="text-center text-slate-600 text-sm mb-6">{message}</p>
                <div className="flex justify-center gap-3">
                    <button onClick={onCancel} className="px-5 py-2 border text-slate-700 font-medium hover:bg-slate-50">Batal</button>
                    <button onClick={onConfirm} className="px-5 py-2 bg-red-600 text-white font-medium hover:bg-red-700">Padam</button>
                </div>
            </div>
        </div>
    );
}

// ==========================================
// HELPER: Action Badge Color
// ==========================================
function getActionBadgeColor(actionType) {
    switch (actionType) {
        case 'CREATE': return 'bg-green-100 text-green-700';
        case 'UPDATE': return 'bg-blue-100 text-blue-700';
        case 'DELETE': return 'bg-red-100 text-red-700';
        case 'LOGIN': return 'bg-purple-100 text-purple-700';
        case 'LOGOUT': return 'bg-slate-100 text-slate-700';
        case 'DEACTIVATE': return 'bg-orange-100 text-orange-700';
        case 'ACTIVATE': return 'bg-green-100 text-green-700';
        case 'APPROVE': return 'bg-green-100 text-green-700';
        case 'REJECT': return 'bg-red-100 text-red-700';
        case 'EXPORT': return 'bg-indigo-100 text-indigo-700';
        case 'IMPORT': return 'bg-teal-100 text-teal-700';
        case 'ROLLBACK': return 'bg-purple-100 text-purple-700';
        default: return 'bg-slate-100 text-slate-700';
    }
}
