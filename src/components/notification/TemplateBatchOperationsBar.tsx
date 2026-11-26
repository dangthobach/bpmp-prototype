import React, { useMemo, useState } from 'react';
import { TemplateStatus } from '../../types/notification';
import {
  CheckSquare,
  ChevronDown,
  Power,
  PowerOff,
  Tag,
  Trash2,
  X,
} from 'lucide-react';

interface TemplateBatchOperationsBarProps {
  selectedIds: string[];
  totalFilteredCount: number;
  availableTags: string[];
  onClearSelection: () => void;
  onSelectAllFiltered: () => void;
  onBulkUpdateStatus: (status: TemplateStatus) => void;
  onBulkAssignTags: (tags: string[], mode: 'add' | 'remove' | 'replace') => void;
  onBulkDelete: () => void;
}

export const TemplateBatchOperationsBar: React.FC<TemplateBatchOperationsBarProps> = ({
  selectedIds,
  totalFilteredCount,
  availableTags,
  onClearSelection,
  onSelectAllFiltered,
  onBulkUpdateStatus,
  onBulkAssignTags,
  onBulkDelete,
}) => {
  const [tagMenuOpen, setTagMenuOpen] = useState<boolean>(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState<boolean>(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState<boolean>(false);

  const [pickedTags, setPickedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState<string>('');
  const [tagMode, setTagMode] = useState<'add' | 'remove' | 'replace'>('add');

  const mergedTags = useMemo(() => {
    return Array.from(new Set([...availableTags, ...pickedTags])).sort();
  }, [availableTags, pickedTags]);

  if (selectedIds.length === 0) return null;

  const toggleTag = (tag: string) => {
    setPickedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const clean = customTagInput
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9_-]/g, '');
    if (!clean) return;
    if (!pickedTags.includes(clean)) {
      setPickedTags((prev) => [...prev, clean]);
    }
    setCustomTagInput('');
  };

  const handleApplyTags = () => {
    if (pickedTags.length === 0) return;
    onBulkAssignTags(pickedTags, tagMode);
    setPickedTags([]);
    setTagMenuOpen(false);
  };

  return (
    <div className="bg-slate-900 dark:bg-slate-800 text-white rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 border border-slate-800 dark:border-slate-700 shadow-sm relative z-20">
      {/* Left: Selection Counter */}
      <div className="flex items-center gap-3 text-xs">
        <div className="flex items-center gap-2 font-semibold">
          <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-mono tabular-nums">
            Đã chọn {selectedIds.length} / {totalFilteredCount} template
          </span>
        </div>

        <span aria-hidden="true" className="text-slate-600">·</span>

        {selectedIds.length < totalFilteredCount && (
          <button
            type="button"
            onClick={onSelectAllFiltered}
            className="text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer whitespace-nowrap"
          >
            Chọn tất cả ({totalFilteredCount})
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            setTagMenuOpen(false);
            setStatusMenuOpen(false);
            setConfirmDeleteOpen(false);
            onClearSelection();
          }}
          className="text-slate-400 hover:text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <X className="w-3.5 h-3.5" />
          <span>Bỏ chọn</span>
        </button>
      </div>

      {/* Right: Batch Operations Menu */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        {/* Enable / Disable Quick Toggles */}
        <button
          type="button"
          onClick={() => {
            setStatusMenuOpen(false);
            setTagMenuOpen(false);
            setConfirmDeleteOpen(false);
            onBulkUpdateStatus('ACTIVE');
          }}
          className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <Power className="w-3.5 h-3.5" />
          <span>Enable</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setStatusMenuOpen(false);
            setTagMenuOpen(false);
            setConfirmDeleteOpen(false);
            onBulkUpdateStatus('ARCHIVED');
          }}
          className="px-2.5 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-100 font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
        >
          <PowerOff className="w-3.5 h-3.5 text-amber-400" />
          <span>Disable</span>
        </button>

        {/* More Status Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setStatusMenuOpen((o) => !o);
              setTagMenuOpen(false);
              setConfirmDeleteOpen(false);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium cursor-pointer inline-flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <span>Trạng thái</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {statusMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-48 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl py-1 z-30 text-xs">
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus('ACTIVE');
                  setStatusMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
              >
                <span className="font-medium text-emerald-700 dark:text-emerald-400">ACTIVE (Enable)</span>
                <Power className="w-3.5 h-3.5 text-emerald-600" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus('DRAFT');
                  setStatusMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
              >
                <span className="font-medium text-amber-700 dark:text-amber-400">DRAFT (Chỉnh sửa)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStatus('ARCHIVED');
                  setStatusMenuOpen(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-between cursor-pointer"
              >
                <span className="font-medium text-slate-600 dark:text-slate-400">ARCHIVED (Disable)</span>
                <PowerOff className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          )}
        </div>

        {/* Assign Tags Popover Menu */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setTagMenuOpen((o) => !o);
              setStatusMenuOpen(false);
              setConfirmDeleteOpen(false);
            }}
            className="px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Tag className="w-3.5 h-3.5 text-emerald-400" />
            <span>Gán Tags</span>
            <ChevronDown className="w-3.5 h-3.5" />
          </button>

          {tagMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-72 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-3 space-y-3 z-30 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                <span className="font-bold text-slate-900 dark:text-slate-100">
                  Cập Nhật Tags ({selectedIds.length} mẫu)
                </span>
                <button
                  type="button"
                  onClick={() => setTagMenuOpen(false)}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Tag Operation Mode */}
              <div className="grid grid-cols-3 gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-[11px]">
                {(
                  [
                    { id: 'add', label: 'Gán thêm' },
                    { id: 'remove', label: 'Gỡ tags' },
                    { id: 'replace', label: 'Thay thế' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setTagMode(m.id)}
                    className={`py-1 rounded-md font-medium cursor-pointer transition-colors ${
                      tagMode === m.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {/* Tag Checklist */}
              <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                {mergedTags.map((tag) => {
                  const checked = pickedTags.includes(tag);
                  return (
                    <label
                      key={tag}
                      className="flex items-center gap-2 px-2 py-1 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleTag(tag)}
                        className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                      />
                      <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200">
                        #{tag}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Custom Tag Input */}
              <div className="flex items-center gap-1.5 pt-1 border-t border-slate-100 dark:border-slate-800">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={(e) => setCustomTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomTag();
                    }
                  }}
                  placeholder="Tạo tag mới (vd: vip-sme)"
                  className="flex-1 px-2 py-1 text-[11px] font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={handleAddCustomTag}
                  className="px-2 py-1 rounded-md bg-slate-800 dark:bg-slate-700 text-white text-[11px] font-semibold cursor-pointer hover:opacity-90"
                >
                  + Thêm
                </button>
              </div>

              <button
                type="button"
                disabled={pickedTags.length === 0}
                onClick={handleApplyTags}
                className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold cursor-pointer transition-colors"
              >
                Áp dụng {pickedTags.length > 0 ? `(${pickedTags.length} tags)` : ''}
              </button>
            </div>
          )}
        </div>

        {/* Bulk Delete with Inline Confirmation */}
        {confirmDeleteOpen ? (
          <div className="flex items-center gap-1.5 bg-rose-950/90 border border-rose-700 rounded-lg px-2 py-1">
            <span className="text-[11px] text-rose-200 font-medium whitespace-nowrap">
              Xóa {selectedIds.length} mẫu?
            </span>
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteOpen(false);
                onBulkDelete();
              }}
              className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
            >
              Xác nhận
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(false)}
              className="px-1.5 py-0.5 text-[11px] text-slate-300 hover:text-white cursor-pointer"
            >
              Hủy
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setConfirmDeleteOpen(true);
              setTagMenuOpen(false);
              setStatusMenuOpen(false);
            }}
            className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-semibold cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Xóa ({selectedIds.length})</span>
          </button>
        )}
      </div>
    </div>
  );
};
