import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  NotificationChannel,
  NotificationTemplate,
  TemplateStatus,
  TemplateVersionSnapshot,
} from '../../types/notification';
import {
  analyzeTemplateTokens,
  AVAILABLE_NOTIFICATION_TAGS,
  buildVariablesMapFromTemplate,
  PROCESS_CONTEXT_FIELDS,
  renderTemplateString,
} from '../../data/mockNotificationData';
import { NotificationPreviewRenderer } from './NotificationPreviewRenderer';
import { TemplateVersionHistorySidebar } from './TemplateVersionHistorySidebar';
import { TemplateErrorDiagnosticPane } from './TemplateErrorDiagnosticPane';
import { TemplateBatchOperationsBar } from './TemplateBatchOperationsBar';
import {
  AutocompleteSuggestion,
  buildMergedSuggestions,
  detectVariableTrigger,
  getTextareaCaretCoords,
  VariableAutocompleteDropdown,
} from './TemplateVariableAutocomplete';
import {
  diagnoseTemplateSources,
  TemplateDiagnostic,
} from '../../utils/handlebarsDiagnostics';
import {
  Search,
  Plus,
  Mail,
  Bell,
  MessageSquare,
  Globe,
  Layers,
  Save,
  Send,
  Eye,
  Code2,
  Columns2,
  Check,
  Sparkles,
  Trash2,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Braces,
  History,
} from 'lucide-react';

interface TemplateManagerViewProps {
  templates: NotificationTemplate[];
  externalSelectedId?: string | null;
  onSaveTemplate: (updated: NotificationTemplate, isNew?: boolean) => void;
  onDeleteTemplate: (id: string) => void;
  onBulkUpdateStatus?: (ids: string[], nextStatus: TemplateStatus) => void;
  onBulkAssignTags?: (ids: string[], tags: string[], mode: 'add' | 'remove' | 'replace') => void;
  onBulkDeleteTemplates?: (ids: string[]) => void;
  onRollbackTemplate?: (templateId: string, snapshot: TemplateVersionSnapshot) => void;
  onTestSendTemplate: (template: NotificationTemplate, vars: Record<string, string>) => void;
  onNotify: (msg: string) => void;
}

export const TemplateManagerView: React.FC<TemplateManagerViewProps> = ({
  templates,
  externalSelectedId,
  onSaveTemplate,
  onDeleteTemplate,
  onBulkUpdateStatus,
  onBulkAssignTags,
  onBulkDeleteTemplates,
  onRollbackTemplate,
  onTestSendTemplate,
  onNotify,
}) => {
  const [channelFilter, setChannelFilter] = useState<'ALL' | NotificationChannel>('ALL');
  const [tagFilter, setTagFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedId, setSelectedId] = useState<string>(externalSelectedId || templates[0]?.id || '');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  useEffect(() => {
    if (externalSelectedId && templates.some((t) => t.id === externalSelectedId)) {
      setSelectedId(externalSelectedId);
    }
  }, [externalSelectedId, templates]);

  useEffect(() => {
    const validSet = new Set(templates.map((t) => t.id));
    setCheckedIds((prev) => prev.filter((id) => validSet.has(id)));
  }, [templates]);
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [catalogCollapsed, setCatalogCollapsed] = useState<boolean>(false);
  const [showVersionHistory, setShowVersionHistory] = useState<boolean>(false);
  const [changeNote, setChangeNote] = useState<string>('');

  const subjectInputRef = useRef<HTMLInputElement | null>(null);
  const htmlEditorRef = useRef<HTMLTextAreaElement | null>(null);
  const htmlGutterRef = useRef<HTMLDivElement | null>(null);
  const textEditorRef = useRef<HTMLTextAreaElement | null>(null);

  type EditorTarget = 'subject' | 'html' | 'text';
  const [autocompleteState, setAutocompleteState] = useState<{
    target: EditorTarget;
    query: string;
    replaceStart: number;
    replaceEnd: number;
    position: { top: number; left: number };
    activeIndex: number;
  } | null>(null);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedId) || templates[0],
    [templates, selectedId]
  );

  const [draft, setDraft] = useState<NotificationTemplate>(selectedTemplate);
  const [previewVars, setPreviewVars] = useState<Record<string, string>>(
    selectedTemplate ? buildVariablesMapFromTemplate(selectedTemplate) : {}
  );
  const [newVarKey, setNewVarKey] = useState('');
  const [newVarSample, setNewVarSample] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create modal state
  const [createCode, setCreateCode] = useState('NEW_ALERT_TEMPLATE');
  const [createName, setCreateName] = useState('Mẫu Thông Báo Nghiệp Vụ Mới');
  const [createChannel, setCreateChannel] = useState<NotificationChannel>('EMAIL');
  const [createCategory, setCreateCategory] =
    useState<NotificationTemplate['category']>('WORKFLOW');

  useEffect(() => {
    if (selectedTemplate) {
      setDraft(selectedTemplate);
      setPreviewVars(buildVariablesMapFromTemplate(selectedTemplate));
      setAutocompleteState(null);
    }
  }, [selectedTemplate]);

  const allAvailableTags = useMemo(() => {
    const tagSet = new Set<string>(AVAILABLE_NOTIFICATION_TAGS);
    templates.forEach((t) => (t.tags || []).forEach((tag) => tagSet.add(tag)));
    return Array.from(tagSet).sort();
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      if (channelFilter !== 'ALL' && t.channel !== channelFilter) return false;
      if (tagFilter !== 'ALL' && !(t.tags || []).includes(tagFilter)) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          t.code.toLowerCase().includes(q) ||
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          (t.tags || []).some((tag) => tag.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [templates, channelFilter, tagFilter, searchQuery]);

  // Analyze Handlebars tokens found in live raw source
  const rawSubjectTemplate =
    draft?.channel === 'EMAIL' ? draft.subject || draft.title || '' : draft?.title || '';

  const detectedTokens = useMemo(() => {
    if (!draft) return [];
    return analyzeTemplateTokens(
      [rawSubjectTemplate, draft.htmlBody, draft.textBody],
      previewVars
    );
  }, [draft, rawSubjectTemplate, previewVars]);

  const autocompleteSuggestions = useMemo(() => {
    if (!autocompleteState || !draft) return [];
    return buildMergedSuggestions(
      draft.variables,
      PROCESS_CONTEXT_FIELDS,
      previewVars,
      autocompleteState.query
    );
  }, [autocompleteState, draft, previewVars]);

  const diagnosticReport = useMemo(() => {
    return diagnoseTemplateSources({
      subjectOrTitle: rawSubjectTemplate,
      subjectLabel: draft?.channel === 'EMAIL' ? 'Tiêu đề Email (Subject)' : 'Tiêu đề Thông báo',
      htmlBody: draft?.htmlBody || '',
      textBody: draft?.textBody || '',
    });
  }, [rawSubjectTemplate, draft?.channel, draft?.htmlBody, draft?.textBody]);

  const htmlLineStatusMap = useMemo(() => {
    const map = new Map<number, 'error' | 'warning'>();
    diagnosticReport.bySource.html.forEach((d) => {
      const existing = map.get(d.line);
      if (d.severity === 'error' || !existing) {
        map.set(d.line, d.severity);
      }
    });
    return map;
  }, [diagnosticReport.bySource.html]);

  const toggleCheckTemplate = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allFilteredSelected =
    filteredTemplates.length > 0 &&
    filteredTemplates.every((t) => checkedIds.includes(t.id));

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredTemplates.map((t) => t.id));
      setCheckedIds((prev) => prev.filter((id) => !filteredSet.has(id)));
    } else {
      setCheckedIds((prev) =>
        Array.from(new Set([...prev, ...filteredTemplates.map((t) => t.id)]))
      );
    }
  };

  const handleCreateSubmit = () => {
    const cleanCode = createCode.trim().toUpperCase().replace(/\s+/g, '_') || 'CUSTOM_TPL';
    const initialVars = [
      { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0999', required: true, type: 'string' as const },
      { key: 'customerName', label: 'Khách hàng', sampleValue: 'Nguyễn Văn An', required: true, type: 'string' as const },
    ];
    const initialHtml =
      createChannel === 'EMAIL'
        ? `<div style="font-family:sans-serif;max-width:560px;margin:16px auto;padding:20px;border:1px solid #e2e8f0;border-radius:12px;background:#fff;">\n  <h2 style="color:#059669;margin-top:0;">Thông Báo Hồ Sơ {{trackingCode}}</h2>\n  <p>Kính gửi <strong>{{customerName}}</strong>,</p>\n  {{#if note}}<p>Ghi chú: {{note}}</p>{{else}}<p>Hệ thống vừa ghi nhận cập nhật mới cho yêu cầu của bạn.</p>{{/if}}\n</div>`
        : 'Hồ sơ {{trackingCode}} của {{customerName}} vừa có cập nhật mới.';
    const initialText = 'Hồ sơ {{trackingCode}} của {{customerName}} vừa có cập nhật mới trên hệ thống ECMBPM.';
    const initialSubject = createChannel === 'EMAIL' ? '[ECMBPM] Thông báo mới cho hồ sơ {{trackingCode}}' : undefined;
    const initialTitle = 'Thông báo từ hệ thống ECMBPM ({{trackingCode}})';
    const nowTime =
      new Date().toLocaleDateString('vi-VN') +
      ' ' +
      new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    const newTpl: NotificationTemplate = {
      id: `tpl_${Date.now()}`,
      code: cleanCode,
      name: createName.trim() || cleanCode,
      description: 'Template mới khởi tạo từ Notification Management Studio',
      channel: createChannel,
      category: createCategory,
      subject: initialSubject,
      title: initialTitle,
      htmlBody: initialHtml,
      textBody: initialText,
      variables: initialVars,
      version: 1,
      status: 'DRAFT',
      tags: ['custom'],
      updatedAt: nowTime,
      updatedBy: 'tambv',
      usageCount24h: 0,
      versionHistory: [
        {
          version: 1,
          name: createName.trim() || cleanCode,
          subject: initialSubject,
          title: initialTitle,
          htmlBody: initialHtml,
          textBody: initialText,
          variables: initialVars,
          status: 'DRAFT',
          savedAt: nowTime,
          savedBy: 'tambv',
          changeNote: 'Khởi tạo template mới.',
        },
      ],
    };
    onSaveTemplate(newTpl, true);
    setSelectedId(newTpl.id);
    setShowCreateModal(false);
  };

  const createModalJsx = showCreateModal ? (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
            Tạo Notification Template Mới
          </h4>
          <button
            type="button"
            onClick={() => setShowCreateModal(false)}
            className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Mã Template (Code):
            </label>
            <input
              type="text"
              value={createCode}
              onChange={(e) => setCreateCode(e.target.value)}
              className="input-control w-full font-mono uppercase"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Tên hiển thị:
            </label>
            <input
              type="text"
              value={createName}
              onChange={(e) => setCreateName(e.target.value)}
              className="input-control w-full"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Kênh gửi (Channel):
              </label>
              <select
                value={createChannel}
                onChange={(e) => setCreateChannel(e.target.value as NotificationChannel)}
                className="input-control w-full"
              >
                <option value="EMAIL">EMAIL</option>
                <option value="PUSH">PUSH</option>
                <option value="SMS">SMS</option>
                <option value="IN_APP">IN_APP</option>
                <option value="WEBHOOK">WEBHOOK</option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                Phân loại:
              </label>
              <select
                value={createCategory}
                onChange={(e) =>
                  setCreateCategory(e.target.value as NotificationTemplate['category'])
                }
                className="input-control w-full"
              >
                <option value="WORKFLOW">WORKFLOW</option>
                <option value="SLA_ALERT">SLA_ALERT</option>
                <option value="SECURITY">SECURITY</option>
                <option value="CUSTOMER_CARE">CUSTOMER_CARE</option>
                <option value="SYSTEM">SYSTEM</option>
              </select>
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setShowCreateModal(false)}
            className="btn-secondary"
          >
            Hủy
          </button>
          <button type="button" onClick={handleCreateSubmit} className="btn-primary">
            <Check className="w-3.5 h-3.5" />
            <span>Khởi Tạo Template</span>
          </button>
        </div>
      </div>
    </div>
  ) : null;

  if (!draft) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
          Chưa có template nào trong danh mục
        </p>
        <p className="text-xs text-slate-500">
          Khởi tạo template mới để bắt đầu thiết kế Email HTML, Push, SMS hoặc In-App Notification.
        </p>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="btn-primary text-xs inline-flex"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tạo Template Mới</span>
        </button>
        {createModalJsx}
      </div>
    );
  }

  // Real-time compiled strings as user types
  const compiledSubjectOrTitle = renderTemplateString(rawSubjectTemplate, previewVars, false);
  const compiledHtml = renderTemplateString(draft.htmlBody, previewVars, true);
  const compiledText = renderTemplateString(draft.textBody, previewVars, false);

  const handleJumpToDiagnostic = (diag: TemplateDiagnostic) => {
    if (viewMode === 'preview') {
      setViewMode('split');
    }
    requestAnimationFrame(() => {
      const el =
        diag.source === 'subject'
          ? subjectInputRef.current
          : diag.source === 'html'
          ? htmlEditorRef.current
          : textEditorRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(diag.offsetStart, diag.offsetEnd);
      if (el instanceof HTMLTextAreaElement) {
        const targetScrollTop = Math.max(0, (diag.line - 4) * 18);
        el.scrollTop = targetScrollTop;
        if (diag.source === 'html' && htmlGutterRef.current) {
          htmlGutterRef.current.scrollTop = targetScrollTop;
        }
      }
    });
  };

  const handleApplyDiagnosticQuickFix = (diag: TemplateDiagnostic) => {
    if (!diag.quickFix) return;
    const { replaceStart, replaceEnd, replacement, label } = diag.quickFix;
    const applyPatch = (raw: string) =>
      raw.slice(0, replaceStart) + replacement + raw.slice(replaceEnd);

    if (diag.source === 'subject') {
      if (draft.channel === 'EMAIL') {
        setDraft((prev) => ({ ...prev, subject: applyPatch(prev.subject || '') }));
      } else {
        setDraft((prev) => ({ ...prev, title: applyPatch(prev.title || '') }));
      }
    } else if (diag.source === 'html') {
      setDraft((prev) => ({ ...prev, htmlBody: applyPatch(prev.htmlBody) }));
    } else {
      setDraft((prev) => ({ ...prev, textBody: applyPatch(prev.textBody) }));
    }

    requestAnimationFrame(() => {
      const el =
        diag.source === 'subject'
          ? subjectInputRef.current
          : diag.source === 'html'
          ? htmlEditorRef.current
          : textEditorRef.current;
      if (el) {
        el.focus();
        const nextPos = replaceStart + replacement.length;
        el.setSelectionRange(nextPos, nextPos);
      }
    });
    onNotify(`Đã áp dụng sửa nhanh: ${label}`);
  };

  // Cursor-aware snippet/variable insertion
  const insertAtCursor = (snippet: string, target: 'html' | 'text' = draft.channel === 'EMAIL' ? 'html' : 'text') => {
    const el = target === 'html' ? htmlEditorRef.current : textEditorRef.current;
    const field = target === 'html' ? 'htmlBody' : 'textBody';
    const current = draft[field];

    if (el) {
      const start = el.selectionStart ?? current.length;
      const end = el.selectionEnd ?? current.length;
      const next = current.slice(0, start) + snippet + current.slice(end);
      setDraft((prev) => ({ ...prev, [field]: next }));
      requestAnimationFrame(() => {
        el.focus();
        const cursorPos = start + snippet.length;
        el.setSelectionRange(cursorPos, cursorPos);
      });
    } else {
      setDraft((prev) => ({ ...prev, [field]: prev[field] + snippet }));
    }
  };

  const handleInsertVar = (key: string) => {
    const token = `{{${key}}}`;
    insertAtCursor(token);
    onNotify(`Đã chèn biến ${token} tại vị trí con trỏ.`);
  };

  const updateAutocompleteForElement = (
    target: EditorTarget,
    value: string,
    el: HTMLInputElement | HTMLTextAreaElement
  ) => {
    const cursorPos = el.selectionStart ?? value.length;
    const match = detectVariableTrigger(value, cursorPos);
    if (!match) {
      if (autocompleteState?.target === target) {
        setAutocompleteState(null);
      }
      return;
    }

    let position = { top: 38, left: 0 };
    if (target !== 'subject' && el instanceof HTMLTextAreaElement) {
      const caret = getTextareaCaretCoords(el, cursorPos);
      const maxLeft = Math.max(0, el.clientWidth - 348);
      const maxTop = Math.max(28, el.clientHeight - 8);
      position = {
        top: Math.min(Math.max(24, caret.top + caret.lineHeight + 4), maxTop),
        left: Math.min(Math.max(0, caret.left), maxLeft),
      };
    }

    setAutocompleteState({
      target,
      query: match.query,
      replaceStart: match.replaceStart,
      replaceEnd: match.replaceEnd,
      position,
      activeIndex: 0,
    });
  };

  const applyAutocompleteSuggestion = (item: AutocompleteSuggestion) => {
    if (!autocompleteState) return;
    const { target, replaceStart, replaceEnd } = autocompleteState;

    const currentText =
      target === 'subject'
        ? draft.channel === 'EMAIL'
          ? draft.subject || ''
          : draft.title || ''
        : target === 'html'
        ? draft.htmlBody
        : draft.textBody;

    const updatedText =
      currentText.slice(0, replaceStart) + item.insertText + currentText.slice(replaceEnd);

    setDraft((prev) => {
      const nextVars =
        !item.alreadyDefinedInTemplate &&
        !item.key.startsWith('#') &&
        !prev.variables.some((v) => v.key === item.key)
          ? [
              ...prev.variables,
              {
                key: item.key,
                label: item.label,
                sampleValue: item.sampleValue || 'Sample Value',
                required: false,
                type: item.type,
              },
            ]
          : prev.variables;

      if (target === 'subject') {
        return prev.channel === 'EMAIL'
          ? { ...prev, subject: updatedText, variables: nextVars }
          : { ...prev, title: updatedText, variables: nextVars };
      }
      if (target === 'html') {
        return { ...prev, htmlBody: updatedText, variables: nextVars };
      }
      return { ...prev, textBody: updatedText, variables: nextVars };
    });

    if (!item.key.startsWith('#') && !previewVars[item.key]) {
      setPreviewVars((prev) => ({
        ...prev,
        [item.key]: item.sampleValue || 'Sample Value',
      }));
    }

    const nextCaretPos = replaceStart + item.insertText.length;
    setAutocompleteState(null);

    requestAnimationFrame(() => {
      const el =
        target === 'subject'
          ? subjectInputRef.current
          : target === 'html'
          ? htmlEditorRef.current
          : textEditorRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCaretPos, nextCaretPos);
      }
    });
  };

  const handleAutocompleteKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    target: EditorTarget
  ) => {
    if (!autocompleteState || autocompleteState.target !== target) return;
    const total = autocompleteSuggestions.length;

    if (e.key === 'Escape') {
      e.preventDefault();
      setAutocompleteState(null);
      return;
    }

    if (total === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setAutocompleteState((prev) =>
        prev ? { ...prev, activeIndex: (prev.activeIndex + 1) % total } : null
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setAutocompleteState((prev) =>
        prev ? { ...prev, activeIndex: (prev.activeIndex - 1 + total) % total } : null
      );
    } else if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      const idx = Math.min(autocompleteState.activeIndex, total - 1);
      applyAutocompleteSuggestion(autocompleteSuggestions[idx]);
    }
  };

  const handleQuickAddVariable = (key: string, defaultSample = 'Giá trị mẫu') => {
    const cleanKey = key.trim().replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!cleanKey) return;
    if (!draft.variables.some((v) => v.key === cleanKey)) {
      setDraft((prev) => ({
        ...prev,
        variables: [
          ...prev.variables,
          { key: cleanKey, label: cleanKey, sampleValue: defaultSample, required: false, type: 'string' },
        ],
      }));
    }
    setPreviewVars((prev) => ({
      ...prev,
      [cleanKey]: prev[cleanKey] || defaultSample,
    }));
    onNotify(`Đã khai báo biến {{${cleanKey}}} vào danh sách inject.`);
  };

  const handleAddVariableField = () => {
    const cleanKey = newVarKey.trim().replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!cleanKey) return;
    if (draft.variables.some((v) => v.key === cleanKey)) {
      onNotify(`Biến {{${cleanKey}}} đã tồn tại.`);
      return;
    }
    const sample = newVarSample.trim() || 'Sample Value';
    handleQuickAddVariable(cleanKey, sample);
    setNewVarKey('');
    setNewVarSample('');
  };

  const handleSaveDraft = () => {
    const nextVersion = draft.version + 1;
    const savedTimestamp =
      new Date().toLocaleDateString('vi-VN') +
      ' ' +
      new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const snapshot: TemplateVersionSnapshot = {
      version: nextVersion,
      name: draft.name,
      subject: draft.subject,
      title: draft.title,
      htmlBody: draft.htmlBody,
      textBody: draft.textBody,
      variables: draft.variables,
      status: draft.status,
      savedAt: savedTimestamp,
      savedBy: 'tambv',
      changeNote:
        changeNote.trim() ||
        `Cập nhật nội dung HTML/Handlebars và biến mẫu cho phiên bản v${nextVersion}.`,
    };
    const prevHistory = draft.versionHistory && draft.versionHistory.length > 0
      ? draft.versionHistory
      : [
          {
            version: draft.version,
            name: selectedTemplate.name,
            subject: selectedTemplate.subject,
            title: selectedTemplate.title,
            htmlBody: selectedTemplate.htmlBody,
            textBody: selectedTemplate.textBody,
            variables: selectedTemplate.variables,
            status: selectedTemplate.status,
            savedAt: selectedTemplate.updatedAt,
            savedBy: selectedTemplate.updatedBy,
            changeNote: 'Phiên bản trước khi chỉnh sửa',
          },
        ];

    const updated: NotificationTemplate = {
      ...draft,
      version: nextVersion,
      updatedAt: savedTimestamp,
      updatedBy: 'tambv',
      versionHistory: [snapshot, ...prevHistory],
    };
    setChangeNote('');
    onSaveTemplate(updated, false);
  };

  const handleRollbackAction = (snapshot: TemplateVersionSnapshot) => {
    if (onRollbackTemplate) {
      onRollbackTemplate(draft.id, snapshot);
      return;
    }
    const nextVersion = draft.version + 1;
    const savedTimestamp =
      new Date().toLocaleDateString('vi-VN') +
      ' ' +
      new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const rollbackSnap: TemplateVersionSnapshot = {
      version: nextVersion,
      name: snapshot.name,
      subject: snapshot.subject,
      title: snapshot.title,
      htmlBody: snapshot.htmlBody,
      textBody: snapshot.textBody,
      variables: snapshot.variables,
      status: snapshot.status,
      savedAt: savedTimestamp,
      savedBy: 'tambv',
      changeNote: `Khôi phục (rollback) nội dung từ phiên bản v${snapshot.version}`,
      isRollback: true,
      rolledBackFromVersion: snapshot.version,
    };
    const updated: NotificationTemplate = {
      ...draft,
      name: snapshot.name,
      subject: snapshot.subject,
      title: snapshot.title,
      htmlBody: snapshot.htmlBody,
      textBody: snapshot.textBody,
      variables: snapshot.variables,
      status: snapshot.status,
      version: nextVersion,
      updatedAt: savedTimestamp,
      updatedBy: 'tambv',
      versionHistory: [rollbackSnap, ...(draft.versionHistory || [])],
    };
    onSaveTemplate(updated, false);
  };

  const getChannelIcon = (ch: NotificationChannel) => {
    switch (ch) {
      case 'EMAIL':
        return <Mail className="w-3.5 h-3.5 text-emerald-600" />;
      case 'PUSH':
        return <Bell className="w-3.5 h-3.5 text-blue-500" />;
      case 'SMS':
        return <MessageSquare className="w-3.5 h-3.5 text-amber-500" />;
      case 'WEBHOOK':
        return <Globe className="w-3.5 h-3.5 text-purple-500" />;
      default:
        return <Layers className="w-3.5 h-3.5 text-teal-500" />;
    }
  };

  const definedKeys = draft.variables.map((v) => v.key);
  const definedKeysSet = new Set(definedKeys);

  const versionCount = draft.versionHistory?.length || 1;

  return (
    <div className="space-y-4">
      <TemplateBatchOperationsBar
        selectedIds={checkedIds}
        totalFilteredCount={filteredTemplates.length}
        availableTags={allAvailableTags}
        onClearSelection={() => setCheckedIds([])}
        onSelectAllFiltered={() =>
          setCheckedIds(Array.from(new Set([...checkedIds, ...filteredTemplates.map((t) => t.id)])))
        }
        onBulkUpdateStatus={(nextStatus) => {
          onBulkUpdateStatus?.(checkedIds, nextStatus);
        }}
        onBulkAssignTags={(tags, mode) => {
          onBulkAssignTags?.(checkedIds, tags, mode);
        }}
        onBulkDelete={() => {
          const toRemove = [...checkedIds];
          setCheckedIds([]);
          onBulkDeleteTemplates?.(toRemove);
        }}
      />

      <div className="flex flex-col xl:flex-row gap-4 items-start">
      {/* LEFT PANE: Collapsible Template Catalog List */}
      {!catalogCollapsed && (
        <div className="w-full xl:w-64 shrink-0 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-3.5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                Templates ({filteredTemplates.length})
              </h4>
              <p className="text-[11px] text-slate-500">HTML / Handlebars</p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="btn-primary text-[11px] py-1.5 px-2.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo Mới</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm mã, tên hoặc tag..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar text-[11px]">
            {(['ALL', 'EMAIL', 'PUSH', 'SMS', 'IN_APP'] as const).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`px-2 py-1 rounded-md font-semibold whitespace-nowrap cursor-pointer transition-all ${
                  channelFilter === ch
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {ch === 'ALL' ? 'Tất cả' : ch}
              </button>
            ))}
          </div>

          {/* Tag Filter + Batch Select-All Row */}
          <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800 text-[11px]">
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={allFilteredSelected}
                onChange={toggleSelectAllFiltered}
                className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <span className="whitespace-nowrap">Chọn tất cả</span>
            </label>

            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="max-w-[116px] px-1.5 py-0.5 text-[10.5px] font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-600 dark:text-slate-300 cursor-pointer truncate"
            >
              <option value="ALL">Tag: Tất cả</option>
              {allAvailableTags.map((tag) => (
                <option key={tag} value={tag}>
                  #{tag}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2 max-h-[620px] overflow-y-auto pr-0.5">
            {filteredTemplates.map((tpl) => {
              const isSelected = tpl.id === draft.id;
              const isChecked = checkedIds.includes(tpl.id);
              return (
                <div
                  key={tpl.id}
                  onClick={() => setSelectedId(tpl.id)}
                  className={`p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                    isSelected
                      ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-500 ring-2 ring-emerald-500/10'
                      : isChecked
                      ? 'bg-emerald-50/20 dark:bg-emerald-950/10 border-emerald-300 dark:border-emerald-800'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleCheckTemplate(tpl.id)}
                        aria-label={`Chọn template ${tpl.code}`}
                        className="rounded border-slate-300 dark:border-slate-600 text-emerald-600 focus:ring-emerald-500 cursor-pointer shrink-0"
                      />
                      {getChannelIcon(tpl.channel)}
                      <span className="font-mono font-bold text-[11px] text-slate-900 dark:text-slate-100 truncate">
                        {tpl.code}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-bold font-mono shrink-0 ${
                        tpl.status === 'ACTIVE'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : tpl.status === 'ARCHIVED'
                          ? 'text-slate-400 line-through'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {tpl.status} · v{tpl.version}
                    </span>
                  </div>

                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-1 pl-5">
                    {tpl.name}
                  </p>

                  {tpl.tags && tpl.tags.length > 0 && (
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate pl-5">
                      {tpl.tags.map((tag) => `#${tag}`).join(' · ')}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[10.5px] text-slate-400 pl-5">
                    <span>
                      {tpl.channel} · {tpl.category}
                    </span>
                    <span className="font-mono tabular-nums">{tpl.usageCount24h.toLocaleString()} / 24h</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* CENTER PANE: Side-by-Side Raw HTML/Handlebars Editor + Live Preview */}
      <div className="flex-1 min-w-0 w-full bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 shadow-2xs space-y-4">
        {/* Top Action Bar */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5 flex-wrap">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setCatalogCollapsed((c) => !c)}
              className="p-1.5 mt-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              title={catalogCollapsed ? 'Hiện danh sách Templates' : 'Thu gọn danh sách để mở rộng không gian Side-by-Side'}
            >
              {catalogCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                {getChannelIcon(draft.channel)}
                {catalogCollapsed ? (
                  <select
                    value={draft.id}
                    onChange={(e) => setSelectedId(e.target.value)}
                    className="font-mono font-bold text-xs text-emerald-700 dark:text-emerald-400 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-0.5 cursor-pointer"
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.code} ({t.channel})
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-mono font-bold text-sm text-emerald-700 dark:text-emerald-400">
                    {draft.code}
                  </span>
                )}
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono text-xs text-slate-500 tabular-nums">v{draft.version}</span>
                <select
                  value={draft.status}
                  onChange={(e) => setDraft({ ...draft, status: e.target.value as TemplateStatus })}
                  className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </select>
              </div>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                className="mt-1 font-bold text-sm text-slate-900 dark:text-slate-100 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-emerald-500 focus:outline-none w-full max-w-lg"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* View Mode Switcher */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer whitespace-nowrap ${
                  viewMode === 'split'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                <Columns2 className="w-3 h-3" />
                <span>Side-by-Side</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('edit')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer whitespace-nowrap ${
                  viewMode === 'edit'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                <Code2 className="w-3 h-3" />
                <span>HTML/HBS</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('preview')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded font-semibold cursor-pointer whitespace-nowrap ${
                  viewMode === 'preview'
                    ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>Preview</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="Ghi chú thay đổi phiên bản..."
                className="hidden sm:block w-44 px-2.5 py-1.5 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleSaveDraft}
                className="btn-primary text-xs whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Lưu (v{draft.version + 1})</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const nextOpen = !showVersionHistory;
                setShowVersionHistory(nextOpen);
                if (nextOpen) {
                  setCatalogCollapsed(true);
                }
              }}
              className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                showVersionHistory
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
              }`}
              title="Mở/đóng thanh lịch sử phiên bản & khôi phục"
            >
              <History className="w-3.5 h-3.5" />
              <span>Version History ({versionCount})</span>
            </button>

            <button
              type="button"
              onClick={() => onTestSendTemplate(draft, previewVars)}
              className="btn-secondary text-xs text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800 whitespace-nowrap"
            >
              <Send className="w-3.5 h-3.5 text-emerald-600" />
              <span>Gửi Thử</span>
            </button>

            {templates.length > 1 && (
              <button
                type="button"
                onClick={() => onDeleteTemplate(draft.id)}
                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                title="Xóa template"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Editor & Live Preview Side-by-Side Content */}
        <div
          className={`grid gap-4 items-stretch ${
            viewMode === 'split' ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1'
          }`}
        >
          {/* EDITOR COLUMN */}
          {viewMode !== 'preview' && (
            <div
              className={`${
                viewMode === 'split' ? 'lg:col-span-6' : 'col-span-1'
              } space-y-3 text-xs flex flex-col`}
            >
              {/* Subject / Title with {{ Autocomplete */}
              <div className="space-y-1 relative">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                    {draft.channel === 'EMAIL'
                      ? 'Tiêu đề Email (Subject · gõ {{ để gợi ý biến):'
                      : 'Tiêu đề Thông báo (Title · gõ {{ để gợi ý biến):'}
                  </label>
                  {diagnosticReport.bySource.subject.length > 0 && (
                    <span className="font-mono text-[10.5px] font-semibold text-rose-600 dark:text-rose-400">
                      {diagnosticReport.bySource.subject.length} lỗi cú pháp
                    </span>
                  )}
                </div>
                <input
                  ref={subjectInputRef}
                  type="text"
                  value={draft.channel === 'EMAIL' ? draft.subject || '' : draft.title || ''}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    if (draft.channel === 'EMAIL') {
                      setDraft({ ...draft, subject: nextVal });
                    } else {
                      setDraft({ ...draft, title: nextVal });
                    }
                    updateAutocompleteForElement('subject', nextVal, e.currentTarget);
                  }}
                  onKeyDown={(e) => handleAutocompleteKeyDown(e, 'subject')}
                  onClick={(e) =>
                    updateAutocompleteForElement('subject', e.currentTarget.value, e.currentTarget)
                  }
                  onBlur={() => setAutocompleteState((prev) => (prev?.target === 'subject' ? null : prev))}
                  className={`input-control w-full font-medium ${
                    diagnosticReport.bySource.subject.length > 0
                      ? 'border-rose-400 dark:border-rose-700 focus:border-rose-500'
                      : ''
                  }`}
                />
                {autocompleteState?.target === 'subject' && (
                  <VariableAutocompleteDropdown
                    suggestions={autocompleteSuggestions}
                    activeIndex={autocompleteState.activeIndex}
                    query={autocompleteState.query}
                    position={autocompleteState.position}
                    onSelect={applyAutocompleteSuggestion}
                    onHoverIndex={(idx) =>
                      setAutocompleteState((prev) => (prev ? { ...prev, activeIndex: idx } : null))
                    }
                    onClose={() => setAutocompleteState(null)}
                  />
                )}
              </div>

              {/* Variable & Handlebars Snippet Inserter */}
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[10.5px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Braces className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Chèn Biến &amp; Cú Pháp Handlebars Tại Con Trỏ</span>
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        insertAtCursor('{{#if branchName}}Tại {{branchName}}{{else}}Hội sở{{/if}}')
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-800 text-emerald-300 font-mono text-[10px] cursor-pointer hover:bg-slate-700"
                      title="Chèn khối điều kiện Handlebars {{#if}}...{{else}}...{{/if}}"
                    >
                      +#if/else
                    </button>
                    <button
                      type="button"
                      onClick={() => insertAtCursor('{{#unless skipFlag}}Nội dung{{/unless}}')}
                      className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-[10px] cursor-pointer hover:bg-slate-700"
                      title="Chèn khối {{#unless}}...{{/unless}}"
                    >
                      +#unless
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {draft.variables.map((v) => {
                    const isUsed = detectedTokens.some((t) => t.key === v.key);
                    return (
                      <button
                        key={v.key}
                        type="button"
                        onClick={() => handleInsertVar(v.key)}
                        className={`px-2 py-0.5 rounded-md border font-mono text-[10.5px] cursor-pointer transition-colors ${
                          isUsed
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-emerald-500'
                        }`}
                        title={`${v.label} (VD: ${v.sampleValue}) — Click để chèn tại con trỏ`}
                      >
                        {`{{${v.key}}}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Raw HTML / Handlebars Editor with Line Numbers & {{ Autocomplete */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px] gap-2">
                  <label className="font-semibold text-slate-700 dark:text-slate-300">
                    {draft.channel === 'EMAIL'
                      ? 'Raw HTML / Handlebars Editor (Gõ {{ để gợi ý biến):'
                      : 'Raw HTML / Rich Markup Template (Gõ {{ để gợi ý):'}
                  </label>
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    {diagnosticReport.bySource.html.length > 0 && (
                      <span className="text-rose-600 dark:text-rose-400 font-semibold">
                        {diagnosticReport.bySource.html.length} diagnostic
                      </span>
                    )}
                    <span className="text-slate-400">
                      {draft.htmlBody.split('\n').length} dòng · {draft.htmlBody.length} ký tự
                    </span>
                  </div>
                </div>
                <div
                  className={`flex rounded-xl overflow-hidden bg-slate-950 border ${
                    diagnosticReport.bySource.html.some((d) => d.severity === 'error')
                      ? 'border-rose-500/80'
                      : diagnosticReport.bySource.html.length > 0
                      ? 'border-amber-500/70'
                      : 'border-slate-800'
                  }`}
                >
                  {/* Synchronized Line-Number Gutter with Error Indicators */}
                  <div
                    ref={htmlGutterRef}
                    aria-hidden="true"
                    className="w-10 shrink-0 bg-slate-900/90 border-r border-slate-800 py-3 select-none overflow-hidden font-mono text-[11px] leading-[18px] text-right"
                  >
                    {draft.htmlBody.split('\n').map((_, idx) => {
                      const lineNum = idx + 1;
                      const lineSeverity = htmlLineStatusMap.get(lineNum);
                      return (
                        <div
                          key={lineNum}
                          className={`px-2 tabular-nums ${
                            lineSeverity === 'error'
                              ? 'bg-rose-500/25 text-rose-300 font-bold'
                              : lineSeverity === 'warning'
                              ? 'bg-amber-500/20 text-amber-300 font-semibold'
                              : 'text-slate-600'
                          }`}
                        >
                          {lineNum}
                        </div>
                      );
                    })}
                  </div>

                  <div className="relative flex-1 min-w-0">
                    <textarea
                      ref={htmlEditorRef}
                      rows={draft.channel === 'EMAIL' ? 14 : 6}
                      wrap="off"
                      value={draft.htmlBody}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setDraft({ ...draft, htmlBody: nextVal });
                        updateAutocompleteForElement('html', nextVal, e.currentTarget);
                      }}
                      onScroll={(e) => {
                        if (htmlGutterRef.current) {
                          htmlGutterRef.current.scrollTop = e.currentTarget.scrollTop;
                        }
                      }}
                      onKeyDown={(e) => handleAutocompleteKeyDown(e, 'html')}
                      onClick={(e) =>
                        updateAutocompleteForElement('html', e.currentTarget.value, e.currentTarget)
                      }
                      onBlur={() => setAutocompleteState((prev) => (prev?.target === 'html' ? null : prev))}
                      spellCheck={false}
                      placeholder="Nhập mã HTML và gõ {{ để chọn biến từ Process Context..."
                      className="w-full p-3 bg-slate-950 text-emerald-300 font-mono text-[11.5px] leading-[18px] focus:outline-none whitespace-pre overflow-auto resize-y block"
                    />
                    {autocompleteState?.target === 'html' && (
                      <VariableAutocompleteDropdown
                        suggestions={autocompleteSuggestions}
                        activeIndex={autocompleteState.activeIndex}
                        query={autocompleteState.query}
                        position={autocompleteState.position}
                        onSelect={applyAutocompleteSuggestion}
                        onHoverIndex={(idx) =>
                          setAutocompleteState((prev) => (prev ? { ...prev, activeIndex: idx } : null))
                        }
                        onClose={() => setAutocompleteState(null)}
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Plain Text / Channel Message Body with {{ Autocomplete */}
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block">
                    {draft.channel === 'EMAIL'
                      ? 'Nội dung Plain Text Fallback (Gõ {{ để gợi ý biến):'
                      : 'Nội dung Hiển Thị Chính (Push / SMS / In-App · gõ {{):'}
                  </label>
                  {diagnosticReport.bySource.text.length > 0 && (
                    <span className="font-mono text-[10.5px] font-semibold text-rose-600 dark:text-rose-400">
                      {diagnosticReport.bySource.text.length} lỗi cú pháp
                    </span>
                  )}
                </div>
                <div className="relative">
                  <textarea
                    ref={textEditorRef}
                    rows={draft.channel === 'EMAIL' ? 3 : 5}
                    value={draft.textBody}
                    onChange={(e) => {
                      const nextVal = e.target.value;
                      setDraft({ ...draft, textBody: nextVal });
                      updateAutocompleteForElement('text', nextVal, e.currentTarget);
                    }}
                    onKeyDown={(e) => handleAutocompleteKeyDown(e, 'text')}
                    onClick={(e) =>
                      updateAutocompleteForElement('text', e.currentTarget.value, e.currentTarget)
                    }
                    onBlur={() => setAutocompleteState((prev) => (prev?.target === 'text' ? null : prev))}
                    className={`input-control w-full leading-relaxed font-mono text-[11.5px] ${
                      diagnosticReport.bySource.text.length > 0
                        ? 'border-rose-400 dark:border-rose-700 focus:border-rose-500'
                        : ''
                    }`}
                  />
                  {autocompleteState?.target === 'text' && (
                    <VariableAutocompleteDropdown
                      suggestions={autocompleteSuggestions}
                      activeIndex={autocompleteState.activeIndex}
                      query={autocompleteState.query}
                      position={autocompleteState.position}
                      onSelect={applyAutocompleteSuggestion}
                      onHoverIndex={(idx) =>
                        setAutocompleteState((prev) => (prev ? { ...prev, activeIndex: idx } : null))
                      }
                      onClose={() => setAutocompleteState(null)}
                    />
                  )}
                </div>
              </div>

              {/* Live Variable Values & Injection Tester */}
              <div className="p-3 bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Context Payload (Sửa Trực Tiếp Để Xem Inject Live)</span>
                  </span>
                  <span className="text-[10.5px] font-mono text-slate-400 tabular-nums">
                    {draft.variables.length} biến
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                  {draft.variables.map((v) => {
                    const tokenMatch = detectedTokens.find((t) => t.key === v.key);
                    return (
                      <div key={v.key} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10.5px] font-mono">
                          <label className="text-slate-600 dark:text-slate-300 font-semibold">
                            {v.key} {v.required && <span className="text-rose-500">*</span>}
                          </label>
                          <span className="text-slate-400 tabular-nums">
                            {tokenMatch ? `${tokenMatch.occurrences}x` : 'chưa dùng'}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={previewVars[v.key] ?? ''}
                          onChange={(e) =>
                            setPreviewVars((prev) => ({ ...prev, [v.key]: e.target.value }))
                          }
                          className="w-full px-2.5 py-1 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    );
                  })}

                  {/* Auto-detected ad-hoc tokens typed directly in HTML/Handlebars */}
                  {detectedTokens
                    .filter((tok) => !definedKeysSet.has(tok.key))
                    .map((tok) => (
                      <div key={tok.key} className="space-y-0.5">
                        <div className="flex items-center justify-between text-[10.5px] font-mono">
                          <label className="text-amber-700 dark:text-amber-400 font-semibold">
                            {tok.key} (mới phát hiện)
                          </label>
                          <button
                            type="button"
                            onClick={() => handleQuickAddVariable(tok.key, previewVars[tok.key] || 'Giá trị mới')}
                            className="text-emerald-700 dark:text-emerald-400 hover:underline font-sans cursor-pointer"
                          >
                            + Lưu biến
                          </button>
                        </div>
                        <input
                          type="text"
                          value={previewVars[tok.key] ?? ''}
                          onChange={(e) =>
                            setPreviewVars((prev) => ({ ...prev, [tok.key]: e.target.value }))
                          }
                          placeholder={`Nhập giá trị test cho {{${tok.key}}}...`}
                          className="w-full px-2.5 py-1 text-[11px] bg-amber-50/40 dark:bg-amber-950/20 border border-amber-300 dark:border-amber-700 rounded-md focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    ))}
                </div>

                {/* Add New Variable */}
                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center gap-2">
                  <input
                    type="text"
                    value={newVarKey}
                    onChange={(e) => setNewVarKey(e.target.value)}
                    placeholder="Tên biến mới (vd: branchCode)"
                    className="flex-1 px-2 py-1 text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                  <input
                    type="text"
                    value={newVarSample}
                    onChange={(e) => setNewVarSample(e.target.value)}
                    placeholder="Giá trị mẫu"
                    className="flex-1 px-2 py-1 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md"
                  />
                  <button
                    type="button"
                    onClick={handleAddVariableField}
                    className="px-2.5 py-1 bg-slate-800 text-white rounded-md text-[11px] font-semibold cursor-pointer hover:bg-slate-700 whitespace-nowrap"
                  >
                    + Thêm Biến
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* REAL-TIME PREVIEW COLUMN */}
          {viewMode !== 'edit' && (
            <div className={`${viewMode === 'split' ? 'lg:col-span-6' : 'col-span-1'} flex flex-col`}>
              <NotificationPreviewRenderer
                channel={draft.channel}
                subjectOrTitle={compiledSubjectOrTitle}
                renderedHtml={compiledHtml}
                renderedText={compiledText}
                rawSubjectOrTitle={rawSubjectTemplate}
                rawHtml={draft.htmlBody}
                rawText={draft.textBody}
                variables={previewVars}
                definedVariableKeys={definedKeys}
                onQuickAddVariable={(k) => handleQuickAddVariable(k, previewVars[k] || 'Sample Value')}
                templateCode={draft.code}
                senderIdentity={
                  draft.channel === 'SMS' ? 'ECMBPM' : 'workflow-noreply@ecmbpm.vn'
                }
                recipient={
                  draft.channel === 'SMS'
                    ? '+84 912 348 775'
                    : draft.channel === 'PUSH'
                    ? 'device_fcm_tambv_ios'
                    : 'tuannm@congnghexanh.vn'
                }
              />
            </div>
          )}
        </div>

        {/* REAL-TIME TEMPLATE ERROR DIAGNOSTIC PANE */}
        <TemplateErrorDiagnosticPane
          report={diagnosticReport}
          onJumpToDiagnostic={handleJumpToDiagnostic}
          onApplyQuickFix={handleApplyDiagnosticQuickFix}
        />
      </div>

      {/* RIGHT SIDEBAR: Version History & Rollback */}
      {showVersionHistory && (
        <div className="w-full xl:w-80 shrink-0">
          <TemplateVersionHistorySidebar
            template={selectedTemplate}
            currentDraft={draft}
            previewVars={previewVars}
            onRollbackToVersion={handleRollbackAction}
            onClose={() => setShowVersionHistory(false)}
          />
        </div>
      )}

      {/* Create Template Modal */}
      {createModalJsx}
      </div>
    </div>
  );
};
