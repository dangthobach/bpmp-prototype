export type NotificationChannel = 'EMAIL' | 'PUSH' | 'SMS' | 'IN_APP' | 'WEBHOOK';

export type TemplateStatus = 'ACTIVE' | 'DRAFT' | 'ARCHIVED';

export interface TemplateVariableField {
  key: string;
  label: string;
  sampleValue: string;
  required: boolean;
  type: 'string' | 'number' | 'currency' | 'date';
}

export interface TemplateVersionSnapshot {
  version: number;
  name: string;
  subject?: string;
  title?: string;
  htmlBody: string;
  textBody: string;
  variables: TemplateVariableField[];
  status: TemplateStatus;
  savedAt: string;
  savedBy: string;
  changeNote: string;
  isRollback?: boolean;
  rolledBackFromVersion?: number;
}

export interface NotificationTemplate {
  id: string;
  code: string;
  name: string;
  description: string;
  channel: NotificationChannel;
  category: 'WORKFLOW' | 'SECURITY' | 'SLA_ALERT' | 'CUSTOMER_CARE' | 'SYSTEM';
  subject?: string;
  title?: string;
  htmlBody: string;
  textBody: string;
  variables: TemplateVariableField[];
  version: number;
  status: TemplateStatus;
  tags?: string[];
  updatedAt: string;
  updatedBy: string;
  usageCount24h: number;
  versionHistory?: TemplateVersionSnapshot[];
}

export interface NotificationApplication {
  id: string;
  appCode: string;
  name: string;
  description: string;
  ownerTeam: string;
  apiKeyMasked: string;
  allowedChannels: NotificationChannel[];
  rateLimitPerMin: number;
  dailyQuota: number;
  dailyUsed: number;
  webhookCallbackUrl: string;
  defaultSenderEmail: string;
  status: 'ACTIVE' | 'SUSPENDED';
  createdAt: string;
  lastActiveAt: string;
}

export type ProviderVendor =
  | 'AWS_SES'
  | 'SENDGRID'
  | 'SMTP_INTERNAL'
  | 'FIREBASE_FCM'
  | 'APPLE_APNS'
  | 'VNPT_SMS'
  | 'VIETTEL_BRANDNAME'
  | 'SLACK_WEBHOOK';

export interface ServiceProvider {
  id: string;
  code: string;
  name: string;
  vendor: ProviderVendor;
  channel: NotificationChannel;
  priority: number; // 1 = Primary, 2 = Fallback
  endpoint: string;
  senderIdentity: string;
  enabled: boolean;
  healthStatus: 'HEALTHY' | 'DEGRADED' | 'DOWN';
  avgLatencyMs: number;
  successRate: number;
  sent24h: number;
  timeoutMs: number;
  maxRetries: number;
}

export type DeliveryStatus = 'DELIVERED' | 'FAILED' | 'RETRYING' | 'QUEUED' | 'BOUNCED';

export interface DeliveryRecord {
  id: string;
  messageId: string;
  correlationId: string;
  applicationCode: string;
  templateCode: string;
  channel: NotificationChannel;
  providerId: string;
  providerName: string;
  recipient: string;
  subjectOrTitle: string;
  renderedText: string;
  renderedHtml?: string;
  variablesUsed: Record<string, string>;
  status: DeliveryStatus;
  attemptCount: number;
  maxAttempts: number;
  latencyMs: number;
  timestamp: string;
  errorMessage?: string;
  traceSteps: Array<{
    step: string;
    status: 'OK' | 'WARN' | 'ERROR';
    timeMs: number;
    detail: string;
  }>;
}

export type BreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerItem {
  id: string;
  providerId: string;
  providerCode: string;
  providerName: string;
  channel: NotificationChannel;
  state: BreakerState;
  failureRate: number;
  slowCallRate: number;
  failureThresholdPercent: number;
  slowCallThresholdMs: number;
  slidingWindowSize: number;
  bufferedCalls: number;
  failedCalls: number;
  waitDurationInOpenSec: number;
  cooldownRemainingSec: number;
  fallbackProviderName?: string;
  lastTransitionAt: string;
  recentTransitions: Array<{
    from: BreakerState;
    to: BreakerState;
    reason: string;
    at: string;
  }>;
}

export interface NotificationAuditLog {
  id: string;
  timestamp: string;
  actor: string;
  actorRole: string;
  action: string;
  resourceType: 'TEMPLATE' | 'PROVIDER' | 'APPLICATION' | 'CIRCUIT_BREAKER' | 'DISPATCH';
  resourceId: string;
  summary: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  ipAddress: string;
  details: Record<string, unknown>;
}

export interface ProcessContextExportField {
  key: string;
  label: string;
  sourcePath: string;
  type: 'string' | 'number' | 'currency' | 'date';
  guaranteed: boolean;
}

export interface ProcessTriggerMapping {
  id: string;
  processKey: string;
  processName: string;
  triggerEvent: string;
  linkedTemplateCodes: string[];
  exportedVariables: ProcessContextExportField[];
}

export type NotificationSection =
  | 'templates'
  | 'variable-mapping'
  | 'applications'
  | 'providers'
  | 'delivery-monitoring'
  | 'metrics'
  | 'audit-logs'
  | 'circuit-breaker'
  | 'send-notification';

