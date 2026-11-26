import {
  NotificationTemplate,
  NotificationApplication,
  ServiceProvider,
  DeliveryRecord,
  CircuitBreakerItem,
  NotificationAuditLog,
  ProcessTriggerMapping,
  ProcessContextExportField,
} from '../types/notification';

export function escapeHtmlValue(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isTruthyVar(val: string | undefined): boolean {
  if (val === undefined || val === null) return false;
  const trimmed = String(val).trim().toLowerCase();
  return trimmed !== '' && trimmed !== 'false' && trimmed !== '0' && trimmed !== 'null' && trimmed !== 'undefined';
}

export interface RenderTemplateOptions {
  escapeValues?: boolean;
  highlightInjected?: boolean;
}

export interface AnalyzedTokenInfo {
  key: string;
  kind: 'variable' | 'conditional';
  occurrences: number;
  hasValue: boolean;
  value: string;
}

export function analyzeTemplateTokens(
  sources: string[],
  variables: Record<string, string>
): AnalyzedTokenInfo[] {
  const map = new Map<string, AnalyzedTokenInfo>();
  const combined = sources.filter(Boolean).join('\n');

  // Detect conditionals {{#if key}} / {{#unless key}}
  const blockRegex = /\{\{\s*#(?:if|unless)\s+([a-zA-Z0-9_.-]+)\s*\}\}/g;
  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(combined)) !== null) {
    const key = match[1];
    const existing = map.get(key);
    const val = variables[key] ?? '';
    if (existing) {
      existing.occurrences += 1;
    } else {
      map.set(key, {
        key,
        kind: 'conditional',
        occurrences: 1,
        hasValue: variables[key] !== undefined && String(val).trim() !== '',
        value: String(val),
      });
    }
  }

  // Detect scalar variables {{key}} and {{{key}}}
  const varRegex = /\{\{\{?\s*([a-zA-Z0-9_.-]+)\s*\}\}\}?/g;
  while ((match = varRegex.exec(combined)) !== null) {
    const key = match[1];
    if (key === 'else') continue;
    const existing = map.get(key);
    const val = variables[key];
    if (existing) {
      existing.occurrences += 1;
      existing.kind = 'variable';
    } else {
      map.set(key, {
        key,
        kind: 'variable',
        occurrences: 1,
        hasValue: val !== undefined && String(val).trim() !== '',
        value: val !== undefined ? String(val) : '',
      });
    }
  }

  return Array.from(map.values());
}

export function renderTemplateString(
  template: string,
  variables: Record<string, string>,
  escapeOrOptions: boolean | RenderTemplateOptions = false
): string {
  if (!template) return '';

  const opts: RenderTemplateOptions =
    typeof escapeOrOptions === 'boolean'
      ? { escapeValues: escapeOrOptions, highlightInjected: false }
      : escapeOrOptions;

  const { escapeValues = false, highlightInjected = false } = opts;

  // 1. Evaluate Handlebars {{#if key}}...{{else}}...{{/if}} (up to 3 nested passes)
  let output = template;
  for (let pass = 0; pass < 3; pass++) {
    const prev = output;
    output = output.replace(
      /\{\{\s*#if\s+([a-zA-Z0-9_.-]+)\s*\}\}([\s\S]*?)(?:\{\{\s*else\s*\}\}([\s\S]*?))?\{\{\s*\/if\s*\}\}/g,
      (_, key, truthyBranch, falsyBranch = '') => {
        return isTruthyVar(variables[key]) ? truthyBranch : falsyBranch;
      }
    );
    output = output.replace(
      /\{\{\s*#unless\s+([a-zA-Z0-9_.-]+)\s*\}\}([\s\S]*?)(?:\{\{\s*else\s*\}\}([\s\S]*?))?\{\{\s*\/unless\s*\}\}/g,
      (_, key, unlessBranch, elseBranch = '') => {
        return !isTruthyVar(variables[key]) ? unlessBranch : elseBranch;
      }
    );
    if (output === prev) break;
  }

  // 2. Replace {{{rawVar}}} and {{var}}
  output = output.replace(
    /(\{\{\{?\s*([a-zA-Z0-9_.-]+)\s*\}\}\}?)/g,
    (fullMatch, _raw, key) => {
      if (key === 'else') return '';
      const isTriple = fullMatch.startsWith('{{{');
      const hasDefined = variables[key] !== undefined && String(variables[key]) !== '';
      const rawVal = hasDefined ? String(variables[key]) : `{{${key}}}`;
      const safeVal = escapeValues && !isTriple ? escapeHtmlValue(rawVal) : rawVal;

      if (highlightInjected && escapeValues) {
        const safeKey = escapeHtmlValue(key);
        if (hasDefined) {
          return `<mark data-hbs-var="${safeKey}" title="Injected {{${safeKey}}}" style="background:rgba(16,185,129,0.16);color:#065f46;border-bottom:1.5px dashed #10b981;padding:0 3px;border-radius:4px;font-weight:600;">${safeVal}</mark>`;
        }
        return `<mark data-hbs-missing="${safeKey}" title="Unbound variable {{${safeKey}}}" style="background:rgba(244,63,94,0.14);color:#be123c;border:1px dashed #f43f5e;padding:0 4px;border-radius:4px;font-family:monospace;font-size:0.9em;">{{${safeKey}}}</mark>`;
      }

      return safeVal;
    }
  );

  return output;
}

export interface TextPreviewSegment {
  type: 'text' | 'injected' | 'missing';
  content: string;
  varKey?: string;
}

export function tokenizeTextForPreview(
  template: string,
  variables: Record<string, string>
): TextPreviewSegment[] {
  if (!template) return [];

  // First resolve conditionals without replacing scalar variables yet
  let processed = template;
  for (let pass = 0; pass < 3; pass++) {
    const prev = processed;
    processed = processed.replace(
      /\{\{\s*#if\s+([a-zA-Z0-9_.-]+)\s*\}\}([\s\S]*?)(?:\{\{\s*else\s*\}\}([\s\S]*?))?\{\{\s*\/if\s*\}\}/g,
      (_, key, truthyBranch, falsyBranch = '') => (isTruthyVar(variables[key]) ? truthyBranch : falsyBranch)
    );
    processed = processed.replace(
      /\{\{\s*#unless\s+([a-zA-Z0-9_.-]+)\s*\}\}([\s\S]*?)(?:\{\{\s*else\s*\}\}([\s\S]*?))?\{\{\s*\/unless\s*\}\}/g,
      (_, key, unlessBranch, elseBranch = '') => (!isTruthyVar(variables[key]) ? unlessBranch : elseBranch)
    );
    if (processed === prev) break;
  }

  const segments: TextPreviewSegment[] = [];
  const regex = /\{\{\{?\s*([a-zA-Z0-9_.-]+)\s*\}\}\}?\s*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  // Use exact match without trailing space swallow so spacing is preserved
  const exactRegex = /\{\{\{?\s*([a-zA-Z0-9_.-]+)\s*\}\}\}?/g;
  void regex;

  while ((match = exactRegex.exec(processed)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: 'text', content: processed.slice(lastIndex, match.index) });
    }
    const key = match[1];
    const hasDefined = variables[key] !== undefined && String(variables[key]) !== '';
    segments.push({
      type: hasDefined ? 'injected' : 'missing',
      content: hasDefined ? String(variables[key]) : `{{${key}}}`,
      varKey: key,
    });
    lastIndex = exactRegex.lastIndex;
  }

  if (lastIndex < processed.length) {
    segments.push({ type: 'text', content: processed.slice(lastIndex) });
  }

  return segments;
}

export function buildVariablesMapFromTemplate(tpl: NotificationTemplate): Record<string, string> {
  const map: Record<string, string> = {};
  tpl.variables.forEach((v) => {
    map[v.key] = v.sampleValue;
  });
  return map;
}

export interface ProcessContextField {
  key: string;
  label: string;
  group: 'PROCESS' | 'CUSTOMER' | 'TASK' | 'HELPER';
  type: 'string' | 'number' | 'currency' | 'date';
  sampleValue: string;
  description: string;
  insertOverride?: string;
}

export const PROCESS_CONTEXT_FIELDS: ProcessContextField[] = [
  // Process Instance Runtime Context
  {
    key: 'processInstanceKey',
    label: 'Process Instance Key',
    group: 'PROCESS',
    type: 'string',
    sampleValue: '6755399',
    description: 'Khóa phiên bản tiến trình thực thi trên Camunda / Flowable Engine',
  },
  {
    key: 'processDefinitionKey',
    label: 'Process Definition Key',
    group: 'PROCESS',
    type: 'string',
    sampleValue: 'SDD',
    description: 'Mã định nghĩa quy trình nghiệp vụ (SDD, NCLOS, PSCF, ELOS)',
  },
  {
    key: 'processName',
    label: 'Tên Quy Trình Nghiệp Vụ',
    group: 'PROCESS',
    type: 'string',
    sampleValue: 'GIẢI NGÂN (SDD)',
    description: 'Tên đầy đủ của luồng quy trình đang chạy',
  },
  {
    key: 'trackingCode',
    label: 'Mã Hồ Sơ (Record Code)',
    group: 'PROCESS',
    type: 'string',
    sampleValue: 'HS-2026-0891',
    description: 'Mã tra cứu hồ sơ hiển thị trên Client Portal & Core Banking',
  },
  {
    key: 'currentStep',
    label: 'Bước Hiện Tại',
    group: 'PROCESS',
    type: 'string',
    sampleValue: 'CHO GIAI NGAN',
    description: 'Tên node / UserTask hiện hành của tiến trình',
  },
  {
    key: 'slaDeadline',
    label: 'Hạn Cam Kết SLA',
    group: 'PROCESS',
    type: 'date',
    sampleValue: '26/11/2026 17:00',
    description: 'Mốc thời gian hết hạn xử lý theo cam kết SLA',
  },
  {
    key: 'remainingMinutes',
    label: 'Số Phút Còn Lại (SLA)',
    group: 'PROCESS',
    type: 'number',
    sampleValue: '42',
    description: 'Thời gian SLA còn lại tính bằng phút',
  },
  {
    key: 'branchName',
    label: 'Chi Nhánh / ĐVKD',
    group: 'PROCESS',
    type: 'string',
    sampleValue: 'Chi nhánh Hoàn Kiếm',
    description: 'Đơn vị kinh doanh khởi tạo và xử lý hồ sơ',
  },
  {
    key: 'tenantName',
    label: 'Tenant Scope',
    group: 'PROCESS',
    type: 'string',
    sampleValue: 'ecmbpm',
    description: 'Mã tổ chức (multi-tenant namespace)',
  },
  {
    key: 'portalUrl',
    label: 'Client Portal URL',
    group: 'PROCESS',
    type: 'string',
    sampleValue: 'https://portal.ecmbpm.vn/requests/HS-2026-0891',
    description: 'Đường dẫn trực tiếp vào chi tiết tiến trình trên Client Portal',
  },

  // Customer & Financial Context
  {
    key: 'customerOrg',
    label: 'Tên Doanh Nghiệp / Tổ Chức',
    group: 'CUSTOMER',
    type: 'string',
    sampleValue: 'Công ty CP Công Nghệ Xanh VN',
    description: 'Tên pháp nhân khách hàng đứng tên hồ sơ',
  },
  {
    key: 'customerName',
    label: 'Người Đại Diện / Khách Hàng',
    group: 'CUSTOMER',
    type: 'string',
    sampleValue: 'Nguyễn Minh Tuấn',
    description: 'Họ tên người nhận thông báo hoặc đại diện hợp pháp',
  },
  {
    key: 'customerEmail',
    label: 'Email Khách Hàng',
    group: 'CUSTOMER',
    type: 'string',
    sampleValue: 'tuannm@congnghexanh.vn',
    description: 'Địa chỉ email đã xác thực của khách hàng',
  },
  {
    key: 'customerPhone',
    label: 'Số Điện Thoại OTP',
    group: 'CUSTOMER',
    type: 'string',
    sampleValue: '+84 912 348 775',
    description: 'Số thuê bao nhận SMS Brandname / OTP ký số',
  },
  {
    key: 'amount',
    label: 'Số Tiền Giao Dịch / Khoản Vay',
    group: 'CUSTOMER',
    type: 'currency',
    sampleValue: '2.500.000.000 VNĐ',
    description: 'Giá trị khoản vay hoặc số tiền đề nghị giải ngân',
  },
  {
    key: 'beneficiaryAccount',
    label: 'Tài Khoản Thụ Hưởng',
    group: 'CUSTOMER',
    type: 'string',
    sampleValue: '0451000389882 · Vietcombank',
    description: 'Số tài khoản và ngân hàng nhận giải ngân',
  },
  {
    key: 'missingDocsNote',
    label: 'Chi Tiết Chứng Từ Cần Bổ Sung',
    group: 'CUSTOMER',
    type: 'string',
    sampleValue: 'Bản scan Hóa đơn GTGT số 77189 có mã xác thực cơ quan thuế.',
    description: 'Nội dung lý do trả hồ sơ hoặc chứng từ yêu cầu bổ sung',
  },

  // Task & Security Context
  {
    key: 'taskName',
    label: 'Tên Tác Vụ (User Task)',
    group: 'TASK',
    type: 'string',
    sampleValue: 'THAM DINH RUI RO CAP 2',
    description: 'Tên tác vụ người dùng đang chờ xử lý trong Tasklist',
  },
  {
    key: 'queueRole',
    label: 'Hàng Đợi / Vai Trò Xử Lý',
    group: 'TASK',
    type: 'string',
    sampleValue: 'NCLOS B KS2',
    description: 'Candidate Group hoặc Queue được phân bổ task',
  },
  {
    key: 'officerName',
    label: 'Cán Bộ RM / Phụ Trách',
    group: 'TASK',
    type: 'string',
    sampleValue: 'Bùi Văn Tâm (tambv)',
    description: 'Cán bộ đang thụ lý hoặc được gán trách nhiệm chính',
  },
  {
    key: 'otpCode',
    label: 'Mã Xác Thực OTP',
    group: 'TASK',
    type: 'string',
    sampleValue: '849201',
    description: 'Mã OTP dùng 1 lần cho e-Sign / xác nhận giao dịch',
  },
  {
    key: 'ttlSeconds',
    label: 'Thời Gian Hiệu Lực (Giây)',
    group: 'TASK',
    type: 'number',
    sampleValue: '120',
    description: 'Thời gian sống của mã OTP tính bằng giây',
  },

  // Handlebars Helpers
  {
    key: '#if branchName',
    label: 'Điều kiện {{#if ...}} ... {{else}}',
    group: 'HELPER',
    type: 'string',
    sampleValue: 'Chi nhánh Hoàn Kiếm',
    description: 'Chèn khối điều kiện Handlebars kiểm tra biến có giá trị',
    insertOverride: '{{#if branchName}} tại <strong>{{branchName}}</strong>{{else}} tại Hội sở{{/if}}',
  },
  {
    key: '#unless skipNote',
    label: 'Điều kiện phủ định {{#unless ...}}',
    group: 'HELPER',
    type: 'string',
    sampleValue: '',
    description: 'Hiển thị nội dung khi biến rỗng hoặc bằng false',
    insertOverride: '{{#unless skipNote}}<p>Không có ghi chú bổ sung.</p>{{/unless}}',
  },
];

export const AVAILABLE_NOTIFICATION_TAGS: string[] = [
  'customer-facing',
  'internal-ops',
  'sdd-disbursement',
  'nclos-credit',
  'sla-alert',
  'otp-security',
  'core-banking',
  'portal-sync',
];

export const INITIAL_NOTIFICATION_TEMPLATES: NotificationTemplate[] = [
  {
    id: 'tpl_loan_approved_email',
    code: 'LOAN_APPROVED_EMAIL',
    name: 'Email Thông Báo Phê Duyệt Giải Ngân (SDD)',
    description: 'Gửi khách hàng doanh nghiệp ngay khi hồ sơ vay được cấp lãnh đạo phê duyệt và chuyển hạch toán giải ngân.',
    channel: 'EMAIL',
    category: 'WORKFLOW',
    subject: '[ECMBPM] Hồ sơ {{trackingCode}} đã được phê duyệt giải ngân {{amount}}',
    title: 'Thông báo phê duyệt giải ngân',
    htmlBody: `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f1f5f9; color: #0f172a; }
    .wrapper { max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(15,23,42,0.06); }
    .header { background: linear-gradient(135deg, #059669 0%, #0f766e 100%); padding: 24px 28px; color: #ffffff; }
    .badge { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; background: rgba(255,255,255,0.18); padding: 4px 10px; border-radius: 999px; margin-bottom: 10px; }
    .header h1 { margin: 0; font-size: 19px; font-weight: 700; }
    .content { padding: 26px 28px; font-size: 14px; line-height: 1.65; color: #334155; }
    .summary-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 18px 0; }
    .summary-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; font-size: 13px; }
    .summary-row:last-child { border-bottom: none; }
    .label { color: #64748b; }
    .value { font-weight: 700; color: #0f172a; font-family: monospace; }
    .cta-wrap { text-align: center; margin: 24px 0 8px; }
    .cta { display: inline-block; background: #059669; color: #ffffff !important; text-decoration: none; padding: 11px 22px; border-radius: 8px; font-weight: 600; font-size: 13px; }
    .footer { background: #f8fafc; padding: 16px 28px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <div class="badge">ECMBPM · Thông Báo Tự Động</div>
      <h1>Hồ Sơ Giải Ngân Đã Được Phê Duyệt</h1>
    </div>
    <div class="content">
      <p>Kính gửi Quý doanh nghiệp <strong>{{customerOrg}}</strong> (Đại diện: {{customerName}}),</p>
      <p>Hệ thống xử lý quy trình tín dụng doanh nghiệp trân trọng thông báo đề nghị giải ngân của Quý khách đã hoàn tất bước phê duyệt{{#if branchName}} tại <strong>{{branchName}}</strong>{{else}} tại Hội sở chính{{/if}}.</p>
      <div class="summary-box">
        <div class="summary-row"><span class="label">Mã hồ sơ (Tracking Key)</span><span class="value">{{trackingCode}}</span></div>
        <div class="summary-row"><span class="label">Số tiền giải ngân</span><span class="value" style="color:#059669;">{{amount}}</span></div>
        <div class="summary-row"><span class="label">Tài khoản thụ hưởng</span><span class="value">{{beneficiaryAccount}}</span></div>
        <div class="summary-row"><span class="label">Cán bộ RM phụ trách</span><span class="value">{{officerName}}</span></div>
      </div>
      <p>Lệnh chuyển tiền đang được đồng bộ sang hệ thống Core Banking. Quý khách có thể theo dõi trạng thái hạch toán trực tiếp trên Cổng Khách Hàng Doanh Nghiệp.</p>
      <div class="cta-wrap">
        <a href="{{portalUrl}}" class="cta">Xem Chi Tiết Trên Client Portal</a>
      </div>
    </div>
    <div class="footer">
      Email này được gửi tự động từ Notification Gateway ({{tenantName}}). Vui lòng không trả lời trực tiếp thư này. Hotline SME: 1900 5588 68.
    </div>
  </div>
</body>
</html>`,
    textBody:
      'Kính gửi {{customerOrg}}, hồ sơ {{trackingCode}} với số tiền {{amount}} đã được phê duyệt giải ngân tới TK {{beneficiaryAccount}}. Cán bộ phụ trách: {{officerName}}.',
    variables: [
      { key: 'customerOrg', label: 'Tên doanh nghiệp', sampleValue: 'Công ty CP Công Nghệ Xanh VN', required: true, type: 'string' },
      { key: 'customerName', label: 'Người đại diện', sampleValue: 'Nguyễn Minh Tuấn', required: true, type: 'string' },
      { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0891', required: true, type: 'string' },
      { key: 'amount', label: 'Số tiền giải ngân', sampleValue: '2.500.000.000 VNĐ', required: true, type: 'currency' },
      { key: 'beneficiaryAccount', label: 'TK thụ hưởng', sampleValue: '0451000389882 · Vietcombank', required: true, type: 'string' },
      { key: 'branchName', label: 'Chi nhánh xử lý', sampleValue: 'Chi nhánh Hoàn Kiếm', required: false, type: 'string' },
      { key: 'officerName', label: 'Cán bộ RM', sampleValue: 'Bùi Văn Tâm (tambv)', required: false, type: 'string' },
      { key: 'portalUrl', label: 'Đường dẫn Portal', sampleValue: 'https://portal.ecmbpm.vn/requests/HS-2026-0891', required: false, type: 'string' },
      { key: 'tenantName', label: 'Tenant', sampleValue: 'ecmbpm', required: false, type: 'string' },
    ],
    version: 4,
    status: 'ACTIVE',
    tags: ['sdd-disbursement', 'customer-facing', 'core-banking'],
    updatedAt: '25/11/2026 09:15',
    updatedBy: 'tambv',
    usageCount24h: 1842,
    versionHistory: [
      {
        version: 4,
        name: 'Email Thông Báo Phê Duyệt Giải Ngân (SDD)',
        subject: '[ECMBPM] Hồ sơ {{trackingCode}} đã được phê duyệt giải ngân {{amount}}',
        title: 'Thông báo phê duyệt giải ngân',
        htmlBody: `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f1f5f9; color: #0f172a; }
    .wrapper { max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #e2e8f0; box-shadow: 0 4px 12px rgba(15,23,42,0.06); }
    .header { background: linear-gradient(135deg, #059669 0%, #0f766e 100%); padding: 24px 28px; color: #ffffff; }
    .badge { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase; background: rgba(255,255,255,0.18); padding: 4px 10px; border-radius: 999px; margin-bottom: 10px; }
    .header h1 { margin: 0; font-size: 19px; font-weight: 700; }
    .content { padding: 26px 28px; font-size: 14px; line-height: 1.65; color: #334155; }
    .summary-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px; margin: 18px 0; }
    .summary-row { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed #e2e8f0; font-size: 13px; }
    .summary-row:last-child { border-bottom: none; }
    .label { color: #64748b; }
    .value { font-weight: 700; color: #0f172a; font-family: monospace; }
    .cta-wrap { text-align: center; margin: 24px 0 8px; }
    .cta { display: inline-block; background: #059669; color: #ffffff !important; text-decoration: none; padding: 11px 22px; border-radius: 8px; font-weight: 600; font-size: 13px; }
    .footer { background: #f8fafc; padding: 16px 28px; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <div class="badge">ECMBPM · Thông Báo Tự Động</div>
      <h1>Hồ Sơ Giải Ngân Đã Được Phê Duyệt</h1>
    </div>
    <div class="content">
      <p>Kính gửi Quý doanh nghiệp <strong>{{customerOrg}}</strong> (Đại diện: {{customerName}}),</p>
      <p>Hệ thống xử lý quy trình tín dụng doanh nghiệp trân trọng thông báo đề nghị giải ngân của Quý khách đã hoàn tất bước phê duyệt{{#if branchName}} tại <strong>{{branchName}}</strong>{{else}} tại Hội sở chính{{/if}}.</p>
      <div class="summary-box">
        <div class="summary-row"><span class="label">Mã hồ sơ (Tracking Key)</span><span class="value">{{trackingCode}}</span></div>
        <div class="summary-row"><span class="label">Số tiền giải ngân</span><span class="value" style="color:#059669;">{{amount}}</span></div>
        <div class="summary-row"><span class="label">Tài khoản thụ hưởng</span><span class="value">{{beneficiaryAccount}}</span></div>
        <div class="summary-row"><span class="label">Cán bộ RM phụ trách</span><span class="value">{{officerName}}</span></div>
      </div>
      <p>Lệnh chuyển tiền đang được đồng bộ sang hệ thống Core Banking. Quý khách có thể theo dõi trạng thái hạch toán trực tiếp trên Cổng Khách Hàng Doanh Nghiệp.</p>
      <div class="cta-wrap">
        <a href="{{portalUrl}}" class="cta">Xem Chi Tiết Trên Client Portal</a>
      </div>
    </div>
    <div class="footer">
      Email này được gửi tự động từ Notification Gateway ({{tenantName}}). Vui lòng không trả lời trực tiếp thư này. Hotline SME: 1900 5588 68.
    </div>
  </div>
</body>
</html>`,
        textBody:
          'Kính gửi {{customerOrg}}, hồ sơ {{trackingCode}} với số tiền {{amount}} đã được phê duyệt giải ngân tới TK {{beneficiaryAccount}}. Cán bộ phụ trách: {{officerName}}.',
        variables: [
          { key: 'customerOrg', label: 'Tên doanh nghiệp', sampleValue: 'Công ty CP Công Nghệ Xanh VN', required: true, type: 'string' },
          { key: 'customerName', label: 'Người đại diện', sampleValue: 'Nguyễn Minh Tuấn', required: true, type: 'string' },
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0891', required: true, type: 'string' },
          { key: 'amount', label: 'Số tiền giải ngân', sampleValue: '2.500.000.000 VNĐ', required: true, type: 'currency' },
          { key: 'beneficiaryAccount', label: 'TK thụ hưởng', sampleValue: '0451000389882 · Vietcombank', required: true, type: 'string' },
          { key: 'branchName', label: 'Chi nhánh xử lý', sampleValue: 'Chi nhánh Hoàn Kiếm', required: false, type: 'string' },
          { key: 'officerName', label: 'Cán bộ RM', sampleValue: 'Bùi Văn Tâm (tambv)', required: false, type: 'string' },
          { key: 'portalUrl', label: 'Đường dẫn Portal', sampleValue: 'https://portal.ecmbpm.vn/requests/HS-2026-0891', required: false, type: 'string' },
          { key: 'tenantName', label: 'Tenant', sampleValue: 'ecmbpm', required: false, type: 'string' },
        ],
        status: 'ACTIVE',
        savedAt: '25/11/2026 09:15',
        savedBy: 'tambv',
        changeNote: 'Bổ sung điều kiện Handlebars {{#if branchName}}, trường {{beneficiaryAccount}} và nút CTA Client Portal.',
      },
      {
        version: 3,
        name: 'Email Thông Báo Phê Duyệt Giải Ngân (SDD)',
        subject: '[ECMBPM] Hồ sơ {{trackingCode}} đã được phê duyệt {{amount}}',
        title: 'Thông báo phê duyệt giải ngân',
        htmlBody: `<div style="font-family:sans-serif;max-width:580px;margin:20px auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
  <div style="background:#059669;padding:20px 24px;color:#fff;">
    <h2 style="margin:0;font-size:18px;">Thông Báo Phê Duyệt Hồ Sơ {{trackingCode}}</h2>
  </div>
  <div style="padding:22px 24px;font-size:14px;color:#334155;line-height:1.6;">
    <p>Kính gửi <strong>{{customerOrg}}</strong> ({{customerName}}),</p>
    <p>Đề nghị giải ngân trị giá <strong>{{amount}}</strong> đã được phê duyệt tại <strong>{{branchName}}</strong>.</p>
    <p>Cán bộ phụ trách: <strong>{{officerName}}</strong>.</p>
    <p><a href="{{portalUrl}}" style="color:#059669;font-weight:600;">Truy cập Client Portal →</a></p>
  </div>
  <div style="padding:12px 24px;background:#f8fafc;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;">
    ECMBPM Gateway · Tenant {{tenantName}}
  </div>
</div>`,
        textBody: 'Hồ sơ {{trackingCode}} của {{customerOrg}} trị giá {{amount}} đã được phê duyệt tại {{branchName}}.',
        variables: [
          { key: 'customerOrg', label: 'Tên doanh nghiệp', sampleValue: 'Công ty CP Công Nghệ Xanh VN', required: true, type: 'string' },
          { key: 'customerName', label: 'Người đại diện', sampleValue: 'Nguyễn Minh Tuấn', required: true, type: 'string' },
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0891', required: true, type: 'string' },
          { key: 'amount', label: 'Số tiền giải ngân', sampleValue: '2.500.000.000 VNĐ', required: true, type: 'currency' },
          { key: 'branchName', label: 'Chi nhánh xử lý', sampleValue: 'Chi nhánh Hoàn Kiếm', required: false, type: 'string' },
          { key: 'officerName', label: 'Cán bộ RM', sampleValue: 'Bùi Văn Tâm (tambv)', required: false, type: 'string' },
          { key: 'portalUrl', label: 'Đường dẫn Portal', sampleValue: 'https://portal.ecmbpm.vn/requests/HS-2026-0891', required: false, type: 'string' },
          { key: 'tenantName', label: 'Tenant', sampleValue: 'ecmbpm', required: false, type: 'string' },
        ],
        status: 'ACTIVE',
        savedAt: '21/11/2026 14:30',
        savedBy: 'namlh',
        changeNote: 'Nâng cấp layout header xanh emerald và liên kết trực tiếp Client Portal.',
      },
      {
        version: 2,
        name: 'Email Thông Báo Phê Duyệt Giải Ngân (Legacy)',
        subject: 'Thông báo phê duyệt hồ sơ {{trackingCode}}',
        title: 'Thông báo phê duyệt giải ngân',
        htmlBody: `<div style="font-family:Arial,sans-serif;padding:20px;border:1px solid #cbd5e1;border-radius:8px;">
  <h3 style="margin-top:0;color:#0f172a;">Xác nhận phê duyệt hồ sơ {{trackingCode}}</h3>
  <p>Doanh nghiệp: <strong>{{customerOrg}}</strong></p>
  <p>Số tiền được duyệt: <strong>{{amount}}</strong></p>
  <p>Đơn vị xử lý: {{branchName}}</p>
</div>`,
        textBody: 'Hồ sơ {{trackingCode}} ({{customerOrg}}) số tiền {{amount}} đã được phê duyệt.',
        variables: [
          { key: 'customerOrg', label: 'Tên doanh nghiệp', sampleValue: 'Công ty CP Công Nghệ Xanh VN', required: true, type: 'string' },
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0891', required: true, type: 'string' },
          { key: 'amount', label: 'Số tiền giải ngân', sampleValue: '2.500.000.000 VNĐ', required: true, type: 'currency' },
          { key: 'branchName', label: 'Chi nhánh xử lý', sampleValue: 'Chi nhánh Hoàn Kiếm', required: false, type: 'string' },
        ],
        status: 'ARCHIVED',
        savedAt: '10/11/2026 10:05',
        savedBy: 'daohanh.forwork@gmail.com',
        changeNote: 'Thêm thông tin đơn vị xử lý {{branchName}}.',
      },
      {
        version: 1,
        name: 'Email Phê Duyệt Giải Ngân (Bản Khởi Tạo)',
        subject: 'Hồ sơ {{trackingCode}} đã duyệt',
        title: 'Thông báo phê duyệt',
        htmlBody: `<p>Kính gửi {{customerOrg}}, hồ sơ {{trackingCode}} với số tiền {{amount}} đã được phê duyệt giải ngân.</p>`,
        textBody: 'Hồ sơ {{trackingCode}} đã được phê duyệt giải ngân {{amount}}.',
        variables: [
          { key: 'customerOrg', label: 'Tên doanh nghiệp', sampleValue: 'Công ty CP Công Nghệ Xanh VN', required: true, type: 'string' },
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0891', required: true, type: 'string' },
          { key: 'amount', label: 'Số tiền giải ngân', sampleValue: '2.500.000.000 VNĐ', required: true, type: 'currency' },
        ],
        status: 'DRAFT',
        savedAt: '01/11/2026 08:40',
        savedBy: 'daohanh.forwork@gmail.com',
        changeNote: 'Khởi tạo template SDD cơ bản lần đầu.',
      },
    ],
  },
  {
    id: 'tpl_docs_required_email',
    code: 'ADDITIONAL_DOCS_EMAIL',
    name: 'Email Yêu Cầu Bổ Sung Chứng Từ Hồ Sơ',
    description: 'Gửi khi token quy trình chuyển sang trạng thái CHO BO SUNG HO SO TU FRONT END.',
    channel: 'EMAIL',
    category: 'WORKFLOW',
    subject: '[Cần hành động] Bổ sung chứng từ cho hồ sơ {{trackingCode}} trước {{slaDeadline}}',
    title: 'Yêu cầu bổ sung hồ sơ',
    htmlBody: `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #0f172a; }
    .wrapper { max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #fecdd3; }
    .header { background: #be123c; padding: 22px 26px; color: #ffffff; }
    .header h1 { margin: 6px 0 0; font-size: 18px; }
    .content { padding: 24px 26px; font-size: 14px; line-height: 1.6; color: #334155; }
    .alert-box { background: #fff1f2; border-left: 4px solid #e11d48; padding: 14px 16px; border-radius: 6px; margin: 16px 0; color: #881337; font-size: 13px; }
    .cta { display: inline-block; background: #e11d48; color: #ffffff !important; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; font-size: 13px; margin-top: 10px; }
    .footer { padding: 14px 26px; background: #f8fafc; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <div style="font-size:11px;opacity:0.85;text-transform:uppercase;font-weight:700;">Yêu Cầu Bổ Sung Hồ Sơ</div>
      <h1>Hồ Sơ {{trackingCode}} Đang Chờ Chứng Từ</h1>
    </div>
    <div class="content">
      <p>Chào anh/chị <strong>{{customerName}}</strong>,</p>
      <p>Cán bộ thẩm định <strong>{{officerName}}</strong> vừa hoàn tất kiểm tra hồ sơ của <strong>{{customerOrg}}</strong> và cần Quý khách bổ sung tài liệu sau:</p>
      <div class="alert-box">
        <strong>Nội dung cần bổ sung:</strong><br/>
        {{missingDocsNote}}<br/><br/>
        <strong>Hạn chót phản hồi (SLA):</strong> {{slaDeadline}}
      </div>
      <a href="{{portalUrl}}" class="cta">Tải Lên Chứng Từ Ngay</a>
    </div>
    <div class="footer">ECMBPM Notification Service · Tenant {{tenantName}}</div>
  </div>
</body>
</html>`,
    textBody: 'Hồ sơ {{trackingCode}} cần bổ sung: {{missingDocsNote}} trước {{slaDeadline}}.',
    variables: [
      { key: 'customerName', label: 'Khách hàng', sampleValue: 'Trần Thu Hà', required: true, type: 'string' },
      { key: 'customerOrg', label: 'Doanh nghiệp', sampleValue: 'Công ty TNHH Logistics Hoàng Long', required: true, type: 'string' },
      { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0850', required: true, type: 'string' },
      { key: 'officerName', label: 'Cán bộ thẩm định', sampleValue: 'Lê Hoàng Nam', required: true, type: 'string' },
      { key: 'missingDocsNote', label: 'Chi tiết chứng từ thiếu', sampleValue: 'Bản scan Hóa đơn GTGT số 77189 có mã xác thực cơ quan thuế & Biên bản bàn giao hàng hóa.', required: true, type: 'string' },
      { key: 'slaDeadline', label: 'Hạn SLA', sampleValue: '26/11/2026 17:00', required: true, type: 'date' },
      { key: 'portalUrl', label: 'Link bổ sung', sampleValue: 'https://portal.ecmbpm.vn/upload/HS-2026-0850', required: false, type: 'string' },
      { key: 'tenantName', label: 'Tenant', sampleValue: 'ecmbpm', required: false, type: 'string' },
    ],
    version: 2,
    status: 'ACTIVE',
    tags: ['nclos-credit', 'customer-facing', 'portal-sync'],
    updatedAt: '24/11/2026 16:40',
    updatedBy: 'namlh',
    usageCount24h: 615,
    versionHistory: [
      {
        version: 2,
        name: 'Email Yêu Cầu Bổ Sung Chứng Từ Hồ Sơ',
        subject: '[Cần hành động] Bổ sung chứng từ cho hồ sơ {{trackingCode}} trước {{slaDeadline}}',
        title: 'Yêu cầu bổ sung hồ sơ',
        htmlBody: `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <style>
    body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #0f172a; }
    .wrapper { max-width: 600px; margin: 24px auto; background: #ffffff; border-radius: 14px; overflow: hidden; border: 1px solid #fecdd3; }
    .header { background: #be123c; padding: 22px 26px; color: #ffffff; }
    .header h1 { margin: 6px 0 0; font-size: 18px; }
    .content { padding: 24px 26px; font-size: 14px; line-height: 1.6; color: #334155; }
    .alert-box { background: #fff1f2; border-left: 4px solid #e11d48; padding: 14px 16px; border-radius: 6px; margin: 16px 0; color: #881337; font-size: 13px; }
    .cta { display: inline-block; background: #e11d48; color: #ffffff !important; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: 600; font-size: 13px; margin-top: 10px; }
    .footer { padding: 14px 26px; background: #f8fafc; font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="header">
      <div style="font-size:11px;opacity:0.85;text-transform:uppercase;font-weight:700;">Yêu Cầu Bổ Sung Hồ Sơ</div>
      <h1>Hồ Sơ {{trackingCode}} Đang Chờ Chứng Từ</h1>
    </div>
    <div class="content">
      <p>Chào anh/chị <strong>{{customerName}}</strong>,</p>
      <p>Cán bộ thẩm định <strong>{{officerName}}</strong> vừa hoàn tất kiểm tra hồ sơ của <strong>{{customerOrg}}</strong> và cần Quý khách bổ sung tài liệu sau:</p>
      <div class="alert-box">
        <strong>Nội dung cần bổ sung:</strong><br/>
        {{missingDocsNote}}<br/><br/>
        <strong>Hạn chót phản hồi (SLA):</strong> {{slaDeadline}}
      </div>
      <a href="{{portalUrl}}" class="cta">Tải Lên Chứng Từ Ngay</a>
    </div>
    <div class="footer">ECMBPM Notification Service · Tenant {{tenantName}}</div>
  </div>
</body>
</html>`,
        textBody: 'Hồ sơ {{trackingCode}} cần bổ sung: {{missingDocsNote}} trước {{slaDeadline}}.',
        variables: [
          { key: 'customerName', label: 'Khách hàng', sampleValue: 'Trần Thu Hà', required: true, type: 'string' },
          { key: 'customerOrg', label: 'Doanh nghiệp', sampleValue: 'Công ty TNHH Logistics Hoàng Long', required: true, type: 'string' },
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0850', required: true, type: 'string' },
          { key: 'officerName', label: 'Cán bộ thẩm định', sampleValue: 'Lê Hoàng Nam', required: true, type: 'string' },
          { key: 'missingDocsNote', label: 'Chi tiết chứng từ thiếu', sampleValue: 'Bản scan Hóa đơn GTGT số 77189 có mã xác thực cơ quan thuế & Biên bản bàn giao hàng hóa.', required: true, type: 'string' },
          { key: 'slaDeadline', label: 'Hạn SLA', sampleValue: '26/11/2026 17:00', required: true, type: 'date' },
          { key: 'portalUrl', label: 'Link bổ sung', sampleValue: 'https://portal.ecmbpm.vn/upload/HS-2026-0850', required: false, type: 'string' },
          { key: 'tenantName', label: 'Tenant', sampleValue: 'ecmbpm', required: false, type: 'string' },
        ],
        status: 'ACTIVE',
        savedAt: '24/11/2026 16:40',
        savedBy: 'namlh',
        changeNote: 'Thêm cảnh báo hạn SLA {{slaDeadline}} và nút tải chứng từ trực tiếp.',
      },
      {
        version: 1,
        name: 'Email Yêu Cầu Bổ Sung Chứng Từ (v1)',
        subject: 'Yêu cầu bổ sung hồ sơ {{trackingCode}}',
        title: 'Yêu cầu bổ sung hồ sơ',
        htmlBody: `<div style="font-family:sans-serif;padding:18px;border:1px solid #e2e8f0;border-radius:10px;">
  <h3>Hồ sơ {{trackingCode}} cần bổ sung tài liệu</h3>
  <p>Kính gửi {{customerName}} ({{customerOrg}}), vui lòng bổ sung: {{missingDocsNote}}.</p>
</div>`,
        textBody: 'Hồ sơ {{trackingCode}} cần bổ sung: {{missingDocsNote}}.',
        variables: [
          { key: 'customerName', label: 'Khách hàng', sampleValue: 'Trần Thu Hà', required: true, type: 'string' },
          { key: 'customerOrg', label: 'Doanh nghiệp', sampleValue: 'Công ty TNHH Logistics Hoàng Long', required: true, type: 'string' },
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0850', required: true, type: 'string' },
          { key: 'missingDocsNote', label: 'Chi tiết chứng từ thiếu', sampleValue: 'Bản scan Hóa đơn GTGT số 77189.', required: true, type: 'string' },
        ],
        status: 'DRAFT',
        savedAt: '15/11/2026 11:20',
        savedBy: 'namlh',
        changeNote: 'Phiên bản nháp ban đầu cho luồng CHO BO SUNG HO SO.',
      },
    ],
  },
  {
    id: 'tpl_sla_escalate_push',
    code: 'SLA_WARNING_PUSH',
    name: 'Push Notification Cảnh Báo Sắp Quá Hạn SLA',
    description: 'Gửi đẩy tới ứng dụng di động / trình duyệt của cán bộ RM khi task còn dưới 60 phút hết hạn SLA.',
    channel: 'PUSH',
    category: 'SLA_ALERT',
    title: '⚠️ Cảnh báo SLA: Task {{taskName}} ({{trackingCode}})',
    htmlBody: `<div style="font-family:sans-serif;padding:12px;">Hồ sơ <strong>{{trackingCode}}</strong> của {{customerOrg}} chỉ còn <strong>{{remainingMinutes}} phút</strong> trước khi vượt SLA tại bước {{taskName}}.</div>`,
    textBody: 'Hồ sơ {{trackingCode}} ({{customerOrg}}) còn {{remainingMinutes}} phút hết hạn SLA tại bước {{taskName}}. Vui lòng xử lý ngay.',
    variables: [
      { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0912', required: true, type: 'string' },
      { key: 'customerOrg', label: 'Doanh nghiệp', sampleValue: 'Tập đoàn Nam Á', required: true, type: 'string' },
      { key: 'taskName', label: 'Tên bước tác vụ', sampleValue: 'THAM DINH RUI RO CAP 2', required: true, type: 'string' },
      { key: 'remainingMinutes', label: 'Số phút còn lại', sampleValue: '42', required: true, type: 'number' },
    ],
    version: 3,
    status: 'ACTIVE',
    tags: ['sla-alert', 'internal-ops'],
    updatedAt: '23/11/2026 11:05',
    updatedBy: 'admin_devops',
    usageCount24h: 3420,
    versionHistory: [
      {
        version: 3,
        name: 'Push Notification Cảnh Báo Sắp Quá Hạn SLA',
        title: '⚠️ Cảnh báo SLA: Task {{taskName}} ({{trackingCode}})',
        htmlBody: `<div style="font-family:sans-serif;padding:12px;">Hồ sơ <strong>{{trackingCode}}</strong> của {{customerOrg}} chỉ còn <strong>{{remainingMinutes}} phút</strong> trước khi vượt SLA tại bước {{taskName}}.</div>`,
        textBody: 'Hồ sơ {{trackingCode}} ({{customerOrg}}) còn {{remainingMinutes}} phút hết hạn SLA tại bước {{taskName}}. Vui lòng xử lý ngay.',
        variables: [
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0912', required: true, type: 'string' },
          { key: 'customerOrg', label: 'Doanh nghiệp', sampleValue: 'Tập đoàn Nam Á', required: true, type: 'string' },
          { key: 'taskName', label: 'Tên bước tác vụ', sampleValue: 'THAM DINH RUI RO CAP 2', required: true, type: 'string' },
          { key: 'remainingMinutes', label: 'Số phút còn lại', sampleValue: '42', required: true, type: 'number' },
        ],
        status: 'ACTIVE',
        savedAt: '23/11/2026 11:05',
        savedBy: 'admin_devops',
        changeNote: 'Rút gọn tiêu đề đẩy Push hiển thị rõ tên bước {{taskName}} trên màn hình khóa.',
      },
      {
        version: 2,
        name: 'Push Notification Cảnh Báo SLA',
        title: 'Cảnh báo hồ sơ {{trackingCode}} sắp hết hạn',
        htmlBody: `<div>Hồ sơ {{trackingCode}} còn {{remainingMinutes}} phút.</div>`,
        textBody: 'Task {{taskName}} của hồ sơ {{trackingCode}} còn {{remainingMinutes}} phút để xử lý.',
        variables: [
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0912', required: true, type: 'string' },
          { key: 'taskName', label: 'Tên bước tác vụ', sampleValue: 'THAM DINH RUI RO CAP 2', required: true, type: 'string' },
          { key: 'remainingMinutes', label: 'Số phút còn lại', sampleValue: '42', required: true, type: 'number' },
        ],
        status: 'ACTIVE',
        savedAt: '12/11/2026 09:45',
        savedBy: 'tambv',
        changeNote: 'Bổ sung biến {{remainingMinutes}} theo SLA Timer.',
      },
      {
        version: 1,
        name: 'Push Notification Cảnh Báo SLA (Initial)',
        title: 'Thông báo quá hạn SLA',
        htmlBody: `<div>Hồ sơ {{trackingCode}} cần xử lý gấp.</div>`,
        textBody: 'Hồ sơ {{trackingCode}} sắp đến hạn xử lý SLA.',
        variables: [
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0912', required: true, type: 'string' },
        ],
        status: 'DRAFT',
        savedAt: '05/11/2026 15:10',
        savedBy: 'admin_devops',
        changeNote: 'Khởi tạo mẫu Push SLA.',
      },
    ],
  },
  {
    id: 'tpl_otp_esign_sms',
    code: 'ESIGN_OTP_SMS',
    name: 'SMS Brandname Mã OTP Ký Số Hồ Sơ',
    description: 'Tin nhắn xác thực OTP 6 chữ số phục vụ bước ký số e-Sign trên Client Portal.',
    channel: 'SMS',
    category: 'SECURITY',
    title: 'Mã OTP Ký Số e-Sign',
    htmlBody: `ECMBPM: Ma OTP ky so ho so {{trackingCode}} cua Quy khach la {{otpCode}}. Co hieu luc trong {{ttlSeconds}} giay. Khong chia se ma nay cho bat ky ai.`,
    textBody: 'ECMBPM: Ma OTP ky so ho so {{trackingCode}} cua Quy khach la {{otpCode}}. Co hieu luc trong {{ttlSeconds}} giay. Khong chia se ma nay cho bat ky ai.',
    variables: [
      { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0891', required: true, type: 'string' },
      { key: 'otpCode', label: 'Mã OTP', sampleValue: '849201', required: true, type: 'string' },
      { key: 'ttlSeconds', label: 'Thời gian hiệu lực (s)', sampleValue: '120', required: true, type: 'number' },
    ],
    version: 5,
    status: 'ACTIVE',
    tags: ['otp-security', 'customer-facing'],
    updatedAt: '20/11/2026 14:20',
    updatedBy: 'sec_ops',
    usageCount24h: 5910,
    versionHistory: [
      {
        version: 5,
        name: 'SMS Brandname Mã OTP Ký Số Hồ Sơ',
        title: 'Mã OTP Ký Số e-Sign',
        htmlBody: `ECMBPM: Ma OTP ky so ho so {{trackingCode}} cua Quy khach la {{otpCode}}. Co hieu luc trong {{ttlSeconds}} giay. Khong chia se ma nay cho bat ky ai.`,
        textBody: 'ECMBPM: Ma OTP ky so ho so {{trackingCode}} cua Quy khach la {{otpCode}}. Co hieu luc trong {{ttlSeconds}} giay. Khong chia se ma nay cho bat ky ai.',
        variables: [
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0891', required: true, type: 'string' },
          { key: 'otpCode', label: 'Mã OTP', sampleValue: '849201', required: true, type: 'string' },
          { key: 'ttlSeconds', label: 'Thời gian hiệu lực (s)', sampleValue: '120', required: true, type: 'number' },
        ],
        status: 'ACTIVE',
        savedAt: '20/11/2026 14:20',
        savedBy: 'sec_ops',
        changeNote: 'Chuẩn hóa nội dung không dấu 158 ký tự (1 SMS segment GSM-7) & thêm khuyến cáo bảo mật.',
      },
      {
        version: 4,
        name: 'SMS Brandname OTP e-Sign (1 segment)',
        title: 'Mã OTP Ký Số e-Sign',
        htmlBody: `ECMBPM: Ma OTP cua ban la {{otpCode}} cho ho so {{trackingCode}}. Hieu luc {{ttlSeconds}}s.`,
        textBody: 'ECMBPM: Ma OTP cua ban la {{otpCode}} cho ho so {{trackingCode}}. Hieu luc {{ttlSeconds}}s.',
        variables: [
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'HS-2026-0891', required: true, type: 'string' },
          { key: 'otpCode', label: 'Mã OTP', sampleValue: '849201', required: true, type: 'string' },
          { key: 'ttlSeconds', label: 'Thời gian hiệu lực (s)', sampleValue: '120', required: true, type: 'number' },
        ],
        status: 'ARCHIVED',
        savedAt: '14/11/2026 09:00',
        savedBy: 'sec_ops',
        changeNote: 'Rút gọn tin nhắn kiểm tra tối ưu cước telco.',
      },
    ],
  },
  {
    id: 'tpl_task_assigned_inapp',
    code: 'TASK_ASSIGNED_INAPP',
    name: 'In-App Feed Thông Báo Phân Bổ Task Mới',
    description: 'Hiển thị trực tiếp trên chuông thông báo Header & Tasklist của cán bộ nội bộ.',
    channel: 'IN_APP',
    category: 'WORKFLOW',
    title: 'Bạn được phân công hồ sơ mới {{trackingCode}}',
    htmlBody: `Hồ sơ {{serviceName}} trị giá {{amount}} đã được Engine phân bổ vào hàng đợi {{queueRole}}.`,
    textBody: 'Hồ sơ {{serviceName}} ({{trackingCode}}) trị giá {{amount}} vừa được phân bổ vào hàng đợi {{queueRole}} của bạn.',
    variables: [
      { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'SDD-2026-00945', required: true, type: 'string' },
      { key: 'serviceName', label: 'Tên nghiệp vụ', sampleValue: 'Giải Ngân Vốn Lưu Động SME', required: true, type: 'string' },
      { key: 'amount', label: 'Giá trị khoản vay', sampleValue: '1.800.000.000 VNĐ', required: true, type: 'currency' },
      { key: 'queueRole', label: 'Vai trò xử lý', sampleValue: 'NCLOS B KS2', required: true, type: 'string' },
    ],
    version: 1,
    status: 'DRAFT',
    tags: ['nclos-credit', 'internal-ops'],
    updatedAt: '25/11/2026 10:12',
    updatedBy: 'tambv',
    usageCount24h: 2180,
    versionHistory: [
      {
        version: 1,
        name: 'In-App Feed Thông Báo Phân Bổ Task Mới',
        title: 'Bạn được phân công hồ sơ mới {{trackingCode}}',
        htmlBody: `Hồ sơ {{serviceName}} trị giá {{amount}} đã được Engine phân bổ vào hàng đợi {{queueRole}}.`,
        textBody: 'Hồ sơ {{serviceName}} ({{trackingCode}}) trị giá {{amount}} vừa được phân bổ vào hàng đợi {{queueRole}} của bạn.',
        variables: [
          { key: 'trackingCode', label: 'Mã hồ sơ', sampleValue: 'SDD-2026-00945', required: true, type: 'string' },
          { key: 'serviceName', label: 'Tên nghiệp vụ', sampleValue: 'Giải Ngân Vốn Lưu Động SME', required: true, type: 'string' },
          { key: 'amount', label: 'Giá trị khoản vay', sampleValue: '1.800.000.000 VNĐ', required: true, type: 'currency' },
          { key: 'queueRole', label: 'Vai trò xử lý', sampleValue: 'NCLOS B KS2', required: true, type: 'string' },
        ],
        status: 'DRAFT',
        savedAt: '25/11/2026 10:12',
        savedBy: 'tambv',
        changeNote: 'Khởi tạo mẫu In-App Notification cho Engine phân bổ task.',
      },
    ],
  },
];

export const INITIAL_NOTIFICATION_APPLICATIONS: NotificationApplication[] = [
  {
    id: 'app_bpm_core',
    appCode: 'bpm-core-engine',
    name: 'BPM Core Workflow Engine',
    description: 'Dịch vụ thực thi Camunda 8 / Flowable gửi thông báo chuyển trạng thái, SLA Escalation & Task Assignment.',
    ownerTeam: 'Platform Core Squad',
    apiKeyMasked: 'ntf_live_core_••••••••••••91f4',
    allowedChannels: ['EMAIL', 'PUSH', 'IN_APP', 'WEBHOOK'],
    rateLimitPerMin: 2500,
    dailyQuota: 100000,
    dailyUsed: 24810,
    webhookCallbackUrl: 'https://bpm-core.internal.ecmbpm.vn/webhooks/notification-receipt',
    defaultSenderEmail: 'workflow-noreply@ecmbpm.vn',
    status: 'ACTIVE',
    createdAt: '12/01/2026',
    lastActiveAt: 'Vừa xong',
  },
  {
    id: 'app_client_portal',
    appCode: 'client-portal-sme',
    name: 'SME Client & Partner Portal',
    description: 'Cổng khách hàng doanh nghiệp gửi OTP ký số e-Sign, xác nhận nộp hồ sơ và thông báo bổ sung chứng từ.',
    ownerTeam: 'Digital Banking Experience',
    apiKeyMasked: 'ntf_live_portal_••••••••••3d82',
    allowedChannels: ['EMAIL', 'SMS', 'IN_APP'],
    rateLimitPerMin: 1200,
    dailyQuota: 50000,
    dailyUsed: 14320,
    webhookCallbackUrl: 'https://portal.ecmbpm.vn/api/v1/notify/callback',
    defaultSenderEmail: 'sme-care@ecmbpm.vn',
    status: 'ACTIVE',
    createdAt: '04/03/2026',
    lastActiveAt: '2 phút trước',
  },
  {
    id: 'app_elos_stp',
    appCode: 'elos-auto-lending',
    name: 'ELOS Retail Straight-Through App',
    description: 'Hệ thống phê duyệt vay tiêu dùng tự động, yêu cầu độ trễ thấp cho Push & SMS kết quả tức thì.',
    ownerTeam: 'Retail Lending Tech',
    apiKeyMasked: 'ntf_live_elos_••••••••••••7c19',
    allowedChannels: ['PUSH', 'SMS', 'EMAIL'],
    rateLimitPerMin: 4000,
    dailyQuota: 150000,
    dailyUsed: 68940,
    webhookCallbackUrl: 'https://elos-api.ecmbpm.vn/hooks/delivery-status',
    defaultSenderEmail: 'elos-notify@ecmbpm.vn',
    status: 'ACTIVE',
    createdAt: '19/04/2026',
    lastActiveAt: '14 giây trước',
  },
  {
    id: 'app_legacy_batch',
    appCode: 'legacy-eod-reporter',
    name: 'EOD Batch Statement Reporter',
    description: 'Job cuối ngày tổng hợp sao kê & báo cáo công nợ định kỳ cho khách hàng tổ chức.',
    ownerTeam: 'Data & Reporting Ops',
    apiKeyMasked: 'ntf_test_eod_•••••••••••••0b21',
    allowedChannels: ['EMAIL'],
    rateLimitPerMin: 300,
    dailyQuota: 20000,
    dailyUsed: 412,
    webhookCallbackUrl: 'https://batch.internal.ecmbpm.vn/notify/ack',
    defaultSenderEmail: 'reports@ecmbpm.vn',
    status: 'SUSPENDED',
    createdAt: '02/06/2026',
    lastActiveAt: '3 ngày trước',
  },
];

export const INITIAL_SERVICE_PROVIDERS: ServiceProvider[] = [
  {
    id: 'prv_aws_ses',
    code: 'AWS_SES_AP_SE1',
    name: 'AWS SES (Singapore Region)',
    vendor: 'AWS_SES',
    channel: 'EMAIL',
    priority: 1,
    endpoint: 'email-smtp.ap-southeast-1.amazonaws.com:587',
    senderIdentity: 'workflow-noreply@ecmbpm.vn',
    enabled: true,
    healthStatus: 'HEALTHY',
    avgLatencyMs: 118,
    successRate: 99.6,
    sent24h: 11240,
    timeoutMs: 3000,
    maxRetries: 3,
  },
  {
    id: 'prv_sendgrid',
    code: 'SENDGRID_FAILOVER',
    name: 'SendGrid Enterprise Relay',
    vendor: 'SENDGRID',
    channel: 'EMAIL',
    priority: 2,
    endpoint: 'https://api.sendgrid.com/v3/mail/send',
    senderIdentity: 'care@ecmbpm.vn',
    enabled: true,
    healthStatus: 'HEALTHY',
    avgLatencyMs: 164,
    successRate: 99.1,
    sent24h: 820,
    timeoutMs: 4000,
    maxRetries: 2,
  },
  {
    id: 'prv_smtp_internal',
    code: 'INTERNAL_EXCHANGE_SMTP',
    name: 'Internal Bank SMTP Gateway',
    vendor: 'SMTP_INTERNAL',
    channel: 'EMAIL',
    priority: 3,
    endpoint: 'smtp.internal.ecmbpm.vn:465',
    senderIdentity: 'internal-bpm@ecmbpm.vn',
    enabled: true,
    healthStatus: 'DEGRADED',
    avgLatencyMs: 420,
    successRate: 94.2,
    sent24h: 195,
    timeoutMs: 5000,
    maxRetries: 2,
  },
  {
    id: 'prv_fcm',
    code: 'FIREBASE_FCM_V1',
    name: 'Firebase Cloud Messaging (HTTP v1)',
    vendor: 'FIREBASE_FCM',
    channel: 'PUSH',
    priority: 1,
    endpoint: 'https://fcm.googleapis.com/v1/projects/ecmbpm-prod/messages:send',
    senderIdentity: 'ecmbpm-mobile-prod',
    enabled: true,
    healthStatus: 'HEALTHY',
    avgLatencyMs: 74,
    successRate: 99.4,
    sent24h: 18450,
    timeoutMs: 2000,
    maxRetries: 3,
  },
  {
    id: 'prv_vnpt_sms',
    code: 'VNPT_BRANDNAME_GW',
    name: 'VNPT SMS Brandname Primary',
    vendor: 'VNPT_SMS',
    channel: 'SMS',
    priority: 1,
    endpoint: 'https://smsapi.vnpt.vn/v2/brandname/send',
    senderIdentity: 'ECMBPM',
    enabled: true,
    healthStatus: 'DOWN',
    avgLatencyMs: 1890,
    successRate: 41.5,
    sent24h: 1210,
    timeoutMs: 2500,
    maxRetries: 2,
  },
  {
    id: 'prv_viettel_sms',
    code: 'VIETTEL_SMS_BACKUP',
    name: 'Viettel SMS Brandname Failover',
    vendor: 'VIETTEL_BRANDNAME',
    channel: 'SMS',
    priority: 2,
    endpoint: 'https://bulk.viettel.vn/api/v1/sms/mt',
    senderIdentity: 'ECMBPM',
    enabled: true,
    healthStatus: 'HEALTHY',
    avgLatencyMs: 195,
    successRate: 98.9,
    sent24h: 4700,
    timeoutMs: 3000,
    maxRetries: 3,
  },
];

export const INITIAL_CIRCUIT_BREAKERS: CircuitBreakerItem[] = [
  {
    id: 'cb_aws_ses',
    providerId: 'prv_aws_ses',
    providerCode: 'AWS_SES_AP_SE1',
    providerName: 'AWS SES (Singapore Region)',
    channel: 'EMAIL',
    state: 'CLOSED',
    failureRate: 0.4,
    slowCallRate: 1.2,
    failureThresholdPercent: 50,
    slowCallThresholdMs: 1500,
    slidingWindowSize: 100,
    bufferedCalls: 100,
    failedCalls: 0,
    waitDurationInOpenSec: 60,
    cooldownRemainingSec: 0,
    fallbackProviderName: 'SendGrid Enterprise Relay',
    lastTransitionAt: '25/11/2026 06:00:00',
    recentTransitions: [
      { from: 'HALF_OPEN', to: 'CLOSED', reason: '10/10 probe calls succeeded cleanly', at: '25/11/2026 06:00:00' },
    ],
  },
  {
    id: 'cb_sendgrid',
    providerId: 'prv_sendgrid',
    providerCode: 'SENDGRID_FAILOVER',
    providerName: 'SendGrid Enterprise Relay',
    channel: 'EMAIL',
    state: 'CLOSED',
    failureRate: 0.9,
    slowCallRate: 2.0,
    failureThresholdPercent: 50,
    slowCallThresholdMs: 2000,
    slidingWindowSize: 100,
    bufferedCalls: 82,
    failedCalls: 1,
    waitDurationInOpenSec: 45,
    cooldownRemainingSec: 0,
    fallbackProviderName: 'Internal Bank SMTP Gateway',
    lastTransitionAt: '24/11/2026 14:22:10',
    recentTransitions: [
      { from: 'HALF_OPEN', to: 'CLOSED', reason: 'Normal traffic restored', at: '24/11/2026 14:22:10' },
    ],
  },
  {
    id: 'cb_smtp_internal',
    providerId: 'prv_smtp_internal',
    providerCode: 'INTERNAL_EXCHANGE_SMTP',
    providerName: 'Internal Bank SMTP Gateway',
    channel: 'EMAIL',
    state: 'HALF_OPEN',
    failureRate: 24.0,
    slowCallRate: 35.0,
    failureThresholdPercent: 40,
    slowCallThresholdMs: 1200,
    slidingWindowSize: 50,
    bufferedCalls: 18,
    failedCalls: 4,
    waitDurationInOpenSec: 60,
    cooldownRemainingSec: 0,
    fallbackProviderName: 'AWS SES (Singapore Region)',
    lastTransitionAt: '25/11/2026 20:31:15',
    recentTransitions: [
      { from: 'CLOSED', to: 'OPEN', reason: 'Slow call rate > 65% on Exchange Relay', at: '25/11/2026 20:28:15' },
      { from: 'OPEN', to: 'HALF_OPEN', reason: 'Wait duration 60s elapsed — probing 10 permitted calls', at: '25/11/2026 20:31:15' },
    ],
  },
  {
    id: 'cb_fcm',
    providerId: 'prv_fcm',
    providerCode: 'FIREBASE_FCM_V1',
    providerName: 'Firebase Cloud Messaging (HTTP v1)',
    channel: 'PUSH',
    state: 'CLOSED',
    failureRate: 0.6,
    slowCallRate: 0.3,
    failureThresholdPercent: 50,
    slowCallThresholdMs: 1000,
    slidingWindowSize: 100,
    bufferedCalls: 100,
    failedCalls: 1,
    waitDurationInOpenSec: 30,
    cooldownRemainingSec: 0,
    lastTransitionAt: '22/11/2026 08:00:00',
    recentTransitions: [],
  },
  {
    id: 'cb_vnpt_sms',
    providerId: 'prv_vnpt_sms',
    providerCode: 'VNPT_BRANDNAME_GW',
    providerName: 'VNPT SMS Brandname Primary',
    channel: 'SMS',
    state: 'OPEN',
    failureRate: 62.5,
    slowCallRate: 48.0,
    failureThresholdPercent: 50,
    slowCallThresholdMs: 1500,
    slidingWindowSize: 80,
    bufferedCalls: 80,
    failedCalls: 50,
    waitDurationInOpenSec: 120,
    cooldownRemainingSec: 74,
    fallbackProviderName: 'Viettel SMS Brandname Failover',
    lastTransitionAt: '25/11/2026 20:36:40',
    recentTransitions: [
      { from: 'CLOSED', to: 'OPEN', reason: 'Failure rate reached 62.5% (HTTP 504 Gateway Timeout from VNPT API)', at: '25/11/2026 20:36:40' },
    ],
  },
  {
    id: 'cb_viettel_sms',
    providerId: 'prv_viettel_sms',
    providerCode: 'VIETTEL_SMS_BACKUP',
    providerName: 'Viettel SMS Brandname Failover',
    channel: 'SMS',
    state: 'CLOSED',
    failureRate: 1.1,
    slowCallRate: 2.5,
    failureThresholdPercent: 50,
    slowCallThresholdMs: 1800,
    slidingWindowSize: 100,
    bufferedCalls: 100,
    failedCalls: 1,
    waitDurationInOpenSec: 60,
    cooldownRemainingSec: 0,
    lastTransitionAt: '25/11/2026 18:10:00',
    recentTransitions: [
      { from: 'HALF_OPEN', to: 'CLOSED', reason: 'Absorbed failover traffic from VNPT cleanly', at: '25/11/2026 18:10:00' },
    ],
  },
];

export const INITIAL_DELIVERY_RECORDS: DeliveryRecord[] = [
  {
    id: 'del_01',
    messageId: 'msg_98241_ses',
    correlationId: 'inst_6755399',
    applicationCode: 'bpm-core-engine',
    templateCode: 'LOAN_APPROVED_EMAIL',
    channel: 'EMAIL',
    providerId: 'prv_aws_ses',
    providerName: 'AWS SES (Singapore Region)',
    recipient: 'tuannm@congnghexanh.vn',
    subjectOrTitle: '[ECMBPM] Hồ sơ HS-2026-0891 đã được phê duyệt giải ngân 2.500.000.000 VNĐ',
    renderedText: 'Kính gửi Công ty CP Công Nghệ Xanh VN, hồ sơ HS-2026-0891 với số tiền 2.500.000.000 VNĐ đã được phê duyệt giải ngân.',
    variablesUsed: {
      customerOrg: 'Công ty CP Công Nghệ Xanh VN',
      customerName: 'Nguyễn Minh Tuấn',
      trackingCode: 'HS-2026-0891',
      amount: '2.500.000.000 VNĐ',
    },
    status: 'DELIVERED',
    attemptCount: 1,
    maxAttempts: 3,
    latencyMs: 112,
    timestamp: '25/11/2026 20:35:18',
    traceSteps: [
      { step: 'API Gateway Auth & Quota Check', status: 'OK', timeMs: 6, detail: 'App bpm-core-engine verified (24,810 / 100,000 quota)' },
      { step: 'Template Engine Render (v4)', status: 'OK', timeMs: 9, detail: 'Interpolated 9 variables into LOAN_APPROVED_EMAIL HTML' },
      { step: 'Circuit Breaker Guard [AWS_SES_AP_SE1]', status: 'OK', timeMs: 2, detail: 'Breaker state: CLOSED (0.4% failure rate)' },
      { step: 'SMTP/API Dispatch', status: 'OK', timeMs: 95, detail: '250 Ok 010e0193a8f1-92f41a2b-0000' },
    ],
  },
  {
    id: 'del_02',
    messageId: 'msg_98240_sms',
    correlationId: 'inst_8892120',
    applicationCode: 'client-portal-sme',
    templateCode: 'ESIGN_OTP_SMS',
    channel: 'SMS',
    providerId: 'prv_viettel_sms',
    providerName: 'Viettel SMS Brandname Failover',
    recipient: '+84 912 348 775',
    subjectOrTitle: 'Mã OTP Ký Số e-Sign (Failover Routed)',
    renderedText: 'ECMBPM: Ma OTP ky so ho so HS-2026-0850 cua Quy khach la 482910. Co hieu luc trong 120 giay.',
    variablesUsed: {
      trackingCode: 'HS-2026-0850',
      otpCode: '482910',
      ttlSeconds: '120',
    },
    status: 'DELIVERED',
    attemptCount: 1,
    maxAttempts: 3,
    latencyMs: 189,
    timestamp: '25/11/2026 20:34:52',
    traceSteps: [
      { step: 'API Gateway Auth & Quota Check', status: 'OK', timeMs: 5, detail: 'App client-portal-sme verified' },
      { step: 'Circuit Breaker Guard [VNPT_BRANDNAME_GW]', status: 'WARN', timeMs: 1, detail: 'State OPEN — auto-rerouted to Priority 2 [VIETTEL_SMS_BACKUP]' },
      { step: 'Viettel MT SMS Dispatch', status: 'OK', timeMs: 183, detail: '200 OK · Telco Ack ID VT-994201' },
    ],
  },
  {
    id: 'del_03',
    messageId: 'msg_98239_fcm',
    correlationId: 'task_99201',
    applicationCode: 'bpm-core-engine',
    templateCode: 'SLA_WARNING_PUSH',
    channel: 'PUSH',
    providerId: 'prv_fcm',
    providerName: 'Firebase Cloud Messaging (HTTP v1)',
    recipient: 'device_fcm_tambv_ios_8812a',
    subjectOrTitle: '⚠️ Cảnh báo SLA: Task THAM DINH RUI RO CAP 2 (HS-2026-0912)',
    renderedText: 'Hồ sơ HS-2026-0912 (Tập đoàn Nam Á) còn 42 phút hết hạn SLA tại bước THAM DINH RUI RO CAP 2.',
    variablesUsed: {
      trackingCode: 'HS-2026-0912',
      customerOrg: 'Tập đoàn Nam Á',
      taskName: 'THAM DINH RUI RO CAP 2',
      remainingMinutes: '42',
    },
    status: 'DELIVERED',
    attemptCount: 1,
    maxAttempts: 3,
    latencyMs: 68,
    timestamp: '25/11/2026 20:32:04',
    traceSteps: [
      { step: 'Template Engine Render (v3)', status: 'OK', timeMs: 4, detail: 'Rendered PUSH payload' },
      { step: 'Circuit Breaker Guard [FIREBASE_FCM_V1]', status: 'OK', timeMs: 1, detail: 'State CLOSED' },
      { step: 'FCM v1 Dispatch', status: 'OK', timeMs: 63, detail: 'projects/ecmbpm-prod/messages/0:173256' },
    ],
  },
  {
    id: 'del_04',
    messageId: 'msg_98238_vnpt',
    correlationId: 'inst_3341902',
    applicationCode: 'elos-auto-lending',
    templateCode: 'ESIGN_OTP_SMS',
    channel: 'SMS',
    providerId: 'prv_vnpt_sms',
    providerName: 'VNPT SMS Brandname Primary',
    recipient: '+84 983 114 209',
    subjectOrTitle: 'Mã OTP Ký Số e-Sign',
    renderedText: 'ECMBPM: Ma OTP ky so ho so ELOS-2026-4410 cua Quy khach la 901233. Co hieu luc trong 120 giay.',
    variablesUsed: {
      trackingCode: 'ELOS-2026-4410',
      otpCode: '901233',
      ttlSeconds: '120',
    },
    status: 'FAILED',
    attemptCount: 2,
    maxAttempts: 2,
    latencyMs: 2514,
    timestamp: '25/11/2026 20:30:11',
    errorMessage: 'SocketTimeoutException: Connect timed out after 2500ms to smsapi.vnpt.vn (HTTP 504). Circuit Breaker tripped to OPEN.',
    traceSteps: [
      { step: 'Attempt #1 -> VNPT_BRANDNAME_GW', status: 'ERROR', timeMs: 2502, detail: 'Read timeout 2500ms exceeded' },
      { step: 'Retry Policy (Exponential Backoff 500ms)', status: 'WARN', timeMs: 500, detail: 'Retrying attempt 2/2' },
      { step: 'Attempt #2 -> VNPT_BRANDNAME_GW', status: 'ERROR', timeMs: 2514, detail: 'HTTP 504 Gateway Timeout -> Failure threshold crossed, Breaker tripped to OPEN' },
    ],
  },
  {
    id: 'del_05',
    messageId: 'msg_98237_smtp',
    correlationId: 'inst_7721004',
    applicationCode: 'client-portal-sme',
    templateCode: 'ADDITIONAL_DOCS_EMAIL',
    channel: 'EMAIL',
    providerId: 'prv_smtp_internal',
    providerName: 'Internal Bank SMTP Gateway',
    recipient: 'ketoan@hoanglonglogistics.vn',
    subjectOrTitle: '[Cần hành động] Bổ sung chứng từ cho hồ sơ HS-2026-0850 trước 26/11/2026 17:00',
    renderedText: 'Hồ sơ HS-2026-0850 cần bổ sung Bản scan Hóa đơn GTGT số 77189 trước 26/11/2026 17:00.',
    variablesUsed: {
      customerName: 'Trần Thu Hà',
      customerOrg: 'Công ty TNHH Logistics Hoàng Long',
      trackingCode: 'HS-2026-0850',
      slaDeadline: '26/11/2026 17:00',
    },
    status: 'RETRYING',
    attemptCount: 1,
    maxAttempts: 3,
    latencyMs: 890,
    timestamp: '25/11/2026 20:28:47',
    errorMessage: '421 4.4.2 Connection rate limit temporary deferral on internal relay; scheduled retry #2 via AWS_SES_AP_SE1.',
    traceSteps: [
      { step: 'Template Engine Render (v2)', status: 'OK', timeMs: 7, detail: 'Rendered ADDITIONAL_DOCS_EMAIL' },
      { step: 'Attempt #1 -> INTERNAL_EXCHANGE_SMTP', status: 'WARN', timeMs: 883, detail: 'SMTP 421 Temporary deferral — queued for failover retry' },
    ],
  },
];

export const INITIAL_NOTIFICATION_AUDIT_LOGS: NotificationAuditLog[] = [
  {
    id: 'aud_01',
    timestamp: '25/11/2026 20:36:40',
    actor: 'resilience4j-sentinel',
    actorRole: 'SYSTEM_AUTO',
    action: 'CIRCUIT_BREAKER_TRIPPED',
    resourceType: 'CIRCUIT_BREAKER',
    resourceId: 'VNPT_BRANDNAME_GW',
    summary: 'Tự động ngắt mạch VNPT_BRANDNAME_GW (CLOSED -> OPEN) do tỷ lệ lỗi đạt 62.5%, chuyển hướng lưu lượng SMS sang VIETTEL_SMS_BACKUP.',
    severity: 'CRITICAL',
    ipAddress: '10.24.8.14',
    details: { failureRate: '62.5%', threshold: '50%', fallbackProvider: 'VIETTEL_SMS_BACKUP', waitDurationSec: 120 },
  },
  {
    id: 'aud_02',
    timestamp: '25/11/2026 20:31:15',
    actor: 'resilience4j-sentinel',
    actorRole: 'SYSTEM_AUTO',
    action: 'CIRCUIT_BREAKER_HALF_OPEN',
    resourceType: 'CIRCUIT_BREAKER',
    resourceId: 'INTERNAL_EXCHANGE_SMTP',
    summary: 'Chuyển mạch INTERNAL_EXCHANGE_SMTP sang trạng thái HALF_OPEN để thăm dò 10 request kiểm tra phục hồi.',
    severity: 'WARN',
    ipAddress: '10.24.8.14',
    details: { permittedCallsInHalfOpen: 10, cooldownElapsedSec: 60 },
  },
  {
    id: 'aud_03',
    timestamp: '25/11/2026 17:45:02',
    actor: 'tambv',
    actorRole: 'NCLOS ADMIN',
    action: 'TEMPLATE_UPDATED',
    resourceType: 'TEMPLATE',
    resourceId: 'LOAN_APPROVED_EMAIL',
    summary: 'Cập nhật template LOAN_APPROVED_EMAIL lên phiên bản v4 (bổ sung trường {{beneficiaryAccount}} và nút CTA Client Portal).',
    severity: 'INFO',
    ipAddress: '172.16.40.89',
    details: { previousVersion: 3, newVersion: 4, channel: 'EMAIL' },
  },
  {
    id: 'aud_04',
    timestamp: '25/11/2026 14:12:30',
    actor: 'daohanh.forwork@gmail.com',
    actorRole: 'PLATFORM_ARCHITECT',
    action: 'PROVIDER_PRIORITY_CHANGED',
    resourceType: 'PROVIDER',
    resourceId: 'AWS_SES_AP_SE1',
    summary: 'Thiết lập AWS SES Singapore làm kênh EMAIL chính (Priority 1) và SendGrid làm dự phòng (Priority 2).',
    severity: 'INFO',
    ipAddress: '172.16.40.12',
    details: { channel: 'EMAIL', primary: 'AWS_SES_AP_SE1', failover: 'SENDGRID_FAILOVER' },
  },
  {
    id: 'aud_05',
    timestamp: '24/11/2026 11:05:19',
    actor: 'sec_ops',
    actorRole: 'SECURITY_ADMIN',
    action: 'APP_SUSPENDED',
    resourceType: 'APPLICATION',
    resourceId: 'legacy-eod-reporter',
    summary: 'Tạm khóa quyền gửi của ứng dụng legacy-eod-reporter để nâng cấp xác thực API Key mới.',
    severity: 'WARN',
    ipAddress: '10.24.2.5',
    details: { previousStatus: 'ACTIVE', newStatus: 'SUSPENDED' },
  },
];

export const INITIAL_PROCESS_MAPPINGS: ProcessTriggerMapping[] = [
  {
    id: 'proc_sdd_disbursement',
    processKey: 'SDD',
    processName: 'Giải Ngân Tín Dụng (SDD)',
    triggerEvent: 'ON_DISBURSEMENT_APPROVED',
    linkedTemplateCodes: ['LOAN_APPROVED_EMAIL'],
    exportedVariables: [
      { key: 'processInstanceKey', label: 'Process Instance Key', sourcePath: 'camunda.instance.key', type: 'string', guaranteed: true },
      { key: 'trackingCode', label: 'Mã Hồ Sơ', sourcePath: 'camunda.variables.trackingCode', type: 'string', guaranteed: true },
      { key: 'customerOrg', label: 'Tên Doanh Nghiệp', sourcePath: 'camunda.variables.customerOrg', type: 'string', guaranteed: true },
      { key: 'customerName', label: 'Người Đại Diện', sourcePath: 'camunda.variables.customerName', type: 'string', guaranteed: true },
      { key: 'amount', label: 'Số Tiền Giải Ngân', sourcePath: 'camunda.variables.disbursementAmount', type: 'currency', guaranteed: true },
      { key: 'beneficiaryAccount', label: 'TK Thụ Hưởng', sourcePath: 'camunda.variables.beneficiaryAccount', type: 'string', guaranteed: true },
      { key: 'branchName', label: 'Chi Nhánh Xử Lý', sourcePath: 'camunda.variables.branchName', type: 'string', guaranteed: false },
      { key: 'officerName', label: 'Cán Bộ RM', sourcePath: 'camunda.variables.rmAssigneeName', type: 'string', guaranteed: true },
      { key: 'portalUrl', label: 'Client Portal URL', sourcePath: 'gateway.portalLink', type: 'string', guaranteed: true },
      { key: 'tenantName', label: 'Tenant Scope', sourcePath: 'camunda.tenantId', type: 'string', guaranteed: true },
    ],
  },
  {
    id: 'proc_nclos_docs',
    processKey: 'NCLOS',
    processName: 'Thẩm Định & Bổ Sung Hồ Sơ (NCLOS)',
    triggerEvent: 'ON_DOCS_REQUESTED',
    linkedTemplateCodes: ['ADDITIONAL_DOCS_EMAIL'],
    exportedVariables: [
      { key: 'processInstanceKey', label: 'Process Instance Key', sourcePath: 'camunda.instance.key', type: 'string', guaranteed: true },
      { key: 'trackingCode', label: 'Mã Hồ Sơ', sourcePath: 'camunda.variables.trackingCode', type: 'string', guaranteed: true },
      { key: 'customerName', label: 'Khách Hàng', sourcePath: 'camunda.variables.customerName', type: 'string', guaranteed: true },
      { key: 'customerOrg', label: 'Doanh Nghiệp', sourcePath: 'camunda.variables.customerOrg', type: 'string', guaranteed: true },
      { key: 'officerName', label: 'Cán Bộ Thẩm Định', sourcePath: 'camunda.variables.appraiserName', type: 'string', guaranteed: true },
      { key: 'missingDocsNote', label: 'Chi Tiết Chứng Từ Thiếu', sourcePath: 'camunda.variables.returnReasonNote', type: 'string', guaranteed: true },
      { key: 'portalUrl', label: 'Link Bổ Sung', sourcePath: 'gateway.uploadPortalUrl', type: 'string', guaranteed: true },
      { key: 'tenantName', label: 'Tenant Scope', sourcePath: 'camunda.tenantId', type: 'string', guaranteed: true },
    ],
  },
  {
    id: 'proc_nclos_task_sla',
    processKey: 'NCLOS_TASK',
    processName: 'Điều Phối Tác Vụ & Cảnh Báo SLA',
    triggerEvent: 'ON_TASK_ASSIGNED_OR_SLA_WARN',
    linkedTemplateCodes: ['SLA_WARNING_PUSH', 'TASK_ASSIGNED_INAPP'],
    exportedVariables: [
      { key: 'trackingCode', label: 'Mã Hồ Sơ', sourcePath: 'camunda.variables.trackingCode', type: 'string', guaranteed: true },
      { key: 'processName', label: 'Tên Quy Trình Nghiệp Vụ', sourcePath: 'camunda.definition.name', type: 'string', guaranteed: true },
      { key: 'customerOrg', label: 'Doanh Nghiệp', sourcePath: 'camunda.variables.customerOrg', type: 'string', guaranteed: true },
      { key: 'taskName', label: 'Tên Bước Tác Vụ', sourcePath: 'tasklist.task.name', type: 'string', guaranteed: true },
      { key: 'remainingMinutes', label: 'Số Phút Còn Lại (SLA)', sourcePath: 'sla.timer.remainingMinutes', type: 'number', guaranteed: true },
      { key: 'amount', label: 'Giá Trị Khoản Vay', sourcePath: 'camunda.variables.loanAmount', type: 'currency', guaranteed: true },
      { key: 'queueRole', label: 'Vai Trò Hàng Đợi', sourcePath: 'tasklist.candidateGroup', type: 'string', guaranteed: true },
    ],
  },
  {
    id: 'proc_esign_otp',
    processKey: 'ESIGN_GW',
    processName: 'Xác Thực OTP Ký Số (e-Sign)',
    triggerEvent: 'ON_OTP_CHALLENGE_ISSUED',
    linkedTemplateCodes: ['ESIGN_OTP_SMS'],
    exportedVariables: [
      { key: 'trackingCode', label: 'Mã Hồ Sơ', sourcePath: 'esign.documentRefCode', type: 'string', guaranteed: true },
      { key: 'otpCode', label: 'Mã OTP 6 Số', sourcePath: 'vault.otp.oneTimeCode', type: 'string', guaranteed: true },
      { key: 'ttlSeconds', label: 'Thời Gian Hiệu Lực (s)', sourcePath: 'vault.otp.ttlSeconds', type: 'number', guaranteed: true },
      { key: 'customerPhone', label: 'Số Điện Thoại Khách Hàng', sourcePath: 'crm.contact.mobilePhone', type: 'string', guaranteed: true },
    ],
  },
];

export type MappingEdgeStatus =
  | 'MAPPED'
  | 'MISSING_FROM_CONTEXT'
  | 'UNDECLARED_IN_SCHEMA'
  | 'UNUSED_CONTEXT';

export interface VariableMappingLink {
  id: string;
  variableKey: string;
  processId: string | null;
  processKey: string;
  templateId: string;
  templateCode: string;
  status: MappingEdgeStatus;
  severity: 'OK' | 'WARN' | 'CRITICAL';
  requiredByTemplate: boolean;
  usedInTemplateSource: boolean;
  declaredInTemplateSchema: boolean;
  exportedByProcess: boolean;
  sourcePath?: string;
  guaranteed?: boolean;
  suggestedRemapKey?: string;
  reason: string;
  runtimeImpact: string;
}

export interface VariableDependencyAnalysis {
  links: VariableMappingLink[];
  criticalCount: number;
  warningCount: number;
  healthyCount: number;
  unlinkedTemplates: NotificationTemplate[];
  unusedContextFields: Array<{
    processId: string;
    processKey: string;
    field: ProcessContextExportField;
  }>;
}

const KNOWN_ALIAS_HINTS: Record<string, string> = {
  serviceName: 'processName',
  loanAmount: 'amount',
  userName: 'customerName',
  companyName: 'customerOrg',
  recordCode: 'trackingCode',
  assignee: 'officerName',
};

export function analyzeDependencyMappings(
  templates: NotificationTemplate[],
  processMappings: ProcessTriggerMapping[]
): VariableDependencyAnalysis {
  const links: VariableMappingLink[] = [];
  const unlinkedTemplates: NotificationTemplate[] = [];
  const usedProcessVars = new Set<string>();

  templates.forEach((tpl) => {
    const linkedProcesses = processMappings.filter((pm) =>
      pm.linkedTemplateCodes.includes(tpl.code)
    );

    const parsedTokens = analyzeTemplateTokens(
      [tpl.subject || '', tpl.title || '', tpl.htmlBody, tpl.textBody],
      buildVariablesMapFromTemplate(tpl)
    );
    const parsedMap = new Map(parsedTokens.map((t) => [t.key, t]));
    const declaredMap = new Map(tpl.variables.map((v) => [v.key, v]));

    const allVarKeys = Array.from(
      new Set([...tpl.variables.map((v) => v.key), ...parsedTokens.map((t) => t.key)])
    );

    if (linkedProcesses.length === 0) {
      unlinkedTemplates.push(tpl);
      allVarKeys.forEach((varKey) => {
        const decl = declaredMap.get(varKey);
        const tok = parsedMap.get(varKey);
        const isGlobalCtx = PROCESS_CONTEXT_FIELDS.some((f) => f.key === varKey);

        links.push({
          id: `unlinked::${tpl.id}::${varKey}`,
          variableKey: varKey,
          processId: null,
          processKey: 'UNBOUND_PROCESS',
          templateId: tpl.id,
          templateCode: tpl.code,
          status: 'MISSING_FROM_CONTEXT',
          severity: decl?.required || tok ? 'CRITICAL' : 'WARN',
          requiredByTemplate: Boolean(decl?.required),
          usedInTemplateSource: Boolean(tok),
          declaredInTemplateSchema: Boolean(decl),
          exportedByProcess: false,
          reason: isGlobalCtx
            ? `Template ${tpl.code} chưa gán Process Trigger nào; biến {{${varKey}}} chưa có nguồn BPM runtime.`
            : `Template ${tpl.code} chưa liên kết Process Context và biến {{${varKey}}} không tồn tại trong Context chuẩn.`,
          runtimeImpact: `Khi dispatch từ BPM Engine, {{${varKey}}} có thể bị trống hoặc throw MissingContextBindingException.`,
        });
      });
      return;
    }

    linkedProcesses.forEach((proc) => {
      const exportMap = new Map(proc.exportedVariables.map((f) => [f.key, f]));

      allVarKeys.forEach((varKey) => {
        const decl = declaredMap.get(varKey);
        const tok = parsedMap.get(varKey);
        const exported = exportMap.get(varKey);

        if (exported) {
          usedProcessVars.add(`${proc.id}::${varKey}`);
        }

        const isUsedInSource = Boolean(tok);
        const isDeclared = Boolean(decl);
        const isRequired = Boolean(decl?.required);

        let status: MappingEdgeStatus = 'MAPPED';
        let severity: 'OK' | 'WARN' | 'CRITICAL' = 'OK';
        let reason = `Đã ánh xạ hợp lệ từ ${exported?.sourcePath || proc.processKey} vào ${tpl.code}.`;
        let runtimeImpact = 'Render an toàn ở runtime.';
        let suggestedRemapKey: string | undefined;

        if (!exported) {
          status = 'MISSING_FROM_CONTEXT';
          severity = isRequired || isUsedInSource ? 'CRITICAL' : 'WARN';
          const aliasCandidate = KNOWN_ALIAS_HINTS[varKey];
          if (aliasCandidate && exportMap.has(aliasCandidate)) {
            suggestedRemapKey = aliasCandidate;
          } else {
            const fuzzy = proc.exportedVariables.find(
              (ev) =>
                ev.key.toLowerCase().includes(varKey.toLowerCase()) ||
                varKey.toLowerCase().includes(ev.key.toLowerCase())
            );
            if (fuzzy) suggestedRemapKey = fuzzy.key;
          }

          reason = suggestedRemapKey
            ? `Process ${proc.processKey} không xuất biến {{${varKey}}} (gợi ý trường tương đương: {{${suggestedRemapKey}}}).`
            : `Process ${proc.processKey} (${proc.triggerEvent}) không xuất trường {{${varKey}}} trong payload runtime.`;
          runtimeImpact = isRequired
            ? `Lỗi Runtime nghiêm trọng: Template yêu cầu biến bắt buộc {{${varKey}}}, nhưng payload thực tế bị thiếu.`
            : `Placeholder {{${varKey}}} sẽ bị bỏ trống hoặc hiển thị chuỗi thô khi gửi thông báo.`;
        } else if (!isDeclared && isUsedInSource) {
          status = 'UNDECLARED_IN_SCHEMA';
          severity = 'WARN';
          reason = `Biến {{${varKey}}} có trong mã HTML/Text của ${tpl.code} nhưng chưa khai báo trong Schema hợp đồng biến.`;
          runtimeImpact = 'Thiếu validation kiểu dữ liệu & giá trị fallback mẫu khi Preview / Dry-Run.';
        } else if (exported && !exported.guaranteed && isRequired) {
          status = 'MISSING_FROM_CONTEXT';
          severity = 'WARN';
          reason = `Biến {{${varKey}}} đánh dấu Bắt buộc trong template nhưng nguồn ${proc.processKey} có thể trả null (nullable).`;
          runtimeImpact = 'Có nguy cơ NullPointerException hoặc hiển thị rỗng nếu hồ sơ chưa có dữ liệu nhánh.';
        }

        links.push({
          id: `${proc.id}::${tpl.id}::${varKey}`,
          variableKey: varKey,
          processId: proc.id,
          processKey: proc.processKey,
          templateId: tpl.id,
          templateCode: tpl.code,
          status,
          severity,
          requiredByTemplate: isRequired,
          usedInTemplateSource: isUsedInSource,
          declaredInTemplateSchema: isDeclared,
          exportedByProcess: Boolean(exported),
          sourcePath: exported?.sourcePath,
          guaranteed: exported?.guaranteed,
          suggestedRemapKey,
          reason,
          runtimeImpact,
        });
      });
    });
  });

  const unusedContextFields: VariableDependencyAnalysis['unusedContextFields'] = [];
  processMappings.forEach((proc) => {
    proc.exportedVariables.forEach((field) => {
      if (!usedProcessVars.has(`${proc.id}::${field.key}`)) {
        unusedContextFields.push({
          processId: proc.id,
          processKey: proc.processKey,
          field,
        });
      }
    });
  });

  return {
    links,
    criticalCount: links.filter((l) => l.severity === 'CRITICAL').length,
    warningCount: links.filter((l) => l.severity === 'WARN').length,
    healthyCount: links.filter((l) => l.severity === 'OK').length,
    unlinkedTemplates,
    unusedContextFields,
  };
}

