import React, { useState } from 'react';
import {
  CircuitBreakerItem,
  NotificationApplication,
  NotificationChannel,
  ServiceProvider,
} from '../../types/notification';
import {
  AppWindow,
  CheckCircle2,
  Copy,
  Edit3,
  Globe,
  KeyRound,
  Mail,
  MessageSquare,
  Bell,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  Wifi,
  X,
  Check,
  Zap,
} from 'lucide-react';

interface ApplicationsViewProps {
  applications: NotificationApplication[];
  onAddApplication: (app: NotificationApplication) => void;
  onToggleStatus: (id: string) => void;
  onRotateApiKey: (id: string) => void;
  onNotify: (msg: string) => void;
}

const ALL_CHANNELS: NotificationChannel[] = ['EMAIL', 'PUSH', 'SMS', 'IN_APP', 'WEBHOOK'];

export const ApplicationsView: React.FC<ApplicationsViewProps> = ({
  applications,
  onAddApplication,
  onToggleStatus,
  onRotateApiKey,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'SUSPENDED'>('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Create form state
  const [appCode, setAppCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [ownerTeam, setOwnerTeam] = useState('');
  const [allowedChannels, setAllowedChannels] = useState<NotificationChannel[]>(['EMAIL', 'IN_APP']);
  const [rateLimitPerMin, setRateLimitPerMin] = useState(1000);
  const [dailyQuota, setDailyQuota] = useState(50000);
  const [webhookCallbackUrl, setWebhookCallbackUrl] = useState('https://api.internal.ecmbpm.vn/hooks/notify');
  const [defaultSenderEmail, setDefaultSenderEmail] = useState('noreply@ecmbpm.vn');

  const filtered = applications.filter((app) => {
    if (statusFilter !== 'ALL' && app.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        app.appCode.toLowerCase().includes(q) ||
        app.name.toLowerCase().includes(q) ||
        app.ownerTeam.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleCopyKey = (app: NotificationApplication) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(app.apiKeyMasked).catch(() => {});
    }
    setCopiedId(app.id);
    onNotify(`Đã sao chép API Key định danh của ứng dụng ${app.appCode}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleChannel = (ch: NotificationChannel) => {
    setAllowedChannels((prev) =>
      prev.includes(ch) ? (prev.length > 1 ? prev.filter((c) => c !== ch) : prev) : [...prev, ch]
    );
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode =
      appCode.trim().toLowerCase().replace(/[^a-z0-9-]/g, '-') || `app-${Date.now().toString().slice(-4)}`;
    const randomSuffix = Math.random().toString(16).slice(2, 6);
    const newApp: NotificationApplication = {
      id: `app_${Date.now()}`,
      appCode: cleanCode,
      name: name.trim() || cleanCode,
      description: description.trim() || 'Ứng dụng kết nối Notification Gateway qua REST API.',
      ownerTeam: ownerTeam.trim() || 'Platform Integration Team',
      apiKeyMasked: `ntf_live_${cleanCode.slice(0, 6)}_••••••••${randomSuffix}`,
      allowedChannels,
      rateLimitPerMin: Math.max(60, Number(rateLimitPerMin) || 1000),
      dailyQuota: Math.max(1000, Number(dailyQuota) || 50000),
      dailyUsed: 0,
      webhookCallbackUrl: webhookCallbackUrl.trim() || 'https://api.internal.ecmbpm.vn/hooks/notify',
      defaultSenderEmail: defaultSenderEmail.trim() || 'noreply@ecmbpm.vn',
      status: 'ACTIVE',
      createdAt: new Date().toLocaleDateString('vi-VN'),
      lastActiveAt: 'Mới khởi tạo',
    };
    onAddApplication(newApp);
    setShowCreateModal(false);
    setAppCode('');
    setName('');
    setDescription('');
    setOwnerTeam('');
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mã ứng dụng, tên hoặc team phụ trách..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]">
            {(['ALL', 'ACTIVE', 'SUSPENDED'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                  statusFilter === st
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xs'
                    : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {st === 'ALL' ? 'Tất cả' : st === 'ACTIVE' ? 'Đang hoạt động' : 'Tạm khóa'}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="btn-primary text-xs whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Đăng Ký Application</span>
        </button>
      </div>

      {/* Applications Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
          <AppWindow className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Không tìm thấy ứng dụng phù hợp
          </p>
          <p className="text-xs text-slate-500">
            Thử thay đổi bộ lọc tìm kiếm hoặc đăng ký một client application mới.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((app) => {
            const quotaPercent = Math.min(100, Math.round((app.dailyUsed / app.dailyQuota) * 100));
            return (
              <div
                key={app.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-1">
                        <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {app.appCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{app.ownerTeam}</span>
                        <span aria-hidden="true">·</span>
                        <span>Hoạt động: {app.lastActiveAt}</span>
                      </div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                        {app.name}
                      </h4>
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded text-[10.5px] font-bold font-mono shrink-0 ${
                        app.status === 'ACTIVE'
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                      }`}
                    >
                      {app.status}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {app.description}
                  </p>

                  {/* API Key Row */}
                  <div className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 rounded-lg text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <KeyRound className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate">
                        {app.apiKeyMasked}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopyKey(app)}
                        className="px-2 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded cursor-pointer flex items-center gap-1"
                        title="Sao chép API Key"
                      >
                        {copiedId === app.id ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>Copy</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRotateApiKey(app.id)}
                        className="px-2 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-400 hover:bg-white dark:hover:bg-slate-700 rounded cursor-pointer flex items-center gap-1"
                        title="Xoay vòng API Key mới"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Rotate</span>
                      </button>
                    </div>
                  </div>

                  {/* Quota Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500">Hạn mức gửi hôm nay (Daily Quota)</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                        {app.dailyUsed.toLocaleString()} / {app.dailyQuota.toLocaleString()} ({quotaPercent}%)
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          quotaPercent > 85
                            ? 'bg-rose-500'
                            : quotaPercent > 60
                            ? 'bg-amber-500'
                            : 'bg-emerald-600'
                        }`}
                        style={{ width: `${quotaPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Technical Specs */}
                  <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Rate Limit</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        {app.rateLimitPerMin.toLocaleString()} req/phút
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Sender Mặc Định</span>
                      <span className="font-mono text-slate-700 dark:text-slate-300 truncate block">
                        {app.defaultSenderEmail}
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block">Delivery Callback Webhook</span>
                      <span className="font-mono text-slate-600 dark:text-slate-400 truncate block">
                        {app.webhookCallbackUrl}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Footer Actions & Allowed Channels */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-[11px] text-slate-500 font-mono">
                    Kênh cấp phép: <span className="text-slate-800 dark:text-slate-200 font-semibold">{app.allowedChannels.join(' · ')}</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleStatus(app.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                      app.status === 'ACTIVE'
                        ? 'border border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                        : 'border border-emerald-200 dark:border-emerald-800/70 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                    }`}
                  >
                    {app.status === 'ACTIVE' ? (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Tạm Khóa App</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Kích Hoạt Lại</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Register New App Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateSubmit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                Đăng Ký Client Application Mới
              </h4>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Mã Ứng Dụng (App Code) *
                </label>
                <input
                  type="text"
                  required
                  value={appCode}
                  onChange={(e) => setAppCode(e.target.value)}
                  placeholder="vd: treasury-fx-service"
                  className="input-control w-full font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Đội Ngũ Phụ Trách *
                </label>
                <input
                  type="text"
                  required
                  value={ownerTeam}
                  onChange={(e) => setOwnerTeam(e.target.value)}
                  placeholder="vd: Core Treasury Tech"
                  className="input-control w-full"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Tên Hiển Thị Ứng Dụng *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="vd: Hệ thống Quản lý Ngoại hối & Thanh toán"
                  className="input-control w-full"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Mô Tả Phạm Vi Sử Dụng
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Gửi thông báo biến động tỷ giá, xác nhận lệnh chuyển tiền..."
                  className="input-control w-full"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Rate Limit (req/phút)
                </label>
                <input
                  type="number"
                  value={rateLimitPerMin}
                  onChange={(e) => setRateLimitPerMin(Number(e.target.value))}
                  className="input-control w-full font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Hạn Mức Ngày (Daily Quota)
                </label>
                <input
                  type="number"
                  value={dailyQuota}
                  onChange={(e) => setDailyQuota(Number(e.target.value))}
                  className="input-control w-full font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Email Sender Mặc Định
                </label>
                <input
                  type="email"
                  value={defaultSenderEmail}
                  onChange={(e) => setDefaultSenderEmail(e.target.value)}
                  className="input-control w-full font-mono"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Callback Webhook URL
                </label>
                <input
                  type="url"
                  value={webhookCallbackUrl}
                  onChange={(e) => setWebhookCallbackUrl(e.target.value)}
                  className="input-control w-full font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1.5">
                  Các Kênh Thông Báo Được Cấp Phép
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_CHANNELS.map((ch) => {
                    const active = allowedChannels.includes(ch);
                    return (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => toggleChannel(ch)}
                        className={`px-2.5 py-1 rounded-md font-mono font-semibold text-[11px] cursor-pointer border transition-colors ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {ch}
                      </button>
                    );
                  })}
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
              <button type="submit" className="btn-primary">
                <Check className="w-3.5 h-3.5" />
                <span>Cấp Phát API Key &amp; Lưu</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

interface ServiceProvidersViewProps {
  providers: ServiceProvider[];
  circuitBreakers: CircuitBreakerItem[];
  onToggleProvider: (id: string) => void;
  onUpdateProvider: (updated: ServiceProvider) => void;
  onPingProvider: (id: string) => void;
}

export const ServiceProvidersView: React.FC<ServiceProvidersViewProps> = ({
  providers,
  circuitBreakers,
  onToggleProvider,
  onUpdateProvider,
  onPingProvider,
}) => {
  const [channelFilter, setChannelFilter] = useState<'ALL' | NotificationChannel>('ALL');
  const [pingingId, setPingingId] = useState<string | null>(null);
  const [editingProvider, setEditingProvider] = useState<ServiceProvider | null>(null);

  const filteredProviders = providers
    .filter((p) => (channelFilter === 'ALL' ? true : p.channel === channelFilter))
    .sort((a, b) => a.channel.localeCompare(b.channel) || a.priority - b.priority);

  const getChannelIcon = (ch: NotificationChannel) => {
    switch (ch) {
      case 'EMAIL':
        return <Mail className="w-4 h-4 text-emerald-600" />;
      case 'PUSH':
        return <Bell className="w-4 h-4 text-blue-600" />;
      case 'SMS':
        return <MessageSquare className="w-4 h-4 text-amber-600" />;
      case 'WEBHOOK':
        return <Globe className="w-4 h-4 text-purple-600" />;
      default:
        return <Server className="w-4 h-4 text-slate-600" />;
    }
  };

  const handlePing = (id: string) => {
    setPingingId(id);
    setTimeout(() => {
      onPingProvider(id);
      setPingingId(null);
    }, 450);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProvider) return;
    onUpdateProvider(editingProvider);
    setEditingProvider(null);
  };

  return (
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Cổng Kết Nối Service Providers &amp; Định Tuyến Failover
          </h4>
          <p className="text-xs text-slate-500 mt-0.5">
            Hệ thống tự động chọn Priority 1 nếu Circuit Breaker ở trạng thái CLOSED; tự động chuyển hướng sang Priority 2 khi gặp sự cố.
          </p>
        </div>

        <div className="flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px]">
          {(['ALL', 'EMAIL', 'PUSH', 'SMS'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setChannelFilter(ch)}
              className={`px-3 py-1 rounded-md font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                channelFilter === ch
                  ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {ch === 'ALL' ? 'Tất cả kênh' : ch}
            </button>
          ))}
        </div>
      </div>

      {/* Providers List */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {filteredProviders.map((prv) => {
          const cb = circuitBreakers.find((c) => c.providerId === prv.id);
          const isTesting = pingingId === prv.id;

          return (
            <div
              key={prv.id}
              className={`bg-white dark:bg-slate-900 border rounded-xl p-5 space-y-4 transition-colors ${
                !prv.enabled
                  ? 'border-slate-200 dark:border-slate-800 opacity-75'
                  : prv.healthStatus === 'DOWN' || cb?.state === 'OPEN'
                  ? 'border-rose-300 dark:border-rose-800/80'
                  : prv.healthStatus === 'DEGRADED' || cb?.state === 'HALF_OPEN'
                  ? 'border-amber-300 dark:border-amber-800/80'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                    {getChannelIcon(prv.channel)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                        Priority {prv.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{prv.channel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{prv.code}</span>
                    </div>
                    <h5 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {prv.name}
                    </h5>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded text-[10.5px] font-bold font-mono ${
                      prv.healthStatus === 'HEALTHY'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : prv.healthStatus === 'DEGRADED'
                        ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    }`}
                  >
                    {prv.healthStatus}
                  </span>
                </div>
              </div>

              {/* Metrics Strip */}
              <div className="grid grid-cols-4 gap-3 py-2.5 border-y border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="text-[11px] text-slate-400 block">Độ trễ TB</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                    {prv.avgLatencyMs} ms
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Tỷ lệ thành công</span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      prv.successRate >= 98
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : prv.successRate >= 90
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {prv.successRate.toFixed(1)}%
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Lưu lượng 24h</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                    {prv.sent24h.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Circuit Breaker</span>
                  <span
                    className={`font-mono font-bold ${
                      cb?.state === 'OPEN'
                        ? 'text-rose-600 dark:text-rose-400'
                        : cb?.state === 'HALF_OPEN'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {cb?.state || 'CLOSED'}
                  </span>
                </div>
              </div>

              {/* Endpoint & Config */}
              <div className="space-y-1.5 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Gateway Endpoint:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 truncate">
                    {prv.endpoint}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Sender / Brandname:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {prv.senderIdentity}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400 shrink-0">Chính sách Retry &amp; Timeout:</span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    Timeout {prv.timeoutMs}ms · Max {prv.maxRetries} retries
                  </span>
                </div>
              </div>

              {/* Warning note if OPEN */}
              {cb?.state === 'OPEN' && (
                <div className="px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-[11px] text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    Circuit Breaker đang OPEN ({cb.failureRate}% lỗi). Lưu lượng tự động chuyển sang{' '}
                    <strong>{cb.fallbackProviderName || 'Provider dự phòng'}</strong>.
                  </span>
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePing(prv.id)}
                    disabled={isTesting}
                    className="btn-secondary text-xs py-1.5 px-3 cursor-pointer"
                  >
                    <Wifi className={`w-3.5 h-3.5 ${isTesting ? 'animate-pulse text-emerald-600' : ''}`} />
                    <span>{isTesting ? 'Đang Ping...' : 'Kiểm Tra Kết Nối'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingProvider({ ...prv })}
                    className="btn-secondary text-xs py-1.5 px-3 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Cấu Hình</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onToggleProvider(prv.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors flex items-center gap-1.5 ${
                    prv.enabled
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{prv.enabled ? 'Đang Bật' : 'Đang Tắt'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Edit Provider Modal */}
      {editingProvider && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-slate-100">
                  Cấu Hình Provider {editingProvider.code}
                </h4>
                <p className="text-[11px] text-slate-500">{editingProvider.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingProvider(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Gateway Endpoint
                </label>
                <input
                  type="text"
                  required
                  value={editingProvider.endpoint}
                  onChange={(e) =>
                    setEditingProvider({ ...editingProvider, endpoint: e.target.value })
                  }
                  className="input-control w-full font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                  Sender Identity / Brandname
                </label>
                <input
                  type="text"
                  required
                  value={editingProvider.senderIdentity}
                  onChange={(e) =>
                    setEditingProvider({ ...editingProvider, senderIdentity: e.target.value })
                  }
                  className="input-control w-full font-mono"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Priority
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={editingProvider.priority}
                    onChange={(e) =>
                      setEditingProvider({
                        ...editingProvider,
                        priority: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="input-control w-full font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Timeout (ms)
                  </label>
                  <input
                    type="number"
                    min={500}
                    step={500}
                    value={editingProvider.timeoutMs}
                    onChange={(e) =>
                      setEditingProvider({
                        ...editingProvider,
                        timeoutMs: Math.max(500, Number(e.target.value) || 2000),
                      })
                    }
                    className="input-control w-full font-mono"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 dark:text-slate-300 block mb-1">
                    Max Retries
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={editingProvider.maxRetries}
                    onChange={(e) =>
                      setEditingProvider({
                        ...editingProvider,
                        maxRetries: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="input-control w-full font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProvider(null)}
                className="btn-secondary"
              >
                Hủy
              </button>
              <button type="submit" className="btn-primary">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Lưu Cấu Hình</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
