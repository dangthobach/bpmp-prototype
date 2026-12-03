import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Folder,
  Settings,
  Bell,
  GitBranch,
  Sparkles,
  ClipboardCheck,
  FileText,
  Box,
  Wallet,
  GitFork,
  Activity,
  PieChart,
  SlidersHorizontal,
  Clock,
  LayoutGrid,
  Megaphone,
  ChevronRight,
  ChevronDown,
  Star,
  Radio,
  Building2,
  Layers,
  Check,
  Search,
  X,
} from 'lucide-react';

export interface SidebarNavItem {
  id: string;
  moduleId: string;
  label: string;
  fullLabel?: string;
  group: 'foundation' | 'bpmp' | 'ods';
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  action?: 'endpoints';
}

interface SidebarProps {
  currentModule: string;
  onSelectModule: (module: string) => void;
  collapsed: boolean;
  onToggleCollapse: () => void;
  tenantName: string;
  onOpenEndpointsModal: () => void;
  activeWorkspace?: 'client-portal' | 'admin-console';
  onSelectWorkspace?: (workspace: 'client-portal' | 'admin-console') => void;
  onNotify?: (message: string) => void;
}

const NAV_ITEMS: SidebarNavItem[] = [
  // Foundation Services (2-column tile grid)
  {
    id: 'nav-automation',
    moduleId: 'foundation',
    label: 'Automation Tr...',
    fullLabel: 'Automation Trigger & Endpoints',
    group: 'foundation',
    icon: Wallet,
    description: 'Quản lý Automation Trigger, Webhooks & Source System Endpoints',
  },
  {
    id: 'nav-notification',
    moduleId: 'notification-service',
    label: 'Thông báo',
    fullLabel: 'Notification Service',
    group: 'foundation',
    icon: Bell,
    description: 'Quản lý kênh gửi Email, Push, Providers & Circuit Breaker',
  },
  {
    id: 'nav-rule-engine',
    moduleId: 'foundation',
    label: 'Rule Engine',
    fullLabel: 'Rule Engine & Allocation',
    group: 'foundation',
    icon: GitBranch,
    description: 'Bộ máy luật phân bổ FEEL/DMN & định tuyến tự động',
  },
  {
    id: 'nav-create-case',
    moduleId: 'client-portal',
    label: 'Tạo hồ sơ',
    fullLabel: 'Tạo hồ sơ (Client Portal)',
    group: 'foundation',
    icon: Sparkles,
    description: 'Cổng khởi tạo hồ sơ & dịch vụ Self-Service',
  },
  {
    id: 'nav-tasklist',
    moduleId: 'tasklist',
    label: 'Tasklist',
    fullLabel: 'Tasklist Inbox',
    group: 'foundation',
    icon: ClipboardCheck,
    description: 'Xử lý tác vụ End User (Claim, Approve, Sendback)',
  },
  {
    id: 'nav-template',
    moduleId: 'notification-service',
    label: 'Template',
    fullLabel: 'Template Studio',
    group: 'foundation',
    icon: FileText,
    description: 'Biên tập Handlebars/HTML template & xem trước trực tiếp',
  },
  {
    id: 'nav-mdm',
    moduleId: 'foundation',
    label: 'MDM',
    fullLabel: 'Master Data Management',
    group: 'foundation',
    icon: Box,
    description: 'Danh mục dữ liệu chủ & tham số nền tảng dùng chung',
  },

  // Nextgen BPMP (single-column list)
  {
    id: 'nav-identity',
    moduleId: 'identity',
    label: 'Identity',
    fullLabel: 'Identity & Access Management',
    group: 'bpmp',
    icon: Wallet,
    description: 'Quản lý người dùng, vai trò, quyền hạn & custom attributes',
  },
  {
    id: 'nav-modeler',
    moduleId: 'modeler',
    label: 'Modeler',
    fullLabel: 'BPMN 2.0 Modeler',
    group: 'bpmp',
    icon: GitFork,
    description: 'Thiết kế, biên dịch & deploy quy trình BPMN 2.0',
  },
  {
    id: 'nav-operation',
    moduleId: 'operation',
    label: 'Operation',
    fullLabel: 'Process Operation',
    group: 'bpmp',
    icon: Activity,
    description: 'Giám sát vận hành tiến trình & quản lý instance',
  },
  {
    id: 'nav-optimization',
    moduleId: 'optimize',
    label: 'Optimization',
    fullLabel: 'Process Optimization',
    group: 'bpmp',
    icon: PieChart,
    description: 'Phân tích thông lượng, SLA & Heatmap quy trình',
  },
  {
    id: 'nav-task-mgmt',
    moduleId: 'task-management',
    label: 'Task Management',
    fullLabel: 'Task Management & RBAC',
    group: 'bpmp',
    icon: SlidersHorizontal,
    description: 'Cấu hình hàng đợi, phân quyền Element & Work Queue',
  },

  // ODS (single-column list)
  {
    id: 'nav-batches-retail',
    moduleId: 'operation',
    label: 'Batches Retail',
    fullLabel: 'ODS Batches Retail',
    group: 'ods',
    icon: Wallet,
    description: 'Theo dõi lô hồ sơ bán lẻ & đối soát tiến trình định kỳ',
  },
  {
    id: 'nav-sanctions',
    moduleId: 'task-management',
    label: 'Kiểm soát chế tài',
    fullLabel: 'Kiểm soát chế tài & Tuân thủ',
    group: 'ods',
    icon: Wallet,
    description: 'Kiểm soát điều kiện phê duyệt, chế tài & quy tắc tuân thủ',
  },
];

interface RecentVisit {
  navId: string;
  visitedAt: string;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentModule,
  onSelectModule,
  collapsed,
  onToggleCollapse,
  tenantName,
  onOpenEndpointsModal,
  activeWorkspace = 'client-portal',
  onSelectWorkspace,
  onNotify,
}) => {
  const [selectedNavId, setSelectedNavId] = useState<string>('nav-create-case');
  const [favorites, setFavorites] = useState<string[]>(['nav-identity', 'nav-create-case']);
  const [quickFilter, setQuickFilter] = useState<string>('');
  const [showQuickSearch, setShowQuickSearch] = useState<boolean>(false);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({
    favorites: false,
    foundation: false,
    bpmp: false,
    ods: false,
  });
  const [recentVisits, setRecentVisits] = useState<RecentVisit[]>([
    { navId: 'nav-create-case', visitedAt: 'Vừa xong' },
    { navId: 'nav-identity', visitedAt: '5 phút trước' },
    { navId: 'nav-modeler', visitedAt: '18 phút trước' },
    { navId: 'nav-notification', visitedAt: '42 phút trước' },
  ]);
  const [openPopover, setOpenPopover] = useState<'recent' | 'workspace' | null>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  // Close floating popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
      }
    };
    if (openPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [openPopover]);

  // Keep active highlight synced if module/workspace changes externally (e.g. Header switcher)
  useEffect(() => {
    const activeTargetModule = activeWorkspace === 'client-portal' ? 'client-portal' : currentModule;
    const currentItem = NAV_ITEMS.find((i) => i.id === selectedNavId);
    if (!currentItem || currentItem.moduleId !== activeTargetModule) {
      const fallback = NAV_ITEMS.find((i) => i.moduleId === activeTargetModule);
      if (fallback) {
        setSelectedNavId(fallback.id);
      }
    }
  }, [activeWorkspace, currentModule, selectedNavId]);

  const toggleSection = (key: string) => {
    setCollapsedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleFavorite = (e: React.MouseEvent, navId: string) => {
    e.stopPropagation();
    setFavorites((prev) => {
      const exists = prev.includes(navId);
      const next = exists ? prev.filter((id) => id !== navId) : [...prev, navId];
      const item = NAV_ITEMS.find((i) => i.id === navId);
      if (item && onNotify) {
        onNotify(exists ? `Đã bỏ ghim "${item.fullLabel || item.label}"` : `Đã ghim "${item.fullLabel || item.label}" vào Yêu thích`);
      }
      return next;
    });
  };

  const handleSelectNav = (item: SidebarNavItem) => {
    setSelectedNavId(item.id);
    setOpenPopover(null);
    setRecentVisits((prev) => {
      const filtered = prev.filter((r) => r.navId !== item.id);
      return [{ navId: item.id, visitedAt: 'Vừa xong' }, ...filtered].slice(0, 6);
    });
    onSelectModule(item.moduleId);
  };

  const normalizedQuery = quickFilter.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    if (!normalizedQuery) return NAV_ITEMS;
    return NAV_ITEMS.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedQuery) ||
        (item.fullLabel && item.fullLabel.toLowerCase().includes(normalizedQuery)) ||
        item.description.toLowerCase().includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  const foundationItems = useMemo(() => filteredItems.filter((i) => i.group === 'foundation'), [filteredItems]);
  const bpmpItems = useMemo(() => filteredItems.filter((i) => i.group === 'bpmp'), [filteredItems]);
  const odsItems = useMemo(() => filteredItems.filter((i) => i.group === 'ods'), [filteredItems]);
  const favoriteItems = useMemo(
    () => NAV_ITEMS.filter((i) => favorites.includes(i.id)),
    [favorites]
  );

  const isNavActive = (item: SidebarNavItem) => {
    const activeTargetModule = activeWorkspace === 'client-portal' ? 'client-portal' : currentModule;
    return selectedNavId === item.id && item.moduleId === activeTargetModule;
  };

  return (
    <aside
      className={`bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col justify-between shrink-0 transition-all duration-200 z-30 relative select-none ${
        collapsed ? 'w-[68px]' : 'w-[264px]'
      }`}
    >
      {/* Top Brand Lockup */}
      <div className="px-3.5 pt-3.5 pb-2.5 shrink-0">
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'justify-between gap-2'}`}>
          <button
            type="button"
            onClick={() => {
              const home = NAV_ITEMS.find((i) => i.id === 'nav-create-case');
              if (home) handleSelectNav(home);
            }}
            className="flex items-center gap-2.5 text-left group cursor-pointer min-w-0"
            title="OPS Portal - Smart Operations, Swift Acceleration"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-400 via-teal-500 to-blue-600 flex items-center justify-center text-white shadow-xs shrink-0 transition-transform group-hover:scale-[1.03]">
              <Settings className="w-5 h-5 text-white stroke-[2.2]" />
            </div>

            {!collapsed && (
              <div className="min-w-0">
                <div className="flex items-baseline gap-1 leading-tight">
                  <span className="text-[17px] font-extrabold text-slate-900 dark:text-white tracking-tight">
                    OPS
                  </span>
                  <span className="text-[17px] font-normal text-slate-500 dark:text-slate-300 tracking-tight">
                    Portal
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 dark:text-slate-500 font-medium truncate mt-0.5">
                  Smart Operations, Swift Acceleration
                </p>
              </div>
            )}
          </button>

          {!collapsed && (
            <button
              type="button"
              onClick={() => {
                setShowQuickSearch((prev) => !prev);
                if (showQuickSearch) setQuickFilter('');
              }}
              className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                showQuickSearch
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Lọc nhanh ứng dụng trên menu"
            >
              <Search className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Optional inline quick filter */}
        {!collapsed && showQuickSearch && (
          <div className="relative mt-2.5">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={quickFilter}
              onChange={(e) => setQuickFilter(e.target.value)}
              placeholder="Lọc nhanh dịch vụ..."
              autoFocus
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
            />
            {quickFilter && (
              <button
                type="button"
                onClick={() => setQuickFilter('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Scrollable Main Navigation */}
      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-4">
        {collapsed ? (
          /* Collapsed Compact Icon Rail */
          <div className="space-y-1.5 pt-1">
            {NAV_ITEMS.filter(
              (item, idx, arr) => arr.findIndex((x) => x.moduleId === item.moduleId) === idx
            ).map((item) => {
              const active =
                (activeWorkspace === 'client-portal' && item.moduleId === 'client-portal') ||
                (activeWorkspace === 'admin-console' && currentModule === item.moduleId);
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item)}
                  title={`${item.fullLabel || item.label} — ${item.description}`}
                  className={`w-full h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer relative ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                      : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>
        ) : (
          <>
            {/* Pinned Favorites Quick Strip (only shown when user has starred items and not searching) */}
            {!normalizedQuery && favoriteItems.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection('favorites')}
                  className="w-full flex items-center justify-between px-1 py-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 cursor-pointer"
                >
                  <span className="flex items-center gap-1.5">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                    <span>Đã ghim ({favoriteItems.length})</span>
                  </span>
                  {collapsedSections.favorites ? (
                    <ChevronRight className="w-3 h-3" />
                  ) : (
                    <ChevronDown className="w-3 h-3" />
                  )}
                </button>
                {!collapsedSections.favorites && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {favoriteItems.map((item) => {
                      const active = isNavActive(item);
                      const Icon = item.icon;
                      return (
                        <button
                          key={`fav-${item.id}`}
                          type="button"
                          onClick={() => handleSelectNav(item)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-medium border transition-all cursor-pointer ${
                            active
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700 font-semibold'
                              : 'bg-slate-50/80 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border-slate-200/80 dark:border-slate-700/80 hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/30'
                          }`}
                          title={item.fullLabel || item.label}
                        >
                          <Icon className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="truncate max-w-[100px]">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 1: Foundation Services (2-Column Tile Grid) */}
            {foundationItems.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection('foundation')}
                  className="w-full flex items-center justify-between px-1 py-1.5 group cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Folder className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-[13px] font-bold text-emerald-700 dark:text-emerald-400 tracking-tight">
                      Foundation Services
                    </span>
                  </div>
                  <span className="text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {collapsedSections.foundation ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>

                {!collapsedSections.foundation && (
                  <div className="grid grid-cols-2 gap-2 mt-1.5">
                    {foundationItems.map((item) => {
                      const active = isNavActive(item);
                      const isFav = favorites.includes(item.id);
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectNav(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectNav(item);
                            }
                          }}
                          title={item.fullLabel ? `${item.fullLabel} — ${item.description}` : item.description}
                          className={`group rounded-xl border p-2.5 text-left transition-all cursor-pointer flex flex-col justify-between min-h-[76px] ${
                            active
                              ? 'bg-emerald-50/75 dark:bg-emerald-950/50 border-emerald-400 dark:border-emerald-600 shadow-2xs'
                              : 'bg-white dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 hover:bg-slate-50/70 dark:hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-1">
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                                active
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/60'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <button
                              type="button"
                              onClick={(e) => toggleFavorite(e, item.id)}
                              className={`p-0.5 rounded transition-colors cursor-pointer ${
                                isFav
                                  ? 'text-amber-400 hover:text-amber-500'
                                  : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                              }`}
                              title={isFav ? 'Bỏ ghim yêu thích' : 'Ghim vào yêu thích'}
                            >
                              <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                            </button>
                          </div>
                          <span
                            className={`text-[12px] leading-snug truncate mt-2.5 ${
                              active
                                ? 'font-semibold text-emerald-900 dark:text-emerald-200'
                                : 'font-medium text-slate-700 dark:text-slate-200'
                            }`}
                          >
                            {item.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 2: Nextgen BPMP (Single-Column List) */}
            {bpmpItems.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection('bpmp')}
                  className="w-full flex items-center justify-between px-1 py-1.5 group cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Folder className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-[13px] font-bold text-emerald-700 dark:text-emerald-400 tracking-tight">
                      Nextgen BPMP
                    </span>
                  </div>
                  <span className="text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {collapsedSections.bpmp ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>

                {!collapsedSections.bpmp && (
                  <div className="space-y-0.5 mt-1">
                    {bpmpItems.map((item) => {
                      const active = isNavActive(item);
                      const isFav = favorites.includes(item.id);
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectNav(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectNav(item);
                            }
                          }}
                          title={item.description}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-2 rounded-lg transition-all cursor-pointer group ${
                            active
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-emerald-600/85 dark:text-emerald-500/90 group-hover:text-emerald-700 dark:group-hover:text-emerald-400'
                              }`}
                            />
                            <span className="text-[13px] truncate">{item.label}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(e, item.id)}
                            className={`p-0.5 rounded transition-colors cursor-pointer shrink-0 ${
                              isFav
                                ? 'text-amber-400 hover:text-amber-500'
                                : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                            }`}
                            title={isFav ? 'Bỏ ghim yêu thích' : 'Ghim vào yêu thích'}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 3: ODS (Single-Column List) */}
            {odsItems.length > 0 && (
              <div>
                <button
                  type="button"
                  onClick={() => toggleSection('ods')}
                  className="w-full flex items-center justify-between px-1 py-1.5 group cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <Folder className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="text-[13px] font-bold text-emerald-700 dark:text-emerald-400 tracking-tight">
                      ODS
                    </span>
                  </div>
                  <span className="text-slate-300 dark:text-slate-600 group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                    {collapsedSections.ods ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </span>
                </button>

                {!collapsedSections.ods && (
                  <div className="space-y-0.5 mt-1">
                    {odsItems.map((item) => {
                      const active = isNavActive(item);
                      const isFav = favorites.includes(item.id);
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleSelectNav(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              handleSelectNav(item);
                            }
                          }}
                          title={item.description}
                          className={`w-full flex items-center justify-between gap-2 px-2 py-2 rounded-lg transition-all cursor-pointer group ${
                            active
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold'
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-emerald-600/85 dark:text-emerald-500/90 group-hover:text-emerald-700 dark:group-hover:text-emerald-400'
                              }`}
                            />
                            <span className="text-[13px] truncate">{item.label}</span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => toggleFavorite(e, item.id)}
                            className={`p-0.5 rounded transition-colors cursor-pointer shrink-0 ${
                              isFav
                                ? 'text-amber-400 hover:text-amber-500'
                                : 'text-slate-300 dark:text-slate-600 hover:text-amber-400'
                            }`}
                            title={isFav ? 'Bỏ ghim yêu thích' : 'Ghim vào yêu thích'}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {normalizedQuery && foundationItems.length === 0 && bpmpItems.length === 0 && odsItems.length === 0 && (
              <div className="py-8 text-center text-xs text-slate-400">
                Không tìm thấy mục nào khớp "{quickFilter}".
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom Utility Footer (Gần đây, Workspace, Thông báo chung) */}
      <div
        ref={popoverRef}
        className="border-t border-slate-200/80 dark:border-slate-800 px-3 py-2.5 space-y-0.5 shrink-0 relative"
      >
        {/* Gần đây (Recents Flyout) */}
        <button
          type="button"
          onClick={() => setOpenPopover((prev) => (prev === 'recent' ? null : 'recent'))}
          title="Truy cập gần đây"
          className={`w-full flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
            openPopover === 'recent'
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <span className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
            {!collapsed && <span>Gần đây</span>}
          </span>
          {!collapsed && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
        </button>

        {/* Workspace Switcher */}
        <button
          type="button"
          onClick={() => setOpenPopover((prev) => (prev === 'workspace' ? null : 'workspace'))}
          title={`Workspace hiện tại: ${activeWorkspace === 'client-portal' ? 'Client Portal' : 'Admin Console'} (${tenantName})`}
          className={`w-full flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
            openPopover === 'workspace'
              ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <LayoutGrid className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
            {!collapsed && <span className="truncate">Workspace</span>}
          </span>
          {!collapsed && (
            <span className="text-[10.5px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
              {tenantName}
            </span>
          )}
        </button>

        {/* Thông báo chung */}
        <button
          type="button"
          onClick={() => {
            setOpenPopover(null);
            const notif = NAV_ITEMS.find((i) => i.id === 'nav-notification');
            if (notif) handleSelectNav(notif);
          }}
          title="Thông báo chung & Notification Service"
          className={`w-full flex items-center ${
            collapsed ? 'justify-center' : 'justify-between'
          } px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/80 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer`}
        >
          <span className="flex items-center gap-2.5">
            <Megaphone className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
            {!collapsed && <span>Thông báo chung</span>}
          </span>
        </button>

        {/* Floating Popover: Recents */}
        {openPopover === 'recent' && (
          <div className="absolute left-full bottom-3 ml-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-2 z-50">
            <div className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Truy cập gần đây
              </span>
              <span className="text-[10px] font-mono text-slate-400">{recentVisits.length}</span>
            </div>
            <div className="mt-1 space-y-0.5">
              {recentVisits.map((visit) => {
                const item = NAV_ITEMS.find((n) => n.id === visit.navId);
                if (!item) return null;
                const Icon = item.icon;
                return (
                  <button
                    key={visit.navId}
                    type="button"
                    onClick={() => handleSelectNav(item)}
                    className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Icon className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                        {item.fullLabel || item.label}
                      </span>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">{visit.visitedAt}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Floating Popover: Workspace & System Endpoints */}
        {openPopover === 'workspace' && (
          <div className="absolute left-full bottom-3 ml-2 w-64 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl p-2 z-50 space-y-1">
            <div className="px-2.5 py-1.5 border-b border-slate-100 dark:border-slate-800">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Không gian làm việc
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Tenant: <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">{tenantName}</span>
              </p>
            </div>
            {onSelectWorkspace && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onSelectWorkspace('client-portal');
                    setOpenPopover(null);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeWorkspace === 'client-portal'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Client Portal (Self-Service)</span>
                  </span>
                  {activeWorkspace === 'client-portal' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectWorkspace('admin-console');
                    setOpenPopover(null);
                  }}
                  className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    activeWorkspace === 'admin-console'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Layers className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Admin / DevOps Console</span>
                  </span>
                  {activeWorkspace === 'admin-console' && <Check className="w-3.5 h-3.5 text-emerald-600" />}
                </button>
              </>
            )}
            <div className="pt-1 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  onOpenEndpointsModal();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5 text-emerald-600" />
                <span>Source System Endpoints</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpenPopover(null);
                  onToggleCollapse();
                }}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <span>{collapsed ? 'Mở rộng thanh điều hướng' : 'Thu gọn thanh điều hướng'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
