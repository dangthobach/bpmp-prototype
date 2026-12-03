import React, { useState, useMemo } from 'react';
import { TaskItem } from '../../types/bpm';
import { INITIAL_TASKS, TASKLIST_PRODUCT_CATALOG } from '../../data/mockBpmData';
import { TaskProcessingDrawer, TaskHistoryDrawer } from './TaskActionDrawers';
import {
  Search,
  Folder,
  FolderOpen,
  ClipboardList,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  PanelLeft,
  Trash2,
  RotateCcw,
  History,
  Download,
  Lock,
  Unlock,
  PenLine,
  ChevronsUpDown,
  ChevronsLeft,
  ChevronLeft,
  ChevronsRight,
  Calendar,
  X,
  CheckCircle2,
  Ban,
  UserCheck,
  Layers,
  FileCode2,
} from 'lucide-react';

interface TasklistModuleProps {
  currentUsername: string;
  onTaskCompleted: (task: TaskItem, decision: 'APPROVE' | 'REJECT' | 'SENDBACK') => void;
}

type ScopeSelection =
  | { type: 'my' }
  | { type: 'all' }
  | { type: 'product'; productCode: string }
  | { type: 'application'; productCode: string; applicationCode: string };

type SortField =
  | 'recordCode'
  | 'customerCode'
  | 'customerName'
  | 'branchCode'
  | 'branchName'
  | 'taskName'
  | 'createdBy'
  | 'startedAt';

export const TasklistModule: React.FC<TasklistModuleProps> = ({
  currentUsername,
  onTaskCompleted,
}) => {
  const [tasks, setTasks] = useState<TaskItem[]>(INITIAL_TASKS);
  const [showCatalogMenu, setShowCatalogMenu] = useState<boolean>(true);
  const [catalogSearch, setCatalogSearch] = useState<string>('');
  const [catalogMode, setCatalogMode] = useState<'all' | 'product' | 'application'>('all');
  const [expandedProducts, setExpandedProducts] = useState<Record<string, boolean>>({
    NCLOS_GROUP: true,
  });
  const [scope, setScope] = useState<ScopeSelection>({ type: 'my' });

  // Filter Card State
  const [filterOpen, setFilterOpen] = useState<boolean>(true);
  const [selectedProcessFilter, setSelectedProcessFilter] = useState<string>('ALL');
  const [selectedStepFilter, setSelectedStepFilter] = useState<string>('ALL');
  const [timeTypeFilter, setTimeTypeFilter] = useState<string>('created');
  const [dateRangePreset, setDateRangePreset] = useState<string>('ALL');
  const [keywordSearch, setKeywordSearch] = useState<string>('');
  const [includeCompleted, setIncludeCompleted] = useState<boolean>(false);

  // Table Sort, Selection & Pagination
  const [sortField, setSortField] = useState<SortField>('startedAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Drawers & Feedback
  const [processingTaskId, setProcessingTaskId] = useState<string | null>(null);
  const [historyTaskId, setHistoryTaskId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  // Counts per Product & Application for live directory badges
  const activeTaskPool = useMemo(
    () => (includeCompleted ? tasks : tasks.filter((t) => t.status !== 'COMPLETED')),
    [tasks, includeCompleted]
  );

  const myTasksCount = useMemo(
    () => activeTaskPool.filter((t) => t.assignee === currentUsername).length,
    [activeTaskPool, currentUsername]
  );

  const productTaskCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    activeTaskPool.forEach((t) => {
      if (t.productCode) counts[t.productCode] = (counts[t.productCode] || 0) + 1;
    });
    return counts;
  }, [activeTaskPool]);

  const applicationTaskCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    activeTaskPool.forEach((t) => {
      if (t.applicationCode) counts[t.applicationCode] = (counts[t.applicationCode] || 0) + 1;
    });
    return counts;
  }, [activeTaskPool]);

  // Filtered Product/Application Tree
  const filteredCatalog = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return TASKLIST_PRODUCT_CATALOG;
    return TASKLIST_PRODUCT_CATALOG.map((prod) => {
      const prodMatches =
        prod.name.toLowerCase().includes(q) ||
        prod.code.toLowerCase().includes(q) ||
        prod.description.toLowerCase().includes(q);
      const matchingApps = prod.applications.filter(
        (app) =>
          app.name.toLowerCase().includes(q) ||
          app.code.toLowerCase().includes(q) ||
          app.processKey.toLowerCase().includes(q)
      );
      if (prodMatches) return prod;
      if (matchingApps.length > 0) return { ...prod, applications: matchingApps };
      return null;
    }).filter((item): item is (typeof TASKLIST_PRODUCT_CATALOG)[number] => item !== null);
  }, [catalogSearch]);

  // Flat Applications list when user switches directory tab to "Application"
  const flatApplications = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const list: Array<{
      productCode: string;
      productName: string;
      code: string;
      name: string;
      processKey: string;
    }> = [];
    TASKLIST_PRODUCT_CATALOG.forEach((prod) => {
      prod.applications.forEach((app) => {
        if (
          !q ||
          app.name.toLowerCase().includes(q) ||
          app.code.toLowerCase().includes(q) ||
          prod.name.toLowerCase().includes(q)
        ) {
          list.push({
            productCode: prod.code,
            productName: prod.name,
            ...app,
          });
        }
      });
    });
    return list;
  }, [catalogSearch]);

  // Dynamic Dropdown Options scoped to current Product/Application
  const availableProcessOptions = useMemo(() => {
    if (scope.type === 'product') {
      const prod = TASKLIST_PRODUCT_CATALOG.find((p) => p.code === scope.productCode);
      return prod ? prod.applications : [];
    }
    if (scope.type === 'application') {
      const prod = TASKLIST_PRODUCT_CATALOG.find((p) => p.code === scope.productCode);
      return prod ? prod.applications.filter((a) => a.code === scope.applicationCode) : [];
    }
    return TASKLIST_PRODUCT_CATALOG.flatMap((p) => p.applications);
  }, [scope]);

  const availableStepOptions = useMemo(() => {
    const steps = new Set<string>();
    tasks.forEach((t) => {
      if (selectedProcessFilter !== 'ALL' && t.applicationCode !== selectedProcessFilter && t.processKey !== selectedProcessFilter) {
        return;
      }
      if (t.taskName) steps.add(t.taskName);
    });
    return Array.from(steps);
  }, [tasks, selectedProcessFilter]);

  // Main Filtered & Sorted Tasks
  const filteredTasks = useMemo(() => {
    return activeTaskPool.filter((task) => {
      // 1. Directory Scope (My / All / Product / Application)
      if (scope.type === 'my' && task.assignee !== currentUsername) return false;
      if (scope.type === 'product' && task.productCode !== scope.productCode) return false;
      if (
        scope.type === 'application' &&
        (task.productCode !== scope.productCode || task.applicationCode !== scope.applicationCode)
      ) {
        return false;
      }

      // 2. Process / Application dropdown filter
      if (
        selectedProcessFilter !== 'ALL' &&
        task.applicationCode !== selectedProcessFilter &&
        task.processKey !== selectedProcessFilter
      ) {
        return false;
      }

      // 3. Step filter
      if (selectedStepFilter !== 'ALL' && task.taskName !== selectedStepFilter) {
        return false;
      }

      // 4. Keyword search
      const q = keywordSearch.trim().toLowerCase();
      if (q) {
        const hit =
          task.recordCode.toLowerCase().includes(q) ||
          (task.customerCode || '').toLowerCase().includes(q) ||
          task.customerName.toLowerCase().includes(q) ||
          (task.branchCode || '').toLowerCase().includes(q) ||
          (task.branchName || '').toLowerCase().includes(q) ||
          task.taskName.toLowerCase().includes(q) ||
          (task.assignee || '').toLowerCase().includes(q);
        if (!hit) return false;
      }

      // 5. Date preset filter (simulated cleanly for UX)
      if (dateRangePreset === 'TODAY' && !task.startedAt.startsWith('19/05') && !task.startedAt.startsWith('12/11')) {
        return false;
      }
      if (dateRangePreset === 'SLA_URGENT' && task.slaHours > 12) {
        return false;
      }

      return true;
    });
  }, [
    activeTaskPool,
    scope,
    currentUsername,
    selectedProcessFilter,
    selectedStepFilter,
    keywordSearch,
    dateRangePreset,
  ]);

  const sortedTasks = useMemo(() => {
    return [...filteredTasks].sort((a, b) => {
      const valA = String((a as any)[sortField] || '').toLowerCase();
      const valB = String((b as any)[sortField] || '').toLowerCase();
      const cmp = valA.localeCompare(valB);
      return sortDir === 'asc' ? cmp : -cmp;
    });
  }, [filteredTasks, sortField, sortDir]);

  // Pagination slice
  const totalPages = Math.max(1, Math.ceil(sortedTasks.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTasks = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedTasks.slice(start, start + pageSize);
  }, [sortedTasks, safePage, pageSize]);

  const rangeStart = sortedTasks.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(safePage * pageSize, sortedTasks.length);

  // Selection helpers
  const isAllOnPageSelected =
    paginatedTasks.length > 0 && paginatedTasks.every((t) => selectedTaskIds.includes(t.id));

  const toggleSelectAllOnPage = () => {
    if (isAllOnPageSelected) {
      const pageIds = new Set(paginatedTasks.map((t) => t.id));
      setSelectedTaskIds((prev) => prev.filter((id) => !pageIds.has(id)));
    } else {
      setSelectedTaskIds((prev) => Array.from(new Set([...prev, ...paginatedTasks.map((t) => t.id)])));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedTaskIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Sort handler
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  // Task workflow actions
  const handleClaimTask = (task: TaskItem) => {
    const now = '19/05/2026 15:05:12';
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              assignee: currentUsername,
              status: 'ASSIGNED',
              history: [
                ...(t.history || []),
                {
                  id: `h_${Date.now()}`,
                  timestamp: now,
                  actor: currentUsername,
                  stepName: t.taskName,
                  action: 'CLAIM',
                  note: `Tiếp nhận xử lý từ hàng đợi ${t.productName || t.processKey}`,
                },
              ],
            }
          : t
      )
    );
    showToast(`Đã nhận xử lý hồ sơ ${task.recordCode}`);
  };

  const handleUnclaimTask = (task: TaskItem) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, assignee: null, status: 'UNASSIGNED' } : t))
    );
    showToast(`Đã trả hồ sơ ${task.recordCode} về hàng đợi chung`);
  };

  const handleSubmitDecision = (
    task: TaskItem,
    decision: 'APPROVE' | 'REJECT' | 'SENDBACK',
    note: string
  ) => {
    const now = '19/05/2026 15:10:00';
    setTasks((prev) =>
      prev.map((t) =>
        t.id === task.id
          ? {
              ...t,
              status: 'COMPLETED',
              history: [
                ...(t.history || []),
                {
                  id: `h_${Date.now()}`,
                  timestamp: now,
                  actor: currentUsername,
                  stepName: t.taskName,
                  action: decision,
                  note:
                    note.trim() ||
                    (decision === 'APPROVE'
                      ? 'Phê duyệt & chuyển bước tiếp theo'
                      : decision === 'REJECT'
                      ? 'Từ chối hồ sơ'
                      : 'Yêu cầu bổ sung chứng từ'),
                },
              ],
            }
          : t
      )
    );
    onTaskCompleted(task, decision);
    setProcessingTaskId(null);
    const label =
      decision === 'APPROVE' ? 'Phê duyệt' : decision === 'REJECT' ? 'Từ chối' : 'Trả bổ sung';
    showToast(`Đã ${label} hồ sơ ${task.recordCode} thành công`);
  };

  const handleBulkDecision = (decision: 'APPROVE' | 'REJECT') => {
    if (selectedTaskIds.length === 0) return;
    const targets = tasks.filter((t) => selectedTaskIds.includes(t.id) && t.status !== 'COMPLETED');
    setTasks((prev) =>
      prev.map((t) => (selectedTaskIds.includes(t.id) ? { ...t, status: 'COMPLETED' } : t))
    );
    targets.forEach((t) => onTaskCompleted(t, decision));
    setSelectedTaskIds([]);
    showToast(
      `Đã ${decision === 'APPROVE' ? 'phê duyệt' : 'từ chối'} hàng loạt ${targets.length} hồ sơ`
    );
  };

  const handleBulkClaim = () => {
    const count = tasks.filter(
      (t) => selectedTaskIds.includes(t.id) && !t.assignee && t.status !== 'COMPLETED'
    ).length;
    if (count === 0) {
      showToast('Các hồ sơ đang chọn đều đã có người xử lý.');
      return;
    }
    setTasks((prev) =>
      prev.map((t) =>
        selectedTaskIds.includes(t.id) && !t.assignee && t.status !== 'COMPLETED'
          ? { ...t, assignee: currentUsername, status: 'ASSIGNED' }
          : t
      )
    );
    setSelectedTaskIds([]);
    showToast(`Đã nhận xử lý ${count} hồ sơ từ hàng đợi`);
  };

  const handleResetFilters = () => {
    setSelectedProcessFilter('ALL');
    setSelectedStepFilter('ALL');
    setTimeTypeFilter('created');
    setDateRangePreset('ALL');
    setKeywordSearch('');
    setCurrentPage(1);
    showToast('Đã đặt lại toàn bộ điều kiện lọc');
  };

  const handleClearCache = () => {
    setSelectedTaskIds([]);
    setCurrentPage(1);
    showToast('Đã xóa cache truy vấn và đồng bộ danh sách hồ sơ mới nhất');
  };

  const handleExportCsv = () => {
    const rowsToExport =
      selectedTaskIds.length > 0
        ? sortedTasks.filter((t) => selectedTaskIds.includes(t.id))
        : sortedTasks;
    const headers = [
      'STT',
      'Ma Ho So',
      'Product',
      'Application',
      'Ma Khach Hang',
      'Ten Khach Hang',
      'Ma Chi Nhanh',
      'Ten Chi Nhanh',
      'Buoc Hien Tai',
      'Nguoi Xu Ly',
      'Nguoi Tao',
      'Thoi Gian Tao',
    ];
    const csvLines = [
      headers.join(','),
      ...rowsToExport.map((t, idx) =>
        [
          idx + 1,
          `"${t.recordCode}"`,
          `"${t.productName || ''}"`,
          `"${t.applicationName || ''}"`,
          `"${t.customerCode || ''}"`,
          `"${t.customerName}"`,
          `"${t.branchCode || ''}"`,
          `"${t.branchName || ''}"`,
          `"${t.taskName}"`,
          `"${t.assignee || ''}"`,
          `"${t.createdBy || ''}"`,
          `"${t.startedAt}"`,
        ].join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${csvLines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `tasklist_export_${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Đã tải xuống ${rowsToExport.length} hồ sơ (CSV)`);
  };

  const currentScopeLabel = useMemo(() => {
    if (scope.type === 'my') return 'Hồ sơ của tôi';
    if (scope.type === 'all') return 'Tất cả Product & Application';
    const prod = TASKLIST_PRODUCT_CATALOG.find((p) => p.code === scope.productCode);
    if (scope.type === 'product') return `Product: ${prod?.name || scope.productCode}`;
    const app = prod?.applications.find((a) => a.code === scope.applicationCode);
    return `${prod?.name || scope.productCode} / ${app?.name || scope.applicationCode}`;
  }, [scope]);

  const processingTask = processingTaskId ? tasks.find((t) => t.id === processingTaskId) || null : null;
  const historyTask = historyTaskId ? tasks.find((t) => t.id === historyTaskId) || null : null;

  const renderSortButton = (label: string, field: SortField) => (
    <button
      type="button"
      onClick={() => handleSort(field)}
      className="inline-flex items-center gap-1 text-left font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer group"
    >
      <span>{label}</span>
      <ChevronsUpDown
        className={`w-3 h-3 shrink-0 transition-colors ${
          sortField === field ? 'text-emerald-600' : 'text-slate-300 dark:text-slate-600 group-hover:text-slate-500'
        }`}
      />
    </button>
  );

  return (
    <div className="flex-1 flex h-[calc(100vh-3.5rem)] overflow-hidden bg-slate-50/70 dark:bg-slate-950 select-none relative">
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-60 bg-slate-900/95 dark:bg-slate-800 text-white px-4 py-2.5 rounded-xl shadow-xl border border-slate-700/60 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* ================================================================ */}
      {/* LEFT DIRECTORY PANEL: Hồ sơ của tôi + Product / Application Tree */}
      {/* ================================================================ */}
      {showCatalogMenu && (
        <aside className="w-[248px] shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 flex flex-col overflow-hidden">
          {/* Search Input & Mode Toggle */}
          <div className="p-3 border-b border-slate-100 dark:border-slate-800/80 space-y-2 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={catalogSearch}
                onChange={(e) => setCatalogSearch(e.target.value)}
                placeholder="Tìm kiếm danh mục..."
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
              {catalogSearch && (
                <button
                  type="button"
                  onClick={() => setCatalogSearch('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Clean Query Dimension Switch: Product Tree vs Flat Applications */}
            <div className="grid grid-cols-3 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setCatalogMode('all')}
                className={`py-1 rounded-md transition-all cursor-pointer ${
                  catalogMode === 'all'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                }`}
              >
                Cây thư mục
              </button>
              <button
                type="button"
                onClick={() => setCatalogMode('product')}
                className={`py-1 rounded-md transition-all cursor-pointer ${
                  catalogMode === 'product'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                }`}
              >
                Product
              </button>
              <button
                type="button"
                onClick={() => setCatalogMode('application')}
                className={`py-1 rounded-md transition-all cursor-pointer ${
                  catalogMode === 'application'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                }`}
              >
                Application
              </button>
            </div>
          </div>

          {/* Directory List */}
          <div className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
            {/* Hồ sơ của tôi (Primary pinned item matching screenshot) */}
            <button
              type="button"
              onClick={() => {
                setScope({ type: 'my' });
                setSelectedProcessFilter('ALL');
                setSelectedStepFilter('ALL');
                setCurrentPage(1);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                scope.type === 'my'
                  ? 'bg-blue-50/90 dark:bg-emerald-950/60 text-blue-600 dark:text-emerald-300 font-semibold'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <ClipboardList
                  className={`w-4 h-4 shrink-0 ${
                    scope.type === 'my'
                      ? 'text-blue-600 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span className="truncate">Hồ sơ của tôi</span>
              </span>
              <span
                className={`text-[11px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                  scope.type === 'my'
                    ? 'bg-blue-100/80 dark:bg-emerald-900/70 text-blue-700 dark:text-emerald-300'
                    : 'text-slate-400'
                }`}
              >
                {myTasksCount}
              </span>
            </button>

            {/* Tất cả hồ sơ (All Products & Applications) */}
            <button
              type="button"
              onClick={() => {
                setScope({ type: 'all' });
                setSelectedProcessFilter('ALL');
                setSelectedStepFilter('ALL');
                setCurrentPage(1);
              }}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-[12.5px] transition-colors cursor-pointer ${
                scope.type === 'all'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 font-medium'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Layers className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="truncate">Tất cả danh mục</span>
              </span>
              <span className="text-[11px] font-mono text-slate-400">{activeTaskPool.length}</span>
            </button>

            <div className="my-2 border-t border-slate-100 dark:border-slate-800" />

            {/* Mode: Flat Application Directory */}
            {catalogMode === 'application' ? (
              <div className="space-y-0.5">
                {flatApplications.map((app) => {
                  const isActive =
                    scope.type === 'application' && scope.applicationCode === app.code;
                  const count = applicationTaskCounts[app.code] || 0;
                  return (
                    <button
                      key={app.code}
                      type="button"
                      onClick={() => {
                        setScope({
                          type: 'application',
                          productCode: app.productCode,
                          applicationCode: app.code,
                        });
                        setSelectedProcessFilter(app.code);
                        setSelectedStepFilter('ALL');
                        setCurrentPage(1);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileCode2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="truncate leading-tight">{app.name}</p>
                          <p className="text-[10px] text-slate-400 truncate">{app.productName}</p>
                        </div>
                      </div>
                      {count > 0 && (
                        <span className="text-[10.5px] font-mono font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                          {count}
                        </span>
                      )}
                    </button>
                  );
                })}
                {flatApplications.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Không tìm thấy Application phù hợp.
                  </p>
                )}
              </div>
            ) : (
              /* Mode: Product Folder Tree (with expandable Applications) */
              <div className="divide-y divide-slate-100/70 dark:divide-slate-800/50">
                {filteredCatalog.map((prod) => {
                  const isProductSelected =
                    scope.type === 'product' && scope.productCode === prod.code;
                  const isExpanded =
                    catalogMode === 'all' &&
                    (Boolean(expandedProducts[prod.code]) || catalogSearch.trim().length > 0);
                  const count = productTaskCounts[prod.code] || 0;

                  return (
                    <div key={prod.code} className="py-0.5">
                      <div
                        className={`flex items-center justify-between gap-1 px-2.5 py-2 rounded-lg transition-colors cursor-pointer group ${
                          isProductSelected
                            ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold'
                            : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 font-medium'
                        }`}
                        onClick={() => {
                          setScope({ type: 'product', productCode: prod.code });
                          setSelectedProcessFilter('ALL');
                          setSelectedStepFilter('ALL');
                          setCurrentPage(1);
                          if (catalogMode === 'all') {
                            setExpandedProducts((prev) => ({
                              ...prev,
                              [prod.code]: !prev[prod.code],
                            }));
                          }
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {isExpanded ? (
                            <FolderOpen
                              className={`w-4 h-4 shrink-0 ${
                                isProductSelected
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            />
                          ) : (
                            <Folder
                              className={`w-4 h-4 shrink-0 ${
                                isProductSelected
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-slate-600 dark:text-slate-400'
                              }`}
                            />
                          )}
                          <span className="text-[12.5px] truncate">{prod.name}</span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {count > 0 && (
                            <span
                              className={`text-[10.5px] font-mono font-semibold px-1.5 py-0.5 rounded ${
                                isProductSelected
                                  ? 'bg-emerald-100 dark:bg-emerald-900/70 text-emerald-800 dark:text-emerald-300'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                          {catalogMode === 'all' && (
                            <ChevronRight
                              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                                isExpanded ? 'rotate-90 text-emerald-600' : ''
                              }`}
                            />
                          )}
                        </div>
                      </div>

                      {/* Child Applications inside expanded Product */}
                      {isExpanded && prod.applications.length > 0 && (
                        <div className="pl-6 pr-1 pt-0.5 pb-1.5 space-y-0.5">
                          {prod.applications.map((app) => {
                            const isAppSelected =
                              scope.type === 'application' &&
                              scope.productCode === prod.code &&
                              scope.applicationCode === app.code;
                            const appCount = applicationTaskCounts[app.code] || 0;
                            return (
                              <button
                                key={app.code}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setScope({
                                    type: 'application',
                                    productCode: prod.code,
                                    applicationCode: app.code,
                                  });
                                  setSelectedProcessFilter(app.code);
                                  setSelectedStepFilter('ALL');
                                  setCurrentPage(1);
                                }}
                                className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[12px] text-left transition-colors cursor-pointer ${
                                  isAppSelected
                                    ? 'bg-blue-50 dark:bg-emerald-950/50 text-blue-700 dark:text-emerald-300 font-semibold'
                                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100/70 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                                }`}
                              >
                                <span className="truncate">{app.name}</span>
                                {appCount > 0 && (
                                  <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                    {appCount}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
                {filteredCatalog.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-6">
                    Không tìm thấy danh mục nào khớp "{catalogSearch}".
                  </p>
                )}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* ================================================================ */}
      {/* RIGHT MAIN WORKSPACE: Filter Card + Action Toolbar + Data Table  */}
      {/* ================================================================ */}
      <div className="flex-1 flex flex-col overflow-hidden p-3.5 gap-3 min-w-0">
        {/* Top Collapsible Filter & Action Card (Matches reference screenshot) */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-2xs shrink-0">
          {/* Card Header */}
          <div className="px-4 py-2.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="text-[13px] font-bold text-slate-800 dark:text-slate-100">
                Bộ lọc
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70 truncate">
                {currentScopeLabel}
              </span>
              {includeCompleted && (
                <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                  Bao gồm hồ sơ đã hoàn thành
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setFilterOpen((prev) => !prev)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title={filterOpen ? 'Thu gọn bộ lọc' : 'Mở rộng bộ lọc'}
            >
              {filterOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>

          {/* 4-Column Filter Fields */}
          {filterOpen && (
            <div className="px-4 pt-3.5 pb-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 border-b border-slate-100 dark:border-slate-800/80">
              {/* Field 1: Loại quy trình (Application / Process) */}
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Loại quy trình / Application
                </label>
                <select
                  value={selectedProcessFilter}
                  onChange={(e) => {
                    setSelectedProcessFilter(e.target.value);
                    setSelectedStepFilter('ALL');
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 cursor-pointer"
                >
                  <option value="ALL">Chọn quy trình (Tất cả)</option>
                  {availableProcessOptions.map((app) => (
                    <option key={app.code} value={app.code}>
                      {app.name} ({app.processKey})
                    </option>
                  ))}
                </select>
              </div>

              {/* Field 2: Bước */}
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Bước
                </label>
                <select
                  value={selectedStepFilter}
                  onChange={(e) => {
                    setSelectedStepFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 cursor-pointer"
                >
                  <option value="ALL">Tất cả</option>
                  {availableStepOptions.map((step) => (
                    <option key={step} value={step}>
                      {step}
                    </option>
                  ))}
                </select>
              </div>

              {/* Field 3: Loại thời gian */}
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Loại thời gian
                </label>
                <div className="relative">
                  <select
                    value={timeTypeFilter}
                    onChange={(e) => setTimeTypeFilter(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 cursor-pointer"
                  >
                    <option value="created">Thời gian tạo hồ sơ</option>
                    <option value="sla">Thời hạn SLA</option>
                    <option value="updated">Cập nhật gần nhất</option>
                  </select>
                </div>
              </div>

              {/* Field 4: Từ ngày - Đến ngày / Tìm nhanh */}
              <div>
                <label className="block text-[12px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Từ ngày – Đến ngày
                </label>
                <div className="relative">
                  <select
                    value={dateRangePreset}
                    onChange={(e) => {
                      setDateRangePreset(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full pl-3 pr-8 py-2 text-xs bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 cursor-pointer appearance-none"
                  >
                    <option value="ALL">Chọn khoảng ngày (Tất cả)</option>
                    <option value="TODAY">Hôm nay &amp; Gần nhất</option>
                    <option value="SLA_URGENT">Sắp đến hạn SLA (&le; 12h)</option>
                  </select>
                  <Calendar className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>
          )}

          {/* Action Toolbar Strip (Menu, Xóa Cache | Search input | Tìm kiếm, Đặt lại, Lịch sử, Tải xuống) */}
          <div className="px-4 py-2.5 flex items-center justify-between flex-wrap gap-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowCatalogMenu((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                  showCatalogMenu
                    ? 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                    : 'border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                }`}
                title={showCatalogMenu ? 'Ẩn danh mục Product / Application' : 'Hiện danh mục Product / Application'}
              >
                <PanelLeft className="w-3.5 h-3.5" />
                <span>Menu</span>
              </button>

              <button
                type="button"
                onClick={handleClearCache}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-slate-500" />
                <span>Xóa Cache</span>
              </button>

              {/* Inline quick record / customer keyword filter */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={keywordSearch}
                  onChange={(e) => {
                    setKeywordSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Tìm mã hồ sơ, khách hàng, chi nhánh..."
                  className="w-56 lg:w-64 pl-8 pr-7 py-1.5 text-xs bg-slate-50/80 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
                />
                {keywordSearch && (
                  <button
                    type="button"
                    onClick={() => setKeywordSearch('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setCurrentPage(1);
                  showToast(`Đã truy vấn ${sortedTasks.length} hồ sơ phù hợp`);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Tìm kiếm</span>
              </button>

              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Đặt lại</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIncludeCompleted((prev) => !prev);
                  setCurrentPage(1);
                }}
                className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer ${
                  includeCompleted
                    ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
                title={includeCompleted ? 'Ẩn hồ sơ đã hoàn thành' : 'Hiển thị cả hồ sơ đã hoàn thành'}
              >
                <History className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Tải xuống</span>
              </button>
            </div>
          </div>
        </div>

        {/* Clean Data Table Card */}
        <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-xl shadow-2xs flex flex-col overflow-hidden min-h-0">
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50/90 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-10">
                <tr className="text-[12px] text-slate-700 dark:text-slate-200">
                  <th className="py-3 px-3 w-10 text-center border-r border-slate-100 dark:border-slate-800">
                    <input
                      type="checkbox"
                      checked={isAllOnPageSelected}
                      onChange={toggleSelectAllOnPage}
                      className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                  </th>
                  <th className="py-3 px-3 w-14 font-semibold border-r border-slate-100 dark:border-slate-800">
                    STT
                  </th>
                  <th className="py-3 px-3.5 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                    {renderSortButton('Mã hồ sơ', 'recordCode')}
                  </th>
                  <th className="py-3 px-3.5 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                    {renderSortButton('Mã khách hàng', 'customerCode')}
                  </th>
                  <th className="py-3 px-3.5 min-w-[160px] border-r border-slate-100 dark:border-slate-800">
                    {renderSortButton('Tên khách hàng', 'customerName')}
                  </th>
                  <th className="py-3 px-3.5 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                    {renderSortButton('Mã chi nhánh', 'branchCode')}
                  </th>
                  <th className="py-3 px-3.5 min-w-[140px] border-r border-slate-100 dark:border-slate-800">
                    {renderSortButton('Tên chi nhánh', 'branchName')}
                  </th>
                  <th className="py-3 px-3.5 min-w-[130px] border-r border-slate-100 dark:border-slate-800">
                    {renderSortButton('Bước hiện tại', 'taskName')}
                  </th>
                  <th className="py-3 px-3.5 whitespace-nowrap font-semibold border-r border-slate-100 dark:border-slate-800">
                    Người xử lý
                  </th>
                  <th className="py-3 px-3.5 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                    {renderSortButton('Người tạo', 'createdBy')}
                  </th>
                  <th className="py-3 px-3.5 whitespace-nowrap border-r border-slate-100 dark:border-slate-800">
                    {renderSortButton('Thời gian tạo', 'startedAt')}
                  </th>
                  <th className="py-3 px-3 text-center whitespace-nowrap font-semibold w-24">
                    Hành động
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/90 text-slate-700 dark:text-slate-200">
                {paginatedTasks.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="py-14 text-center text-slate-400">
                      <div className="space-y-1.5">
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Không có hồ sơ nào phù hợp trong phạm vi "{currentScopeLabel}".
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setScope({ type: 'all' });
                            handleResetFilters();
                          }}
                          className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                        >
                          Xem tất cả hồ sơ trên toàn hệ thống
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedTasks.map((task, idx) => {
                    const rowIndex = rangeStart + idx;
                    const isChecked = selectedTaskIds.includes(task.id);
                    const isLocked = Boolean(task.assignee);
                    return (
                      <tr
                        key={task.id}
                        className={`transition-colors ${
                          isChecked
                            ? 'bg-emerald-50/55 dark:bg-emerald-950/30'
                            : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-3 text-center border-r border-slate-100/80 dark:border-slate-800/70">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectRow(task.id)}
                            className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                          />
                        </td>

                        {/* STT + Lock indicator */}
                        <td className="py-3 px-3 whitespace-nowrap font-mono text-[12px] border-r border-slate-100/80 dark:border-slate-800/70">
                          <div className="flex items-center gap-1.5">
                            {isLocked ? (
                              <Lock
                                className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0"
                                aria-label="Đã nhận xử lý"
                              />
                            ) : (
                              <Unlock
                                className="w-3 h-3 text-slate-300 dark:text-slate-600 shrink-0"
                                aria-label="Chưa có người nhận"
                              />
                            )}
                            <span>{rowIndex}</span>
                          </div>
                        </td>

                        {/* Mã hồ sơ */}
                        <td className="py-3 px-3.5 whitespace-nowrap border-r border-slate-100/80 dark:border-slate-800/70">
                          <button
                            type="button"
                            onClick={() => setProcessingTaskId(task.id)}
                            className="font-mono font-medium text-slate-800 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-400 hover:underline text-left cursor-pointer block"
                          >
                            {task.recordCode}
                          </button>
                          <span className="text-[10.5px] text-slate-400 block mt-0.5">
                            {task.productName || task.processKey}
                            {task.applicationName ? ` · ${task.processKey}` : ''}
                          </span>
                        </td>

                        {/* Mã khách hàng */}
                        <td className="py-3 px-3.5 whitespace-nowrap font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100/80 dark:border-slate-800/70">
                          {task.customerCode || '—'}
                        </td>

                        {/* Tên khách hàng */}
                        <td className="py-3 px-3.5 max-w-[210px] border-r border-slate-100/80 dark:border-slate-800/70">
                          <span className="block truncate font-medium text-slate-800 dark:text-slate-100" title={task.customerName}>
                            {task.customerName}
                          </span>
                        </td>

                        {/* Mã chi nhánh */}
                        <td className="py-3 px-3.5 whitespace-nowrap font-mono text-slate-700 dark:text-slate-300 border-r border-slate-100/80 dark:border-slate-800/70">
                          {task.branchCode || '—'}
                        </td>

                        {/* Tên chi nhánh */}
                        <td className="py-3 px-3.5 whitespace-nowrap text-slate-700 dark:text-slate-300 border-r border-slate-100/80 dark:border-slate-800/70">
                          {task.branchName || '—'}
                        </td>

                        {/* Bước hiện tại */}
                        <td className="py-3 px-3.5 border-r border-slate-100/80 dark:border-slate-800/70">
                          <div className="flex items-center gap-1.5">
                            <span className="text-slate-800 dark:text-slate-200 leading-snug">
                              {task.taskName}
                            </span>
                            {task.status === 'COMPLETED' && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400">
                                Done
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Người xử lý */}
                        <td className="py-3 px-3.5 whitespace-nowrap border-r border-slate-100/80 dark:border-slate-800/70">
                          {task.assignee ? (
                            <span className="font-mono text-slate-700 dark:text-slate-200">
                              {task.assignee}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleClaimTask(task)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200/80 dark:border-emerald-800 transition-colors cursor-pointer"
                            >
                              <UserCheck className="w-3 h-3" />
                              <span>Nhận xử lý</span>
                            </button>
                          )}
                        </td>

                        {/* Người tạo */}
                        <td className="py-3 px-3.5 whitespace-nowrap font-mono text-slate-600 dark:text-slate-400 border-r border-slate-100/80 dark:border-slate-800/70">
                          {task.createdBy || '—'}
                        </td>

                        {/* Thời gian tạo */}
                        <td className="py-3 px-3.5 whitespace-nowrap font-mono text-[11.5px] text-slate-600 dark:text-slate-400 border-r border-slate-100/80 dark:border-slate-800/70">
                          {task.startedAt}
                        </td>

                        {/* Hành động (Pen + History Clock icons matching screenshot) */}
                        <td className="py-3 px-3 text-center whitespace-nowrap">
                          <div className="inline-flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setProcessingTaskId(task.id)}
                              className="p-1.5 rounded-lg text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
                              title="Xử lý / Phê duyệt hồ sơ"
                            >
                              <PenLine className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setHistoryTaskId(task.id)}
                              className="p-1.5 rounded-lg text-blue-500 dark:text-sky-400 hover:bg-blue-50 dark:hover:bg-sky-950/50 transition-colors cursor-pointer"
                              title="Xem lịch sử luân chuyển hồ sơ"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer (Matching screenshot: 1–3 / 3 | Rows [10] Page 1 / 1 |< < > >|) */}
          <div className="px-4 py-2.5 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-400 shrink-0">
            <div className="font-mono text-[12px]">
              {rangeStart}–{rangeEnd} / <strong className="text-slate-900 dark:text-slate-100">{sortedTasks.length}</strong>
            </div>

            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="text-slate-500 dark:text-slate-400">Rows</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer focus:outline-none focus:border-emerald-500"
                >
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                  <option value={50}>50</option>
                </select>
              </div>

              <span className="font-mono text-[12px]">
                Page <strong className="text-slate-900 dark:text-slate-100">{safePage}</strong> / {totalPages}
              </span>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage(1)}
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Trang đầu"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Trang trước"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Trang sau"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setCurrentPage(totalPages)}
                  className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                  title="Trang cuối"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Floating Bulk Action Dock when rows are selected */}
      {selectedTaskIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 px-4 py-2.5 bg-slate-900/95 dark:bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700/80 ring-1 ring-emerald-500/25">
          <div className="flex items-center gap-2 pr-3 border-r border-slate-700">
            <span className="w-6 h-6 rounded-full bg-emerald-500 text-white text-xs font-bold font-mono flex items-center justify-center">
              {selectedTaskIds.length}
            </span>
            <span className="text-xs font-semibold">hồ sơ đã chọn</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleBulkClaim}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Nhận xử lý</span>
            </button>
            <button
              type="button"
              onClick={() => handleBulkDecision('APPROVE')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Phê duyệt</span>
            </button>
            <button
              type="button"
              onClick={() => handleBulkDecision('REJECT')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              <span>Từ chối</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedTaskIds([])}
              className="px-2.5 py-1.5 text-slate-400 hover:text-white text-xs cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Slide-over Processing Drawer */}
      <TaskProcessingDrawer
        task={processingTask}
        currentUsername={currentUsername}
        onClose={() => setProcessingTaskId(null)}
        onClaim={handleClaimTask}
        onUnclaim={handleUnclaimTask}
        onSubmitDecision={handleSubmitDecision}
      />

      {/* Slide-over History Drawer */}
      <TaskHistoryDrawer
        task={historyTask}
        onClose={() => setHistoryTaskId(null)}
      />
    </div>
  );
};
