import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowLeft,
  Plus,
  Save,
  Trash2,
  Info,
  Shield,
  KeyRound,
  Lock,
  Unlock,
  Pencil,
  Check,
  X,
  RotateCcw,
  Copy,
  ShieldCheck,
  Key,
  Monitor,
  Clock,
  AlertCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import { UserAccount, UserAttributeItem } from '../../types/bpm';
import { STANDARD_USER_ATTRIBUTE_KEYS, buildDefaultUserAttributes } from '../../data/mockBpmData';
import type { RoleItem, PermissionCatalogueItem } from './IdentityModule';

interface UserDetailViewProps {
  user: UserAccount;
  rolesList: RoleItem[];
  permissionsList: PermissionCatalogueItem[];
  onBack: () => void;
  onUpdateUser: (updatedUser: UserAccount, toastMessage?: string) => void;
  onToggleLock: (userId: string) => void;
  onNotify: (message: string) => void;
}

type DetailTab = 'roles' | 'attributes' | 'permissions' | 'security';

export const UserDetailView: React.FC<UserDetailViewProps> = ({
  user,
  rolesList,
  permissionsList,
  onBack,
  onUpdateUser,
  onToggleLock,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('attributes');

  // Inline Profile Editing State
  const [isEditingProfile, setIsEditingProfile] = useState<boolean>(false);
  const [profileDraft, setProfileDraft] = useState({
    fullName: user.fullName,
    email: user.email,
    phone: user.phone || '',
    provider: user.provider || 'SSO',
    department: user.department || '',
    center: user.center || '',
    division: user.division || '',
    jobTitle: user.jobTitle || '',
  });

  // Attributes Draft State
  const initialAttrs = useMemo<UserAttributeItem[]>(() => {
    if (user.attributes && user.attributes.length > 0) {
      return user.attributes;
    }
    return buildDefaultUserAttributes();
  }, [user]);

  const [attributeRows, setAttributeRows] = useState<UserAttributeItem[]>(initialAttrs);
  const [attrSearch, setAttrSearch] = useState<string>('');
  const [attrError, setAttrError] = useState<string | null>(null);
  const [hoveredInfoId, setHoveredInfoId] = useState<string | null>(null);

  // Roles Assignment State
  const [showAddRolePicker, setShowAddRolePicker] = useState<boolean>(false);
  const [roleSearch, setRoleSearch] = useState<string>('');

  // Permissions State
  const [permSearch, setPermSearch] = useState<string>('');

  // Active Sessions Mock State (per-user interactive revoke)
  const [sessions, setSessions] = useState([
    {
      id: 'sess_1',
      device: 'Chrome 135 · macOS',
      ip: '10.24.118.42',
      location: 'Hà Nội, VN (Internal VPN)',
      lastActive: 'Đang hoạt động',
      current: true,
    },
    {
      id: 'sess_2',
      device: 'Edge Enterprise · Windows 11',
      ip: '10.24.92.17',
      location: 'Hà Nội, VN (Branch LAN)',
      lastActive: '2 giờ trước',
      current: false,
    },
  ]);

  // Sync drafts if user changes
  useEffect(() => {
    setProfileDraft({
      fullName: user.fullName,
      email: user.email,
      phone: user.phone || '',
      provider: user.provider || 'SSO',
      department: user.department || '',
      center: user.center || '',
      division: user.division || '',
      jobTitle: user.jobTitle || '',
    });
    setAttributeRows(
      user.attributes && user.attributes.length > 0 ? user.attributes : buildDefaultUserAttributes()
    );
    setAttrError(null);
    setIsEditingProfile(false);
  }, [user.id, user.attributes, user.fullName, user.email, user.phone, user.provider, user.department, user.center, user.division, user.jobTitle]);

  // Dirty check for attributes
  const isAttributesDirty = useMemo(() => {
    if (attributeRows.length !== initialAttrs.length) return true;
    return attributeRows.some((row, idx) => {
      const orig = initialAttrs[idx];
      return !orig || orig.id !== row.id || orig.key !== row.key || orig.value !== row.value;
    });
  }, [attributeRows, initialAttrs]);

  // Duplicate key detection
  const duplicateKeys = useMemo(() => {
    const counts: Record<string, number> = {};
    attributeRows.forEach((row) => {
      const k = row.key.trim().toLowerCase();
      if (k) counts[k] = (counts[k] || 0) + 1;
    });
    return new Set(Object.keys(counts).filter((k) => counts[k] > 1));
  }, [attributeRows]);

  const missingStandardKeys = useMemo(() => {
    const existing = new Set(attributeRows.map((r) => r.key.trim().toLowerCase()));
    return STANDARD_USER_ATTRIBUTE_KEYS.filter((std) => !existing.has(std.key.toLowerCase()));
  }, [attributeRows]);

  const filteredAttributeRows = useMemo(() => {
    const q = attrSearch.trim().toLowerCase();
    if (!q) return attributeRows;
    return attributeRows.filter(
      (row) => row.key.toLowerCase().includes(q) || row.value.toLowerCase().includes(q)
    );
  }, [attributeRows, attrSearch]);

  // Effective Roles & Permissions
  const assignedRoleDetails = useMemo(() => {
    return user.roles.map((roleName) => {
      const found = rolesList.find((r) => r.name === roleName);
      return (
        found || {
          id: `custom_${roleName}`,
          name: roleName,
          desc: 'Vai trò hệ thống tùy chỉnh',
          userCount: 1,
          type: 'Custom',
          permissions: [],
        }
      );
    });
  }, [user.roles, rolesList]);

  const unassignedRoles = useMemo(() => {
    const q = roleSearch.trim().toLowerCase();
    return rolesList.filter(
      (r) =>
        !user.roles.includes(r.name) &&
        (!q || r.name.toLowerCase().includes(q) || r.desc.toLowerCase().includes(q))
    );
  }, [rolesList, user.roles, roleSearch]);

  const inheritedPermissionSet = useMemo(() => {
    const set = new Set<string>();
    assignedRoleDetails.forEach((r) => r.permissions.forEach((p) => set.add(p)));
    return set;
  }, [assignedRoleDetails]);

  const directPermissionSet = useMemo(() => new Set(user.directPermissions || []), [user.directPermissions]);

  const effectivePermissionNames = useMemo(() => {
    const combined = new Set<string>([...inheritedPermissionSet, ...directPermissionSet]);
    return Array.from(combined);
  }, [inheritedPermissionSet, directPermissionSet]);

  // Handlers: Profile
  const handleSaveProfile = () => {
    if (!profileDraft.fullName.trim() || !profileDraft.email.trim()) {
      onNotify('Họ tên và Email không được để trống.');
      return;
    }
    onUpdateUser(
      {
        ...user,
        fullName: profileDraft.fullName.trim(),
        email: profileDraft.email.trim(),
        phone: profileDraft.phone.trim() || undefined,
        provider: profileDraft.provider as UserAccount['provider'],
        department: profileDraft.department.trim() || '—',
        center: profileDraft.center.trim() || undefined,
        division: profileDraft.division.trim() || undefined,
        jobTitle: profileDraft.jobTitle.trim() || undefined,
      },
      `Đã cập nhật thông tin tài khoản "${user.username}"`
    );
    setIsEditingProfile(false);
  };

  // Handlers: Attributes
  const handleAddAttributeRow = () => {
    setAttrError(null);
    setAttributeRows((prev) => [
      ...prev,
      {
        id: `attr_custom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        key: '',
        value: '',
        description: 'Thuộc tính tùy chỉnh bổ sung vào hồ sơ người dùng & ngữ cảnh BPM',
        isStandard: false,
      },
    ]);
  };

  const handleRestoreStandardAttribute = (std: { key: string; description: string }) => {
    setAttrError(null);
    setAttributeRows((prev) => [
      ...prev,
      {
        id: `attr_std_${Date.now()}_${std.key.toLowerCase().replace(/\s+/g, '_')}`,
        key: std.key,
        value: '',
        description: std.description,
        isStandard: true,
      },
    ]);
  };

  const handleChangeAttribute = (id: string, field: 'key' | 'value', val: string) => {
    setAttrError(null);
    setAttributeRows((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: val } : row)));
  };

  const handleDeleteAttribute = (id: string) => {
    setAttrError(null);
    setAttributeRows((prev) => prev.filter((row) => row.id !== id));
  };

  const handleDiscardAttributes = () => {
    setAttributeRows(initialAttrs);
    setAttrError(null);
  };

  const handleSaveAttributes = () => {
    const hasEmptyKey = attributeRows.some((r) => !r.key.trim());
    if (hasEmptyKey) {
      setAttrError('Vui lòng nhập đầy đủ tên Key hoặc xóa các dòng trống trước khi lưu.');
      return;
    }
    if (duplicateKeys.size > 0) {
      setAttrError('Phát hiện Key bị trùng lặp. Mỗi thuộc tính phải có Key duy nhất.');
      return;
    }
    const cleaned = attributeRows.map((r) => ({
      ...r,
      key: r.key.trim(),
      value: r.value.trim(),
    }));
    onUpdateUser(
      { ...user, attributes: cleaned },
      `Đã lưu ${cleaned.length} Custom Attributes cho "${user.username}"`
    );
    setAttrError(null);
  };

  // Handlers: Roles
  const handleAssignRole = (roleName: string) => {
    if (user.roles.includes(roleName)) return;
    onUpdateUser(
      { ...user, roles: [...user.roles, roleName] },
      `Đã gán vai trò [${roleName}] cho "${user.username}"`
    );
    setShowAddRolePicker(false);
    setRoleSearch('');
  };

  const handleRemoveRole = (roleName: string) => {
    onUpdateUser(
      { ...user, roles: user.roles.filter((r) => r !== roleName) },
      `Đã gỡ vai trò [${roleName}] khỏi "${user.username}"`
    );
  };

  // Handlers: Direct Permissions
  const handleToggleDirectPermission = (permName: string) => {
    const current = user.directPermissions || [];
    const exists = current.includes(permName);
    const next = exists ? current.filter((p) => p !== permName) : [...current, permName];
    onUpdateUser(
      { ...user, directPermissions: next },
      exists
        ? `Đã thu hồi quyền trực tiếp [${permName}]`
        : `Đã cấp quyền trực tiếp [${permName}] cho "${user.username}"`
    );
  };

  // Copy helper
  const handleCopyText = (label: string, text: string) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    onNotify(`Đã sao chép ${label}: ${text}`);
  };

  const renderInfoCell = (
    label: string,
    value: string | undefined,
    editableKey?: keyof typeof profileDraft,
    options?: { isBadge?: boolean; copyable?: boolean; isSelectProvider?: boolean }
  ) => {
    const displayValue = value && value.trim() ? value : '—';
    return (
      <div className="min-w-0">
        <p className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500 mb-1">
          {label}
        </p>
        {isEditingProfile && editableKey ? (
          options?.isSelectProvider ? (
            <select
              value={profileDraft.provider}
              onChange={(e) => setProfileDraft((prev) => ({ ...prev, provider: e.target.value as 'SSO' | 'LOCAL' | 'LDAP' | 'AZURE_AD' }))}
              className="w-full max-w-[180px] px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
            >
              <option value="SSO">SSO</option>
              <option value="LOCAL">LOCAL</option>
              <option value="LDAP">LDAP</option>
              <option value="AZURE_AD">AZURE_AD</option>
            </select>
          ) : (
            <input
              type="text"
              value={profileDraft[editableKey]}
              onChange={(e) => setProfileDraft((prev) => ({ ...prev, [editableKey]: e.target.value }))}
              placeholder={`Nhập ${label.toLowerCase()}...`}
              className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            />
          )
        ) : options?.isBadge ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700">
            {displayValue}
          </span>
        ) : (
          <div className="flex items-center gap-1.5 group">
            <p className="text-[13px] font-medium text-slate-800 dark:text-slate-100 truncate">
              {displayValue}
            </p>
            {options?.copyable && displayValue !== '—' && (
              <button
                type="button"
                onClick={() => handleCopyText(label, displayValue)}
                className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-emerald-600 transition-opacity cursor-pointer"
                title={`Sao chép ${label}`}
              >
                <Copy className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10">
      {/* Top Action Strip: ← Quay lại & Quick Account Actions */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-[13px] font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer py-1"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Quay lại</span>
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          {isEditingProfile ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsEditingProfile(false);
                  setProfileDraft({
                    fullName: user.fullName,
                    email: user.email,
                    phone: user.phone || '',
                    provider: user.provider || 'SSO',
                    department: user.department || '',
                    center: user.center || '',
                    division: user.division || '',
                    jobTitle: user.jobTitle || '',
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Hủy</span>
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Lưu thông tin</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setIsEditingProfile(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-slate-500" />
                <span>Chỉnh sửa</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onNotify(`Đã gửi liên kết đặt lại mật khẩu tới ${user.email}`)
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Key className="w-3.5 h-3.5 text-slate-500" />
                <span>Reset Password</span>
              </button>
              <button
                type="button"
                onClick={() => onToggleLock(user.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  user.status === 'ACTIVE'
                    ? 'border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                    : 'border-emerald-200 dark:border-emerald-900 bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                }`}
              >
                {user.status === 'ACTIVE' ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Khóa tài khoản</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Mở khóa</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Top User Profile Summary Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-2xs">
        <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
          <div className="flex items-center gap-3 flex-wrap">
            {isEditingProfile ? (
              <input
                type="text"
                value={profileDraft.fullName}
                onChange={(e) => setProfileDraft((prev) => ({ ...prev, fullName: e.target.value }))}
                className="text-base font-bold text-slate-900 dark:text-white bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg px-3 py-1 focus:outline-none focus:border-emerald-500"
              />
            ) : (
              <h2 className="text-[17px] font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                {user.fullName}
              </h2>
            )}
            <span
              className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                user.status === 'ACTIVE'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-rose-600 text-white'
              }`}
            >
              {user.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã khóa'}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500 font-mono">
            <Clock className="w-3.5 h-3.5" />
            <span>Đăng nhập cuối: {user.lastLogin}</span>
          </div>
        </div>

        {/* 3-Column Metadata Grid matching reference */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-5">
          {renderInfoCell('Username', user.username, undefined, { copyable: true })}
          {renderInfoCell('Email', user.email, 'email', { copyable: true })}
          {renderInfoCell('Phone', user.phone, 'phone', { copyable: true })}

          {renderInfoCell('Provider', user.provider || 'SSO', 'provider', {
            isBadge: true,
            isSelectProvider: true,
          })}
          {renderInfoCell('Phòng ban', user.department, 'department')}
          {renderInfoCell('Trung tâm', user.center, 'center')}

          {renderInfoCell('Khối', user.division, 'division')}
          {renderInfoCell('Chức danh', user.jobTitle, 'jobTitle')}
          <div>
            <p className="text-[11.5px] font-medium text-slate-400 dark:text-slate-500 mb-1">
              Bảo mật 2FA / MFA
            </p>
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                user.mfaEnabled
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{user.mfaEnabled ? 'Đã kích hoạt MFA' : 'Chưa bật MFA'}</span>
            </span>
          </div>
        </div>
      </div>

      {/* Underline Tabs Navigation (Roles, Attributes, Permissions, Security) */}
      <div>
        <div className="flex items-center gap-6 border-b border-slate-200 dark:border-slate-800 px-1">
          <button
            type="button"
            onClick={() => setActiveTab('roles')}
            className={`pb-2.5 text-[13px] transition-colors relative cursor-pointer ${
              activeTab === 'roles'
                ? 'font-bold text-slate-900 dark:text-white border-b-2 border-slate-900 dark:border-emerald-400 -mb-[1px]'
                : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Roles ({user.roles.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('attributes')}
            className={`pb-2.5 text-[13px] transition-colors relative cursor-pointer inline-flex items-center gap-1.5 ${
              activeTab === 'attributes'
                ? 'font-bold text-slate-900 dark:text-white border-b-2 border-slate-900 dark:border-emerald-400 -mb-[1px]'
                : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span>Attributes</span>
            {isAttributesDirty && (
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Có thay đổi chưa lưu" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('permissions')}
            className={`pb-2.5 text-[13px] transition-colors relative cursor-pointer ${
              activeTab === 'permissions'
                ? 'font-bold text-slate-900 dark:text-white border-b-2 border-slate-900 dark:border-emerald-400 -mb-[1px]'
                : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Permissions ({effectivePermissionNames.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`pb-2.5 text-[13px] transition-colors relative cursor-pointer ${
              activeTab === 'security'
                ? 'font-bold text-slate-900 dark:text-white border-b-2 border-slate-900 dark:border-emerald-400 -mb-[1px]'
                : 'font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Security &amp; Sessions
          </button>
        </div>

        {/* ============================================================ */}
        {/* TAB: ATTRIBUTES (Custom Attributes Key-Value Table)          */}
        {/* ============================================================ */}
        {activeTab === 'attributes' && (
          <div className="mt-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-2xs">
            {/* Header Bar */}
            <div className="flex items-center justify-between flex-wrap gap-3 mb-5">
              <div className="flex items-center gap-3 flex-wrap">
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  Custom Attributes
                </h3>
                <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded">
                  {attributeRows.length} keys
                </span>
                {isAttributesDirty && (
                  <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/60 px-2 py-0.5 rounded">
                    Chưa lưu thay đổi
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {attributeRows.length > 6 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={attrSearch}
                      onChange={(e) => setAttrSearch(e.target.value)}
                      placeholder="Lọc key / value..."
                      className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:border-emerald-500 w-44"
                    />
                  </div>
                )}

                {isAttributesDirty && (
                  <button
                    type="button"
                    onClick={handleDiscardAttributes}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    title="Hoàn tác thay đổi chưa lưu"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Hoàn tác</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleAddAttributeRow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>

                <button
                  type="button"
                  onClick={handleSaveAttributes}
                  disabled={!isAttributesDirty}
                  className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold transition-all shadow-2xs ${
                    isAttributesDirty
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                      : 'bg-emerald-500/45 dark:bg-emerald-700/40 text-white/90 cursor-not-allowed'
                  }`}
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save</span>
                </button>
              </div>
            </div>

            {/* Validation Error */}
            {attrError && (
              <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{attrError}</span>
              </div>
            )}

            {/* Key - Value Table Header */}
            <div className="grid grid-cols-[minmax(160px,36%)_26px_1fr_36px] gap-x-2 items-center pb-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <div className="pl-0.5">Key</div>
              <div />
              <div className="pl-0.5">Value</div>
              <div />
            </div>

            {/* Key - Value Rows */}
            <div className="space-y-2.5">
              {filteredAttributeRows.length === 0 ? (
                <div className="py-10 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-400 space-y-2">
                  <p>
                    {attrSearch
                      ? `Không tìm thấy thuộc tính nào khớp "${attrSearch}".`
                      : 'Chưa có thuộc tính nào được cấu hình cho tài khoản này.'}
                  </p>
                  {!attrSearch && (
                    <button
                      type="button"
                      onClick={handleAddAttributeRow}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-semibold hover:bg-emerald-100 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Thêm thuộc tính đầu tiên</span>
                    </button>
                  )}
                </div>
              ) : (
                filteredAttributeRows.map((row) => {
                  const normalizedKey = row.key.trim().toLowerCase();
                  const isDuplicate = normalizedKey !== '' && duplicateKeys.has(normalizedKey);
                  const stdMeta = STANDARD_USER_ATTRIBUTE_KEYS.find(
                    (s) => s.key.toLowerCase() === normalizedKey
                  );
                  return (
                    <div
                      key={row.id}
                      className="grid grid-cols-[minmax(160px,36%)_26px_1fr_36px] gap-x-2 items-center group"
                    >
                      {/* Key Input */}
                      <input
                        type="text"
                        value={row.key}
                        readOnly={row.isStandard}
                        onChange={(e) => handleChangeAttribute(row.id, 'key', e.target.value)}
                        placeholder="attribute_key"
                        className={`w-full px-3.5 py-2.5 rounded-lg text-[13px] transition-all focus:outline-none ${
                          isDuplicate
                            ? 'bg-rose-50 dark:bg-rose-950/30 border border-rose-400 text-rose-700 dark:text-rose-300'
                            : row.isStandard
                            ? 'bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/90 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-medium cursor-default'
                            : 'bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 font-medium focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
                        }`}
                      />

                      {/* Info Tooltip Icon */}
                      <div className="relative flex items-center justify-center">
                        <button
                          type="button"
                          onMouseEnter={() => setHoveredInfoId(row.id)}
                          onMouseLeave={() => setHoveredInfoId(null)}
                          onFocus={() => setHoveredInfoId(row.id)}
                          onBlur={() => setHoveredInfoId(null)}
                          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-help p-0.5"
                          aria-label={`Thông tin thuộc tính ${row.key || 'tùy chỉnh'}`}
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                        {hoveredInfoId === row.id && (
                          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-60 p-2.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[11px] leading-relaxed shadow-xl border border-slate-700 z-40 pointer-events-none">
                            <p className="font-semibold text-emerald-400 mb-0.5">
                              {row.key || 'Custom Attribute'}
                            </p>
                            <p className="text-slate-200">
                              {row.description ||
                                stdMeta?.description ||
                                'Thuộc tính định danh bổ sung vào hồ sơ người dùng & ngữ cảnh quy trình.'}
                            </p>
                            {stdMeta?.placeholder && (
                              <p className="text-slate-400 mt-1 font-mono text-[10px]">
                                {stdMeta.placeholder}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Value Input */}
                      <input
                        type="text"
                        value={row.value}
                        onChange={(e) => handleChangeAttribute(row.id, 'value', e.target.value)}
                        placeholder="value"
                        className="w-full px-3.5 py-2.5 rounded-lg text-[13px] bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all"
                      />

                      {/* Trash Delete Button */}
                      <button
                        type="button"
                        onClick={() => handleDeleteAttribute(row.id)}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        title={`Xóa thuộc tính ${row.key || 'này'}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Quick-Add Standard Keys Bar (appears if any standard key was removed) */}
            {missingStandardKeys.length > 0 && (
              <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-emerald-500" />
                  <span>Khôi phục key chuẩn:</span>
                </span>
                {missingStandardKeys.map((std) => (
                  <button
                    key={std.key}
                    type="button"
                    onClick={() => handleRestoreStandardAttribute(std)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 hover:text-emerald-700 dark:hover:text-emerald-400 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{std.key}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB: ROLES (Assigned Roles Management)                       */}
        {/* ============================================================ */}
        {activeTab === 'roles' && (
          <div className="mt-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  Assigned Roles ({user.roles.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Quản lý các vai trò RBAC đã gán cho người dùng. Quyền hạn của từng vai trò sẽ tự động kế thừa.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowAddRolePicker((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Assign Role</span>
              </button>
            </div>

            {/* Inline Role Picker Panel */}
            {showAddRolePicker && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1 max-w-sm">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={roleSearch}
                      onChange={(e) => setRoleSearch(e.target.value)}
                      placeholder="Tìm kiếm vai trò để gán..."
                      autoFocus
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddRolePicker(false)}
                    className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {unassignedRoles.length === 0 ? (
                  <p className="text-xs text-slate-400 py-2">
                    Không còn vai trò khả dụng nào khác để gán.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-56 overflow-y-auto">
                    {unassignedRoles.map((role) => (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => handleAssignRole(role.name)}
                        className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-600 text-left transition-all cursor-pointer group"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold font-mono text-slate-800 dark:text-slate-100">
                              {role.name}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                              {role.type}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                            {role.desc}
                          </p>
                        </div>
                        <span className="text-emerald-600 dark:text-emerald-400 text-xs font-semibold shrink-0 opacity-70 group-hover:opacity-100">
                          + Gán
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Assigned Roles Table */}
            {assignedRoleDetails.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                <Shield className="w-7 h-7 text-slate-300 dark:text-slate-600 mx-auto" />
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Người dùng hiện chưa được gán vai trò nào.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAddRolePicker(true)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Gán vai trò ngay</span>
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider">
                    <tr>
                      <th className="py-2.5 px-4">Role Name</th>
                      <th className="py-2.5 px-4">Category</th>
                      <th className="py-2.5 px-4">Mô tả nghiệp vụ</th>
                      <th className="py-2.5 px-4 text-right">Permissions</th>
                      <th className="py-2.5 px-4 text-center w-20">Gỡ bỏ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {assignedRoleDetails.map((role) => (
                      <tr key={role.name} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-mono font-bold text-slate-800 dark:text-slate-100">
                          <div className="flex items-center gap-2">
                            <Shield className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>{role.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {role.type}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                          {role.desc}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          {role.permissions.length}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveRole(role.name)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                            title={`Gỡ vai trò ${role.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB: PERMISSIONS (Effective & Direct Permissions)            */}
        {/* ============================================================ */}
        {activeTab === 'permissions' && (
          <div className="mt-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  Effective Permissions ({effectivePermissionNames.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Tổng hợp quyền kế thừa từ vai trò và quyền cấp trực tiếp (Direct Permissions) cho tài khoản.
                </p>
              </div>
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  placeholder="Tìm kiếm permission..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-4">Permission Code</th>
                    <th className="py-2.5 px-4">Module</th>
                    <th className="py-2.5 px-4">Mô tả</th>
                    <th className="py-2.5 px-4">Nguồn cấp quyền</th>
                    <th className="py-2.5 px-4 text-right">Direct Override</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {permissionsList
                    .filter((p) => {
                      const q = permSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        p.name.toLowerCase().includes(q) ||
                        p.description.toLowerCase().includes(q) ||
                        p.module.toLowerCase().includes(q)
                      );
                    })
                    .map((perm) => {
                      const isInherited = inheritedPermissionSet.has(perm.name);
                      const isDirect = directPermissionSet.has(perm.name);
                      return (
                        <tr
                          key={perm.id}
                          className={`${
                            isInherited || isDirect
                              ? 'bg-emerald-50/25 dark:bg-emerald-950/15'
                              : 'hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2.5 px-4 font-mono font-semibold text-slate-800 dark:text-slate-100">
                            <div className="flex items-center gap-1.5">
                              <KeyRound
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  isInherited || isDirect ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-600'
                                }`}
                              />
                              <span>{perm.name}</span>
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">
                            {perm.module}
                          </td>
                          <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                            {perm.description}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {isInherited && (
                                <span className="px-2 py-0.5 rounded text-[10.5px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                  Inherited (Role)
                                </span>
                              )}
                              {isDirect && (
                                <span className="px-2 py-0.5 rounded text-[10.5px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                                  Direct
                                </span>
                              )}
                              {!isInherited && !isDirect && (
                                <span className="text-slate-400 text-[11px]">Chưa cấp</span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleToggleDirectPermission(perm.name)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                isDirect
                                  ? 'border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-400'
                              }`}
                            >
                              {isDirect ? 'Thu hồi' : '+ Cấp trực tiếp'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB: SECURITY & SESSIONS                                     */}
        {/* ============================================================ */}
        {activeTab === 'security' && (
          <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Authentication & MFA Controls */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-2xs space-y-4">
              <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                Xác thực &amp; Chính sách Bảo mật
              </h3>
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">
                      Xác thực hai lớp (MFA / TOTP)
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      Bắt buộc xác thực OTP khi đăng nhập OPS Portal &amp; phê duyệt hồ sơ
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateUser(
                        { ...user, mfaEnabled: !user.mfaEnabled },
                        `Đã ${!user.mfaEnabled ? 'bật' : 'tắt'} MFA cho "${user.username}"`
                      )
                    }
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      user.mfaEnabled
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-300'
                    }`}
                  >
                    {user.mfaEnabled ? 'Đang bật' : 'Đã tắt'}
                  </button>
                </div>

                <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80">
                  <div>
                    <p className="font-semibold text-slate-800 dark:text-slate-100">
                      Identity Provider Liên kết
                    </p>
                    <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                      Nguồn xác thực tập trung: <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">{user.provider || 'SSO'}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNotify(`Đã đồng bộ thuộc tính từ ${user.provider || 'SSO'} Directory cho ${user.username}`)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Sync Directory
                  </button>
                </div>
              </div>
            </div>

            {/* Active Sessions */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
                  Phiên đăng nhập đang hoạt động ({sessions.length})
                </h3>
                {sessions.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSessions([]);
                      onNotify(`Đã thu hồi toàn bộ phiên đăng nhập của "${user.username}"`);
                    }}
                    className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Thu hồi tất cả
                  </button>
                )}
              </div>

              {sessions.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  Không có phiên đăng nhập nào đang hoạt động.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {sessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-xs"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <Monitor className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {sess.device}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                            {sess.ip} · {sess.location}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSessions((prev) => prev.filter((s) => s.id !== sess.id));
                          onNotify(`Đã đăng xuất phiên trên ${sess.device}`);
                        }}
                        className="px-2.5 py-1 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold shrink-0 cursor-pointer"
                      >
                        Revoke
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
