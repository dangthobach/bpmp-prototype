import React, { useEffect, useMemo, useState } from 'react';
import {
  CircuitBreakerItem,
  DeliveryRecord,
  NotificationApplication,
  NotificationChannel,
  NotificationTemplate,
  ServiceProvider,
} from '../../types/notification';
import {
  buildVariablesMapFromTemplate,
  renderTemplateString,
} from '../../data/mockNotificationData';
import { NotificationPreviewRenderer } from './NotificationPreviewRenderer';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  FlaskConical,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

interface SendNotificationViewProps {
  templates: NotificationTemplate[];
  applications: NotificationApplication[];
  providers: ServiceProvider[];
  circuitBreakers: CircuitBreakerItem[];
  preselectedTemplateId?: string | null;
  preselectedVars?: Record<string, string> | null;
  onDispatchNotification: (payload: {
    applicationCode: string;
    template: NotificationTemplate;
    channel: NotificationChannel;
    provider: ServiceProvider;
    failoverFromProviderCode?: string;
    recipient: string;
    correlationId: string;
    subjectOrTitle: string;
    renderedHtml: string;
    renderedText: string;
    variables: Record<string, string>;
  }) => DeliveryRecord;
  onInspectDelivery: (deliveryId: string) => void;
  onNotify: (msg: string) => void;
}

export const SendNotificationView: React.FC<SendNotificationViewProps> = ({
  templates,
  applications,
  providers,
  circuitBreakers,
  preselectedTemplateId,
  preselectedVars,
  onDispatchNotification,
  onInspectDelivery,
  onNotify,
}) => {
  const [selectedAppCode, setSelectedAppCode] = useState<string>(
    applications.find((a) => a.status === 'ACTIVE')?.appCode || applications[0]?.appCode || ''
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(
    preselectedTemplateId || templates[0]?.id || ''
  );

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || templates[0],
    [templates, selectedTemplateId]
  );

  const [channel, setChannel] = useState<NotificationChannel>(
    selectedTemplate?.channel || 'EMAIL'
  );
  const [recipient, setRecipient] = useState<string>('tuannm@congnghexanh.vn');
  const [correlationId, setCorrelationId] = useState<string>('inst_6755399');
  const [priority, setPriority] = useState<'NORMAL' | 'HIGH' | 'URGENT'>('HIGH');
  const [subjectOverride, setSubjectOverride] = useState<string>(
    selectedTemplate?.subject || selectedTemplate?.title || ''
  );
  const [vars, setVars] = useState<Record<string, string>>(
    selectedTemplate ? buildVariablesMapFromTemplate(selectedTemplate) : {}
  );
  const [jsonMode, setJsonMode] = useState<boolean>(false);
  const [rawJsonText, setRawJsonText] = useState<string>('');
  const [dryRunResult, setDryRunResult] = useState<{
    valid: boolean;
    messages: string[];
  } | null>(null);
  const [lastReceipt, setLastReceipt] = useState<DeliveryRecord | null>(null);

  // Sync when navigated from TemplateManagerView "Gửi Thử"
  useEffect(() => {
    if (preselectedTemplateId) {
      const tpl = templates.find((t) => t.id === preselectedTemplateId);
      if (tpl) {
        setSelectedTemplateId(tpl.id);
        setChannel(tpl.channel);
        setSubjectOverride(tpl.channel === 'EMAIL' ? tpl.subject || '' : tpl.title || '');
        const nextVars = preselectedVars
          ? { ...buildVariablesMapFromTemplate(tpl), ...preselectedVars }
          : buildVariablesMapFromTemplate(tpl);
        setVars(nextVars);
        setRawJsonText(JSON.stringify(nextVars, null, 2));
        setRecipient(
          tpl.channel === 'SMS'
            ? '+84 912 348 775'
            : tpl.channel === 'PUSH'
            ? 'device_fcm_tambv_ios_8812a'
            : tpl.channel === 'IN_APP'
            ? 'tambv@ecmbpm.vn'
            : 'tuannm@congnghexanh.vn'
        );
      }
    }
  }, [preselectedTemplateId, preselectedVars, templates]);

  const handleTemplateChange = (tplId: string) => {
    setSelectedTemplateId(tplId);
    setDryRunResult(null);
    const tpl = templates.find((t) => t.id === tplId);
    if (tpl) {
      setChannel(tpl.channel);
      setSubjectOverride(tpl.channel === 'EMAIL' ? tpl.subject || '' : tpl.title || '');
      const nextVars = buildVariablesMapFromTemplate(tpl);
      setVars(nextVars);
      setRawJsonText(JSON.stringify(nextVars, null, 2));
      setRecipient(
        tpl.channel === 'SMS'
          ? '+84 912 348 775'
          : tpl.channel === 'PUSH'
          ? 'device_fcm_tambv_ios_8812a'
          : tpl.channel === 'IN_APP'
          ? 'tambv@ecmbpm.vn'
          : 'tuannm@congnghexanh.vn'
      );
    }
  };

  const selectedApp = applications.find((a) => a.appCode === selectedAppCode);

  // Routing & Circuit Breaker decision
  const routingDecision = useMemo(() => {
    const channelProviders = providers
      .filter((p) => p.channel === channel && p.enabled)
      .sort((a, b) => a.priority - b.priority);

    if (channelProviders.length === 0) {
      return {
        selectedProvider: null as ServiceProvider | null,
        failoverFrom: undefined as string | undefined,
        reason: `Không có provider nào đang bật cho kênh ${channel}.`,
      };
    }

    const primary = channelProviders[0];
    const primaryCb = circuitBreakers.find((c) => c.providerId === primary.id);

    if (!primaryCb || primaryCb.state !== 'OPEN') {
      return {
        selectedProvider: primary,
        failoverFrom: undefined,
        reason: `Định tuyến qua kênh chính Priority ${primary.priority} (${primary.code}) — Breaker: ${primaryCb?.state || 'CLOSED'}.`,
      };
    }

    // Primary is OPEN -> search fallback
    const fallback = channelProviders.slice(1).find((cand) => {
      const cb = circuitBreakers.find((c) => c.providerId === cand.id);
      return !cb || cb.state !== 'OPEN';
    });

    if (fallback) {
      return {
        selectedProvider: fallback,
        failoverFrom: primary.code,
        reason: `Circuit Breaker của ${primary.code} đang OPEN -> Tự động failover sang Priority ${fallback.priority} (${fallback.code}).`,
      };
    }

    return {
      selectedProvider: null,
      failoverFrom: primary.code,
      reason: `Tất cả provider cho kênh ${channel} đều đang bị ngắt mạch (OPEN).`,
    };
  }, [providers, circuitBreakers, channel]);

  const effectiveVars = useMemo(() => {
    if (!jsonMode) return vars;
    try {
      const parsed = JSON.parse(rawJsonText);
      return typeof parsed === 'object' && parsed !== null ? parsed : vars;
    } catch {
      return vars;
    }
  }, [jsonMode, rawJsonText, vars]);

  const compiledSubject = renderTemplateString(subjectOverride, effectiveVars, false);
  const compiledHtml = renderTemplateString(
    selectedTemplate?.htmlBody || '',
    effectiveVars,
    true
  );
  const compiledText = renderTemplateString(
    selectedTemplate?.textBody || '',
    effectiveVars,
    false
  );

  const validateDispatch = () => {
    const issues: string[] = [];
    if (!selectedApp) issues.push('Chưa chọn ứng dụng nguồn hợp lệ.');
    if (selectedApp && selectedApp.status === 'SUSPENDED') {
      issues.push(`Ứng dụng ${selectedApp.appCode} đang ở trạng thái SUSPENDED.`);
    }
    if (selectedApp && !selectedApp.allowedChannels.includes(channel)) {
      issues.push(`Ứng dụng ${selectedApp.appCode} chưa được cấp quyền gửi qua kênh ${channel}.`);
    }
    if (!recipient.trim()) issues.push('Chưa nhập địa chỉ/thiết bị người nhận.');
    if (!selectedTemplate) issues.push('Chưa chọn template.');
    if (selectedTemplate) {
      selectedTemplate.variables
        .filter((v) => v.required)
        .forEach((v) => {
          if (!effectiveVars[v.key] || !String(effectiveVars[v.key]).trim()) {
            issues.push(`Thiếu biến bắt buộc: {{${v.key}}}`);
          }
        });
    }
    if (!routingDecision.selectedProvider && (channel === 'EMAIL' || channel === 'PUSH' || channel === 'SMS')) {
      issues.push(routingDecision.reason);
    }
    if (jsonMode) {
      try {
        JSON.parse(rawJsonText);
      } catch {
        issues.push('JSON Variables không đúng cú pháp.');
      }
    }
    return issues;
  };

  const handleDryRun = () => {
    const issues = validateDispatch();
    if (issues.length === 0) {
      setDryRunResult({
        valid: true,
        messages: [
          `Xác thực App Quota & Channel thành công (${selectedApp?.appCode}).`,
          routingDecision.reason,
          `Template ${selectedTemplate?.code} v${selectedTemplate?.version} sẵn sàng gửi tới ${recipient}.`,
        ],
      });
      onNotify('Dry-Run hợp lệ: Payload & Routing sẵn sàng!');
    } else {
      setDryRunResult({
        valid: false,
        messages: issues,
      });
    }
  };

  const handleSendNow = () => {
    const issues = validateDispatch();
    if (issues.length > 0) {
      setDryRunResult({ valid: false, messages: issues });
      onNotify('Không thể gửi: Vui lòng kiểm tra các lỗi cấu hình.');
      return;
    }

    const targetProvider: ServiceProvider =
      routingDecision.selectedProvider || {
        id: 'prv_internal_bus',
        code: 'INTERNAL_EVENT_BUS',
        name: 'Internal Notification Event Bus',
        vendor: 'SLACK_WEBHOOK',
        channel,
        priority: 1,
        endpoint: 'kafka://notifications.events',
        senderIdentity: 'ecmbpm-core',
        enabled: true,
        healthStatus: 'HEALTHY',
        avgLatencyMs: 28,
        successRate: 99.9,
        sent24h: 2180,
        timeoutMs: 1500,
        maxRetries: 2,
      };

    const record = onDispatchNotification({
      applicationCode: selectedAppCode,
      template: selectedTemplate!,
      channel,
      provider: targetProvider,
      failoverFromProviderCode: routingDecision.failoverFrom,
      recipient: recipient.trim(),
      correlationId: correlationId.trim() || `inst_${Date.now().toString().slice(-6)}`,
      subjectOrTitle: compiledSubject,
      renderedHtml: compiledHtml,
      renderedText: compiledText,
      variables: effectiveVars,
    });

    setLastReceipt(record);
    setDryRunResult(null);
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
      {/* LEFT: Composer & Variables */}
      <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 text-xs">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Bảng Điều Phối &amp; Gửi Thông Báo Trực Tiếp
          </h4>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Kiểm thử payload thực tế qua Gateway, áp dụng định tuyến Failover &amp; Circuit Breaker thời gian thực.
          </p>
        </div>

        {/* App & Priority */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Ứng dụng gửi (Client App)
            </label>
            <select
              value={selectedAppCode}
              onChange={(e) => setSelectedAppCode(e.target.value)}
              className="input-control w-full"
            >
              {applications.map((app) => (
                <option key={app.id} value={app.appCode}>
                  {app.appCode} ({app.status})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Mức độ ưu tiên &amp; Correlation Key
            </label>
            <div className="flex gap-2">
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'NORMAL' | 'HIGH' | 'URGENT')}
                className="input-control w-28"
              >
                <option value="NORMAL">NORMAL</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
              <input
                type="text"
                value={correlationId}
                onChange={(e) => setCorrelationId(e.target.value)}
                placeholder="inst_6755399"
                className="input-control flex-1 font-mono"
              />
            </div>
          </div>
        </div>

        {/* Template & Channel */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Mẫu thông báo (Template)
            </label>
            <select
              value={selectedTemplateId}
              onChange={(e) => handleTemplateChange(e.target.value)}
              className="input-control w-full"
            >
              {templates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  [{tpl.channel}] {tpl.code} — {tpl.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Kênh Dispatch
            </label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as NotificationChannel)}
              className="input-control w-full font-mono font-bold"
            >
              <option value="EMAIL">EMAIL</option>
              <option value="PUSH">PUSH</option>
              <option value="SMS">SMS</option>
              <option value="IN_APP">IN_APP</option>
              <option value="WEBHOOK">WEBHOOK</option>
            </select>
          </div>
        </div>

        {/* Recipient & Subject */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              Người nhận (Recipient)
            </label>
            <input
              type="text"
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              placeholder={
                channel === 'EMAIL'
                  ? 'name@company.vn'
                  : channel === 'SMS'
                  ? '+84 9xx xxx xxx'
                  : 'device_token / userId'
              }
              className="input-control w-full font-mono"
            />
          </div>
          <div>
            <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
              {channel === 'EMAIL' ? 'Tiêu đề Email (Subject)' : 'Tiêu đề thông báo'}
            </label>
            <input
              type="text"
              value={subjectOverride}
              onChange={(e) => setSubjectOverride(e.target.value)}
              className="input-control w-full"
            />
          </div>
        </div>

        {/* Routing Decision Card */}
        <div
          className={`p-3 rounded-lg border text-xs flex items-start gap-2.5 ${
            !routingDecision.selectedProvider && (channel === 'EMAIL' || channel === 'PUSH' || channel === 'SMS')
              ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
              : routingDecision.failoverFrom
              ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
              : 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
          }`}
        >
          {routingDecision.failoverFrom ? (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <div>
            <span className="font-bold block">Kiểm Tra Định Tuyến &amp; Circuit Breaker</span>
            <p className="text-[11px] mt-0.5">{routingDecision.reason}</p>
          </div>
        </div>

        {/* Variables Editor */}
        <div className="p-3.5 bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded-xl space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[11px] uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Tham Số Biến Đầu Vào (Variables)</span>
            </span>
            <button
              type="button"
              onClick={() => {
                if (!jsonMode) {
                  setRawJsonText(JSON.stringify(vars, null, 2));
                } else {
                  try {
                    const parsed = JSON.parse(rawJsonText);
                    if (typeof parsed === 'object' && parsed !== null) setVars(parsed);
                  } catch {
                    // keep current vars
                  }
                }
                setJsonMode(!jsonMode);
              }}
              className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{jsonMode ? 'Chế độ Form' : 'Chế độ JSON'}</span>
            </button>
          </div>

          {jsonMode ? (
            <textarea
              rows={7}
              value={rawJsonText}
              onChange={(e) => setRawJsonText(e.target.value)}
              className="w-full p-2.5 bg-slate-950 text-emerald-300 font-mono text-[11px] rounded-lg border border-slate-800"
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
              {(selectedTemplate?.variables || []).map((v) => (
                <div key={v.key} className="space-y-1">
                  <label className="text-[10.5px] font-mono text-slate-500 block">
                    {v.label} ({v.key}) {v.required && <span className="text-rose-500">*</span>}
                  </label>
                  <input
                    type="text"
                    value={vars[v.key] ?? ''}
                    onChange={(e) => setVars((prev) => ({ ...prev, [v.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Dry-Run Validation Output */}
        {dryRunResult && (
          <div
            className={`p-3 rounded-lg border text-xs space-y-1 ${
              dryRunResult.valid
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                : 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="font-bold flex items-center gap-1.5">
              {dryRunResult.valid ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600" />
              )}
              <span>{dryRunResult.valid ? 'Kết quả Dry-Run: Hợp lệ' : 'Phát hiện lỗi kiểm tra'}</span>
            </div>
            <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
              {dryRunResult.messages.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </div>
        )}

        {/* Action Buttons */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2.5">
          <button type="button" onClick={handleDryRun} className="btn-secondary">
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Dry-Run Kiểm Tra</span>
          </button>

          <button type="button" onClick={handleSendNow} className="btn-primary">
            <Send className="w-3.5 h-3.5" />
            <span>Gửi Thông Báo Ngay</span>
          </button>
        </div>
      </div>

      {/* RIGHT: Live Preview & Execution Receipt */}
      <div className="xl:col-span-6 space-y-4">
        <NotificationPreviewRenderer
          channel={channel}
          subjectOrTitle={compiledSubject}
          renderedHtml={compiledHtml}
          renderedText={compiledText}
          rawSubjectOrTitle={subjectOverride}
          rawHtml={selectedTemplate?.htmlBody || ''}
          rawText={selectedTemplate?.textBody || ''}
          variables={effectiveVars}
          templateCode={selectedTemplate?.code}
          senderIdentity={
            routingDecision.selectedProvider?.senderIdentity ||
            selectedApp?.defaultSenderEmail ||
            'workflow-noreply@ecmbpm.vn'
          }
          recipient={recipient || '(chưa nhập người nhận)'}
        />

        {lastReceipt && (
          <div className="bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 rounded-xl p-4 flex items-center justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                <span>Đã phát hành thông báo thành công</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                Message ID: <strong>{lastReceipt.messageId}</strong> · Provider: {lastReceipt.providerName} · {lastReceipt.latencyMs}ms
              </p>
            </div>
            <button
              type="button"
              onClick={() => onInspectDelivery(lastReceipt.id)}
              className="btn-secondary text-xs shrink-0"
            >
              <span>Xem Trace</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
