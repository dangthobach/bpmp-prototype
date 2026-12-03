import React, { useState, useEffect } from 'react';
import {
  X,
  UserCheck,
  UserMinus,
  CheckSquare,
  CornerUpLeft,
  Ban,
  Clock,
  FileText,
  Building2,
  Folder,
  Layers,
  History,
  CheckCircle2,
  User,
} from 'lucide-react';
import { TaskItem } from '../../types/bpm';

interface TaskProcessingDrawerProps {
  task: TaskItem | null;
  currentUsername: string;
  onClose: () => void;
  onClaim: (task: TaskItem) => void;
  onUnclaim: (task: TaskItem) => void;
  onSubmitDecision: (task: TaskItem, decision: 'APPROVE' | 'REJECT' | 'SENDBACK', note: string) => void;
}

export const TaskProcessingDrawer: React.FC<TaskProcessingDrawerProps> = ({
  task,
  currentUsername,
  onClose,
  onClaim,
  onUnclaim,
  onSubmitDecision,
}) => {
  const [formValues, setFormValues] = useState<Record<string, any>>({});
  const [decisionNote, setDecisionNote] = useState<string>('');

  useEffect(() => {
    if (task) {
      const initial: Record<string, any> = {};
      task.formFields.forEach((f) => {
        initial[f.id] = f.value;
      });
      setFormValues(initial);
      setDecisionNote('');
    }
  }, [task?.id]);

  if (!task) return null;

  const isCompleted = task.status === 'COMPLETED';
  const isAssignedToMe = task.assignee === currentUsername;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div
        className="flex-1"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="w-full max-w-2xl bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col h-full overflow-hidden">
        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 bg-slate-50/70 dark:bg-slate-900">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-mono text-[11px] font-bold">
                {task.recordCode}
              </span>
              {task.productName && (
                <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium">
                  {task.productName}
                </span>
              )}
              {task.applicationName && (
                <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[11px] font-medium">
                  {task.applicationName}
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {task.taskName}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {task.customerName} {task.customerCode ? `(${task.customerCode})` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!isCompleted && (
              task.assignee ? (
                <button
                  type="button"
                  onClick={() => onUnclaim(task)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                >
                  <UserMinus className="w-3.5 h-3.5" />
                  <span>Trả Queue</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onClaim(task)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Nhận xử lý</span>
                </button>
              )
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Case Metadata Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 text-xs">
            <div>
              <span className="text-[11px] text-slate-400 block">Chi nhánh</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1 mt-0.5">
                <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{task.branchName || task.branchCode || '—'}</span>
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Số tiền / Hạn mức</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400 block mt-0.5">
                {task.amount}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Thời hạn SLA</span>
              <span className="font-mono font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1 mt-0.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>{task.slaHours} giờ ({task.dueAt})</span>
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Người xử lý</span>
              <span className="font-mono font-semibold text-slate-800 dark:text-slate-100 block mt-0.5">
                {task.assignee || 'Chưa nhận (Queue)'}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Người tạo</span>
              <span className="font-mono text-slate-700 dark:text-slate-300 block mt-0.5">
                {task.createdBy || 'system'}
              </span>
            </div>
            <div>
              <span className="text-[11px] text-slate-400 block">Thời gian tạo</span>
              <span className="font-mono text-slate-700 dark:text-slate-300 block mt-0.5">
                {task.startedAt}
              </span>
            </div>
          </div>

          {/* Dynamic Task Form */}
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 dark:border-slate-800">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-2">
                <FileText className="w-4 h-4 text-emerald-600" />
                <span>Biểu mẫu tác nghiệp ({task.processKey})</span>
              </h4>
              <span className="text-[11px] text-slate-400 font-mono">
                Instance #{task.instanceId.slice(-8)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {task.formFields.map((field) => (
                <div key={field.id} className={field.type === 'textarea' || field.type === 'checkbox' ? 'sm:col-span-2' : ''}>
                  {field.type !== 'checkbox' && (
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      {field.label} {field.required && <span className="text-rose-500">*</span>}
                    </label>
                  )}

                  {field.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      disabled={isCompleted}
                      value={formValues[field.id] ?? ''}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 disabled:opacity-60"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      disabled={isCompleted}
                      value={formValues[field.id] ?? ''}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 font-medium focus:outline-none focus:border-emerald-500 disabled:opacity-60"
                    >
                      {field.options?.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'checkbox' ? (
                    <label className="flex items-center gap-2.5 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={isCompleted}
                        checked={Boolean(formValues[field.id])}
                        onChange={(e) => setFormValues((prev) => ({ ...prev, [field.id]: e.target.checked }))}
                        className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                        {field.label}
                      </span>
                    </label>
                  ) : (
                    <input
                      type={field.type}
                      disabled={isCompleted}
                      value={formValues[field.id] ?? ''}
                      onChange={(e) => setFormValues((prev) => ({ ...prev, [field.id]: e.target.value }))}
                      className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 font-medium focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 disabled:opacity-60"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Decision Remark */}
          {!isCompleted && (
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Ý kiến xử lý / Ghi chú chuyển bước
              </label>
              <textarea
                rows={2}
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
                placeholder="Nhập ý kiến phê duyệt, lý do yêu cầu bổ sung hoặc từ chối..."
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-800 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15"
              />
            </div>
          )}
        </div>

        {/* Drawer Footer Actions */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-between flex-wrap gap-3">
          {isCompleted ? (
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              <span>Hồ sơ đã hoàn tất xử lý ở bước này.</span>
            </div>
          ) : (
            <>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {isAssignedToMe ? `Đang đảm nhận bởi ${currentUsername}` : task.assignee ? `Đang giao cho ${task.assignee}` : 'Hồ sơ chưa có người nhận'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSubmitDecision(task, 'SENDBACK', decisionNote)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 hover:bg-amber-100/80 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <CornerUpLeft className="w-3.5 h-3.5" />
                  <span>Trả bổ sung</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitDecision(task, 'REJECT', decisionNote)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 hover:bg-rose-100/80 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>Từ chối</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitDecision(task, 'APPROVE', decisionNote)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                  <span>Phê duyệt</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

interface TaskHistoryDrawerProps {
  task: TaskItem | null;
  onClose: () => void;
}

export const TaskHistoryDrawer: React.FC<TaskHistoryDrawerProps> = ({ task, onClose }) => {
  if (!task) return null;

  const entries = task.history && task.history.length > 0
    ? task.history
    : [
        {
          id: 'default_1',
          timestamp: task.startedAt,
          actor: task.createdBy || 'system',
          stepName: task.taskName,
          action: 'CREATED',
          note: `Khởi tạo tác vụ trong quy trình ${task.processName}`,
        },
      ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <div className="w-full max-w-lg bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col h-full overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <History className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                Lịch sử xử lý hồ sơ
              </h3>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                {task.recordCode}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Product / Application Context Box */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Folder className="w-3.5 h-3.5" /> Product
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {task.productName || task.processKey}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5" /> Application
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {task.applicationName || task.processName}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400 flex items-center gap-1.5">
                <Building2 className="w-3.5 h-3.5" /> Chi nhánh
              </span>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {task.branchCode} {task.branchName && task.branchName !== task.branchCode ? `– ${task.branchName}` : ''}
              </span>
            </div>
          </div>

          {/* Timeline */}
          <div className="relative pl-5 space-y-5 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[1.5px] before:bg-slate-200 dark:before:bg-slate-800">
            {entries.map((entry, idx) => (
              <div key={entry.id} className="relative">
                <span
                  className={`absolute -left-5 top-1 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${
                    idx === entries.length - 1 ? 'bg-emerald-500' : 'bg-blue-500'
                  }`}
                />
                <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {entry.stepName}
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {entry.action}
                    </span>
                  </div>
                  {entry.note && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {entry.note}
                    </p>
                  )}
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                    <span className="inline-flex items-center gap-1 font-medium text-slate-500 dark:text-slate-400">
                      <User className="w-3 h-3" />
                      {entry.actor}
                    </span>
                    <span className="font-mono">{entry.timestamp}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
