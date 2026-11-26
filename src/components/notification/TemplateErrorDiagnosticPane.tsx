import React, { useMemo, useState } from 'react';
import {
  TemplateDiagnostic,
  TemplateDiagnosticReport,
  TemplateSourceTarget,
} from '../../utils/handlebarsDiagnostics';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CornerDownRight,
  Crosshair,
  ShieldCheck,
  Wrench,
} from 'lucide-react';

interface TemplateErrorDiagnosticPaneProps {
  report: TemplateDiagnosticReport;
  onJumpToDiagnostic: (diag: TemplateDiagnostic) => void;
  onApplyQuickFix: (diag: TemplateDiagnostic) => void;
}

export const TemplateErrorDiagnosticPane: React.FC<TemplateErrorDiagnosticPaneProps> = ({
  report,
  onJumpToDiagnostic,
  onApplyQuickFix,
}) => {
  const [sourceFilter, setSourceFilter] = useState<'all' | TemplateSourceTarget>('all');
  const [collapsed, setCollapsed] = useState<boolean>(false);

  const visibleDiagnostics = useMemo(() => {
    if (sourceFilter === 'all') return report.diagnostics;
    return report.bySource[sourceFilter];
  }, [report, sourceFilter]);

  const totalIssues = report.errorCount + report.warningCount;

  const renderHighlightedSnippet = (diag: TemplateDiagnostic) => {
    const snippet = diag.lineSnippet;
    if (!snippet) {
      return <span className="italic text-slate-500">(dòng trống)</span>;
    }

    const colIdx = Math.max(0, diag.column - 1);
    const tokenLen = Math.max(1, diag.tokenText.length);
    const highlightEnd = Math.min(snippet.length, colIdx + tokenLen);

    const before = snippet.slice(0, colIdx);
    const hit = snippet.slice(colIdx, highlightEnd) || snippet.slice(colIdx, colIdx + 1);
    const after = snippet.slice(colIdx + hit.length);

    return (
      <code className="font-mono text-[11px] whitespace-pre">
        <span className="text-slate-300">{before}</span>
        <span
          className={
            diag.severity === 'error'
              ? 'bg-rose-500/30 text-rose-200 underline decoration-rose-400 decoration-wavy font-bold rounded-xs px-0.5'
              : 'bg-amber-500/25 text-amber-200 underline decoration-amber-400 decoration-wavy font-bold rounded-xs px-0.5'
          }
        >
          {hit}
        </span>
        <span className="text-slate-300">{after}</span>
      </code>
    );
  };

  return (
    <section
      aria-label="Template Error Diagnostic"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      {/* Header Bar */}
      <div className="px-4 py-2.5 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-800/40">
        <div className="flex items-center gap-2.5 min-w-0">
          {report.errorCount > 0 ? (
            <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0" />
          ) : report.warningCount > 0 ? (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
          ) : (
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
          )}

          <div className="flex items-center gap-2 flex-wrap text-xs">
            <h4 className="font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Template Error Diagnostic
            </h4>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-mono tabular-nums text-[11px]">
              {totalIssues === 0 ? (
                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                  0 Lỗi · Handlebars &amp; HTML hợp lệ
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  <span
                    className={
                      report.errorCount > 0
                        ? 'text-rose-600 dark:text-rose-400 font-bold'
                        : 'text-slate-500'
                    }
                  >
                    {report.errorCount} Lỗi cú pháp
                  </span>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">/</span>
                  <span
                    className={
                      report.warningCount > 0
                        ? 'text-amber-600 dark:text-amber-400 font-semibold'
                        : 'text-slate-500'
                    }
                  >
                    {report.warningCount} Cảnh báo HTML
                  </span>
                </span>
              )}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Source Scope Filter */}
          <div className="flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700 text-[11px]">
            {(
              [
                { id: 'all', label: 'Tất cả', count: report.diagnostics.length },
                { id: 'subject', label: 'Subject', count: report.bySource.subject.length },
                { id: 'html', label: 'HTML/HBS', count: report.bySource.html.length },
                { id: 'text', label: 'Plain Text', count: report.bySource.text.length },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceFilter(tab.id)}
                className={`px-2 py-0.5 rounded-md font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  sourceFilter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count > 0 && (
                  <span className="ml-1 font-mono tabular-nums text-[10px] text-rose-600 dark:text-rose-400 font-bold">
                    ({tab.count})
                  </span>
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            className="px-2 py-1 text-[11px] font-medium text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <span>{collapsed ? 'Mở rộng' : 'Thu gọn'}</span>
            {collapsed ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Diagnostic Body */}
      {!collapsed && (
        <div className="p-3.5">
          {visibleDiagnostics.length === 0 ? (
            <div className="flex items-center justify-between gap-3 py-1.5 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {sourceFilter === 'all'
                    ? 'Không phát hiện lỗi cú pháp Handlebars, thiếu thẻ đóng hay helper không hợp lệ.'
                    : 'Không có lỗi hoặc cảnh báo nào trong vùng soạn thảo này.'}
                </span>
              </div>
              <span className="hidden sm:inline font-mono text-[10.5px] text-slate-400 whitespace-nowrap">
                Parser: Real-time AST &amp; Tag Balance
              </span>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto pr-0.5">
              {visibleDiagnostics.map((diag) => (
                <div
                  key={diag.id}
                  className="py-2.5 first:pt-0 last:pb-0 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      {diag.severity === 'error' ? (
                        <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span
                            className={`font-mono font-bold ${
                              diag.severity === 'error'
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {diag.code}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            {diag.sourceLabel}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                            ·
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                            Line {diag.line}, Col {diag.column}
                          </span>
                        </div>

                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {diag.message}
                        </p>

                        {diag.suggestion && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                            <CornerDownRight className="w-3 h-3 shrink-0 text-slate-400" />
                            <span>{diag.suggestion}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Jump & Quick-Fix Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      {diag.quickFix && (
                        <button
                          type="button"
                          onClick={() => onApplyQuickFix(diag)}
                          className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                        >
                          <Wrench className="w-3 h-3" />
                          <span>{diag.quickFix.label}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onJumpToDiagnostic(diag)}
                        className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-medium cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                      >
                        <Crosshair className="w-3 h-3 text-slate-500" />
                        <span>Dòng {diag.line}</span>
                      </button>
                    </div>
                  </div>

                  {/* Line-Level Code Excerpt */}
                  <div className="ml-6 rounded-lg bg-slate-950 border border-slate-800 px-3 py-1.5 overflow-x-auto flex items-center gap-3">
                    <span className="font-mono tabular-nums text-[10.5px] text-slate-500 select-none shrink-0 border-r border-slate-800 pr-2.5">
                      {diag.line}
                    </span>
                    {renderHighlightedSnippet(diag)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
