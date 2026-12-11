/**
 * 轻量且 XSS 安全的 Markdown 渲染器
 * - 先对所有原始文本做 HTML 实体转义，杜绝任意脚本注入
 * - 严格白名单校验链接协议（仅允许 http / https / mailto / 站内相对路径）
 * - 支持标题、列表、粗体/斜体/删除线/行内代码、代码块、表格、GitHub Callouts 与 ::: details 折叠块
 */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    /^https?:\/\//i.test(trimmed) ||
    /^mailto:/i.test(trimmed) ||
    trimmed.startsWith("/")
  ) {
    return trimmed.replace(/"/g, "%22");
  }
  return null;
}

function renderInline(raw: string): string {
  const escaped = escapeHtml(raw);
  const codePlaceholders: string[] = [];

  // 先提取行内代码避免内部符号被格式化
  let out = escaped.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(`<code>${code}</code>`);
    return `@@CODE_${idx}@@`;
  });

  // 链接 [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label: string, url: string) => {
    const safe = sanitizeUrl(url);
    if (!safe) return label;
    return `<a href="${safe}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  // 粗体 / 删除线 / 斜体
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");

  out = out.replace(/@@CODE_(\d+)@@/g, (_m, idx) => codePlaceholders[Number(idx)] || "");
  return out;
}

const CALLOUT_LABELS: Record<string, { cls: string; title: string }> = {
  NOTE: { cls: "neo-callout-note", title: "Note" },
  TIP: { cls: "neo-callout-tip", title: "Tip" },
  WARNING: { cls: "neo-callout-warning", title: "Warning" },
  IMPORTANT: { cls: "neo-callout-important", title: "Important" },
  CAUTION: { cls: "neo-callout-caution", title: "Caution" },
};

export function renderSafeMarkdown(markdown: string): string {
  if (!markdown || !markdown.trim()) return "";

  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 空行
    if (!line.trim()) {
      i++;
      continue;
    }

    // 围栏代码块 ```
    if (line.trim().startsWith("```")) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      html.push(`<pre><code>${escapeHtml(codeLines.join("\n"))}</code></pre>`);
      continue;
    }

    // 折叠块 ::: details 标题
    const detailsMatch = line.trim().match(/^:::\s*details\s*(.*)$/i);
    if (detailsMatch) {
      const summary = detailsMatch[1].trim() || "展开详情";
      const innerLines: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") {
        innerLines.push(lines[i]);
        i++;
      }
      i++; // skip closing :::
      html.push(
        `<details><summary>${renderInline(summary)}</summary><div class="mt-2">${renderSafeMarkdown(
          innerLines.join("\n")
        )}</div></details>`
      );
      continue;
    }

    // 标题 h1-h3
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      html.push(`<h${level}>${renderInline(headingMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    // 分隔线
    if (/^(-{3,}|\*{3,})$/.test(line.trim())) {
      html.push('<hr class="my-3 border-(--accent-4)/50" />');
      i++;
      continue;
    }

    // 引用 / GitHub Callout
    if (line.trim().startsWith(">")) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      const calloutMatch = quoteLines[0]?.match(/^\[!(NOTE|TIP|WARNING|IMPORTANT|CAUTION)\]$/i);
      if (calloutMatch) {
        const meta = CALLOUT_LABELS[calloutMatch[1].toUpperCase()];
        const body = quoteLines
          .slice(1)
          .map((l) => `<p>${renderInline(l)}</p>`)
          .join("");
        html.push(
          `<div class="neo-callout ${meta.cls}"><div class="neo-callout-title">${meta.title}</div>${body}</div>`
        );
      } else {
        html.push(
          `<blockquote>${quoteLines.map((l) => `<p>${renderInline(l)}</p>`).join("")}</blockquote>`
        );
      }
      continue;
    }

    // GFM 表格
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])
    ) {
      const parseCells = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((c) => renderInline(c.trim()));

      const headers = parseCells(line);
      i += 2;
      const bodyRows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        bodyRows.push(parseCells(lines[i]));
        i++;
      }
      html.push(
        `<table><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${bodyRows
          .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`
      );
      continue;
    }

    // 无序列表
    if (/^\s*[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(renderInline(lines[i].replace(/^\s*[-*+]\s+/, "")));
        i++;
      }
      html.push(`<ul>${items.map((it) => `<li>${it}</li>`).join("")}</ul>`);
      continue;
    }

    // 有序列表
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(renderInline(lines[i].replace(/^\s*\d+\.\s+/, "")));
        i++;
      }
      html.push(`<ol>${items.map((it) => `<li>${it}</li>`).join("")}</ol>`);
      continue;
    }

    // 普通段落
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^(#{1,3}\s|```|:::|>|\s*[-*+]\s|\s*\d+\.\s|-{3,}$|\*{3,}$)/.test(
        lines[i].trim()
      )
    ) {
      paraLines.push(renderInline(lines[i]));
      i++;
    }
    html.push(`<p>${paraLines.join("<br />")}</p>`);
  }

  return html.join("");
}
