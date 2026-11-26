import React, { useMemo, useState } from 'react';
import { NotificationTemplate, TemplateVersionSnapshot } from '../../types/notification';
import { renderTemplateString } from '../../data/mockNotificationData';
import { NotificationPreviewRenderer } from './NotificationPreviewRenderer';
import {
  Clock,
  Eye,
  History,
  RotateCcw,
  User,
  X,
  FileDiff,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';

interface TemplateVersionHistorySidebarProps {
  template: NotificationTemplate;
  currentDraft: NotificationTemplate;
  previewVars: Record<string, string>;
  onRollbackToVersion: (snapshot: TemplateVersionSnapshot) => void;
  onClose: () => void;
}

export const TemplateVersionHistorySidebar: React.FC<TemplateVersionHistorySidebarProps> = ({
  template,
  currentDraft,
  previewVars,
  onRollbackToVersion,
  onClose,
}) => {
  const historyList: TemplateVersionSnapshot[] = useMemo(() => {
    const existing = template.versionHistory && template.versionHistory.length > 0
      ? template.versionHistory
      : [
          {
            version: template.version,
            name: template.name,
            subject: template.subject,
            title: template.title,
            htmlBody: template.htmlBody,
            textBody: template.textBody,
            variables: template.variables,
            status: template.status,
            savedAt: template.updatedAt,
            savedBy: template.updatedBy,
            changeNote: 'Phiên bản hiện hành',
          },
        ];
    return [...existing].sort((a, b) => b.version - a.version);
  }, [template]);

  const [selectedVersionNum, setSelectedVersionNum] = useState<number>(
    historyList[1]?.version ?? historyList[0]?.version ?? template.version
  );
  const [inspectModalSnapshot, setInspectModalSnapshot] = useState<TemplateVersionSnapshot | null>(
    null
  );

  const selectedSnapshot =
    historyList.find((v) => v.version === selectedVersionNum) || historyList[0];

  // Build snapshot variable sample map merged with current previewVars
  const snapshotPreviewVars = useMemo(() => {
    if (!selectedSnapshot) return previewVars;
    const base: Record<string, string> = {};
    selectedSnapshot.variables.forEach((v) => {
      base[v.key] = previewVars[v.key] ?? v.sampleValue;
    });
    return { ...base, ...previewVars };
  }, [selectedSnapshot, previewVars]);

  const computeSummaryDiff = (snap: TemplateVersionSnapshot) => {
    const currentLines = currentDraft.htmlBody.split('\n').length;
    const pastLines = snap.htmlBody.split('\n').length;
    const lineDelta = currentLines - pastLines;
    const varDelta = currentDraft.variables.length - snap.variables.length;
    return {
      sameHtml: currentDraft.htmlBody === snap.htmlBody && currentDraft.textBody === snap.textBody,
      lineDelta,
      varDelta,
      pastLines,
    };
  };

  return (
    <>
      <aside className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl flex flex-col overflow-hidden shadow-2xs h-full">
        {/* Sidebar Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/40 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
              <History className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="truncate">Version History</span>
            </div>
            <p className="text-[11px] font-mono text-slate-500 truncate mt-0.5">
              {template.code} · {historyList.length} phiên bản
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
            title="Đóng Version History"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Version Timeline List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[430px]">
          {historyList.map((snap) => {
            const isCurrent = snap.version === template.version;
            const isSelected = selectedSnapshot?.version === snap.version;
            return (
              <div
                key={snap.version}
                onClick={() => setSelectedVersionNum(snap.version)}
                className={`p-3 rounded-xl border transition-all cursor-pointer space-y-1.5 ${
                  isSelected
                    ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-500 ring-1 ring-emerald-500/20'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100 tabular-nums">
                      v{snap.version}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-1.5 py-0.5 rounded">
                        Hiện hành
                      </span>
                    )}
                    {snap.isRollback && (
                      <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 px-1.5 py-0.5 rounded">
                        Rollback v{snap.rolledBackFromVersion}
                      </span>
                    )}
                  </div>
                  <span className="text-[10.5px] font-mono text-slate-400">{snap.status}</span>
                </div>

                <p className="text-[11.5px] text-slate-700 dark:text-slate-300 leading-snug">
                  {snap.changeNote}
                </p>

                <div className="flex items-center justify-between text-[10.5px] text-slate-400 pt-0.5">
                  <span className="inline-flex items-center gap-1 truncate">
                    <User className="w-3 h-3 shrink-0" />
                    <span>{snap.savedBy}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums shrink-0">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span>{snap.savedAt}</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Past Iteration Details & Actions */}
        {selectedSnapshot && (
          <div className="border-t border-slate-200 dark:border-slate-800 p-3.5 bg-slate-50/70 dark:bg-slate-950/40 space-y-3 shrink-0">
            {(() => {
              const diff = computeSummaryDiff(selectedSnapshot);
              const isCurrent = selectedSnapshot.version === template.version;
              return (
                <>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <FileDiff className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Chi tiết phiên bản v{selectedSnapshot.version}</span>
                      </span>
                      <span className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                        {diff.pastLines} dòng · {selectedSnapshot.variables.length} biến
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isCurrent
                        ? 'Đây là phiên bản đang lưu hiện hành.'
                        : diff.sameHtml
                        ? 'Nội dung HTML/Text trùng với bản đang chỉnh sửa.'
                        : `Khác bản hiện tại (${diff.lineDelta >= 0 ? `+${diff.lineDelta}` : diff.lineDelta} dòng HTML, ${diff.varDelta >= 0 ? `+${diff.varDelta}` : diff.varDelta} biến).`}
                    </p>
                  </div>

                  {/* Mini Code Snippet Preview */}
                  <pre className="p-2.5 rounded-lg bg-slate-950 text-emerald-300 font-mono text-[10.5px] max-h-28 overflow-auto leading-relaxed whitespace-pre-wrap break-all">
                    {template.channel === 'EMAIL' || selectedSnapshot.htmlBody.includes('<')
                      ? selectedSnapshot.htmlBody
                      : selectedSnapshot.textBody}
                  </pre>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setInspectModalSnapshot(selectedSnapshot)}
                      className="btn-secondary flex-1 text-xs py-1.5 justify-center whitespace-nowrap"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Xem Render v{selectedSnapshot.version}</span>
                    </button>

                    {!isCurrent ? (
                      <button
                        type="button"
                        onClick={() => onRollbackToVersion(selectedSnapshot)}
                        className="btn-primary flex-1 text-xs py-1.5 justify-center whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Roll Back v{selectedSnapshot.version}</span>
                      </button>
                    ) : (
                      <span className="flex-1 text-center text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 inline-flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đang sử dụng</span>
                      </span>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        )}
      </aside>

      {/* Historical Snapshot Visual Preview Modal */}
      {inspectModalSnapshot && (
        <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {template.code}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Snapshot v{inspectModalSnapshot.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>Lưu lúc {inspectModalSnapshot.savedAt} bởi {inspectModalSnapshot.savedBy}</span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                  {inspectModalSnapshot.name}
                </h4>
              </div>

              <div className="flex items-center gap-2">
                {inspectModalSnapshot.version !== template.version && (
                  <button
                    type="button"
                    onClick={() => {
                      onRollbackToVersion(inspectModalSnapshot);
                      setInspectModalSnapshot(null);
                    }}
                    className="btn-primary text-xs whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi Phục Về v{inspectModalSnapshot.version}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setInspectModalSnapshot(null)}
                  className="btn-secondary text-xs"
                >
                  Đóng
                </button>
              </div>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 flex-1 bg-slate-50/70 dark:bg-slate-950/60">
              <div className="px-3.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <strong>Ghi chú thay đổi:</strong> {inspectModalSnapshot.changeNote}
              </div>

              <NotificationPreviewRenderer
                channel={template.channel}
                subjectOrTitle={renderTemplateString(
                  template.channel === 'EMAIL'
                    ? inspectModalSnapshot.subject || inspectModalSnapshot.title || ''
                    : inspectModalSnapshot.title || '',
                  snapshotPreviewVars,
                  false
                )}
                renderedHtml={renderTemplateString(
                  inspectModalSnapshot.htmlBody,
                  snapshotPreviewVars,
                  true
                )}
                renderedText={renderTemplateString(
                  inspectModalSnapshot.textBody,
                  snapshotPreviewVars,
                  false
                )}
                rawSubjectOrTitle={
                  template.channel === 'EMAIL'
                    ? inspectModalSnapshot.subject || inspectModalSnapshot.title || ''
                    : inspectModalSnapshot.title || ''
                }
                rawHtml={inspectModalSnapshot.htmlBody}
                rawText={inspectModalSnapshot.textBody}
                variables={snapshotPreviewVars}
                templateCode={`${template.code} (v${inspectModalSnapshot.version})`}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
};
