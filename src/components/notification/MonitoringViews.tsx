import React, { useEffect, useMemo, useState } from 'react';
import {
  BreakerState,
  CircuitBreakerItem,
  DeliveryRecord,
  DeliveryStatus,
  NotificationAuditLog,
  NotificationChannel,
  NotificationTemplate,
  ServiceProvider,
} from '../../types/notification';
import { renderTemplateString } from '../../data/mockNotificationData';
import { NotificationPreviewRenderer } from './NotificationPreviewRenderer';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

/* ============================================================================
 * 1. DELIVERY MONITORING VIEW
 * ========================================================================== */
interface DeliveryMonitoringViewProps {
  deliveries: DeliveryRecord[];
  templates: NotificationTemplate[];
  selectedDeliveryId: string | null;
  onSelectDelivery: (id: string | null) => void;
  onRetryDelivery: (id: string) => void;
}

export const DeliveryMonitoringView: React.FC<DeliveryMonitoringViewProps> = ({
  deliveries,
  templates,
  selectedDeliveryId,
  onSelectDelivery,
  onRetryDelivery,
}) => {
  const [search, setSearch] = useState('');
  const [channelFilter, setChannelFilter] = useState<'ALL' | NotificationChannel>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DeliveryStatus>('ALL');

  const filtered = useMemo(() => {
    return deliveries.filter((d) => {
      if (channelFilter !== 'ALL' && d.channel !== channelFilter) return false;
      if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          d.messageId.toLowerCase().includes(q) ||
          d.correlationId.toLowerCase().includes(q) ||
          d.recipient.toLowerCase().includes(q) ||
          d.templateCode.toLowerCase().includes(q) ||
          d.applicationCode.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [deliveries, channelFilter, statusFilter, search]);

  const selectedRecord = useMemo(
    () => deliveries.find((d) => d.id === selectedDeliveryId) || filtered[0] || null,
    [deliveries, selectedDeliveryId, filtered]
  );

  const stats = useMemo(() => {
    const total = deliveries.length;
    const delivered = deliveries.filter((d) => d.status === 'DELIVERED').length;
    const failed = deliveries.filter((d) => d.status === 'FAILED' || d.status === 'BOUNCED').length;
    const retrying = deliveries.filter((d) => d.status === 'RETRYING' || d.status === 'QUEUED').length;
    const avgLatency = total
      ? Math.round(deliveries.reduce((acc, d) => acc + d.latencyMs, 0) / total)
      : 0;
    return { total, delivered, failed, retrying, avgLatency };
  }, [deliveries]);

  const matchedTemplate = useMemo(
    () => (selectedRecord ? templates.find((t) => t.code === selectedRecord.templateCode) : undefined),
    [selectedRecord, templates]
  );

  const compiledPreviewHtml = useMemo(() => {
    if (!selectedRecord) return '';
    if (selectedRecord.renderedHtml) return selectedRecord.renderedHtml;
    if (matchedTemplate) {
      return renderTemplateString(matchedTemplate.htmlBody, selectedRecord.variablesUsed, true);
    }
    return `<div style="font-family:sans-serif;padding:16px;">${selectedRecord.renderedText}</div>`;
  }, [selectedRecord, matchedTemplate]);

  const getStatusBadge = (status: DeliveryStatus) => {
    switch (status) {
      case 'DELIVERED':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'RETRYING':
      case 'QUEUED':
        return 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      default:
        return 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800';
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <span className="text-[11px] text-slate-500 block">Tổng Bản Tin Theo Dõi</span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1 block">
            {stats.total}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <span className="text-[11px] text-slate-500 block">Giao Thành Công</span>
          <span className="text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1 block">
            {stats.delivered}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <span className="text-[11px] text-slate-500 block">Đang Retry / Hàng Đợi</span>
          <span className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1 block">
            {stats.retrying}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <span className="text-[11px] text-slate-500 block">Thất Bại / Bounced</span>
          <span className="text-xl font-bold font-mono tabular-nums text-rose-600 dark:text-rose-400 mt-1 block">
            {stats.failed}
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5">
          <span className="text-[11px] text-slate-500 block">Độ Trễ Trung Bình</span>
          <span className="text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1 block">
            {stats.avgLatency} ms
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm Message ID, Correlation ID, người nhận, template..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value as 'ALL' | NotificationChannel)}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium cursor-pointer"
          >
            <option value="ALL">Tất cả kênh</option>
            <option value="EMAIL">EMAIL</option>
            <option value="PUSH">PUSH</option>
            <option value="SMS">SMS</option>
            <option value="IN_APP">IN_APP</option>
            <option value="WEBHOOK">WEBHOOK</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | DeliveryStatus)}
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium cursor-pointer"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="DELIVERED">DELIVERED</option>
            <option value="RETRYING">RETRYING</option>
            <option value="FAILED">FAILED</option>
            <option value="QUEUED">QUEUED</option>
            <option value="BOUNCED">BOUNCED</option>
          </select>
        </div>
      </div>

      {/* Master-Detail Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Table */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] text-slate-500">
                  <th className="py-2.5 px-3 font-semibold">Message / Correlation</th>
                  <th className="py-2.5 px-3 font-semibold">Kênh &amp; Provider</th>
                  <th className="py-2.5 px-3 font-semibold">Người nhận</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Độ trễ</th>
                  <th className="py-2.5 px-3 font-semibold">Trạng thái</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Không có bản ghi delivery nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filtered.map((rec) => {
                    const isSelected = selectedRecord?.id === rec.id;
                    return (
                      <tr
                        key={rec.id}
                        onClick={() => onSelectDelivery(rec.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/25'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2.5 px-3">
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {rec.messageId}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {rec.templateCode} · {rec.correlationId}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800 dark:text-slate-200">
                            {rec.channel}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate max-w-[140px]">
                            {rec.providerName}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                          <div className="truncate max-w-[160px]">{rec.recipient}</div>
                          <div className="text-[10.5px] text-slate-400">{rec.timestamp}</div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          <div>{rec.latencyMs} ms</div>
                          <div className="text-[10.5px] text-slate-400">
                            {rec.attemptCount}/{rec.maxAttempts} lần
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded border text-[10.5px] font-bold font-mono ${getStatusBadge(
                              rec.status
                            )}`}
                          >
                            {rec.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                          {rec.status !== 'DELIVERED' ? (
                            <button
                              type="button"
                              onClick={() => onRetryDelivery(rec.id)}
                              className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Retry</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onSelectDelivery(rec.id)}
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium cursor-pointer inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Trace</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Trace & Preview Inspector */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
          {!selectedRecord ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Chọn một bản ghi delivery để xem trace chi tiết và nội dung đã render.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                      {selectedRecord.messageId}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>App: {selectedRecord.applicationCode}</span>
                  </div>
                  <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedRecord.subjectOrTitle}
                  </h5>
                </div>
                {selectedRecord.status !== 'DELIVERED' && (
                  <button
                    type="button"
                    onClick={() => onRetryDelivery(selectedRecord.id)}
                    className="btn-primary text-xs py-1.5 px-3 shrink-0"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Gửi Lại Ngay</span>
                  </button>
                )}
              </div>

              {selectedRecord.errorMessage && (
                <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-800 dark:text-rose-200 flex items-start gap-2">
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <div>
                    <span className="font-bold block">Chi tiết lỗi Gateway</span>
                    <span className="font-mono text-[11px]">{selectedRecord.errorMessage}</span>
                  </div>
                </div>
              )}

              {/* Execution Trace Timeline */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Pipeline Trace Steps
                </span>
                <div className="space-y-2">
                  {selectedRecord.traceSteps.map((step, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="flex items-start gap-2">
                        {step.status === 'OK' ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        ) : step.status === 'WARN' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">
                            {step.step}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {step.detail}
                          </p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                        {step.timeMs} ms
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Variables Payload */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                  Variables Payload
                </span>
                <pre className="p-2.5 rounded-lg bg-slate-950 text-emerald-300 font-mono text-[11px] overflow-x-auto">
                  {JSON.stringify(selectedRecord.variablesUsed, null, 2)}
                </pre>
              </div>

              {/* Rendered Output Preview */}
              <NotificationPreviewRenderer
                channel={selectedRecord.channel}
                subjectOrTitle={selectedRecord.subjectOrTitle}
                renderedHtml={compiledPreviewHtml}
                renderedText={selectedRecord.renderedText}
                templateCode={selectedRecord.templateCode}
                recipient={selectedRecord.recipient}
                senderIdentity={selectedRecord.providerName}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. METRICS DASHBOARD VIEW
 * ========================================================================== */
interface NotificationMetricsViewProps {
  deliveries: DeliveryRecord[];
  providers: ServiceProvider[];
  templates: NotificationTemplate[];
  circuitBreakers: CircuitBreakerItem[];
}

export const NotificationMetricsView: React.FC<NotificationMetricsViewProps> = ({
  deliveries,
  providers,
  templates,
  circuitBreakers,
}) => {
  const [range, setRange] = useState<'24h' | '7d' | '30d'>('24h');

  const hourlyTrendData = useMemo(() => {
    const multiplier = range === '24h' ? 1 : range === '7d' ? 6.4 : 26;
    const base = [
      { slot: '00:00', delivered: 820, failed: 9, latencyMs: 112 },
      { slot: '04:00', delivered: 640, failed: 6, latencyMs: 105 },
      { slot: '08:00', delivered: 3120, failed: 24, latencyMs: 128 },
      { slot: '10:00', delivered: 4890, failed: 41, latencyMs: 142 },
      { slot: '12:00', delivered: 4210, failed: 32, latencyMs: 131 },
      { slot: '14:00', delivered: 5340, failed: 48, latencyMs: 149 },
      { slot: '16:00', delivered: 5620, failed: 53, latencyMs: 154 },
      { slot: '18:00', delivered: 3980, failed: 89, latencyMs: 198 },
      { slot: '20:00', delivered: 2940, failed: 62, latencyMs: 164 },
    ];
    return base.map((b, idx) => ({
      slot: range === '24h' ? b.slot : range === '7d' ? `Ngày ${idx + 1}` : `Đợt ${idx + 1}`,
      delivered: Math.round(b.delivered * multiplier),
      failed: Math.round(b.failed * multiplier),
      latencyMs: b.latencyMs,
    }));
  }, [range]);

  const providerChartData = useMemo(
    () =>
      providers.map((p) => ({
        name: p.code.replace(/_/g, ' '),
        sent24h: p.sent24h,
        latencyMs: p.avgLatencyMs,
        successRate: p.successRate,
      })),
    [providers]
  );

  const statusDistribution = useMemo(() => {
    const deliveredCount =
      deliveries.filter((d) => d.status === 'DELIVERED').length + 11800;
    const retryingCount =
      deliveries.filter((d) => d.status === 'RETRYING' || d.status === 'QUEUED').length + 145;
    const failedCount =
      deliveries.filter((d) => d.status === 'FAILED' || d.status === 'BOUNCED').length + 184;
    return [
      { name: 'DELIVERED', value: deliveredCount, color: '#10b981' },
      { name: 'RETRYING', value: retryingCount, color: '#f59e0b' },
      { name: 'FAILED', value: failedCount, color: '#ef4444' },
    ];
  }, [deliveries]);

  const totalSent24h = providers.reduce((sum, p) => sum + p.sent24h, 0);
  const avgSuccess =
    providers.length > 0
      ? (providers.reduce((sum, p) => sum + p.successRate, 0) / providers.length).toFixed(2)
      : '99.00';
  const openBreakersCount = circuitBreakers.filter((c) => c.state === 'OPEN').length;

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Phân Tích Hiệu Năng &amp; Lưu Lượng Notification Gateway
          </h4>
          <p className="text-xs text-slate-500">
            Theo dõi throughput đa kênh, độ trễ provider và chất lượng gửi theo thời gian thực.
          </p>
        </div>

        <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
          {(['24h', '7d', '30d'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                range === r
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              {r === '24h' ? '24 Giờ' : r === '7d' ? '7 Ngày' : '30 Ngày'}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-500">Tổng Thông Điệp ({range})</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {(range === '24h' ? totalSent24h : range === '7d' ? totalSent24h * 6.5 : totalSent24h * 27).toLocaleString()}
          </p>
          <span className="text-[11px] text-emerald-600 font-medium mt-1 block">
            +12.4% so với kỳ trước
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-500">Tỷ Lệ Giao Thành Công TB</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {avgSuccess}%
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Bao gồm tự động failover đa kênh
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-500">P95 Gateway Latency</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            164 ms
          </p>
          <span className="text-[11px] text-slate-400 mt-1 block">
            Ngưỡng SLA cam kết: &lt; 500 ms
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <span className="text-xs text-slate-500">Trạng Thái Circuit Breakers</span>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
            {circuitBreakers.length - openBreakersCount}/{circuitBreakers.length} Sẵn sàng
          </p>
          <span className={`text-[11px] mt-1 block font-medium ${openBreakersCount > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>
            {openBreakersCount > 0
              ? `${openBreakersCount} mạch đang OPEN (đã chuyển dự phòng)`
              : 'Tất cả kênh hoạt động ổn định'}
          </span>
        </div>
      </div>

      {/* Main Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div>
            <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Lưu Lượng Gửi &amp; Độ Trễ Gateway Theo Thời Gian
            </h5>
            <p className="text-[11px] text-slate-500">
              Số lượng bản tin thành công, lỗi và độ trễ trung bình (ms)
            </p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={hourlyTrendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="slot" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="delivered"
                  name="Thành công"
                  fill="#10b981"
                  fillOpacity={0.18}
                  stroke="#059669"
                  strokeWidth={2}
                />
                <Bar yAxisId="left" dataKey="failed" name="Thất bại" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={14} />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="latencyMs"
                  name="Latency TB (ms)"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div>
            <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Phân Bổ Trạng Thái Delivery
            </h5>
            <p className="text-[11px] text-slate-500">Tỷ lệ kết quả xử lý toàn hệ thống</p>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="45%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={3}
                >
                  {statusDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Provider Performance + Top Templates */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div>
            <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Lưu Lượng Theo Service Provider
            </h5>
            <p className="text-[11px] text-slate-500">So sánh sản lượng gửi 24h giữa Primary &amp; Failover</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={providerChartData} layout="vertical" margin={{ left: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 10.5, fill: '#475569' }} />
                <Tooltip />
                <Bar dataKey="sent24h" name="Bản tin 24h" fill="#0d9488" radius={[0, 4, 4, 0]} barSize={16} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div>
            <h5 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              Top Templates Được Kích Hoạt Nhiều Nhất
            </h5>
            <p className="text-[11px] text-slate-500">Thống kê lượt render &amp; dispatch trong 24h</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                  <th className="py-2 font-semibold">Template Code</th>
                  <th className="py-2 font-semibold">Kênh</th>
                  <th className="py-2 font-semibold">Phiên bản</th>
                  <th className="py-2 font-semibold text-right">Lượt gửi 24h</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...templates]
                  .sort((a, b) => b.usageCount24h - a.usageCount24h)
                  .map((tpl) => (
                    <tr key={tpl.id}>
                      <td className="py-2.5">
                        <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {tpl.code}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[220px]">
                          {tpl.name}
                        </div>
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {tpl.channel}
                      </td>
                      <td className="py-2.5 font-mono tabular-nums text-slate-500">
                        v{tpl.version}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                        {tpl.usageCount24h.toLocaleString()}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. AUDIT LOGS VIEW
 * ========================================================================== */
interface NotificationAuditLogsViewProps {
  logs: NotificationAuditLog[];
}

export const NotificationAuditLogsView: React.FC<NotificationAuditLogsViewProps> = ({ logs }) => {
  const [search, setSearch] = useState('');
  const [resourceFilter, setResourceFilter] = useState<'ALL' | NotificationAuditLog['resourceType']>('ALL');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | NotificationAuditLog['severity']>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(logs[0]?.id || null);

  const filtered = useMemo(() => {
    return logs.filter((l) => {
      if (resourceFilter !== 'ALL' && l.resourceType !== resourceFilter) return false;
      if (severityFilter !== 'ALL' && l.severity !== severityFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          l.actor.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          l.resourceId.toLowerCase().includes(q) ||
          l.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [logs, resourceFilter, severityFilter, search]);

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm tác nhân, hành động, tài nguyên hoặc mô tả..."
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={resourceFilter}
            onChange={(e) =>
              setResourceFilter(e.target.value as 'ALL' | NotificationAuditLog['resourceType'])
            }
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium cursor-pointer"
          >
            <option value="ALL">Mọi loại tài nguyên</option>
            <option value="CIRCUIT_BREAKER">CIRCUIT_BREAKER</option>
            <option value="DISPATCH">DISPATCH</option>
            <option value="TEMPLATE">TEMPLATE</option>
            <option value="PROVIDER">PROVIDER</option>
            <option value="APPLICATION">APPLICATION</option>
          </select>

          <select
            value={severityFilter}
            onChange={(e) =>
              setSeverityFilter(e.target.value as 'ALL' | NotificationAuditLog['severity'])
            }
            className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-medium cursor-pointer"
          >
            <option value="ALL">Mọi mức độ</option>
            <option value="INFO">INFO</option>
            <option value="WARN">WARN</option>
            <option value="CRITICAL">CRITICAL</option>
          </select>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Không có nhật ký kiểm toán phù hợp bộ lọc.
            </div>
          ) : (
            filtered.map((log) => {
              const isExpanded = expandedId === log.id;
              return (
                <div key={log.id} className="p-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                  <div
                    onClick={() => setExpandedId(isExpanded ? null : log.id)}
                    className="flex items-start justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button type="button" className="mt-0.5 text-slate-400">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                          <span
                            className={`px-1.5 py-0.5 rounded font-mono font-bold ${
                              log.severity === 'CRITICAL'
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : log.severity === 'WARN'
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {log.severity}
                          </span>
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {log.action}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-emerald-700 dark:text-emerald-400">
                            {log.resourceType}:{log.resourceId}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          {log.summary}
                        </p>
                      </div>
                    </div>

                    <div className="text-right text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      <div className="text-slate-700 dark:text-slate-300 font-semibold">{log.actor}</div>
                      <div>{log.timestamp}</div>
                      <div>IP: {log.ipAddress}</div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-3 ml-6 p-3 rounded-lg bg-slate-950 text-emerald-300 font-mono text-[11px] overflow-x-auto">
                      <div className="text-slate-400 mb-1 flex items-center gap-1.5">
                        <Terminal className="w-3 h-3" />
                        <span>Audit Metadata Payload ({log.actorRole})</span>
                      </div>
                      <pre>{JSON.stringify(log.details, null, 2)}</pre>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. CIRCUIT BREAKER VIEW (RESILIENCE4J STYLE)
 * ========================================================================== */
interface CircuitBreakerViewProps {
  circuitBreakers: CircuitBreakerItem[];
  onTransitionBreaker: (id: string, nextState: BreakerState, reason: string) => void;
  onSimulateSpike: (id: string) => void;
}

export const CircuitBreakerView: React.FC<CircuitBreakerViewProps> = ({
  circuitBreakers,
  onTransitionBreaker,
  onSimulateSpike,
}) => {
  const [tickNow, setTickNow] = useState(0);

  // Subtle 1s countdown visual for OPEN breakers
  useEffect(() => {
    const hasOpen = circuitBreakers.some((c) => c.state === 'OPEN' && c.cooldownRemainingSec > 0);
    if (!hasOpen) return;
    const timer = setInterval(() => setTickNow((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, [circuitBreakers]);

  const counts = useMemo(() => {
    return {
      closed: circuitBreakers.filter((c) => c.state === 'CLOSED').length,
      halfOpen: circuitBreakers.filter((c) => c.state === 'HALF_OPEN').length,
      open: circuitBreakers.filter((c) => c.state === 'OPEN').length,
    };
  }, [circuitBreakers]);

  return (
    <div className="space-y-4">
      {/* Resilience Summary */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Resilience4j Circuit Breaker &amp; Auto-Failover Guard
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Giám sát tỷ lệ lỗi theo sliding window, tự động cô lập provider sự cố (OPEN) và thăm dò phục hồi (HALF_OPEN).
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs font-mono tabular-nums">
          <span className="text-emerald-600 dark:text-emerald-400 font-bold">
            CLOSED: {counts.closed}
          </span>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <span className="text-amber-600 dark:text-amber-400 font-bold">
            HALF_OPEN: {counts.halfOpen}
          </span>
          <span className="text-slate-300 dark:text-slate-700">|</span>
          <span className="text-rose-600 dark:text-rose-400 font-bold">
            OPEN: {counts.open}
          </span>
        </div>
      </div>

      {/* Breaker Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {circuitBreakers.map((cb) => {
          const remaining =
            cb.state === 'OPEN' ? Math.max(0, cb.cooldownRemainingSec - (tickNow % 30)) : 0;
          const failureOverThreshold = cb.failureRate >= cb.failureThresholdPercent;

          return (
            <div
              key={cb.id}
              className={`bg-white dark:bg-slate-900 border rounded-xl p-5 space-y-4 ${
                cb.state === 'OPEN'
                  ? 'border-rose-300 dark:border-rose-800/80'
                  : cb.state === 'HALF_OPEN'
                  ? 'border-amber-300 dark:border-amber-800/80'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {/* Top Row */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                    <span>{cb.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{cb.providerCode}</span>
                  </div>
                  <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {cb.providerName}
                  </h5>
                </div>

                <span
                  className={`px-2.5 py-1 rounded-md text-[11px] font-mono font-bold inline-flex items-center gap-1.5 ${
                    cb.state === 'CLOSED'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : cb.state === 'HALF_OPEN'
                      ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                  }`}
                >
                  {cb.state === 'CLOSED' ? (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  ) : cb.state === 'HALF_OPEN' ? (
                    <Activity className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldAlert className="w-3.5 h-3.5" />
                  )}
                  <span>{cb.state}</span>
                </span>
              </div>

              {/* Rate Gauges */}
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Failure Rate (Ngưỡng {cb.failureThresholdPercent}%)</span>
                    <span
                      className={`font-mono tabular-nums font-bold ${
                        failureOverThreshold ? 'text-rose-600' : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {cb.failureRate.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        cb.failureRate >= cb.failureThresholdPercent
                          ? 'bg-rose-500'
                          : cb.failureRate >= cb.failureThresholdPercent * 0.6
                          ? 'bg-amber-500'
                          : 'bg-emerald-600'
                      }`}
                      style={{ width: `${Math.min(100, cb.failureRate)}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Slow Call (&gt;{cb.slowCallThresholdMs}ms)</span>
                    <span className="font-mono tabular-nums font-bold text-slate-800 dark:text-slate-200">
                      {cb.slowCallRate.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        cb.slowCallRate > 40 ? 'bg-amber-500' : 'bg-teal-500'
                      }`}
                      style={{ width: `${Math.min(100, cb.slowCallRate)}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Telemetry Numbers */}
              <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-100 dark:border-slate-800 text-[11px]">
                <div>
                  <span className="text-slate-400 block">Sliding Window</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                    {cb.bufferedCalls} / {cb.slidingWindowSize} calls
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Failed Calls</span>
                  <span className="font-mono tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                    {cb.failedCalls} lỗi
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">
                    {cb.state === 'OPEN' ? 'Cooldown Còn Lại' : 'Failover Target'}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200 truncate block">
                    {cb.state === 'OPEN'
                      ? `${remaining}s / ${cb.waitDurationInOpenSec}s`
                      : cb.fallbackProviderName || 'Không có'}
                  </span>
                </div>
              </div>

              {/* Recent State Transitions */}
              {cb.recentTransitions.length > 0 && (
                <div className="space-y-1 text-[11px]">
                  <span className="text-slate-400 font-semibold block">Lịch sử chuyển mạch gần nhất:</span>
                  {cb.recentTransitions.slice(0, 2).map((tr, idx) => (
                    <div key={idx} className="flex items-start justify-between gap-2 text-slate-600 dark:text-slate-400">
                      <span>
                        <strong className="font-mono">{tr.from} → {tr.to}</strong>: {tr.reason}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400 shrink-0">{tr.at}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Interactive Controls */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {cb.state !== 'CLOSED' && (
                  <button
                    type="button"
                    onClick={() =>
                      onTransitionBreaker(
                        cb.id,
                        'CLOSED',
                        'Admin thao tác Reset -> CLOSED thủ công sau khi xác nhận provider phục hồi'
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset CLOSED</span>
                  </button>
                )}

                {cb.state !== 'HALF_OPEN' && (
                  <button
                    type="button"
                    onClick={() =>
                      onTransitionBreaker(
                        cb.id,
                        'HALF_OPEN',
                        'Admin kích hoạt chế độ HALF_OPEN để thăm dò lưu lượng kiểm tra'
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Clock className="w-3 h-3" />
                    <span>Trigger HALF_OPEN</span>
                  </button>
                )}

                {cb.state !== 'OPEN' && (
                  <button
                    type="button"
                    onClick={() =>
                      onTransitionBreaker(
                        cb.id,
                        'OPEN',
                        'Admin thực hiện Force OPEN để bảo trì hoặc cô lập kênh gửi'
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                  >
                    <Zap className="w-3 h-3" />
                    <span>Force OPEN</span>
                  </button>
                )}

                {cb.state === 'CLOSED' && (
                  <button
                    type="button"
                    onClick={() => onSimulateSpike(cb.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 ml-auto"
                    title="Giả lập sự cố vượt ngưỡng lỗi để kiểm tra cơ chế tự ngắt mạch"
                  >
                    <Flame className="w-3 h-3 text-rose-500" />
                    <span>Giả Lập Lỗi Tăng Đột Biến</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
