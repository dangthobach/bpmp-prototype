import React, { useMemo, useState } from 'react';
import {
  BreakerState,
  CircuitBreakerItem,
  DeliveryRecord,
  NotificationApplication,
  NotificationAuditLog,
  NotificationChannel,
  NotificationSection,
  NotificationTemplate,
  ProcessTriggerMapping,
  ServiceProvider,
  TemplateStatus,
  TemplateVersionSnapshot,
} from '../../types/notification';
import {
  analyzeDependencyMappings,
  INITIAL_CIRCUIT_BREAKERS,
  INITIAL_DELIVERY_RECORDS,
  INITIAL_NOTIFICATION_APPLICATIONS,
  INITIAL_NOTIFICATION_AUDIT_LOGS,
  INITIAL_NOTIFICATION_TEMPLATES,
  INITIAL_PROCESS_MAPPINGS,
  INITIAL_SERVICE_PROVIDERS,
  PROCESS_CONTEXT_FIELDS,
} from '../../data/mockNotificationData';
import { TemplateManagerView } from './TemplateManagerView';
import { VariableMappingGraphView } from './VariableMappingGraphView';
import { ApplicationsView, ServiceProvidersView } from './ManagementViews';
import {
  CircuitBreakerView,
  DeliveryMonitoringView,
  NotificationAuditLogsView,
  NotificationMetricsView,
} from './MonitoringViews';
import { SendNotificationView } from './SendNotificationView';
import {
  Activity,
  AppWindow,
  BarChart3,
  FileCode2,
  GitBranch,
  ScrollText,
  Send,
  Server,
  ShieldAlert,
} from 'lucide-react';

interface NotificationServiceModuleProps {
  onNotify?: (msg: string) => void;
  tenantName?: string;
}

export const NotificationServiceModule: React.FC<NotificationServiceModuleProps> = ({
  onNotify,
  tenantName = 'ecmbpm',
}) => {
  const notify = (msg: string) => {
    if (onNotify) onNotify(msg);
  };

  const [activeSection, setActiveSection] = useState<NotificationSection>('templates');
  const [templates, setTemplates] = useState<NotificationTemplate[]>(INITIAL_NOTIFICATION_TEMPLATES);
  const [applications, setApplications] = useState<NotificationApplication[]>(
    INITIAL_NOTIFICATION_APPLICATIONS
  );
  const [providers, setProviders] = useState<ServiceProvider[]>(INITIAL_SERVICE_PROVIDERS);
  const [circuitBreakers, setCircuitBreakers] = useState<CircuitBreakerItem[]>(
    INITIAL_CIRCUIT_BREAKERS
  );
  const [deliveries, setDeliveries] = useState<DeliveryRecord[]>(INITIAL_DELIVERY_RECORDS);
  const [auditLogs, setAuditLogs] = useState<NotificationAuditLog[]>(
    INITIAL_NOTIFICATION_AUDIT_LOGS
  );
  const [processMappings, setProcessMappings] = useState<ProcessTriggerMapping[]>(
    INITIAL_PROCESS_MAPPINGS
  );

  // Cross-section navigation context
  const [selectedDeliveryId, setSelectedDeliveryId] = useState<string | null>(
    INITIAL_DELIVERY_RECORDS[0]?.id || null
  );
  const [studioTargetTemplateId, setStudioTargetTemplateId] = useState<string | null>(null);
  const [testSendTemplateId, setTestSendTemplateId] = useState<string | null>(null);
  const [testSendVars, setTestSendVars] = useState<Record<string, string> | null>(null);

  const mappingRiskCount = useMemo(() => {
    const res = analyzeDependencyMappings(templates, processMappings);
    return res.criticalCount + res.warningCount;
  }, [templates, processMappings]);

  const nowString = () => {
    const d = new Date();
    return `${d.toLocaleDateString('vi-VN')} ${d.toLocaleTimeString('vi-VN')}`;
  };

  const pushAuditLog = (
    action: string,
    resourceType: NotificationAuditLog['resourceType'],
    resourceId: string,
    summary: string,
    severity: NotificationAuditLog['severity'] = 'INFO',
    details: Record<string, unknown> = {}
  ) => {
    const entry: NotificationAuditLog = {
      id: `aud_${Date.now()}_${Math.random().toString(16).slice(2, 6)}`,
      timestamp: nowString(),
      actor: 'tambv',
      actorRole: 'NCLOS ADMIN',
      action,
      resourceType,
      resourceId,
      summary,
      severity,
      ipAddress: '172.16.40.89',
      details,
    };
    setAuditLogs((prev) => [entry, ...prev]);
  };

  // Template handlers
  const handleSaveTemplate = (updated: NotificationTemplate, isNew = false) => {
    if (isNew) {
      setTemplates((prev) => [updated, ...prev]);
      pushAuditLog(
        'TEMPLATE_CREATED',
        'TEMPLATE',
        updated.code,
        `Khởi tạo mới template ${updated.code} (${updated.channel}).`,
        'INFO',
        { channel: updated.channel, version: updated.version }
      );
      notify(`Đã tạo mới template ${updated.code}`);
    } else {
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      pushAuditLog(
        'TEMPLATE_UPDATED',
        'TEMPLATE',
        updated.code,
        `Cập nhật template ${updated.code} lên phiên bản v${updated.version}.`,
        'INFO',
        { version: updated.version, status: updated.status }
      );
      notify(`Đã lưu template ${updated.code} (v${updated.version})`);
    }
  };

  const handleRollbackTemplate = (templateId: string, snapshot: TemplateVersionSnapshot) => {
    const target = templates.find((t) => t.id === templateId);
    if (!target) return;
    const nextVersion = target.version + 1;
    const savedAt = nowString();
    const rollbackEntry: TemplateVersionSnapshot = {
      version: nextVersion,
      name: snapshot.name,
      subject: snapshot.subject,
      title: snapshot.title,
      htmlBody: snapshot.htmlBody,
      textBody: snapshot.textBody,
      variables: snapshot.variables,
      status: snapshot.status,
      savedAt,
      savedBy: 'tambv',
      changeNote: `Khôi phục (rollback) từ phiên bản v${snapshot.version}`,
      isRollback: true,
      rolledBackFromVersion: snapshot.version,
    };

    const existingHistory =
      target.versionHistory && target.versionHistory.length > 0
        ? target.versionHistory
        : [
            {
              version: target.version,
              name: target.name,
              subject: target.subject,
              title: target.title,
              htmlBody: target.htmlBody,
              textBody: target.textBody,
              variables: target.variables,
              status: target.status,
              savedAt: target.updatedAt,
              savedBy: target.updatedBy,
              changeNote: 'Phiên bản trước khi rollback',
            },
          ];

    const restored: NotificationTemplate = {
      ...target,
      name: snapshot.name,
      subject: snapshot.subject,
      title: snapshot.title,
      htmlBody: snapshot.htmlBody,
      textBody: snapshot.textBody,
      variables: snapshot.variables,
      status: snapshot.status,
      version: nextVersion,
      updatedAt: savedAt,
      updatedBy: 'tambv',
      versionHistory: [rollbackEntry, ...existingHistory],
    };

    setTemplates((prev) => prev.map((t) => (t.id === templateId ? restored : t)));
    pushAuditLog(
      'TEMPLATE_ROLLBACK',
      'TEMPLATE',
      target.code,
      `Khôi phục template ${target.code} về nội dung phiên bản v${snapshot.version} (tạo bản v${nextVersion}).`,
      'WARN',
      { restoredFromVersion: snapshot.version, newVersion: nextVersion }
    );
    notify(`Đã roll back ${target.code} về v${snapshot.version} (đã lưu thành v${nextVersion})`);
  };

  const handleDeleteTemplate = (id: string) => {
    const target = templates.find((t) => t.id === id);
    if (!target) return;
    setTemplates((prev) => prev.filter((t) => t.id !== id));
    pushAuditLog(
      'TEMPLATE_DELETED',
      'TEMPLATE',
      target.code,
      `Xóa template ${target.code} khỏi danh mục.`,
      'WARN'
    );
    notify(`Đã xóa template ${target.code}`);
  };

  const handleBulkUpdateTemplateStatus = (ids: string[], nextStatus: TemplateStatus) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const affectedCodes = templates.filter((t) => idSet.has(t.id)).map((t) => t.code);
    const updatedAt = nowString();

    setTemplates((prev) =>
      prev.map((t) =>
        idSet.has(t.id) ? { ...t, status: nextStatus, updatedAt, updatedBy: 'tambv' } : t
      )
    );
    pushAuditLog(
      'BULK_TEMPLATE_STATUS_UPDATED',
      'TEMPLATE',
      `${affectedCodes.length} templates`,
      `Cập nhật hàng loạt trạng thái thành ${nextStatus} cho ${affectedCodes.length} template: ${affectedCodes.join(', ')}.`,
      nextStatus === 'ARCHIVED' ? 'WARN' : 'INFO',
      { nextStatus, count: affectedCodes.length, codes: affectedCodes }
    );
    notify(`Đã chuyển ${affectedCodes.length} template sang trạng thái ${nextStatus}`);
  };

  const handleBulkAssignTemplateTags = (
    ids: string[],
    tagsToApply: string[],
    mode: 'add' | 'remove' | 'replace'
  ) => {
    if (ids.length === 0 || tagsToApply.length === 0) return;
    const idSet = new Set(ids);
    const cleanTags = Array.from(
      new Set(tagsToApply.map((t) => t.trim().toLowerCase()).filter(Boolean))
    );
    if (cleanTags.length === 0) return;

    const affectedCodes = templates.filter((t) => idSet.has(t.id)).map((t) => t.code);
    const updatedAt = nowString();

    setTemplates((prev) =>
      prev.map((t) => {
        if (!idSet.has(t.id)) return t;
        const current = t.tags || [];
        let nextTags: string[];
        if (mode === 'replace') {
          nextTags = cleanTags;
        } else if (mode === 'remove') {
          const rmSet = new Set(cleanTags);
          nextTags = current.filter((tag) => !rmSet.has(tag));
        } else {
          nextTags = Array.from(new Set([...current, ...cleanTags]));
        }
        return { ...t, tags: nextTags, updatedAt, updatedBy: 'tambv' };
      })
    );

    const actionVerb = mode === 'remove' ? 'Gỡ' : mode === 'replace' ? 'Gán thay thế' : 'Gán thêm';
    pushAuditLog(
      'BULK_TEMPLATE_TAGS_UPDATED',
      'TEMPLATE',
      `${affectedCodes.length} templates`,
      `${actionVerb} tags [${cleanTags.join(', ')}] cho ${affectedCodes.length} template.`,
      'INFO',
      { mode, tags: cleanTags, codes: affectedCodes }
    );
    notify(`${actionVerb} ${cleanTags.length} tag cho ${affectedCodes.length} template`);
  };

  const handleBulkDeleteTemplates = (ids: string[]) => {
    if (ids.length === 0) return;
    const idSet = new Set(ids);
    const affectedCodes = templates.filter((t) => idSet.has(t.id)).map((t) => t.code);

    setTemplates((prev) => prev.filter((t) => !idSet.has(t.id)));
    pushAuditLog(
      'BULK_TEMPLATES_DELETED',
      'TEMPLATE',
      `${affectedCodes.length} templates`,
      `Xóa hàng loạt ${affectedCodes.length} template: ${affectedCodes.join(', ')}.`,
      'CRITICAL',
      { count: affectedCodes.length, codes: affectedCodes }
    );
    notify(`Đã xóa ${affectedCodes.length} template đã chọn`);
  };

  const handleTestSendTemplate = (tpl: NotificationTemplate, vars: Record<string, string>) => {
    setTestSendTemplateId(tpl.id);
    setTestSendVars(vars);
    setActiveSection('send-notification');
    notify(`Đã nạp template ${tpl.code} sang màn hình Send Notification.`);
  };

  // Variable Mapping Resolution handlers
  const handleRemapTemplateVariable = (templateId: string, oldKey: string, newKey: string) => {
    const target = templates.find((t) => t.id === templateId);
    if (!target) return;
    const escapedOld = oldKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const replaceToken = (str?: string) =>
      str
        ? str
            .replace(new RegExp(`\\{\\{\\{\\s*${escapedOld}\\s*\\}\\}\\}`, 'g'), `{{{${newKey}}}}`)
            .replace(new RegExp(`\\{\\{\\s*${escapedOld}\\s*\\}\\}`, 'g'), `{{${newKey}}}`)
            .replace(new RegExp(`\\{\\{\\s*#(if|unless)\\s+${escapedOld}\\s*\\}\\}`, 'g'), `{{#$1 ${newKey}}}`)
        : str;

    const ctxMeta = PROCESS_CONTEXT_FIELDS.find((f) => f.key === newKey);
    const hasNewDecl = target.variables.some((v) => v.key === newKey);
    const nextVariables = target.variables
      .map((v) => {
        if (v.key !== oldKey) return v;
        if (hasNewDecl) return null;
        return {
          ...v,
          key: newKey,
          label: ctxMeta?.label || v.label,
          sampleValue: ctxMeta?.sampleValue || v.sampleValue,
        };
      })
      .filter((v): v is NonNullable<typeof v> => v !== null);

    const updated: NotificationTemplate = {
      ...target,
      subject: replaceToken(target.subject),
      title: replaceToken(target.title),
      htmlBody: replaceToken(target.htmlBody) || target.htmlBody,
      textBody: replaceToken(target.textBody) || target.textBody,
      variables: nextVariables,
      updatedAt: nowString(),
      updatedBy: 'tambv',
    };

    setTemplates((prev) => prev.map((t) => (t.id === templateId ? updated : t)));
    pushAuditLog(
      'VARIABLE_REMAPPED',
      'TEMPLATE',
      target.code,
      `Ánh xạ lại biến {{${oldKey}}} -> {{${newKey}}} trong template ${target.code}.`,
      'INFO',
      { oldKey, newKey }
    );
    notify(`Đã ánh xạ {{${oldKey}}} → {{${newKey}}} trong ${target.code}`);
  };

  const handleAddExportedFieldToProcess = (processId: string, variableKey: string) => {
    const proc = processMappings.find((p) => p.id === processId);
    if (!proc) return;
    if (proc.exportedVariables.some((v) => v.key === variableKey)) return;

    const ctxMeta = PROCESS_CONTEXT_FIELDS.find((f) => f.key === variableKey);
    const newField = {
      key: variableKey,
      label: ctxMeta?.label || variableKey,
      sourcePath: `camunda.variables.${variableKey}`,
      type: ctxMeta?.type || ('string' as const),
      guaranteed: true,
    };

    setProcessMappings((prev) =>
      prev.map((p) =>
        p.id === processId
          ? { ...p, exportedVariables: [...p.exportedVariables, newField] }
          : p
      )
    );
    pushAuditLog(
      'PROCESS_CONTEXT_FIELD_BRIDGED',
      'TEMPLATE',
      proc.processKey,
      `Bổ sung xuất trường {{${variableKey}}} vào BPM Context ${proc.processKey} (${proc.triggerEvent}).`,
      'INFO',
      { sourcePath: newField.sourcePath }
    );
    notify(`Đã bổ sung {{${variableKey}}} vào nguồn payload của ${proc.processKey}`);
  };

  const handleDeclareTemplateVariable = (templateId: string, variableKey: string) => {
    const target = templates.find((t) => t.id === templateId);
    if (!target || target.variables.some((v) => v.key === variableKey)) return;
    const ctxMeta = PROCESS_CONTEXT_FIELDS.find((f) => f.key === variableKey);
    const updated: NotificationTemplate = {
      ...target,
      variables: [
        ...target.variables,
        {
          key: variableKey,
          label: ctxMeta?.label || variableKey,
          sampleValue: ctxMeta?.sampleValue || 'Sample Value',
          required: false,
          type: ctxMeta?.type || 'string',
        },
      ],
      updatedAt: nowString(),
      updatedBy: 'tambv',
    };
    setTemplates((prev) => prev.map((t) => (t.id === templateId ? updated : t)));
    notify(`Đã khai báo biến {{${variableKey}}} vào schema của ${target.code}`);
  };

  const handleLinkTemplateToProcess = (processId: string, templateCode: string) => {
    setProcessMappings((prev) =>
      prev.map((p) =>
        p.id === processId && !p.linkedTemplateCodes.includes(templateCode)
          ? { ...p, linkedTemplateCodes: [...p.linkedTemplateCodes, templateCode] }
          : p
      )
    );
    const proc = processMappings.find((p) => p.id === processId);
    notify(`Đã liên kết template ${templateCode} với Process ${proc?.processKey || processId}`);
  };

  // Application handlers
  const handleAddApplication = (app: NotificationApplication) => {
    setApplications((prev) => [app, ...prev]);
    pushAuditLog(
      'APPLICATION_REGISTERED',
      'APPLICATION',
      app.appCode,
      `Đăng ký ứng dụng mới ${app.appCode} với hạn mức ${app.dailyQuota.toLocaleString()}/ngày.`,
      'INFO',
      { ownerTeam: app.ownerTeam, channels: app.allowedChannels }
    );
    notify(`Đã đăng ký ứng dụng ${app.appCode}`);
  };

  const handleToggleAppStatus = (id: string) => {
    const target = applications.find((a) => a.id === id);
    if (!target) return;
    const nextStatus = target.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a))
    );
    pushAuditLog(
      nextStatus === 'SUSPENDED' ? 'APP_SUSPENDED' : 'APP_ACTIVATED',
      'APPLICATION',
      target.appCode,
      `${nextStatus === 'SUSPENDED' ? 'Tạm khóa' : 'Kích hoạt lại'} ứng dụng ${target.appCode}.`,
      nextStatus === 'SUSPENDED' ? 'WARN' : 'INFO'
    );
    notify(`Ứng dụng ${target.appCode} đã chuyển sang ${nextStatus}`);
  };

  const handleRotateApiKey = (id: string) => {
    const target = applications.find((a) => a.id === id);
    if (!target) return;
    const rand = Math.random().toString(16).slice(2, 6);
    const nextKey = `ntf_live_${target.appCode.slice(0, 6)}_••••••••${rand}`;
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, apiKeyMasked: nextKey } : a))
    );
    pushAuditLog(
      'APP_API_KEY_ROTATED',
      'APPLICATION',
      target.appCode,
      `Xoay vòng API Key bảo mật cho ứng dụng ${target.appCode}.`,
      'WARN'
    );
    notify(`Đã cấp lại API Key mới cho ${target.appCode}`);
  };

  // Provider handlers
  const handleToggleProvider = (id: string) => {
    const target = providers.find((p) => p.id === id);
    if (!target) return;
    const nextEnabled = !target.enabled;
    setProviders((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enabled: nextEnabled } : p))
    );
    pushAuditLog(
      nextEnabled ? 'PROVIDER_ENABLED' : 'PROVIDER_DISABLED',
      'PROVIDER',
      target.code,
      `${nextEnabled ? 'Bật' : 'Tắt'} kết nối tới provider ${target.name}.`,
      nextEnabled ? 'INFO' : 'WARN'
    );
    notify(`${target.code} đã ${nextEnabled ? 'được bật' : 'bị tắt'}`);
  };

  const handleUpdateProvider = (updated: ServiceProvider) => {
    setProviders((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    pushAuditLog(
      'PROVIDER_CONFIG_UPDATED',
      'PROVIDER',
      updated.code,
      `Cập nhật endpoint/priority (P${updated.priority}) cho provider ${updated.code}.`,
      'INFO',
      { endpoint: updated.endpoint, priority: updated.priority, timeoutMs: updated.timeoutMs }
    );
    notify(`Đã lưu cấu hình ${updated.code}`);
  };

  const handlePingProvider = (id: string) => {
    const target = providers.find((p) => p.id === id);
    if (!target) return;
    const cb = circuitBreakers.find((c) => c.providerId === id);
    const simulatedLatency =
      cb?.state === 'OPEN'
        ? 1420
        : target.channel === 'PUSH'
        ? 64 + Math.floor(Math.random() * 25)
        : 95 + Math.floor(Math.random() * 60);
    const nextHealth: ServiceProvider['healthStatus'] =
      cb?.state === 'OPEN' ? 'DOWN' : simulatedLatency > 350 ? 'DEGRADED' : 'HEALTHY';

    setProviders((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, avgLatencyMs: simulatedLatency, healthStatus: nextHealth } : p
      )
    );
    notify(`Ping ${target.code}: ${nextHealth} (${simulatedLatency}ms)`);
  };

  // Circuit Breaker handlers
  const handleTransitionBreaker = (id: string, nextState: BreakerState, reason: string) => {
    const target = circuitBreakers.find((c) => c.id === id);
    if (!target) return;
    const timestamp = nowString();

    setCircuitBreakers((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              state: nextState,
              failureRate: nextState === 'CLOSED' ? 0.5 : c.failureRate,
              failedCalls: nextState === 'CLOSED' ? 0 : c.failedCalls,
              cooldownRemainingSec: nextState === 'OPEN' ? c.waitDurationInOpenSec : 0,
              lastTransitionAt: timestamp,
              recentTransitions: [
                { from: c.state, to: nextState, reason, at: timestamp },
                ...c.recentTransitions,
              ],
            }
          : c
      )
    );

    setProviders((prev) =>
      prev.map((p) =>
        p.id === target.providerId
          ? {
              ...p,
              healthStatus:
                nextState === 'OPEN'
                  ? 'DOWN'
                  : nextState === 'HALF_OPEN'
                  ? 'DEGRADED'
                  : 'HEALTHY',
              successRate: nextState === 'CLOSED' ? 99.4 : p.successRate,
            }
          : p
      )
    );

    pushAuditLog(
      `CIRCUIT_BREAKER_${nextState}`,
      'CIRCUIT_BREAKER',
      target.providerCode,
      `Chuyển mạch ${target.providerCode} (${target.state} -> ${nextState}): ${reason}`,
      nextState === 'OPEN' ? 'CRITICAL' : nextState === 'HALF_OPEN' ? 'WARN' : 'INFO'
    );
    notify(`Circuit Breaker ${target.providerCode} -> ${nextState}`);
  };

  const handleSimulateSpike = (id: string) => {
    const target = circuitBreakers.find((c) => c.id === id);
    if (!target) return;
    const timestamp = nowString();
    const spikedFailureRate = Math.max(target.failureThresholdPercent + 14, 64.0);

    setCircuitBreakers((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              state: 'OPEN',
              failureRate: spikedFailureRate,
              failedCalls: Math.round((c.slidingWindowSize * spikedFailureRate) / 100),
              bufferedCalls: c.slidingWindowSize,
              cooldownRemainingSec: c.waitDurationInOpenSec,
              lastTransitionAt: timestamp,
              recentTransitions: [
                {
                  from: c.state,
                  to: 'OPEN',
                  reason: `Tỷ lệ lỗi giả lập tăng vọt lên ${spikedFailureRate.toFixed(1)}% (> ngưỡng ${c.failureThresholdPercent}%)`,
                  at: timestamp,
                },
                ...c.recentTransitions,
              ],
            }
          : c
      )
    );

    setProviders((prev) =>
      prev.map((p) =>
        p.id === target.providerId
          ? { ...p, healthStatus: 'DOWN', successRate: Number((100 - spikedFailureRate).toFixed(1)) }
          : p
      )
    );

    pushAuditLog(
      'CIRCUIT_BREAKER_TRIPPED',
      'CIRCUIT_BREAKER',
      target.providerCode,
      `Ngắt mạch tự động ${target.providerCode} do failure rate đạt ${spikedFailureRate.toFixed(1)}%.`,
      'CRITICAL',
      { failureRate: spikedFailureRate, fallback: target.fallbackProviderName }
    );
    notify(`${target.providerCode} đã tự động ngắt mạch (OPEN) và kích hoạt Failover!`);
  };

  // Delivery Retry & Dispatch
  const handleRetryDelivery = (id: string) => {
    const rec = deliveries.find((d) => d.id === id);
    if (!rec) return;
    const fallback = providers.find(
      (p) => p.channel === rec.channel && p.enabled && p.healthStatus === 'HEALTHY'
    );
    const chosenProvider = fallback || providers.find((p) => p.id === rec.providerId);

    setDeliveries((prev) =>
      prev.map((d) =>
        d.id === id
          ? {
              ...d,
              status: 'DELIVERED',
              attemptCount: d.attemptCount + 1,
              providerId: chosenProvider?.id || d.providerId,
              providerName: chosenProvider?.name || d.providerName,
              latencyMs: chosenProvider?.avgLatencyMs || 124,
              errorMessage: undefined,
              traceSteps: [
                ...d.traceSteps,
                {
                  step: `Manual Retry -> ${chosenProvider?.code || d.providerName}`,
                  status: 'OK',
                  timeMs: chosenProvider?.avgLatencyMs || 124,
                  detail: 'Retry thủ công thành công (200 OK)',
                },
              ],
            }
          : d
      )
    );

    pushAuditLog(
      'DELIVERY_MANUAL_RETRY',
      'DISPATCH',
      rec.messageId,
      `Gửi lại bản tin ${rec.messageId} qua ${chosenProvider?.code || rec.providerName} thành công.`,
      'INFO'
    );
    notify(`Đã gửi lại thành công bản tin ${rec.messageId}`);
  };

  const handleDispatchNotification = (payload: {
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
  }): DeliveryRecord => {
    const newId = `del_${Date.now()}`;
    const msgId = `msg_${Date.now().toString().slice(-5)}_${payload.channel.toLowerCase()}`;
    const latency = payload.provider.avgLatencyMs || 96;

    const steps: DeliveryRecord['traceSteps'] = [
      {
        step: 'API Gateway Auth & Quota Check',
        status: 'OK',
        timeMs: 5,
        detail: `App ${payload.applicationCode} verified`,
      },
      {
        step: `Template Engine Render (v${payload.template.version})`,
        status: 'OK',
        timeMs: 8,
        detail: `Rendered ${payload.template.code} (${Object.keys(payload.variables).length} vars)`,
      },
    ];

    if (payload.failoverFromProviderCode) {
      steps.push({
        step: `Circuit Breaker Guard [${payload.failoverFromProviderCode}]`,
        status: 'WARN',
        timeMs: 2,
        detail: `State OPEN — auto-rerouted to ${payload.provider.code}`,
      });
    } else {
      steps.push({
        step: `Circuit Breaker Guard [${payload.provider.code}]`,
        status: 'OK',
        timeMs: 2,
        detail: 'State CLOSED',
      });
    }

    steps.push({
      step: `${payload.provider.code} Dispatch`,
      status: 'OK',
      timeMs: latency,
      detail: `200 OK · Delivered to ${payload.recipient}`,
    });

    const newRecord: DeliveryRecord = {
      id: newId,
      messageId: msgId,
      correlationId: payload.correlationId,
      applicationCode: payload.applicationCode,
      templateCode: payload.template.code,
      channel: payload.channel,
      providerId: payload.provider.id,
      providerName: payload.provider.name,
      recipient: payload.recipient,
      subjectOrTitle: payload.subjectOrTitle,
      renderedText: payload.renderedText,
      renderedHtml: payload.renderedHtml,
      variablesUsed: payload.variables,
      status: 'DELIVERED',
      attemptCount: 1,
      maxAttempts: payload.provider.maxRetries || 3,
      latencyMs: latency,
      timestamp: nowString(),
      traceSteps: steps,
    };

    setDeliveries((prev) => [newRecord, ...prev]);
    setSelectedDeliveryId(newRecord.id);

    // Update app quota & template/provider usage counts
    setApplications((prev) =>
      prev.map((a) =>
        a.appCode === payload.applicationCode
          ? { ...a, dailyUsed: a.dailyUsed + 1, lastActiveAt: 'Vừa xong' }
          : a
      )
    );
    setTemplates((prev) =>
      prev.map((t) =>
        t.id === payload.template.id ? { ...t, usageCount24h: t.usageCount24h + 1 } : t
      )
    );
    setProviders((prev) =>
      prev.map((p) => (p.id === payload.provider.id ? { ...p, sent24h: p.sent24h + 1 } : p))
    );

    pushAuditLog(
      'NOTIFICATION_DISPATCHED',
      'DISPATCH',
      msgId,
      `Gửi ${payload.channel} (${payload.template.code}) tới ${payload.recipient} qua ${payload.provider.code}.`,
      payload.failoverFromProviderCode ? 'WARN' : 'INFO',
      { correlationId: payload.correlationId, provider: payload.provider.code }
    );

    notify(`Đã gửi thành công ${msgId} qua ${payload.provider.code}`);
    return newRecord;
  };

  // Exact navigation architecture requested by user
  const navGroups: Array<{
    groupTitle: string;
    items: Array<{
      id: NotificationSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: string | number;
    }>;
  }> = [
    {
      groupTitle: 'Management',
      items: [
        { id: 'templates', label: 'Templates', icon: FileCode2, badge: templates.length },
        {
          id: 'variable-mapping',
          label: 'Variable Mapping',
          icon: GitBranch,
          badge: mappingRiskCount > 0 ? mappingRiskCount : undefined,
        },
        { id: 'applications', label: 'Applications', icon: AppWindow, badge: applications.length },
        { id: 'providers', label: 'Service Providers', icon: Server, badge: providers.length },
      ],
    },
    {
      groupTitle: 'Monitoring',
      items: [
        { id: 'delivery-monitoring', label: 'Delivery Monitoring', icon: Activity, badge: deliveries.length },
        { id: 'metrics', label: 'Metrics Dashboard', icon: BarChart3 },
        { id: 'audit-logs', label: 'Audit Logs', icon: ScrollText, badge: auditLogs.length },
        {
          id: 'circuit-breaker',
          label: 'Circuit Breaker',
          icon: ShieldAlert,
          badge: circuitBreakers.filter((c) => c.state !== 'CLOSED').length || undefined,
        },
      ],
    },
    {
      groupTitle: 'Operations',
      items: [{ id: 'send-notification', label: 'Send Notification', icon: Send }],
    },
  ];

  const sectionTitleMap: Record<NotificationSection, { title: string; subtitle: string }> = {
    templates: {
      title: 'Templates Studio & Live Preview',
      subtitle: 'Quản lý mẫu Email HTML, Push, SMS Brandname, In-App với trình biên dịch biến ngữ cảnh thời gian thực.',
    },
    'variable-mapping': {
      title: 'Variable Dependency Graph',
      subtitle: 'Biểu đồ phụ thuộc từ BPM Process Context tới Notification Templates, phát hiện biến thiếu hoặc sai lệch schema trước runtime.',
    },
    applications: {
      title: 'Applications & API Quotas',
      subtitle: 'Cấp phát API Key, cấu hình rate limit, hạn mức ngày và webhook nhận trạng thái giao nhận.',
    },
    providers: {
      title: 'Service Providers & Failover Priority',
      subtitle: 'Kết nối đa nhà cung cấp (AWS SES, SendGrid, SMTP, FCM, VNPT/Viettel SMS) với định tuyến ưu tiên.',
    },
    'delivery-monitoring': {
      title: 'Delivery Monitoring & Trace Inspector',
      subtitle: 'Theo dõi hành trình bản tin qua từng bước pipeline và hỗ trợ Retry trực tiếp.',
    },
    metrics: {
      title: 'Metrics Dashboard',
      subtitle: 'Phân tích throughput đa kênh, độ trễ Gateway và tỷ lệ thành công theo khung thời gian.',
    },
    'audit-logs': {
      title: 'Audit Logs',
      subtitle: 'Nhật ký kiểm toán thay đổi cấu hình template, provider, ngắt mạch và lịch sử gửi thủ công.',
    },
    'circuit-breaker': {
      title: 'Circuit Breaker Protection',
      subtitle: 'Giám sát trạng thái CLOSED / HALF_OPEN / OPEN và tự động chuyển hướng failover.',
    },
    'send-notification': {
      title: 'Send Notification Console',
      subtitle: 'Kiểm thử payload, Dry-Run validation và gửi thông báo thực tế qua hạ tầng đa kênh.',
    },
  };

  const healthyProvidersCount = useMemo(
    () => providers.filter((p) => p.enabled && p.healthStatus === 'HEALTHY').length,
    [providers]
  );
  const openBreakersCount = useMemo(
    () => circuitBreakers.filter((c) => c.state === 'OPEN').length,
    [circuitBreakers]
  );

  return (
    <div className="flex-1 flex flex-col lg:flex-row h-[calc(100vh-3.5rem)] overflow-hidden bg-slate-50/70 dark:bg-slate-950">
      {/* Left Navigation Rail (Management / Monitoring / Operations) */}
      <aside className="w-full lg:w-64 bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 shrink-0 overflow-y-auto p-3.5 space-y-5">
        <div className="px-2 pt-0.5 pb-2 border-b border-slate-100 dark:border-slate-800">
          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
            Notification Service
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Tenant: <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">{tenantName}</span>
          </p>
        </div>

        <nav className="space-y-4">
          {navGroups.map((group) => (
            <div key={group.groupTitle} className="space-y-1">
              <div className="px-2.5 text-[11px] font-bold text-slate-400 tracking-wide">
                {group.groupTitle}
              </div>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveSection(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <item.icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate whitespace-nowrap">{item.label}</span>
                      </span>
                      {item.badge !== undefined && (
                        <span
                          className={`font-mono tabular-nums text-[10.5px] ${
                            (item.id === 'circuit-breaker' || item.id === 'variable-mapping') &&
                            Number(item.badge) > 0
                              ? 'text-rose-600 dark:text-rose-400 font-bold'
                              : 'text-slate-400'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Context Strip */}
        <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {sectionTitleMap[activeSection].title}
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span>{sectionTitleMap[activeSection].subtitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <div className="hidden xl:flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span>Providers: {healthyProvidersCount}/{providers.length} khỏe mạnh</span>
              <span aria-hidden="true">·</span>
              <span className={openBreakersCount > 0 ? 'text-rose-600 font-semibold' : ''}>
                Breaker OPEN: {openBreakersCount}
              </span>
            </div>

            {activeSection !== 'send-notification' && (
              <button
                type="button"
                onClick={() => setActiveSection('send-notification')}
                className="btn-primary text-xs whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Notification</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Section Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeSection === 'templates' && (
            <TemplateManagerView
              templates={templates}
              externalSelectedId={studioTargetTemplateId}
              onSaveTemplate={handleSaveTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              onBulkUpdateStatus={handleBulkUpdateTemplateStatus}
              onBulkAssignTags={handleBulkAssignTemplateTags}
              onBulkDeleteTemplates={handleBulkDeleteTemplates}
              onRollbackTemplate={handleRollbackTemplate}
              onTestSendTemplate={handleTestSendTemplate}
              onNotify={notify}
            />
          )}

          {activeSection === 'variable-mapping' && (
            <VariableMappingGraphView
              templates={templates}
              processMappings={processMappings}
              onRemapTemplateVariable={handleRemapTemplateVariable}
              onAddExportedFieldToProcess={handleAddExportedFieldToProcess}
              onDeclareTemplateVariable={handleDeclareTemplateVariable}
              onLinkTemplateToProcess={handleLinkTemplateToProcess}
              onOpenTemplateInStudio={(tplId) => {
                setStudioTargetTemplateId(tplId);
                setActiveSection('templates');
              }}
            />
          )}

          {activeSection === 'applications' && (
            <ApplicationsView
              applications={applications}
              onAddApplication={handleAddApplication}
              onToggleStatus={handleToggleAppStatus}
              onRotateApiKey={handleRotateApiKey}
              onNotify={notify}
            />
          )}

          {activeSection === 'providers' && (
            <ServiceProvidersView
              providers={providers}
              circuitBreakers={circuitBreakers}
              onToggleProvider={handleToggleProvider}
              onUpdateProvider={handleUpdateProvider}
              onPingProvider={handlePingProvider}
            />
          )}

          {activeSection === 'delivery-monitoring' && (
            <DeliveryMonitoringView
              deliveries={deliveries}
              templates={templates}
              selectedDeliveryId={selectedDeliveryId}
              onSelectDelivery={setSelectedDeliveryId}
              onRetryDelivery={handleRetryDelivery}
            />
          )}

          {activeSection === 'metrics' && (
            <NotificationMetricsView
              deliveries={deliveries}
              providers={providers}
              templates={templates}
              circuitBreakers={circuitBreakers}
            />
          )}

          {activeSection === 'audit-logs' && (
            <NotificationAuditLogsView logs={auditLogs} />
          )}

          {activeSection === 'circuit-breaker' && (
            <CircuitBreakerView
              circuitBreakers={circuitBreakers}
              onTransitionBreaker={handleTransitionBreaker}
              onSimulateSpike={handleSimulateSpike}
            />
          )}

          {activeSection === 'send-notification' && (
            <SendNotificationView
              templates={templates}
              applications={applications}
              providers={providers}
              circuitBreakers={circuitBreakers}
              preselectedTemplateId={testSendTemplateId}
              preselectedVars={testSendVars}
              onDispatchNotification={handleDispatchNotification}
              onInspectDelivery={(delId) => {
                setSelectedDeliveryId(delId);
                setActiveSection('delivery-monitoring');
              }}
              onNotify={notify}
            />
          )}
        </div>
      </div>
    </div>
  );
};
