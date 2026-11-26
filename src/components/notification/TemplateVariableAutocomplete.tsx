import React, { useEffect, useRef } from 'react';
import { ProcessContextField } from '../../data/mockNotificationData';
import { TemplateVariableField } from '../../types/notification';
import { Braces, CornerDownLeft, Database, Sparkles, UserCheck, Workflow } from 'lucide-react';

export interface AutocompleteSuggestion {
  key: string;
  label: string;
  group: 'TEMPLATE' | 'PROCESS' | 'CUSTOMER' | 'TASK' | 'HELPER';
  type: 'string' | 'number' | 'currency' | 'date';
  sampleValue: string;
  description: string;
  insertText: string;
  alreadyDefinedInTemplate: boolean;
}

export interface TriggerMatch {
  query: string;
  replaceStart: number;
  replaceEnd: number;
}

/**
 * Detects if the caret is currently inside an open `{{...` Handlebars token
 * (without a closing `}}` or newline before the cursor).
 */
export function detectVariableTrigger(text: string, cursorPos: number): TriggerMatch | null {
  const before = text.slice(0, cursorPos);
  const openIdx = before.lastIndexOf('{{');
  if (openIdx === -1) return null;

  const fragment = before.slice(openIdx + 2);
  // Cancel if already closed or contains newline
  if (fragment.includes('}}') || fragment.includes('\n')) {
    return null;
  }

  // Allow optional third '{' for {{{raw}}} or '#' for helpers
  const cleanQuery = fragment.replace(/^\{+/, '').trimStart();
  if (cleanQuery.length > 48) return null;

  // Check if user already has closing '}}' right after caret (e.g., auto-closed)
  const after = text.slice(cursorPos);
  const closeRightAfter = after.startsWith('}}') ? 2 : 0;

  return {
    query: cleanQuery,
    replaceStart: openIdx,
    replaceEnd: cursorPos + closeRightAfter,
  };
}

/**
 * Computes approximate pixel coordinates of a caret index inside a <textarea>
 * relative to the textarea's top-left corner, accounting for scrollTop/scrollLeft.
 */
export function getTextareaCaretCoords(
  textarea: HTMLTextAreaElement,
  position: number
): { top: number; left: number; lineHeight: number } {
  const style = window.getComputedStyle(textarea);
  const mirror = document.createElement('div');

  const propsToCopy = [
    'boxSizing',
    'width',
    'paddingTop',
    'paddingRight',
    'paddingBottom',
    'paddingLeft',
    'borderTopWidth',
    'borderRightWidth',
    'borderBottomWidth',
    'borderLeftWidth',
    'fontFamily',
    'fontSize',
    'fontWeight',
    'fontStyle',
    'letterSpacing',
    'lineHeight',
    'textTransform',
    'wordSpacing',
    'tabSize',
  ] as const;

  mirror.style.position = 'absolute';
  mirror.style.visibility = 'hidden';
  mirror.style.whiteSpace = style.whiteSpace === 'pre' ? 'pre' : 'pre-wrap';
  mirror.style.wordWrap = 'break-word';
  mirror.style.top = '0px';
  mirror.style.left = '-9999px';

  propsToCopy.forEach((prop) => {
    mirror.style[prop] = style[prop];
  });

  mirror.textContent = textarea.value.slice(0, position);
  const span = document.createElement('span');
  span.textContent = textarea.value.slice(position, position + 1) || '.';
  mirror.appendChild(span);

  document.body.appendChild(mirror);
  const top = span.offsetTop - textarea.scrollTop;
  const left = span.offsetLeft - textarea.scrollLeft;
  const lineHeight = parseFloat(style.lineHeight) || 18;
  document.body.removeChild(mirror);

  return { top, left, lineHeight };
}

export function buildMergedSuggestions(
  templateVars: TemplateVariableField[],
  processFields: ProcessContextField[],
  currentPreviewValues: Record<string, string>,
  query: string
): AutocompleteSuggestion[] {
  const seen = new Set<string>();
  const all: AutocompleteSuggestion[] = [];

  // 1. Prioritize fields already declared in the active template
  templateVars.forEach((v) => {
    seen.add(v.key);
    const matchingCtx = processFields.find((p) => p.key === v.key);
    all.push({
      key: v.key,
      label: v.label,
      group: 'TEMPLATE',
      type: v.type,
      sampleValue: currentPreviewValues[v.key] ?? v.sampleValue,
      description: matchingCtx?.description || `Biến đã khai báo trong template (${v.required ? 'Bắt buộc' : 'Tùy chọn'})`,
      insertText: `{{${v.key}}}`,
      alreadyDefinedInTemplate: true,
    });
  });

  // 2. Append remaining BPM Process Context fields
  processFields.forEach((pf) => {
    if (seen.has(pf.key)) return;
    seen.add(pf.key);
    all.push({
      key: pf.key,
      label: pf.label,
      group: pf.group,
      type: pf.type,
      sampleValue: currentPreviewValues[pf.key] ?? pf.sampleValue,
      description: pf.description,
      insertText: pf.insertOverride || `{{${pf.key}}}`,
      alreadyDefinedInTemplate: false,
    });
  });

  const q = query.trim().toLowerCase();
  if (!q) return all;

  return all.filter(
    (item) =>
      item.key.toLowerCase().includes(q) ||
      item.label.toLowerCase().includes(q) ||
      item.group.toLowerCase().includes(q)
  );
}

interface VariableAutocompleteDropdownProps {
  suggestions: AutocompleteSuggestion[];
  activeIndex: number;
  query: string;
  position: { top: number; left: number };
  onSelect: (item: AutocompleteSuggestion) => void;
  onHoverIndex: (idx: number) => void;
  onClose: () => void;
}

export const VariableAutocompleteDropdown: React.FC<VariableAutocompleteDropdownProps> = ({
  suggestions,
  activeIndex,
  query,
  position,
  onSelect,
  onHoverIndex,
  onClose,
}) => {
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-ac-index="${activeIndex}"]`);
    if (activeEl && typeof (activeEl as HTMLElement).scrollIntoView === 'function') {
      (activeEl as HTMLElement).scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const getGroupBadge = (group: AutocompleteSuggestion['group']) => {
    switch (group) {
      case 'TEMPLATE':
        return {
          text: 'Template',
          icon: <Sparkles className="w-3 h-3 text-emerald-600" />,
          cls: 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60',
        };
      case 'PROCESS':
        return {
          text: 'Process Context',
          icon: <Workflow className="w-3 h-3 text-teal-600" />,
          cls: 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60',
        };
      case 'CUSTOMER':
        return {
          text: 'Customer / Loan',
          icon: <Database className="w-3 h-3 text-blue-600" />,
          cls: 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60',
        };
      case 'TASK':
        return {
          text: 'Task / Auth',
          icon: <UserCheck className="w-3 h-3 text-amber-600" />,
          cls: 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60',
        };
      default:
        return {
          text: 'Handlebars',
          icon: <Braces className="w-3 h-3 text-purple-600" />,
          cls: 'text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-950/60',
        };
    }
  };

  return (
    <div
      style={{
        top: `${position.top}px`,
        left: `${position.left}px`,
      }}
      className="absolute z-40 w-[340px] max-w-[calc(100%-8px)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl overflow-hidden text-xs"
      onMouseDown={(e) => e.preventDefault()}
    >
      {/* Dropdown Header */}
      <div className="px-3 py-2 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
          <Braces className="w-3.5 h-3.5 text-emerald-600" />
          <span>Process Context Variables</span>
          {query && (
            <span className="font-mono text-emerald-700 dark:text-emerald-400">
              · "{query}"
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[10.5px] font-mono text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
        >
          ESC
        </button>
      </div>

      {/* Suggestion Items */}
      <div ref={listRef} className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
        {suggestions.length === 0 ? (
          <div className="p-4 text-center text-[11px] text-slate-400">
            Không tìm thấy biến khớp với <span className="font-mono">"{query}"</span>. Tiếp tục nhập để tạo biến tùy chỉnh mới.
          </div>
        ) : (
          suggestions.map((item, idx) => {
            const isActive = idx === activeIndex;
            const badge = getGroupBadge(item.group);
            return (
              <button
                key={item.key}
                type="button"
                data-ac-index={idx}
                onMouseEnter={() => onHoverIndex(idx)}
                onClick={() => onSelect(item)}
                className={`w-full text-left px-3 py-2 transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                  isActive
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/50'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-mono font-bold text-[11.5px] text-slate-900 dark:text-slate-100">
                      {item.key.startsWith('#') ? item.key : `{{${item.key}}}`}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${badge.cls}`}
                    >
                      {badge.icon}
                      <span>{badge.text}</span>
                    </span>
                  </div>
                  <p className="text-[11px] font-medium text-slate-700 dark:text-slate-300 truncate">
                    {item.label}
                  </p>
                  <p className="text-[10.5px] text-slate-400 truncate">
                    {item.sampleValue ? `Mẫu: "${item.sampleValue}"` : item.description}
                  </p>
                </div>

                {isActive && (
                  <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-0.5 shrink-0 mt-1">
                    <CornerDownLeft className="w-3 h-3" />
                    <span>Enter</span>
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Footer Keyboard Hint */}
      <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200/70 dark:border-slate-700 flex items-center justify-between text-[10px] font-mono text-slate-400">
        <span>↑↓ Di chuyển · Enter/Tab Chèn</span>
        <span className="tabular-nums">{suggestions.length} gợi ý</span>
      </div>
    </div>
  );
};
