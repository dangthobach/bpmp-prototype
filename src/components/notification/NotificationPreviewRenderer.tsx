import React, { useMemo, useState } from 'react';
import { NotificationChannel } from '../../types/notification';
import {
  analyzeTemplateTokens,
  renderTemplateString,
  tokenizeTextForPreview,
} from '../../data/mockNotificationData';
import {
  Monitor,
  Smartphone,
  Code2,
  Mail,
  Bell,
  MessageSquare,
  Globe,
  FileText,
  Sparkles,
  Highlighter,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Plus,
} from 'lucide-react';

interface NotificationPreviewRendererProps {
  channel: NotificationChannel;
  subjectOrTitle: string;
  renderedHtml: string;
  renderedText: string;
  rawSubjectOrTitle?: string;
  rawHtml?: string;
  rawText?: string;
  variables?: Record<string, string>;
  definedVariableKeys?: string[];
  onQuickAddVariable?: (key: string) => void;
  senderIdentity?: string;
  recipient?: string;
  templateCode?: string;
}

const HighlightedTextLine: React.FC<{
  rawOrRendered: string;
  variables?: Record<string, string>;
  highlight: boolean;
}> = ({ rawOrRendered, variables, highlight }) => {
  if (!highlight || !variables) {
    return <>{rawOrRendered}</>;
  }
  const segments = tokenizeTextForPreview(rawOrRendered, variables);
  return (
    <>
      {segments.map((seg, idx) => {
        if (seg.type === 'injected') {
          return (
            <mark
              key={idx}
              title={`Injected from {{${seg.varKey}}}`}
              className="bg-emerald-500/15 text-emerald-900 dark:text-emerald-200 border-b border-dashed border-emerald-500 px-1 rounded-xs font-semibold"
            >
              {seg.content}
            </mark>
          );
        }
        if (seg.type === 'missing') {
          return (
            <mark
              key={idx}
              title={`Biến {{${seg.varKey}}} chưa có giá trị`}
              className="bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-dashed border-rose-400 px-1 rounded-xs font-mono text-[0.9em]"
            >
              {seg.content}
            </mark>
          );
        }
        return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
      })}
    </>
  );
};

export const NotificationPreviewRenderer: React.FC<NotificationPreviewRendererProps> = ({
  channel,
  subjectOrTitle,
  renderedHtml,
  renderedText,
  rawSubjectOrTitle,
  rawHtml,
  rawText,
  variables,
  definedVariableKeys,
  onQuickAddVariable,
  senderIdentity = 'workflow-noreply@ecmbpm.vn',
  recipient = 'tuannm@congnghexanh.vn',
  templateCode,
}) => {
  const [viewportMode, setViewportMode] = useState<'desktop' | 'mobile' | 'source'>('desktop');
  const [highlightInjected, setHighlightInjected] = useState<boolean>(true);
  const [showInjectionMap, setShowInjectionMap] = useState<boolean>(true);

  // If raw templates + variables are supplied, compute real-time highlighted HTML & token stats
  const effectiveHtmlForIframe = useMemo(() => {
    if (rawHtml !== undefined && variables) {
      return renderTemplateString(rawHtml, variables, {
        escapeValues: true,
        highlightInjected,
      });
    }
    return renderedHtml;
  }, [rawHtml, variables, highlightInjected, renderedHtml]);

  const tokenStats = useMemo(() => {
    if (!variables) return [];
    const sources = [rawSubjectOrTitle || '', rawHtml || '', rawText || ''].filter(Boolean);
    if (sources.length === 0) return [];
    return analyzeTemplateTokens(sources, variables);
  }, [rawSubjectOrTitle, rawHtml, rawText, variables]);

  const resolvedCount = tokenStats.filter((t) => t.hasValue).length;
  const missingTokens = tokenStats.filter((t) => !t.hasValue);

  const charCount = renderedText.length;
  const smsSegments = Math.max(1, Math.ceil(charCount / 160));

  return (
    <div className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200/80 dark:border-slate-800/80 rounded-2xl overflow-hidden flex flex-col">
      {/* Preview Toolbar */}
      <div className="px-3.5 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap">
            Real-Time Preview
          </span>
          {templateCode && (
            <span className="font-mono text-[10.5px] text-slate-400 truncate">
              · {templateCode}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {variables && (
            <button
              type="button"
              onClick={() => setHighlightInjected((prev) => !prev)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                highlightInjected
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800'
              }`}
              title="Đánh dấu trực quan các biến {{...}} vừa được inject giá trị vào template"
            >
              <Highlighter className="w-3 h-3" />
              <span>Highlight Injection</span>
            </button>
          )}

          <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200/80 dark:border-slate-700 text-[11px]">
            <button
              type="button"
              onClick={() => setViewportMode('desktop')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md font-semibold cursor-pointer whitespace-nowrap transition-all ${
                viewportMode === 'desktop'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Monitor className="w-3 h-3" />
              <span>Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewportMode('mobile')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md font-semibold cursor-pointer whitespace-nowrap transition-all ${
                viewportMode === 'mobile'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3 h-3" />
              <span>Mobile</span>
            </button>
            <button
              type="button"
              onClick={() => setViewportMode('source')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md font-semibold cursor-pointer whitespace-nowrap transition-all ${
                viewportMode === 'source'
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Code2 className="w-3 h-3" />
              <span>Compiled HTML</span>
            </button>
          </div>
        </div>
      </div>

      {/* Variable Injection Visualization Bar */}
      {tokenStats.length > 0 && (
        <div className="bg-white/90 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800 px-3.5 py-2 text-[11px] space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400 font-mono tabular-nums">
              <span className="font-sans font-semibold text-slate-800 dark:text-slate-200">
                Handlebars Injection:
              </span>
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                {resolvedCount}/{tokenStats.length} biến đã nạp
              </span>
              {missingTokens.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-600 dark:text-rose-400 font-semibold inline-flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" />
                    {missingTokens.length} biến thiếu giá trị
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowInjectionMap((v) => !v)}
              className="text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 font-medium inline-flex items-center gap-1 cursor-pointer"
            >
              <span>{showInjectionMap ? 'Thu gọn ánh xạ' : 'Xem ánh xạ biến'}</span>
              {showInjectionMap ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {showInjectionMap && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-28 overflow-y-auto pr-0.5">
              {tokenStats.map((tok) => {
                const isDefined = definedVariableKeys ? definedVariableKeys.includes(tok.key) : true;
                return (
                  <div
                    key={tok.key}
                    className={`flex items-center justify-between gap-2 px-2 py-1 rounded border text-[10.5px] font-mono ${
                      tok.hasValue
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-emerald-200/70 dark:border-emerald-800/60'
                        : 'bg-rose-50/70 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-800/70'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-bold text-slate-800 dark:text-slate-200 shrink-0">
                        {tok.kind === 'conditional' ? `#if ${tok.key}` : `{{${tok.key}}}`}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span
                        className={`truncate ${
                          tok.hasValue
                            ? 'text-emerald-800 dark:text-emerald-300'
                            : 'text-rose-600 dark:text-rose-400 italic'
                        }`}
                        title={tok.hasValue ? tok.value : 'Chưa gán giá trị'}
                      >
                        {tok.hasValue ? `"${tok.value}"` : 'MISSING'}
                      </span>
                    </div>

                    {!isDefined && onQuickAddVariable && (
                      <button
                        type="button"
                        onClick={() => onQuickAddVariable(tok.key)}
                        className="px-1.5 py-0.5 rounded bg-slate-900 dark:bg-emerald-600 text-white text-[10px] font-sans font-semibold shrink-0 cursor-pointer hover:opacity-90 inline-flex items-center gap-0.5"
                        title={`Khai báo biến {{${tok.key}}} vào schema template`}
                      >
                        <Plus className="w-2.5 h-2.5" />
                        <span>Khai báo</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Rendered Viewport Body */}
      <div className="p-4 flex-1 flex flex-col items-center justify-center min-h-[410px]">
        {viewportMode === 'source' ? (
          <div className="w-full space-y-3 text-xs">
            <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                {channel === 'EMAIL' ? 'Compiled Subject Header' : 'Compiled Notification Title'}
              </span>
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                <HighlightedTextLine
                  rawOrRendered={rawSubjectOrTitle ?? subjectOrTitle}
                  variables={variables}
                  highlight={highlightInjected}
                />
              </p>
            </div>

            <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl space-y-1">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400 block">
                Compiled Plain Text Output
              </span>
              <p className="text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
                <HighlightedTextLine
                  rawOrRendered={rawText ?? renderedText}
                  variables={variables}
                  highlight={highlightInjected}
                />
              </p>
            </div>

            <div className="rounded-xl overflow-hidden border border-slate-800">
              <div className="px-3 py-1.5 bg-slate-900 text-slate-400 text-[10.5px] font-mono flex justify-between">
                <span>Compiled HTML Output (Handlebars Evaluated)</span>
                <span className="tabular-nums">{renderedHtml.length} bytes</span>
              </div>
              <pre className="p-3 bg-slate-950 text-emerald-300 font-mono text-[11px] max-h-64 overflow-auto leading-relaxed whitespace-pre-wrap break-all">
                {renderedHtml}
              </pre>
            </div>
          </div>
        ) : channel === 'EMAIL' ? (
          <div
            className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm overflow-hidden transition-all duration-200 flex flex-col ${
              viewportMode === 'mobile' ? 'w-[370px] max-w-full' : 'w-full'
            }`}
          >
            {/* Email Client Metadata Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 space-y-1.5 text-xs">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-600 shrink-0" />
                <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                  {rawSubjectOrTitle !== undefined ? (
                    <HighlightedTextLine
                      rawOrRendered={rawSubjectOrTitle}
                      variables={variables}
                      highlight={highlightInjected}
                    />
                  ) : (
                    subjectOrTitle || '(Chưa có tiêu đề email)'
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 flex-wrap gap-1">
                <span>
                  From: <strong className="font-mono text-slate-700 dark:text-slate-300">{senderIdentity}</strong>
                </span>
                <span>
                  To: <strong className="font-mono text-slate-700 dark:text-slate-300">{recipient}</strong>
                </span>
              </div>
            </div>

            {/* Isolated HTML Preview via sandboxed iframe */}
            <iframe
              title="Email HTML Live Preview"
              srcDoc={effectiveHtmlForIframe}
              sandbox=""
              className="w-full h-[460px] bg-slate-100 border-0"
            />
          </div>
        ) : channel === 'PUSH' ? (
          <div className="w-full max-w-sm bg-slate-900 rounded-[28px] p-4 shadow-xl border-4 border-slate-800 space-y-4 text-white">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 px-2">
              <span>20:38</span>
              <span className="w-16 h-3.5 bg-black rounded-full inline-block" />
              <span>5G · 94%</span>
            </div>

            <div className="text-center py-2">
              <p className="text-[11px] text-slate-400">Thứ Tư, 25 tháng 11</p>
              <p className="text-3xl font-bold font-mono tracking-tight mt-0.5">20:38</p>
            </div>

            <div className="bg-white/95 text-slate-900 rounded-2xl p-3.5 shadow-lg space-y-1.5 backdrop-blur-md">
              <div className="flex items-center justify-between text-[10.5px]">
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-emerald-600 text-white flex items-center justify-center font-bold">
                    <Bell className="w-3 h-3" />
                  </span>
                  <span className="font-bold text-slate-700 uppercase tracking-tight">ECMBPM Mobile</span>
                </div>
                <span className="text-slate-400">bây giờ</span>
              </div>
              <p className="font-bold text-xs text-slate-900 leading-snug">
                <HighlightedTextLine
                  rawOrRendered={rawSubjectOrTitle ?? subjectOrTitle}
                  variables={variables}
                  highlight={highlightInjected}
                />
              </p>
              <p className="text-[11.5px] text-slate-600 leading-relaxed">
                <HighlightedTextLine
                  rawOrRendered={rawText ?? renderedText}
                  variables={variables}
                  highlight={highlightInjected}
                />
              </p>
            </div>

            <div className="pt-8 pb-1 flex justify-center">
              <span className="w-24 h-1 rounded-full bg-slate-700" />
            </div>
          </div>
        ) : channel === 'SMS' ? (
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 rounded-[28px] p-4 shadow-xl border-4 border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400 flex items-center justify-center font-bold text-[10px]">
                  SMS
                </div>
                <div>
                  <span className="font-bold text-slate-900 dark:text-slate-100 block">
                    {senderIdentity || 'ECMBPM'}
                  </span>
                  <span className="text-[10px] text-slate-400">Brandname Verified · To: {recipient}</span>
                </div>
              </div>
              <MessageSquare className="w-4 h-4 text-slate-400" />
            </div>

            <div className="space-y-2 py-2">
              <p className="text-center text-[10px] text-slate-400 font-mono">Hôm nay 20:38</p>
              <div className="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 p-3 rounded-2xl rounded-tl-sm text-xs leading-relaxed shadow-2xs">
                <HighlightedTextLine
                  rawOrRendered={rawText ?? renderedText}
                  variables={variables}
                  highlight={highlightInjected}
                />
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[10.5px] font-mono text-slate-500">
              <span className="tabular-nums">Độ dài: {charCount} ký tự</span>
              <span className="tabular-nums">{smsSegments} SMS segment · GSM-7</span>
            </div>
          </div>
        ) : (
          /* IN_APP or WEBHOOK */
          <div className="w-full max-w-md space-y-3">
            <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 rounded-2xl p-4 shadow-md space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 flex items-center justify-center">
                    {channel === 'WEBHOOK' ? <Globe className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                  </div>
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase text-emerald-600 block">
                      {channel === 'WEBHOOK' ? 'Webhook JSON Event' : 'In-App Notification Center'}
                    </span>
                    <h5 className="font-bold text-xs text-slate-900 dark:text-slate-100">
                      <HighlightedTextLine
                        rawOrRendered={rawSubjectOrTitle ?? subjectOrTitle}
                        variables={variables}
                        highlight={highlightInjected}
                      />
                    </h5>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-400">Vừa xong</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pl-10">
                <HighlightedTextLine
                  rawOrRendered={rawText ?? renderedText}
                  variables={variables}
                  highlight={highlightInjected}
                />
              </p>
            </div>

            <div className="p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-[11px] font-mono text-slate-500 flex items-center gap-2">
              <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Recipient target: {recipient}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
