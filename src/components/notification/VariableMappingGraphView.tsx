import React, { useMemo, useState } from 'react';
import {
  NotificationTemplate,
  ProcessTriggerMapping,
} from '../../types/notification';
import {
  analyzeDependencyMappings,
  VariableMappingLink,
} from '../../data/mockNotificationData';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileCode2,
  GitBranch,
  Link2,
  Search,
  Wrench,
  Workflow,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface VariableMappingGraphViewProps {
  templates: NotificationTemplate[];
  processMappings: ProcessTriggerMapping[];
  onRemapTemplateVariable: (templateId: string, oldKey: string, newKey: string) => void;
  onAddExportedFieldToProcess: (processId: string, variableKey: string) => void;
  onDeclareTemplateVariable: (templateId: string, variableKey: string) => void;
  onLinkTemplateToProcess: (processId: string, templateCode: string) => void;
  onOpenTemplateInStudio: (templateId: string) => void;
}

type SelectionTarget =
  | { kind: 'process'; id: string }
  | { kind: 'variable'; key: string }
  | { kind: 'template'; id: string }
  | { kind: 'link'; linkId: string }
  | null;

interface PositionedNode<T> {
  data: T;
  x: number;
  y: number;
  width: number;
  height: number;
}

function resolveNonOverlappingY(
  items: Array<{ idealY: number; height: number }>,
  gap: number,
  topMargin: number
): number[] {
  const ys: number[] = [];
  let cursor = topMargin;
  items.forEach((item) => {
    const y = Math.max(cursor, item.idealY);
    ys.push(y);
    cursor = y + item.height + gap;
  });
  return ys;
}

export const VariableMappingGraphView: React.FC<VariableMappingGraphViewProps> = ({
  templates,
  processMappings,
  onRemapTemplateVariable,
  onAddExportedFieldToProcess,
  onDeclareTemplateVariable,
  onLinkTemplateToProcess,
  onOpenTemplateInStudio,
}) => {
  const [selectedProcessFilter, setSelectedProcessFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'RISKS' | 'HEALTHY'>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showUnusedVars, setShowUnusedVars] = useState<boolean>(false);
  const [zoom, setZoom] = useState<number>(1);
  const [selection, setSelection] = useState<SelectionTarget>(null);
  const [hoveredTarget, setHoveredTarget] = useState<SelectionTarget>(null);
  const [linkProcessChoice, setLinkProcessChoice] = useState<Record<string, string>>({});

  const analysis = useMemo(
    () => analyzeDependencyMappings(templates, processMappings),
    [templates, processMappings]
  );

  // Filter links based on process, status, and search query
  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return analysis.links.filter((link) => {
      if (selectedProcessFilter !== 'ALL' && link.processId !== selectedProcessFilter) {
        return false;
      }
      if (statusFilter === 'RISKS' && link.severity === 'OK') {
        return false;
      }
      if (statusFilter === 'HEALTHY' && link.severity !== 'OK') {
        return false;
      }
      if (q) {
        return (
          link.variableKey.toLowerCase().includes(q) ||
          link.templateCode.toLowerCase().includes(q) ||
          link.processKey.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [analysis.links, selectedProcessFilter, statusFilter, searchQuery]);

  // Unused context vars matching filters (shown only when toggle enabled)
  const visibleUnusedVars = useMemo(() => {
    if (!showUnusedVars || statusFilter === 'RISKS') return [];
    const q = searchQuery.trim().toLowerCase();
    return analysis.unusedContextFields.filter((u) => {
      if (selectedProcessFilter !== 'ALL' && u.processId !== selectedProcessFilter) {
        return false;
      }
      if (q) {
        return (
          u.field.key.toLowerCase().includes(q) ||
          u.processKey.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [analysis.unusedContextFields, showUnusedVars, statusFilter, selectedProcessFilter, searchQuery]);

  // Build graph geometry deterministically
  const graphLayout = useMemo(() => {
    const CANVAS_WIDTH = 960;
    const TOP_MARGIN = 46;
    const LEFT_X = 16;
    const LEFT_W = 246;
    const MID_X = 348;
    const MID_W = 264;
    const RIGHT_X = 698;
    const RIGHT_W = 246;
    const VAR_H = 54;
    const VAR_GAP = 10;
    const PROC_H = 92;
    const PROC_GAP = 16;
    const TPL_H = 92;
    const TPL_GAP = 16;

    // 1. Collect Processes
    const processOrder = new Map<string, number>();
    processMappings.forEach((p, idx) => processOrder.set(p.id, idx));

    const hasUnboundLinks = filteredLinks.some((l) => l.processId === null);
    const activeProcessIds = new Set<string>();
    filteredLinks.forEach((l) => {
      if (l.processId) activeProcessIds.add(l.processId);
    });
    visibleUnusedVars.forEach((u) => activeProcessIds.add(u.processId));

    const visibleProcesses: Array<{
      id: string;
      processKey: string;
      processName: string;
      triggerEvent: string;
      exportedCount: number;
      isUnboundPlaceholder?: boolean;
      errorCount: number;
    }> = processMappings
      .filter((p) => activeProcessIds.has(p.id))
      .map((p) => ({
        id: p.id,
        processKey: p.processKey,
        processName: p.processName,
        triggerEvent: p.triggerEvent,
        exportedCount: p.exportedVariables.length,
        errorCount: filteredLinks.filter((l) => l.processId === p.id && l.severity !== 'OK').length,
      }));

    if (hasUnboundLinks) {
      visibleProcesses.push({
        id: '__UNBOUND__',
        processKey: 'UNBOUND_PROCESS',
        processName: 'Chưa Gắn Process Trigger',
        triggerEvent: 'NO_RUNTIME_CONTEXT',
        exportedCount: 0,
        isUnboundPlaceholder: true,
        errorCount: filteredLinks.filter((l) => l.processId === null).length,
      });
    }

    // 2. Collect Variables (Middle Column)
    interface VarNodeModel {
      key: string;
      worstSeverity: 'OK' | 'WARN' | 'CRITICAL';
      sourcePaths: string[];
      connectedProcessIds: string[];
      connectedTemplateIds: string[];
      isUnusedOnly: boolean;
      firstProcOrder: number;
    }

    const varMap = new Map<string, VarNodeModel>();

    filteredLinks.forEach((link) => {
      const pId = link.processId || '__UNBOUND__';
      const existing = varMap.get(link.variableKey);
      const sevRank = (s: 'OK' | 'WARN' | 'CRITICAL') =>
        s === 'CRITICAL' ? 2 : s === 'WARN' ? 1 : 0;

      if (!existing) {
        varMap.set(link.variableKey, {
          key: link.variableKey,
          worstSeverity: link.severity,
          sourcePaths: link.sourcePath ? [link.sourcePath] : [],
          connectedProcessIds: [pId],
          connectedTemplateIds: [link.templateId],
          isUnusedOnly: false,
          firstProcOrder: processOrder.get(pId) ?? 99,
        });
      } else {
        if (sevRank(link.severity) > sevRank(existing.worstSeverity)) {
          existing.worstSeverity = link.severity;
        }
        if (link.sourcePath && !existing.sourcePaths.includes(link.sourcePath)) {
          existing.sourcePaths.push(link.sourcePath);
        }
        if (!existing.connectedProcessIds.includes(pId)) {
          existing.connectedProcessIds.push(pId);
        }
        if (!existing.connectedTemplateIds.includes(link.templateId)) {
          existing.connectedTemplateIds.push(link.templateId);
        }
        existing.firstProcOrder = Math.min(
          existing.firstProcOrder,
          processOrder.get(pId) ?? 99
        );
      }
    });

    visibleUnusedVars.forEach((u) => {
      const existing = varMap.get(u.field.key);
      if (!existing) {
        varMap.set(u.field.key, {
          key: u.field.key,
          worstSeverity: 'OK',
          sourcePaths: [u.field.sourcePath],
          connectedProcessIds: [u.processId],
          connectedTemplateIds: [],
          isUnusedOnly: true,
          firstProcOrder: processOrder.get(u.processId) ?? 99,
        });
      } else if (!existing.connectedProcessIds.includes(u.processId)) {
        existing.connectedProcessIds.push(u.processId);
      }
    });

    const sortedVars = Array.from(varMap.values()).sort((a, b) => {
      const rank = (v: VarNodeModel) =>
        v.worstSeverity === 'CRITICAL' ? 0 : v.worstSeverity === 'WARN' ? 1 : v.isUnusedOnly ? 3 : 2;
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      if (a.firstProcOrder !== b.firstProcOrder) return a.firstProcOrder - b.firstProcOrder;
      return a.key.localeCompare(b.key);
    });

    const varNodes: PositionedNode<VarNodeModel>[] = sortedVars.map((v, idx) => ({
      data: v,
      x: MID_X,
      y: TOP_MARGIN + idx * (VAR_H + VAR_GAP),
      width: MID_W,
      height: VAR_H,
    }));

    const varYCenter = new Map<string, number>();
    varNodes.forEach((vn) => varYCenter.set(vn.data.key, vn.y + vn.height / 2));

    // 3. Position Process Nodes aligned close to their connected variable medians
    const procWithIdeal = visibleProcesses.map((proc) => {
      const connectedVarYs = sortedVars
        .filter((v) => v.connectedProcessIds.includes(proc.id))
        .map((v) => varYCenter.get(v.key) || TOP_MARGIN);
      const avgY =
        connectedVarYs.length > 0
          ? connectedVarYs.reduce((s, y) => s + y, 0) / connectedVarYs.length
          : TOP_MARGIN;
      return {
        proc,
        idealY: Math.max(TOP_MARGIN, avgY - PROC_H / 2),
      };
    });

    const resolvedProcYs = resolveNonOverlappingY(
      procWithIdeal.map((p) => ({ idealY: p.idealY, height: PROC_H })),
      PROC_GAP,
      TOP_MARGIN
    );

    const procNodes: PositionedNode<(typeof visibleProcesses)[number]>[] = procWithIdeal.map(
      (p, idx) => ({
        data: p.proc,
        x: LEFT_X,
        y: resolvedProcYs[idx],
        width: LEFT_W,
        height: PROC_H,
      })
    );

    // 4. Position Template Nodes (Right Column)
    const activeTemplateIds = new Set(filteredLinks.map((l) => l.templateId));
    const visibleTemplates = templates.filter((t) => activeTemplateIds.has(t.id));

    const tplWithIdeal = visibleTemplates.map((tpl) => {
      const connectedVarYs = sortedVars
        .filter((v) => v.connectedTemplateIds.includes(tpl.id))
        .map((v) => varYCenter.get(v.key) || TOP_MARGIN);
      const avgY =
        connectedVarYs.length > 0
          ? connectedVarYs.reduce((s, y) => s + y, 0) / connectedVarYs.length
          : TOP_MARGIN;
      return {
        tpl,
        idealY: Math.max(TOP_MARGIN, avgY - TPL_H / 2),
      };
    });

    tplWithIdeal.sort((a, b) => a.idealY - b.idealY);

    const resolvedTplYs = resolveNonOverlappingY(
      tplWithIdeal.map((t) => ({ idealY: t.idealY, height: TPL_H })),
      TPL_GAP,
      TOP_MARGIN
    );

    const tplNodes: PositionedNode<NotificationTemplate>[] = tplWithIdeal.map((t, idx) => ({
      data: t.tpl,
      x: RIGHT_X,
      y: resolvedTplYs[idx],
      width: RIGHT_W,
      height: TPL_H,
    }));

    const maxBottom = Math.max(
      420,
      ...varNodes.map((n) => n.y + n.height),
      ...procNodes.map((n) => n.y + n.height),
      ...tplNodes.map((n) => n.y + n.height)
    );

    return {
      width: CANVAS_WIDTH,
      height: maxBottom + 32,
      procNodes,
      varNodes,
      tplNodes,
    };
  }, [filteredLinks, visibleUnusedVars, processMappings, templates]);

  const activeFocus = hoveredTarget || selection;

  // Determine whether a link or node is highlighted under activeFocus
  const isLinkHighlighted = (link: VariableMappingLink): boolean => {
    if (!activeFocus) return true;
    if (activeFocus.kind === 'process') {
      return (link.processId || '__UNBOUND__') === activeFocus.id;
    }
    if (activeFocus.kind === 'variable') {
      return link.variableKey === activeFocus.key;
    }
    if (activeFocus.kind === 'template') {
      return link.templateId === activeFocus.id;
    }
    if (activeFocus.kind === 'link') {
      return link.id === activeFocus.linkId;
    }
    return true;
  };

  const isNodeHighlighted = (kind: 'process' | 'variable' | 'template', idOrKey: string): boolean => {
    if (!activeFocus) return true;
    if (activeFocus.kind === kind) {
      if (activeFocus.kind === 'variable') return activeFocus.key === idOrKey;
      if (activeFocus.kind === 'process' || activeFocus.kind === 'template') {
        return activeFocus.id === idOrKey;
      }
      return false;
    }
    if (activeFocus.kind === 'link') {
      const link = filteredLinks.find((l) => l.id === activeFocus.linkId);
      if (!link) return false;
      if (kind === 'process') return (link.processId || '__UNBOUND__') === idOrKey;
      if (kind === 'variable') return link.variableKey === idOrKey;
      return link.templateId === idOrKey;
    }
    // Connected via filteredLinks
    return filteredLinks.some((l) => {
      if (activeFocus.kind === 'process') {
        const matchProc = (l.processId || '__UNBOUND__') === activeFocus.id;
        if (!matchProc) return false;
        return kind === 'variable' ? l.variableKey === idOrKey : l.templateId === idOrKey;
      }
      if (activeFocus.kind === 'variable') {
        const matchVar = l.variableKey === activeFocus.key;
        if (!matchVar) return false;
        return kind === 'process' ? (l.processId || '__UNBOUND__') === idOrKey : l.templateId === idOrKey;
      }
      if (activeFocus.kind === 'template') {
        const matchTpl = l.templateId === activeFocus.id;
        if (!matchTpl) return false;
        return kind === 'process' ? (l.processId || '__UNBOUND__') === idOrKey : l.variableKey === idOrKey;
      }
      return false;
    });
  };

  const procNodeMap = new Map(graphLayout.procNodes.map((p) => [p.data.id, p]));
  const varNodeMap = new Map(graphLayout.varNodes.map((v) => [v.data.key, v]));
  const tplNodeMap = new Map(graphLayout.tplNodes.map((t) => [t.data.id, t]));

  // Deduplicate Process->Variable edges visually while keeping worst status
  const leftEdges = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        procId: string;
        varKey: string;
        status: VariableMappingLink['status'];
        severity: VariableMappingLink['severity'];
        exportedByProcess: boolean;
        sampleLink: VariableMappingLink | null;
        isUnusedEdge: boolean;
      }
    >();

    const sevRank = (s: 'OK' | 'WARN' | 'CRITICAL') =>
      s === 'CRITICAL' ? 2 : s === 'WARN' ? 1 : 0;

    filteredLinks.forEach((link) => {
      const procId = link.processId || '__UNBOUND__';
      const edgeId = `${procId}-->${link.variableKey}`;
      const existing = map.get(edgeId);
      if (!existing || sevRank(link.severity) > sevRank(existing.severity)) {
        map.set(edgeId, {
          id: edgeId,
          procId,
          varKey: link.variableKey,
          status: link.status,
          severity: link.severity,
          exportedByProcess: link.exportedByProcess,
          sampleLink: link,
          isUnusedEdge: false,
        });
      }
    });

    visibleUnusedVars.forEach((u) => {
      const edgeId = `${u.processId}-->${u.field.key}`;
      if (!map.has(edgeId)) {
        map.set(edgeId, {
          id: edgeId,
          procId: u.processId,
          varKey: u.field.key,
          status: 'UNUSED_CONTEXT',
          severity: 'OK',
          exportedByProcess: true,
          sampleLink: null,
          isUnusedEdge: true,
        });
      }
    });

    return Array.from(map.values());
  }, [filteredLinks, visibleUnusedVars]);

  // Selection Inspector data
  const inspectorIssues = useMemo(
    () =>
      analysis.links
        .filter((l) => l.severity !== 'OK')
        .sort((a, b) => (a.severity === 'CRITICAL' ? -1 : 1) - (b.severity === 'CRITICAL' ? -1 : 1)),
    [analysis.links]
  );

  const selectedLinks = useMemo(() => {
    if (!selection) return [];
    if (selection.kind === 'link') {
      return analysis.links.filter((l) => l.id === selection.linkId);
    }
    if (selection.kind === 'variable') {
      return analysis.links.filter((l) => l.variableKey === selection.key);
    }
    if (selection.kind === 'template') {
      return analysis.links.filter((l) => l.templateId === selection.id);
    }
    if (selection.kind === 'process') {
      return analysis.links.filter((l) => (l.processId || '__UNBOUND__') === selection.id);
    }
    return [];
  }, [selection, analysis.links]);

  const renderIssueActionButtons = (link: VariableMappingLink) => {
    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
        {link.status === 'MISSING_FROM_CONTEXT' && link.suggestedRemapKey && (
          <button
            type="button"
            onClick={() =>
              onRemapTemplateVariable(link.templateId, link.variableKey, link.suggestedRemapKey!)
            }
            className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Wrench className="w-3 h-3" />
            <span>Đổi sang {`{{${link.suggestedRemapKey}}}`}</span>
          </button>
        )}

        {link.status === 'MISSING_FROM_CONTEXT' && link.processId && (
          <button
            type="button"
            onClick={() => onAddExportedFieldToProcess(link.processId!, link.variableKey)}
            className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Link2 className="w-3 h-3 text-emerald-600" />
            <span>Xuất từ {link.processKey}</span>
          </button>
        )}

        {link.processId === null && processMappings.length > 0 && (
          <div className="flex items-center gap-1">
            <select
              value={linkProcessChoice[link.templateId] || processMappings[0].id}
              onChange={(e) =>
                setLinkProcessChoice((prev) => ({
                  ...prev,
                  [link.templateId]: e.target.value,
                }))
              }
              className="px-2 py-1 text-[11px] rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              {processMappings.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.processKey}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() =>
                onLinkTemplateToProcess(
                  linkProcessChoice[link.templateId] || processMappings[0].id,
                  link.templateCode
                )
              }
              className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            >
              Gắn Process
            </button>
          </div>
        )}

        {link.status === 'UNDECLARED_IN_SCHEMA' && (
          <button
            type="button"
            onClick={() => onDeclareTemplateVariable(link.templateId, link.variableKey)}
            className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Wrench className="w-3 h-3" />
            <span>Khai báo vào Schema</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onOpenTemplateInStudio(link.templateId)}
          className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
        >
          <ExternalLink className="w-3 h-3" />
          <span>Mở Studio</span>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar & Filter Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Process Filter */}
          <select
            value={selectedProcessFilter}
            onChange={(e) => {
              setSelectedProcessFilter(e.target.value);
              setSelection(null);
            }}
            className="px-3 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <option value="ALL">Tất cả Process ({processMappings.length})</option>
            {processMappings.map((pm) => (
              <option key={pm.id} value={pm.id}>
                {pm.processKey} · {pm.triggerEvent}
              </option>
            ))}
          </select>

          {/* Status Segmented Control */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-3 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap transition-colors ${
                statusFilter === 'ALL'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Tất cả ({analysis.links.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('RISKS')}
              className={`px-3 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap transition-colors ${
                statusFilter === 'RISKS'
                  ? 'bg-white dark:bg-slate-900 text-rose-700 dark:text-rose-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Lỗi / Cảnh báo ({analysis.criticalCount + analysis.warningCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('HEALTHY')}
              className={`px-3 py-1 rounded-md font-medium cursor-pointer whitespace-nowrap transition-colors ${
                statusFilter === 'HEALTHY'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Hợp lệ ({analysis.healthyCount})
            </button>
          </div>

          {/* Search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm tên biến hoặc template..."
              className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-500 w-52"
            />
          </div>

          {/* Toggle Unbound Context Fields */}
          <button
            type="button"
            onClick={() => setShowUnusedVars((v) => !v)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              showUnusedVars
                ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-slate-900 dark:border-slate-100'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            {showUnusedVars ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Biến chưa dùng ({analysis.unusedContextFields.length})</span>
          </button>
        </div>

        {/* Clean Unboxed Typographic Summary + Zoom */}
        <div className="flex items-center gap-4 text-xs">
          <div className="hidden md:flex items-center gap-2 font-mono tabular-nums text-slate-600 dark:text-slate-300">
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
              {analysis.healthyCount} Hợp lệ
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span
              className={
                analysis.criticalCount > 0
                  ? 'text-rose-600 dark:text-rose-400 font-bold'
                  : 'text-slate-500'
              }
            >
              {analysis.criticalCount} Thiếu nguồn
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span
              className={
                analysis.warningCount > 0
                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                  : 'text-slate-500'
              }
            >
              {analysis.warningCount} Cảnh báo schema
            </span>
          </div>

          <div className="flex items-center gap-1 border border-slate-200 dark:border-slate-700 rounded-lg p-0.5 bg-slate-50 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.1).toFixed(2))))}
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              title="Thu nhỏ"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.1).toFixed(2))))}
              className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              title="Phóng to"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Split Workspace: Dominant Graph Canvas + Diagnostics Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT/CENTER: Interactive Dependency Graph Canvas */}
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          {/* Graph Legend Header */}
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
              <GitBranch className="w-4 h-4 text-emerald-600" />
              <span>Bản Đồ Phụ Thuộc Process Context → Notification Templates</span>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-emerald-500 inline-block" />
                <span>Ánh xạ hợp lệ</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-medium">
                <span className="w-4 border-t-2 border-dashed border-rose-600 inline-block" />
                <span>Thiếu biến Runtime</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400 font-medium">
                <span className="w-4 border-t-2 border-dashed border-amber-500 inline-block" />
                <span>Chưa khai báo Schema</span>
              </span>
              {selection && (
                <button
                  type="button"
                  onClick={() => setSelection(null)}
                  className="text-slate-600 dark:text-slate-300 underline cursor-pointer"
                >
                  Bỏ chọn
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Graph Viewport */}
          {graphLayout.varNodes.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Không có phụ thuộc nào khớp bộ lọc hiện tại
              </p>
              <p className="text-xs text-slate-500">
                {statusFilter === 'RISKS'
                  ? 'Tất cả biến từ BPM Process Context đều đã ánh xạ đầy đủ vào Notification Templates.'
                  : 'Hãy điều chỉnh từ khóa tìm kiếm hoặc bộ lọc Process.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('ALL');
                  setSelectedProcessFilter('ALL');
                  setSearchQuery('');
                }}
                className="btn-secondary text-xs mt-2"
              >
                Hiển thị tất cả ánh xạ
              </button>
            </div>
          ) : (
            <div className="overflow-auto p-4 bg-slate-50/60 dark:bg-slate-950/60 max-h-[720px]">
              <div
                style={{
                  width: `${graphLayout.width * zoom}px`,
                  height: `${graphLayout.height * zoom}px`,
                }}
                className="relative mx-auto"
              >
                <div
                  style={{
                    width: `${graphLayout.width}px`,
                    height: `${graphLayout.height}px`,
                    transform: `scale(${zoom})`,
                    transformOrigin: 'top left',
                  }}
                  className="relative"
                  onClick={() => setSelection(null)}
                >
                  {/* Column Captions */}
                  <div className="absolute top-2 left-[16px] w-[246px] flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>01. BPM Process Context</span>
                    <span className="font-mono tabular-nums">{graphLayout.procNodes.length}</span>
                  </div>
                  <div className="absolute top-2 left-[348px] w-[264px] flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>02. Context Variables</span>
                    <span className="font-mono tabular-nums">{graphLayout.varNodes.length}</span>
                  </div>
                  <div className="absolute top-2 left-[698px] w-[246px] flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    <span>03. Notification Templates</span>
                    <span className="font-mono tabular-nums">{graphLayout.tplNodes.length}</span>
                  </div>

                  {/* SVG Connection Layer */}
                  <svg
                    width={graphLayout.width}
                    height={graphLayout.height}
                    className="absolute inset-0 pointer-events-auto"
                  >
                    {/* Process -> Variable Curves */}
                    {leftEdges.map((edge) => {
                      const pNode = procNodeMap.get(edge.procId);
                      const vNode = varNodeMap.get(edge.varKey);
                      if (!pNode || !vNode) return null;

                      const x1 = pNode.x + pNode.width;
                      const y1 = pNode.y + pNode.height / 2;
                      const x2 = vNode.x;
                      const y2 = vNode.y + vNode.height / 2;
                      const dx = (x2 - x1) * 0.5;
                      const pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

                      const isMissing = !edge.exportedByProcess;
                      const highlighted = edge.sampleLink
                        ? isLinkHighlighted(edge.sampleLink)
                        : activeFocus === null ||
                          (activeFocus.kind === 'process' && activeFocus.id === edge.procId) ||
                          (activeFocus.kind === 'variable' && activeFocus.key === edge.varKey);

                      const strokeColor = isMissing
                        ? '#dc2626'
                        : edge.isUnusedEdge
                        ? '#94a3b8'
                        : edge.severity === 'WARN'
                        ? '#d97706'
                        : '#10b981';

                      const midX = (x1 + x2) / 2;
                      const midY = (y1 + y2) / 2;

                      return (
                        <g
                          key={edge.id}
                          style={{ opacity: highlighted ? 1 : 0.14 }}
                          className="transition-opacity duration-150"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (edge.sampleLink) {
                              setSelection({ kind: 'link', linkId: edge.sampleLink.id });
                            } else {
                              setSelection({ kind: 'variable', key: edge.varKey });
                            }
                          }}
                        >
                          <path
                            d={pathD}
                            fill="none"
                            stroke="transparent"
                            strokeWidth={12}
                            className="cursor-pointer"
                          />
                          <path
                            d={pathD}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={isMissing ? 2.2 : highlighted && activeFocus ? 2 : 1.35}
                            strokeDasharray={isMissing ? '6 4' : edge.isUnusedEdge ? '3 3' : undefined}
                            className="pointer-events-none"
                          />
                          {isMissing && highlighted && (
                            <g transform={`translate(${midX}, ${midY})`} className="cursor-pointer">
                              <circle r={8} fill="#dc2626" />
                              <text
                                textAnchor="middle"
                                dominantBaseline="central"
                                fill="#ffffff"
                                fontSize={10}
                                fontWeight={700}
                              >
                                !
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })}

                    {/* Variable -> Template Curves */}
                    {filteredLinks.map((link) => {
                      const vNode = varNodeMap.get(link.variableKey);
                      const tNode = tplNodeMap.get(link.templateId);
                      if (!vNode || !tNode) return null;

                      const x1 = vNode.x + vNode.width;
                      const y1 = vNode.y + vNode.height / 2;
                      const x2 = tNode.x;
                      const y2 = tNode.y + tNode.height / 2;
                      const dx = (x2 - x1) * 0.5;
                      const pathD = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;

                      const highlighted = isLinkHighlighted(link);
                      const isMissing = link.status === 'MISSING_FROM_CONTEXT';
                      const isUndeclared = link.status === 'UNDECLARED_IN_SCHEMA';

                      const strokeColor = isMissing
                        ? '#dc2626'
                        : isUndeclared
                        ? '#d97706'
                        : '#10b981';

                      return (
                        <g
                          key={`rt::${link.id}`}
                          style={{ opacity: highlighted ? 1 : 0.14 }}
                          className="transition-opacity duration-150"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelection({ kind: 'link', linkId: link.id });
                          }}
                        >
                          <path
                            d={pathD}
                            fill="none"
                            stroke="transparent"
                            strokeWidth={12}
                            className="cursor-pointer"
                          />
                          <path
                            d={pathD}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={isMissing || isUndeclared ? 2.2 : highlighted && activeFocus ? 2 : 1.35}
                            strokeDasharray={isUndeclared ? '5 3' : undefined}
                            className="pointer-events-none"
                          />
                        </g>
                      );
                    })}
                  </svg>

                  {/* Column 1: BPM Process Cards */}
                  {graphLayout.procNodes.map(({ data: proc, x, y, width, height }) => {
                    const isSelected = selection?.kind === 'process' && selection.id === proc.id;
                    const highlighted = isNodeHighlighted('process', proc.id);
                    return (
                      <button
                        key={proc.id}
                        type="button"
                        onMouseEnter={() => setHoveredTarget({ kind: 'process', id: proc.id })}
                        onMouseLeave={() => setHoveredTarget(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelection(isSelected ? null : { kind: 'process', id: proc.id });
                        }}
                        style={{ left: x, top: y, width, height, opacity: highlighted ? 1 : 0.35 }}
                        className={`absolute text-left rounded-xl border p-3 transition-all cursor-pointer flex flex-col justify-between ${
                          proc.isUnboundPlaceholder
                            ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                            : isSelected
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/20'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                            <Workflow
                              className={`w-3.5 h-3.5 shrink-0 ${
                                proc.isUnboundPlaceholder ? 'text-rose-600' : 'text-emerald-600'
                              }`}
                            />
                            <span className="truncate">{proc.processKey}</span>
                          </span>
                          {proc.errorCount > 0 ? (
                            <span className="text-[10.5px] font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                              {proc.errorCount} lỗi
                            </span>
                          ) : (
                            <span className="text-[10.5px] font-mono text-emerald-700 dark:text-emerald-400 shrink-0">
                              OK
                            </span>
                          )}
                        </div>

                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300 line-clamp-1">
                          {proc.processName}
                        </p>

                        <div className="text-[10.5px] font-mono text-slate-400 flex items-center justify-between gap-2">
                          <span className="truncate">{proc.triggerEvent}</span>
                          <span className="tabular-nums shrink-0">{proc.exportedCount} vars</span>
                        </div>
                      </button>
                    );
                  })}

                  {/* Column 2: Variable Nodes */}
                  {graphLayout.varNodes.map(({ data: vNode, x, y, width, height }) => {
                    const isSelected = selection?.kind === 'variable' && selection.key === vNode.key;
                    const highlighted = isNodeHighlighted('variable', vNode.key);
                    const isCritical = vNode.worstSeverity === 'CRITICAL';
                    const isWarn = vNode.worstSeverity === 'WARN';

                    return (
                      <button
                        key={vNode.key}
                        type="button"
                        onMouseEnter={() => setHoveredTarget({ kind: 'variable', key: vNode.key })}
                        onMouseLeave={() => setHoveredTarget(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelection(isSelected ? null : { kind: 'variable', key: vNode.key });
                        }}
                        style={{ left: x, top: y, width, height, opacity: highlighted ? 1 : 0.32 }}
                        className={`absolute text-left rounded-lg border px-3 py-2 transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? 'ring-2 ring-emerald-500/30 border-emerald-500 bg-white dark:bg-slate-900'
                            : isCritical
                            ? 'bg-rose-50/75 dark:bg-rose-950/35 border-rose-300 dark:border-rose-800 hover:border-rose-500'
                            : isWarn
                            ? 'bg-amber-50/75 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 hover:border-amber-500'
                            : vNode.isUnusedOnly
                            ? 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-800'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-400'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {isCritical ? (
                              <AlertOctagon className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                            ) : isWarn ? (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                            ) : (
                              <CheckCircle2
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  vNode.isUnusedOnly ? 'text-slate-400' : 'text-emerald-600'
                                }`}
                              />
                            )}
                            <span className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                              {`{{${vNode.key}}}`}
                            </span>
                          </div>
                          <p className="text-[10.5px] font-mono text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            {isCritical
                              ? 'Missing from BPM Payload'
                              : isWarn
                              ? 'Schema Warning'
                              : vNode.sourcePaths[0] || 'Context Bound'}
                          </p>
                        </div>

                        <span className="text-[10.5px] font-mono text-slate-400 tabular-nums shrink-0">
                          {vNode.connectedTemplateIds.length} tpl
                        </span>
                      </button>
                    );
                  })}

                  {/* Column 3: Notification Template Cards */}
                  {graphLayout.tplNodes.map(({ data: tpl, x, y, width, height }) => {
                    const isSelected = selection?.kind === 'template' && selection.id === tpl.id;
                    const highlighted = isNodeHighlighted('template', tpl.id);
                    const tplLinks = filteredLinks.filter((l) => l.templateId === tpl.id);
                    const tplErrors = tplLinks.filter((l) => l.severity === 'CRITICAL').length;
                    const tplWarns = tplLinks.filter((l) => l.severity === 'WARN').length;

                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onMouseEnter={() => setHoveredTarget({ kind: 'template', id: tpl.id })}
                        onMouseLeave={() => setHoveredTarget(null)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelection(isSelected ? null : { kind: 'template', id: tpl.id });
                        }}
                        style={{ left: x, top: y, width, height, opacity: highlighted ? 1 : 0.35 }}
                        className={`absolute text-left rounded-xl border p-3 transition-all cursor-pointer flex flex-col justify-between ${
                          isSelected
                            ? 'bg-emerald-50/60 dark:bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/20'
                            : tplErrors > 0
                            ? 'bg-white dark:bg-slate-900 border-rose-300 dark:border-rose-800 hover:border-rose-500'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-mono font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                            <FileCode2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="truncate">{tpl.code}</span>
                          </span>
                          <span className="text-[10.5px] font-mono text-slate-400 shrink-0">
                            {tpl.channel} · v{tpl.version}
                          </span>
                        </div>

                        <p className="text-xs font-medium text-slate-700 dark:text-slate-300 line-clamp-1">
                          {tpl.name}
                        </p>

                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          {tplErrors > 0 ? (
                            <span className="text-rose-600 dark:text-rose-400 font-semibold">
                              {tplErrors} biến lỗi runtime
                            </span>
                          ) : tplWarns > 0 ? (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              {tplWarns} cảnh báo schema
                            </span>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              {tplLinks.length}/{tplLinks.length} biến hợp lệ
                            </span>
                          )}
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* RIGHT: Runtime Error Diagnostics & Fix Inspector */}
        <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          {selection ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Chi Tiết Phụ Thuộc Đang Chọn
                  </h3>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                    {selection.kind === 'variable' && `Variable {{${selection.key}}}`}
                    {selection.kind === 'process' &&
                      `Process ${
                        processMappings.find((p) => p.id === selection.id)?.processKey || 'UNBOUND'
                      }`}
                    {selection.kind === 'template' &&
                      `Template ${templates.find((t) => t.id === selection.id)?.code || ''}`}
                    {selection.kind === 'link' && 'Edge Binding Trace'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelection(null)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  Xem tổng hợp
                </button>
              </div>

              {selection.kind === 'template' && (
                <button
                  type="button"
                  onClick={() => onOpenTemplateInStudio(selection.id)}
                  className="btn-secondary w-full justify-center text-xs"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Chỉnh sửa Template trong Studio</span>
                </button>
              )}

              <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-0.5 divide-y divide-slate-100 dark:divide-slate-800">
                {selectedLinks.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    Biến này hiện có trong Process Context nhưng chưa được template nào sử dụng.
                  </p>
                ) : (
                  selectedLinks.map((link) => (
                    <div key={link.id} className="pt-2.5 first:pt-0 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {link.processKey} → {`{{${link.variableKey}}}`} → {link.templateCode}
                        </span>
                        {link.severity === 'CRITICAL' ? (
                          <span className="text-[10.5px] font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                            Lỗi Runtime
                          </span>
                        ) : link.severity === 'WARN' ? (
                          <span className="text-[10.5px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                            Cảnh báo
                          </span>
                        ) : (
                          <span className="text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                            Hợp lệ
                          </span>
                        )}
                      </div>

                      <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {link.reason}
                      </p>

                      {link.severity !== 'OK' && (
                        <p className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 rounded-md px-2.5 py-1.5">
                          {link.runtimeImpact}
                        </p>
                      )}

                      {link.sourcePath && (
                        <p className="text-[11px] font-mono text-slate-400">
                          Source: {link.sourcePath} {link.requiredByTemplate ? '· Required' : '· Optional'}
                        </p>
                      )}

                      {link.severity !== 'OK' && renderIssueActionButtons(link)}
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Chẩn Đoán Rủi Ro Runtime
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Phát hiện biến thiếu từ BPM Context hoặc chưa khai báo
                  </p>
                </div>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-600 dark:text-slate-300">
                  {inspectorIssues.length} vấn đề
                </span>
              </div>

              {inspectorIssues.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                    Tất cả biến ánh xạ đều an toàn
                  </p>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Mọi biến Handlebars trong template đều được BPM Process Context xuất đầy đủ ở runtime.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[560px] overflow-y-auto pr-0.5 divide-y divide-slate-100 dark:divide-slate-800">
                  {inspectorIssues.map((issue) => (
                    <div
                      key={issue.id}
                      onClick={() => setSelection({ kind: 'link', linkId: issue.id })}
                      className="pt-3 first:pt-0 space-y-1.5 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {issue.severity === 'CRITICAL' ? (
                            <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          <span className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                            {`{{${issue.variableKey}}}`}
                          </span>
                        </div>
                        <span
                          className={`text-[10.5px] font-semibold shrink-0 ${
                            issue.severity === 'CRITICAL'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {issue.severity === 'CRITICAL' ? 'Missing Context' : 'Schema Risk'}
                        </span>
                      </div>

                      <div className="text-[11px] font-mono text-slate-500">
                        {issue.processKey} → {issue.templateCode}
                        {issue.requiredByTemplate ? ' · Required' : ''}
                      </div>

                      <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        {issue.reason}
                      </p>

                      <div onClick={(e) => e.stopPropagation()}>
                        {renderIssueActionButtons(issue)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
