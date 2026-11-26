export type DiagnosticSeverity = 'error' | 'warning';
export type TemplateSourceTarget = 'subject' | 'html' | 'text';

export interface TemplateDiagnosticQuickFix {
  label: string;
  replaceStart: number;
  replaceEnd: number;
  replacement: string;
}

export interface TemplateDiagnostic {
  id: string;
  source: TemplateSourceTarget;
  sourceLabel: string;
  severity: DiagnosticSeverity;
  code:
    | 'UNCLOSED_MUSTACHE'
    | 'UNEXPECTED_CLOSE_MUSTACHE'
    | 'BRACE_COUNT_MISMATCH'
    | 'EMPTY_EXPRESSION'
    | 'UNCLOSED_BLOCK'
    | 'UNEXPECTED_CLOSING_BLOCK'
    | 'MISMATCHED_CLOSING_BLOCK'
    | 'ORPHAN_ELSE'
    | 'DUPLICATE_ELSE'
    | 'INVALID_HELPER'
    | 'MISSING_HELPER_ARG'
    | 'INVALID_EXPRESSION_SYNTAX'
    | 'UNCLOSED_HTML_TAG'
    | 'MISMATCHED_HTML_TAG'
    | 'UNEXPECTED_HTML_CLOSE_TAG';
  message: string;
  line: number;
  column: number;
  offsetStart: number;
  offsetEnd: number;
  lineSnippet: string;
  tokenText: string;
  suggestion?: string;
  quickFix?: TemplateDiagnosticQuickFix;
}

export interface TemplateDiagnosticReport {
  diagnostics: TemplateDiagnostic[];
  errorCount: number;
  warningCount: number;
  bySource: Record<TemplateSourceTarget, TemplateDiagnostic[]>;
}

const SUPPORTED_BLOCK_HELPERS = new Set(['if', 'unless', 'each', 'with']);
const SUPPORTED_INLINE_HELPERS = new Set([
  'lookup',
  'log',
  'eq',
  'ne',
  'gt',
  'lt',
  'gte',
  'lte',
  'and',
  'or',
  'not',
  'formatCurrency',
  'formatDate',
]);

const HTML_VOID_ELEMENTS = new Set([
  'area',
  'base',
  'br',
  'col',
  'embed',
  'hr',
  'img',
  'input',
  'link',
  'meta',
  'param',
  'source',
  'track',
  'wbr',
]);

function buildLineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\n') {
      starts.push(i + 1);
    }
  }
  return starts;
}

function getLineCol(
  text: string,
  lineStarts: number[],
  offset: number
): { line: number; column: number; lineSnippet: string } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lineStarts[mid] <= clamped) {
      if (mid === lineStarts.length - 1 || lineStarts[mid + 1] > clamped) {
        const lineStart = lineStarts[mid];
        const nextNewline = text.indexOf('\n', lineStart);
        const lineEnd = nextNewline === -1 ? text.length : nextNewline;
        return {
          line: mid + 1,
          column: clamped - lineStart + 1,
          lineSnippet: text.slice(lineStart, lineEnd),
        };
      }
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return { line: 1, column: 1, lineSnippet: '' };
}

function validateHandlebarsSource(
  text: string,
  source: TemplateSourceTarget,
  sourceLabel: string
): TemplateDiagnostic[] {
  if (!text) return [];

  const diagnostics: TemplateDiagnostic[] = [];
  const lineStarts = buildLineStarts(text);
  const blockStack: Array<{
    name: string;
    line: number;
    column: number;
    offsetStart: number;
    offsetEnd: number;
    hasElse: boolean;
  }> = [];

  let i = 0;
  const len = text.length;

  const pushDiag = (
    partial: Omit<TemplateDiagnostic, 'id' | 'source' | 'sourceLabel' | 'line' | 'column' | 'lineSnippet'>
  ) => {
    const { line, column, lineSnippet } = getLineCol(text, lineStarts, partial.offsetStart);
    diagnostics.push({
      id: `${source}-${partial.code}-${partial.offsetStart}-${diagnostics.length}`,
      source,
      sourceLabel,
      line,
      column,
      lineSnippet,
      ...partial,
    });
  };

  while (i < len) {
    // 1. Check Handlebars comments {{!-- ... --}} or {{! ... }}
    if (text.startsWith('{{!--', i)) {
      const closeIdx = text.indexOf('--}}', i + 5);
      if (closeIdx === -1) {
        pushDiag({
          severity: 'error',
          code: 'UNCLOSED_MUSTACHE',
          message: 'Comment Handlebars "{{!--" chưa có thẻ đóng "--}}".',
          offsetStart: i,
          offsetEnd: Math.min(len, i + 5),
          tokenText: '{{!--',
          suggestion: 'Thêm "--}}" để đóng comment Handlebars.',
          quickFix: {
            label: 'Đóng comment --}}',
            replaceStart: len,
            replaceEnd: len,
            replacement: '--}}',
          },
        });
        break;
      }
      i = closeIdx + 4;
      continue;
    }

    if (text.startsWith('{{!', i)) {
      const closeIdx = text.indexOf('}}', i + 3);
      if (closeIdx === -1) {
        pushDiag({
          severity: 'error',
          code: 'UNCLOSED_MUSTACHE',
          message: 'Comment Handlebars "{{!" chưa có thẻ đóng "}}".',
          offsetStart: i,
          offsetEnd: Math.min(len, i + 3),
          tokenText: '{{!',
          quickFix: {
            label: 'Đóng comment }}',
            replaceStart: len,
            replaceEnd: len,
            replacement: '}}',
          },
        });
        break;
      }
      i = closeIdx + 2;
      continue;
    }

    // 2. Check opening {{ or {{{
    if (text[i] === '{' && text[i + 1] === '{') {
      const isTripleOpen = text[i + 2] === '{';
      const openLen = isTripleOpen ? 3 : 2;
      const openStart = i;
      const exprStart = i + openLen;

      // Scan forward until matching '}}', next '{{', or newline/EOF
      let j = exprStart;
      let foundClose = false;
      let isTripleClose = false;

      while (j < len) {
        if (text[j] === '}' && text[j + 1] === '}') {
          foundClose = true;
          isTripleClose = text[j + 2] === '}';
          break;
        }
        // If another '{{' starts before closing, previous mustache was left unclosed
        if (text[j] === '{' && text[j + 1] === '{') {
          break;
        }
        // Disallow unclosed expression bleeding across blank lines
        if (text[j] === '\n') {
          break;
        }
        j++;
      }

      if (!foundClose) {
        const snippetEnd = Math.min(j, openStart + 32);
        const tokenText = text.slice(openStart, snippetEnd);
        const closeNeeded = isTripleOpen ? '}}}' : '}}';
        const insertPoint = j;
        pushDiag({
          severity: 'error',
          code: 'UNCLOSED_MUSTACHE',
          message: `Biểu thức "${tokenText.trim()}" thiếu thẻ đóng "${closeNeeded}".`,
          offsetStart: openStart,
          offsetEnd: snippetEnd,
          tokenText,
          suggestion: `Bổ sung "${closeNeeded}" sau tên biến hoặc biểu thức.`,
          quickFix: {
            label: `Thêm ${closeNeeded}`,
            replaceStart: insertPoint,
            replaceEnd: insertPoint,
            replacement: closeNeeded,
          },
        });
        i = Math.max(openStart + openLen, j);
        continue;
      }

      const closeLen = isTripleClose ? 3 : 2;
      const closeStart = j;
      const exprEnd = j + closeLen;
      const fullToken = text.slice(openStart, exprEnd);
      const rawExpr = text.slice(exprStart, closeStart);
      const trimmed = rawExpr.trim();

      if (isTripleOpen !== isTripleClose) {
        pushDiag({
          severity: 'error',
          code: 'BRACE_COUNT_MISMATCH',
          message: isTripleOpen
            ? `Thẻ mở 3 ngoặc "{{{" nhưng chỉ đóng 2 ngoặc "}}" tại "${fullToken}".`
            : `Thẻ mở 2 ngoặc "{{" nhưng đóng tới 3 ngoặc "}}}" tại "${fullToken}".`,
          offsetStart: openStart,
          offsetEnd: exprEnd,
          tokenText: fullToken,
          suggestion: isTripleOpen ? 'Đổi phần đóng thành "}}}".' : 'Bỏ bớt 1 dấu "}" ở cuối.',
          quickFix: {
            label: isTripleOpen ? 'Đổi thành {{{...}}}' : 'Chuẩn hóa thành {{...}}',
            replaceStart: openStart,
            replaceEnd: exprEnd,
            replacement: isTripleOpen ? `{{{${rawExpr}}}}` : `{{${rawExpr}}}`,
          },
        });
      }

      if (!trimmed) {
        pushDiag({
          severity: 'error',
          code: 'EMPTY_EXPRESSION',
          message: `Biểu thức Handlebars rỗng "${fullToken}" không có tên biến.`,
          offsetStart: openStart,
          offsetEnd: exprEnd,
          tokenText: fullToken,
          suggestion: 'Nhập tên biến Context hợp lệ hoặc xóa cặp ngoặc trống.',
          quickFix: {
            label: 'Xóa thẻ rỗng',
            replaceStart: openStart,
            replaceEnd: exprEnd,
            replacement: '',
          },
        });
        i = exprEnd;
        continue;
      }

      // 3. Validate block open {{#...}}
      if (trimmed.startsWith('#')) {
        const afterHash = trimmed.slice(1).trim();
        const match = afterHash.match(/^([a-zA-Z0-9_$-]+)(?:\s+([\s\S]*))?$/);
        const helperName = match?.[1] || '';
        const helperArgs = match?.[2]?.trim() || '';
        const lc = getLineCol(text, lineStarts, openStart);

        if (!helperName) {
          pushDiag({
            severity: 'error',
            code: 'INVALID_HELPER',
            message: `Cú pháp mở block "${fullToken}" thiếu tên helper sau dấu "#".`,
            offsetStart: openStart,
            offsetEnd: exprEnd,
            tokenText: fullToken,
            suggestion: 'Ví dụ đúng: {{#if branchName}}...{{/if}}.',
          });
        } else {
          if (!SUPPORTED_BLOCK_HELPERS.has(helperName)) {
            pushDiag({
              severity: 'error',
              code: 'INVALID_HELPER',
              message: `Helper block "#${helperName}" không được Notification Engine hỗ trợ.`,
              offsetStart: openStart,
              offsetEnd: exprEnd,
              tokenText: fullToken,
              suggestion: 'Các block helper hợp lệ gồm: #if, #unless, #each, #with.',
            });
          }
          if (!helperArgs) {
            pushDiag({
              severity: 'error',
              code: 'MISSING_HELPER_ARG',
              message: `Block "{{#${helperName}}}" thiếu biến điều kiện hoặc tham số phía sau.`,
              offsetStart: openStart,
              offsetEnd: exprEnd,
              tokenText: fullToken,
              suggestion: `Truyền tên biến điều kiện, ví dụ: {{#${helperName} branchName}}.`,
            });
          }
          blockStack.push({
            name: helperName,
            line: lc.line,
            column: lc.column,
            offsetStart: openStart,
            offsetEnd: exprEnd,
            hasElse: false,
          });
        }
      }
      // 4. Validate block close {{/...}}
      else if (trimmed.startsWith('/')) {
        const closeName = trimmed.slice(1).trim();
        if (!closeName) {
          pushDiag({
            severity: 'error',
            code: 'INVALID_HELPER',
            message: `Thẻ đóng block "${fullToken}" thiếu tên helper sau dấu "/".`,
            offsetStart: openStart,
            offsetEnd: exprEnd,
            tokenText: fullToken,
          });
        } else if (blockStack.length === 0) {
          pushDiag({
            severity: 'error',
            code: 'UNEXPECTED_CLOSING_BLOCK',
            message: `Thẻ đóng "{{/${closeName}}}" thừa vì không có thẻ mở "{{#${closeName}}}" tương ứng.`,
            offsetStart: openStart,
            offsetEnd: exprEnd,
            tokenText: fullToken,
            suggestion: `Xóa "{{/${closeName}}}" hoặc bổ sung "{{#${closeName} ...}}" phía trước.`,
            quickFix: {
              label: `Xóa {{/${closeName}}} thừa`,
              replaceStart: openStart,
              replaceEnd: exprEnd,
              replacement: '',
            },
          });
        } else {
          const top = blockStack[blockStack.length - 1];
          if (top.name === closeName) {
            blockStack.pop();
          } else {
            // Look deeper in stack to see if inner blocks were left unclosed
            let matchIdx = -1;
            for (let k = blockStack.length - 2; k >= 0; k--) {
              if (blockStack[k].name === closeName) {
                matchIdx = k;
                break;
              }
            }
            if (matchIdx !== -1) {
              while (blockStack.length - 1 > matchIdx) {
                const unclosed = blockStack.pop()!;
                pushDiag({
                  severity: 'error',
                  code: 'UNCLOSED_BLOCK',
                  message: `Khối "{{#${unclosed.name}}}" (dòng ${unclosed.line}) bị bỏ quên chưa đóng trước "{{/${closeName}}}".`,
                  offsetStart: unclosed.offsetStart,
                  offsetEnd: unclosed.offsetEnd,
                  tokenText: `{{#${unclosed.name}}}`,
                  suggestion: `Chèn "{{/${unclosed.name}}}" trước "{{/${closeName}}}".`,
                  quickFix: {
                    label: `Chèn {{/${unclosed.name}}}`,
                    replaceStart: openStart,
                    replaceEnd: openStart,
                    replacement: `{{/${unclosed.name}}}`,
                  },
                });
              }
              blockStack.pop();
            } else {
              pushDiag({
                severity: 'error',
                code: 'MISMATCHED_CLOSING_BLOCK',
                message: `Thẻ đóng "{{/${closeName}}}" không khớp với khối đang mở "{{#${top.name}}}" ở dòng ${top.line}.`,
                offsetStart: openStart,
                offsetEnd: exprEnd,
                tokenText: fullToken,
                suggestion: `Đổi thẻ đóng thành "{{/${top.name}}}".`,
                quickFix: {
                  label: `Đổi thành {{/${top.name}}}`,
                  replaceStart: openStart,
                  replaceEnd: exprEnd,
                  replacement: `{{/${top.name}}}`,
                },
              });
              blockStack.pop();
            }
          }
        }
      }
      // 5. Validate {{else}} or {{else if ...}}
      else if (trimmed === 'else' || /^else\s+/.test(trimmed)) {
        if (blockStack.length === 0) {
          pushDiag({
            severity: 'error',
            code: 'ORPHAN_ELSE',
            message: `Thẻ "${fullToken}" nằm ngoài khối điều kiện {{#if}} hoặc {{#unless}}.`,
            offsetStart: openStart,
            offsetEnd: exprEnd,
            tokenText: fullToken,
            suggestion: 'Chỉ sử dụng {{else}} bên trong khối {{#if}}...{{/if}} hoặc {{#unless}}...{{/unless}}.',
            quickFix: {
              label: 'Xóa {{else}} thừa',
              replaceStart: openStart,
              replaceEnd: exprEnd,
              replacement: '',
            },
          });
        } else {
          const top = blockStack[blockStack.length - 1];
          if (trimmed === 'else') {
            if (top.hasElse) {
              pushDiag({
                severity: 'error',
                code: 'DUPLICATE_ELSE',
                message: `Khối "{{#${top.name}}}" (dòng ${top.line}) đã có nhánh {{else}} trước đó.`,
                offsetStart: openStart,
                offsetEnd: exprEnd,
                tokenText: fullToken,
              });
            } else {
              top.hasElse = true;
            }
          } else {
            // Check {{else if <condition>}}
            const elseIfMatch = trimmed.match(/^else\s+if(?:\s+(.*))?$/);
            if (!elseIfMatch) {
              pushDiag({
                severity: 'error',
                code: 'INVALID_HELPER',
                message: `Cú pháp "${fullToken}" không hợp lệ sau "else".`,
                offsetStart: openStart,
                offsetEnd: exprEnd,
                tokenText: fullToken,
                suggestion: 'Sử dụng "{{else}}" hoặc "{{else if conditionVar}}".',
              });
            } else if (!elseIfMatch[1] || !elseIfMatch[1].trim()) {
              pushDiag({
                severity: 'error',
                code: 'MISSING_HELPER_ARG',
                message: `Nhánh "${fullToken}" thiếu biến điều kiện sau "else if".`,
                offsetStart: openStart,
                offsetEnd: exprEnd,
                tokenText: fullToken,
              });
            }
          }
        }
      }
      // 6. Validate scalar variable or inline helper {{var}} / {{helper arg}}
      else {
        const parts = trimmed.split(/\s+/);
        if (parts.length === 1) {
          const ident = parts[0];
          if (SUPPORTED_BLOCK_HELPERS.has(ident)) {
            pushDiag({
              severity: 'error',
              code: 'INVALID_HELPER',
              message: `Helper "${ident}" thiếu ký tự "#" ở đầu (phải viết là {{#${ident} ...}}).`,
              offsetStart: openStart,
              offsetEnd: exprEnd,
              tokenText: fullToken,
              suggestion: `Sửa thành "{{#${ident} conditionVar}}".`,
            });
          } else if (!/^[a-zA-Z_@][a-zA-Z0-9_.-]*$/.test(ident)) {
            pushDiag({
              severity: 'error',
              code: 'INVALID_EXPRESSION_SYNTAX',
              message: `Tên biến "${ident}" trong "${fullToken}" không đúng định dạng định danh.`,
              offsetStart: openStart,
              offsetEnd: exprEnd,
              tokenText: fullToken,
              suggestion: 'Tên biến chỉ được bắt đầu bằng chữ cái hoặc "_" và gồm chữ, số, "_", ".", "-".',
            });
          }
        } else {
          const head = parts[0];
          if (SUPPORTED_BLOCK_HELPERS.has(head)) {
            pushDiag({
              severity: 'error',
              code: 'INVALID_HELPER',
              message: `Block helper "${head}" thiếu tiền tố "#" — phải viết là "{{#${trimmed}}}".`,
              offsetStart: openStart,
              offsetEnd: exprEnd,
              tokenText: fullToken,
              suggestion: `Thêm "#" trước "${head}".`,
              quickFix: {
                label: `Sửa thành {{#${trimmed}}}`,
                replaceStart: openStart,
                replaceEnd: exprEnd,
                replacement: `{{#${trimmed}}}`,
              },
            });
          } else if (!SUPPORTED_INLINE_HELPERS.has(head)) {
            pushDiag({
              severity: 'error',
              code: 'INVALID_HELPER',
              message: `Helper "${head}" không hợp lệ hoặc biến "${trimmed}" chứa khoảng trắng.`,
              offsetStart: openStart,
              offsetEnd: exprEnd,
              tokenText: fullToken,
              suggestion:
                'Dùng camelCase không khoảng trắng (vd: {{customerName}}) hoặc helper hợp lệ (formatCurrency, formatDate, eq).',
            });
          }
        }
      }

      i = exprEnd;
      continue;
    }

    // 7. Stray closing }} or }}} outside any opening {{
    if (text[i] === '}' && text[i + 1] === '}') {
      const isTriple = text[i + 2] === '}';
      const tokLen = isTriple ? 3 : 2;
      const tokenText = text.slice(i, i + tokLen);
      pushDiag({
        severity: 'error',
        code: 'UNEXPECTED_CLOSE_MUSTACHE',
        message: `Phát hiện thẻ đóng "${tokenText}" thừa không có "{{" mở trước đó.`,
        offsetStart: i,
        offsetEnd: i + tokLen,
        tokenText,
        suggestion: `Xóa "${tokenText}" thừa hoặc bổ sung "{{" ở đầu biến.`,
        quickFix: {
          label: `Xóa "${tokenText}" thừa`,
          replaceStart: i,
          replaceEnd: i + tokLen,
          replacement: '',
        },
      });
      i += tokLen;
      continue;
    }

    i++;
  }

  // 8. Report any remaining unclosed blocks at EOF
  while (blockStack.length > 0) {
    const unclosed = blockStack.pop()!;
    pushDiag({
      severity: 'error',
      code: 'UNCLOSED_BLOCK',
      message: `Khối "{{#${unclosed.name}}}" mở tại dòng ${unclosed.line} thiếu thẻ đóng "{{/${unclosed.name}}}".`,
      offsetStart: unclosed.offsetStart,
      offsetEnd: unclosed.offsetEnd,
      tokenText: `{{#${unclosed.name}}}`,
      suggestion: `Thêm "{{/${unclosed.name}}}" để kết thúc khối điều kiện.`,
      quickFix: {
        label: `Thêm {{/${unclosed.name}}} ở cuối`,
        replaceStart: len,
        replaceEnd: len,
        replacement: `{{/${unclosed.name}}}`,
      },
    });
  }

  // 9. Optional structural HTML tag balance check for HTML bodies containing markup
  if (source === 'html' && /<[a-zA-Z]/.test(text)) {
    const htmlDiagnostics = validateHtmlTags(text, lineStarts);
    diagnostics.push(...htmlDiagnostics);
  }

  return diagnostics;
}

function validateHtmlTags(text: string, lineStarts: number[]): TemplateDiagnostic[] {
  const diagnostics: TemplateDiagnostic[] = [];
  const stack: Array<{ tag: string; line: number; offsetStart: number; offsetEnd: number }> = [];
  const len = text.length;
  let i = 0;

  const pushHtmlDiag = (
    partial: Omit<TemplateDiagnostic, 'id' | 'source' | 'sourceLabel' | 'line' | 'column' | 'lineSnippet'>
  ) => {
    const { line, column, lineSnippet } = getLineCol(text, lineStarts, partial.offsetStart);
    diagnostics.push({
      id: `html-${partial.code}-${partial.offsetStart}-${diagnostics.length}`,
      source: 'html',
      sourceLabel: 'HTML / Handlebars Body',
      line,
      column,
      lineSnippet,
      ...partial,
    });
  };

  while (i < len) {
    // Skip Handlebars tokens so conditionals/expressions don't interfere
    if (text[i] === '{' && text[i + 1] === '{') {
      const closeIdx = text.indexOf('}}', i + 2);
      i = closeIdx === -1 ? len : closeIdx + 2;
      continue;
    }

    // Skip HTML comments
    if (text.startsWith('<!--', i)) {
      const endComment = text.indexOf('-->', i + 4);
      i = endComment === -1 ? len : endComment + 3;
      continue;
    }

    // Skip <!DOCTYPE ...>
    if (text.startsWith('<!', i)) {
      const endDecl = text.indexOf('>', i + 2);
      i = endDecl === -1 ? len : endDecl + 1;
      continue;
    }

    if (text[i] === '<') {
      // Closing tag </tagName>
      const closeMatch = text.slice(i).match(/^<\/([a-zA-Z][a-zA-Z0-9-]*)\s*>/);
      if (closeMatch) {
        const tag = closeMatch[1].toLowerCase();
        const tagEnd = i + closeMatch[0].length;
        if (HTML_VOID_ELEMENTS.has(tag)) {
          i = tagEnd;
          continue;
        }
        if (stack.length === 0) {
          pushHtmlDiag({
            severity: 'warning',
            code: 'UNEXPECTED_HTML_CLOSE_TAG',
            message: `Thẻ đóng HTML "</${tag}>" không có thẻ mở "<${tag}>" tương ứng.`,
            offsetStart: i,
            offsetEnd: tagEnd,
            tokenText: closeMatch[0],
            quickFix: {
              label: `Xóa </${tag}> thừa`,
              replaceStart: i,
              replaceEnd: tagEnd,
              replacement: '',
            },
          });
        } else {
          const top = stack[stack.length - 1];
          if (top.tag === tag) {
            stack.pop();
          } else {
            let matchIdx = -1;
            for (let k = stack.length - 2; k >= 0; k--) {
              if (stack[k].tag === tag) {
                matchIdx = k;
                break;
              }
            }
            if (matchIdx !== -1) {
              while (stack.length - 1 > matchIdx) {
                const unclosed = stack.pop()!;
                pushHtmlDiag({
                  severity: 'warning',
                  code: 'UNCLOSED_HTML_TAG',
                  message: `Thẻ HTML "<${unclosed.tag}>" (dòng ${unclosed.line}) chưa được đóng trước "</${tag}>".`,
                  offsetStart: unclosed.offsetStart,
                  offsetEnd: unclosed.offsetEnd,
                  tokenText: `<${unclosed.tag}>`,
                  quickFix: {
                    label: `Chèn </${unclosed.tag}>`,
                    replaceStart: i,
                    replaceEnd: i,
                    replacement: `</${unclosed.tag}>`,
                  },
                });
              }
              stack.pop();
            } else {
              pushHtmlDiag({
                severity: 'warning',
                code: 'MISMATCHED_HTML_TAG',
                message: `Thẻ đóng "</${tag}>" không khớp với "<${top.tag}>" (dòng ${top.line}).`,
                offsetStart: i,
                offsetEnd: tagEnd,
                tokenText: closeMatch[0],
                quickFix: {
                  label: `Đổi thành </${top.tag}>`,
                  replaceStart: i,
                  replaceEnd: tagEnd,
                  replacement: `</${top.tag}>`,
                },
              });
              stack.pop();
            }
          }
        }
        i = tagEnd;
        continue;
      }

      // Opening tag <tagName ...>
      const openMatch = text.slice(i).match(/^<([a-zA-Z][a-zA-Z0-9-]*)(\s[^>]*?)?(\/?)>/);
      if (openMatch) {
        const tag = openMatch[1].toLowerCase();
        const isSelfClosing = openMatch[3] === '/';
        const tagEnd = i + openMatch[0].length;

        // Skip <style>...</style> and <script>...</script> internals
        if (!isSelfClosing && (tag === 'style' || tag === 'script')) {
          const closeTagRegex = new RegExp(`</${tag}\\s*>`, 'i');
          const rest = text.slice(tagEnd);
          const endMatch = closeTagRegex.exec(rest);
          i = endMatch ? tagEnd + endMatch.index + endMatch[0].length : len;
          continue;
        }

        if (!isSelfClosing && !HTML_VOID_ELEMENTS.has(tag)) {
          const lc = getLineCol(text, lineStarts, i);
          stack.push({
            tag,
            line: lc.line,
            offsetStart: i,
            offsetEnd: tagEnd,
          });
        }
        i = tagEnd;
        continue;
      }
    }
    i++;
  }

  while (stack.length > 0) {
    const unclosed = stack.pop()!;
    pushHtmlDiag({
      severity: 'warning',
      code: 'UNCLOSED_HTML_TAG',
      message: `Thẻ HTML "<${unclosed.tag}>" mở tại dòng ${unclosed.line} chưa có thẻ đóng "</${unclosed.tag}>".`,
      offsetStart: unclosed.offsetStart,
      offsetEnd: unclosed.offsetEnd,
      tokenText: `<${unclosed.tag}>`,
      quickFix: {
        label: `Thêm </${unclosed.tag}> ở cuối`,
        replaceStart: len,
        replaceEnd: len,
        replacement: `</${unclosed.tag}>`,
      },
    });
  }

  return diagnostics;
}

export function diagnoseTemplateSources(sources: {
  subjectOrTitle: string;
  subjectLabel?: string;
  htmlBody: string;
  textBody: string;
}): TemplateDiagnosticReport {
  const subjectDiags = validateHandlebarsSource(
    sources.subjectOrTitle,
    'subject',
    sources.subjectLabel || 'Subject / Title'
  );
  const htmlDiags = validateHandlebarsSource(
    sources.htmlBody,
    'html',
    'HTML / Handlebars Body'
  );
  const textDiags = validateHandlebarsSource(
    sources.textBody,
    'text',
    'Plain Text Body'
  );

  const diagnostics = [...subjectDiags, ...htmlDiags, ...textDiags];

  return {
    diagnostics,
    errorCount: diagnostics.filter((d) => d.severity === 'error').length,
    warningCount: diagnostics.filter((d) => d.severity === 'warning').length,
    bySource: {
      subject: subjectDiags,
      html: htmlDiags,
      text: textDiags,
    },
  };
}
