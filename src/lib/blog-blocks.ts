export type BlogBlock =
  | { id: string; type: "heading"; level: "h2" | "h3" | "h4"; text: string }
  | { id: string; type: "paragraph"; html: string; allBold?: boolean }
  | { id: string; type: "image"; url: string; alt: string; caption: string }
  | { id: string; type: "list"; style: "ul" | "ol"; items: string[] }
  | { id: string; type: "quote"; html: string }
  | { id: string; type: "divider" };

export function createBlockId(): string {
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultBlock(type: BlogBlock["type"]): BlogBlock {
  const id = createBlockId();
  switch (type) {
    case "heading":
      return { id, type: "heading", level: "h2", text: "" };
    case "paragraph":
      return { id, type: "paragraph", html: "", allBold: false };
    case "image":
      return { id, type: "image", url: "", alt: "", caption: "" };
    case "list":
      return { id, type: "list", style: "ul", items: [""] };
    case "quote":
      return { id, type: "quote", html: "" };
    case "divider":
      return { id, type: "divider" };
  }
}

function escapeHtmlAttr(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtmlText(val: string): string {
  return val
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function sanitizeBlogHtml(html: string): string {
  if (!html) return "";
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/on\w+="[^"]*"/gi, "")
    .replace(/on\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "")
    .replace(/vbscript:/gi, "")
    .replace(/data:text\/html/gi, "");
}

/**
 * Normalizes plain text newlines into <br /> while preserving safe inline HTML tags
 * (<strong>, <b>, <em>, <i>, <u>, <a>, <br>).
 */
function formatInlineHtml(raw: string, forceAllBold = false): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  const withBreaks = trimmed.replace(/\r\n|\r/g, "\n").replace(/\n/g, "<br />");
  const safe = sanitizeBlogHtml(withBreaks);
  if (forceAllBold && !/^<(strong|b)\b[\s\S]*<\/\1>$/i.test(safe)) {
    return `<strong>${safe}</strong>`;
  }
  return safe;
}

/**
 * Serializes ordered BlogBlocks into semantic HTML matching homopathic's `.blog-prose` styles.
 */
export function blocksToHtml(blocks: BlogBlock[]): string {
  const parts: string[] = [];

  for (const block of blocks) {
    if (block.type === "heading") {
      const text = block.text.trim();
      if (!text) continue;
      parts.push(`<${block.level}>${escapeHtmlText(text)}</${block.level}>`);
    } else if (block.type === "paragraph") {
      const body = formatInlineHtml(block.html, Boolean(block.allBold));
      if (!body) continue;
      parts.push(`<p>${body}</p>`);
    } else if (block.type === "image") {
      const url = block.url.trim();
      if (!url) continue;
      const alt = escapeHtmlAttr(block.alt.trim() || "Blog illustration");
      const safeSrc = escapeHtmlAttr(url);
      const caption = block.caption.trim();
      if (caption) {
        parts.push(
          `<figure><img src="${safeSrc}" alt="${alt}" /><figcaption>${escapeHtmlText(caption)}</figcaption></figure>`,
        );
      } else {
        parts.push(`<img src="${safeSrc}" alt="${alt}" />`);
      }
    } else if (block.type === "list") {
      const validItems = block.items.map((item) => formatInlineHtml(item)).filter(Boolean);
      if (validItems.length === 0) continue;
      const liHtml = validItems.map((item) => `  <li>${item}</li>`).join("\n");
      parts.push(`<${block.style}>\n${liHtml}\n</${block.style}>`);
    } else if (block.type === "quote") {
      const body = formatInlineHtml(block.html);
      if (!body) continue;
      parts.push(`<blockquote><p>${body}</p></blockquote>`);
    } else if (block.type === "divider") {
      parts.push("<hr />");
    }
  }

  return parts.join("\n\n");
}

function innerHtmlWithNewlines(el: Element): string {
  return el.innerHTML
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\u00a0/g, " ")
    .trim();
}

/**
 * Parses saved blog HTML (or plain text) back into reorderable BlogBlock[] for editing.
 */
export function htmlToBlocks(rawContent?: string): BlogBlock[] {
  const content = (rawContent || "").trim();
  if (!content) {
    return [createDefaultBlock("paragraph")];
  }

  const hasHtml = /<[a-z][\s\S]*>/i.test(content);
  if (!hasHtml) {
    return content
      .split(/\n{2,}/)
      .map((para) => para.trim())
      .filter(Boolean)
      .map((para) => {
        if (para.startsWith("### ")) {
          return { id: createBlockId(), type: "heading" as const, level: "h3" as const, text: para.slice(4).trim() };
        }
        if (para.startsWith("## ")) {
          return { id: createBlockId(), type: "heading" as const, level: "h2" as const, text: para.slice(3).trim() };
        }
        if (para.startsWith("# ")) {
          return { id: createBlockId(), type: "heading" as const, level: "h2" as const, text: para.slice(2).trim() };
        }
        return { id: createBlockId(), type: "paragraph" as const, html: para, allBold: false };
      });
  }

  if (typeof DOMParser === "undefined") {
    return [{ id: createBlockId(), type: "paragraph", html: content, allBold: false }];
  }

  const doc = new DOMParser().parseFromString(`<div>${content}</div>`, "text/html");
  const container = doc.body.firstElementChild;
  if (!container) {
    return [{ id: createBlockId(), type: "paragraph", html: content, allBold: false }];
  }

  const blocks: BlogBlock[] = [];
  for (const node of Array.from(container.childNodes)) {
    if (node.nodeType === Node.TEXT_NODE) {
      const txt = (node.textContent || "").trim();
      if (txt) {
        blocks.push({ id: createBlockId(), type: "paragraph", html: escapeHtmlText(txt), allBold: false });
      }
      continue;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
      const level = tag === "h3" ? "h3" : tag === "h4" ? "h4" : "h2";
      const text = (el.textContent || "").trim();
      if (text) blocks.push({ id: createBlockId(), type: "heading", level, text });
    } else if (tag === "img") {
      const url = el.getAttribute("src") || "";
      const alt = el.getAttribute("alt") || "";
      if (url) blocks.push({ id: createBlockId(), type: "image", url, alt, caption: "" });
    } else if (tag === "figure") {
      const img = el.querySelector("img");
      const cap = el.querySelector("figcaption");
      const url = img?.getAttribute("src") || "";
      const alt = img?.getAttribute("alt") || "";
      const caption = (cap?.textContent || "").trim();
      if (url) blocks.push({ id: createBlockId(), type: "image", url, alt, caption });
    } else if (tag === "ul" || tag === "ol") {
      const items = Array.from(el.querySelectorAll("li"))
        .map((li) => innerHtmlWithNewlines(li))
        .filter(Boolean);
      if (items.length > 0) {
        blocks.push({ id: createBlockId(), type: "list", style: tag, items });
      }
    } else if (tag === "blockquote") {
      const inner = innerHtmlWithNewlines(el).replace(/^<p>([\s\S]*)<\/p>$/i, "$1").trim();
      if (inner) blocks.push({ id: createBlockId(), type: "quote", html: inner });
    } else if (tag === "hr") {
      blocks.push({ id: createBlockId(), type: "divider" });
    } else if (tag === "p") {
      const nestedImg = el.children.length === 1 && el.children[0].tagName.toLowerCase() === "img" ? el.children[0] : null;
      if (nestedImg) {
        const url = nestedImg.getAttribute("src") || "";
        if (url) {
          blocks.push({ id: createBlockId(), type: "image", url, alt: nestedImg.getAttribute("alt") || "", caption: "" });
          continue;
        }
      }
      let inner = innerHtmlWithNewlines(el);
      let allBold = false;
      const boldWrap = inner.match(/^<(strong|b)>([\s\S]*)<\/\1>$/i);
      if (boldWrap && !/<(strong|b)>/i.test(boldWrap[2])) {
        allBold = true;
        inner = boldWrap[2].trim();
      }
      if (inner) blocks.push({ id: createBlockId(), type: "paragraph", html: inner, allBold });
    } else {
      const fallbackHtml = el.outerHTML.trim();
      if (fallbackHtml) {
        blocks.push({ id: createBlockId(), type: "paragraph", html: fallbackHtml, allBold: false });
      }
    }
  }

  return blocks.length > 0 ? blocks : [createDefaultBlock("paragraph")];
}
