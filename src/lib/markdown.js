const headingPattern = /^(#{1,6})\s+(.*)$/;
const listPattern = /^[-*]\s+(.*)$/;
const orderedListPattern = /^\d+\.\s+(.*)$/;
const tableDividerPattern = /^[:\-|\s]+$/;

function tokenizeInline(text) {
  const tokens = [];
  let cursor = 0;
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/g;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > cursor) {
      tokens.push({ type: "text", text: text.slice(cursor, match.index) });
    }

    const value = match[0];

    if (value.startsWith("**")) {
      tokens.push({ type: "strong", text: value.slice(2, -2) });
    } else if (value.startsWith("*")) {
      tokens.push({ type: "emphasis", text: value.slice(1, -1) });
    } else if (value.startsWith("`")) {
      tokens.push({ type: "code", text: value.slice(1, -1) });
    } else {
      const [, label, href] = value.match(/\[([^\]]+)\]\(([^)]+)\)/) ?? [];
      tokens.push({ type: "link", text: label ?? value, href: href ?? "#" });
    }

    cursor = pattern.lastIndex;
  }

  if (cursor < text.length) {
    tokens.push({ type: "text", text: text.slice(cursor) });
  }

  return tokens;
}

function flushParagraph(buffer, blocks) {
  if (buffer.length === 0) {
    return;
  }

  const text = buffer.join(" ").trim();
  if (text) {
    blocks.push({ type: "paragraph", children: tokenizeInline(text) });
  }
  buffer.length = 0;
}

function flushList(items, blocks) {
  if (items.length === 0) {
    return;
  }

  blocks.push({ type: "list", ordered: items[0].ordered, items: [...items] });
  items.length = 0;
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function parseTableAlignment(line) {
  const cells = splitTableRow(line);

  if (
    cells.length === 0 ||
    cells.some((cell) => !cell || !tableDividerPattern.test(cell.replace(/:/g, "-")))
  ) {
    return null;
  }

  return cells.map((cell) => {
    const trimmed = cell.trim();
    const startsWithColon = trimmed.startsWith(":");
    const endsWithColon = trimmed.endsWith(":");

    if (startsWithColon && endsWithColon) {
      return "center";
    }
    if (endsWithColon) {
      return "right";
    }
    return "left";
  });
}

export function parseMarkdown(markdown) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  const paragraphBuffer = [];
  const listBuffer = [];
  let codeFence = null;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (line.trim().startsWith("```")) {
      flushParagraph(paragraphBuffer, blocks);
      flushList(listBuffer, blocks);

      if (codeFence) {
        blocks.push({
          type: "code",
          language: codeFence.language,
          text: codeFence.lines.join("\n"),
        });
        codeFence = null;
      } else {
        codeFence = {
          language: line.trim().slice(3).trim(),
          lines: [],
        };
      }
      continue;
    }

    if (codeFence) {
      codeFence.lines.push(line);
      continue;
    }

    if (!line.trim()) {
      flushParagraph(paragraphBuffer, blocks);
      flushList(listBuffer, blocks);
      continue;
    }

    if (line.trim() === "---") {
      flushParagraph(paragraphBuffer, blocks);
      flushList(listBuffer, blocks);
      blocks.push({ type: "divider" });
      continue;
    }

    const nextLine = lines[index + 1];
    const hasTableCandidate = line.includes("|") && nextLine?.includes("|");
    const alignments = hasTableCandidate ? parseTableAlignment(nextLine) : null;
    if (alignments) {
      flushParagraph(paragraphBuffer, blocks);
      flushList(listBuffer, blocks);

      const headerCells = splitTableRow(line);
      const rows = [];
      index += 2;

      while (index < lines.length) {
        const rowLine = lines[index];
        if (!rowLine.trim() || !rowLine.includes("|")) {
          index -= 1;
          break;
        }

        rows.push(splitTableRow(rowLine));
        index += 1;
      }

      blocks.push({
        type: "table",
        alignments,
        headers: headerCells.map((cell) => tokenizeInline(cell)),
        rows: rows.map((row) => row.map((cell) => tokenizeInline(cell))),
      });
      continue;
    }

    const headingMatch = line.match(headingPattern);
    if (headingMatch) {
      flushParagraph(paragraphBuffer, blocks);
      flushList(listBuffer, blocks);
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        children: tokenizeInline(headingMatch[2].trim()),
      });
      continue;
    }

    if (line.startsWith(">")) {
      flushParagraph(paragraphBuffer, blocks);
      flushList(listBuffer, blocks);
      blocks.push({
        type: "quote",
        children: tokenizeInline(line.replace(/^>\s?/, "").trim()),
      });
      continue;
    }

    const listMatch = line.match(listPattern);
    if (listMatch) {
      flushParagraph(paragraphBuffer, blocks);
      listBuffer.push({
        ordered: false,
        children: tokenizeInline(listMatch[1].trim()),
      });
      continue;
    }

    const orderedMatch = line.match(orderedListPattern);
    if (orderedMatch) {
      flushParagraph(paragraphBuffer, blocks);
      listBuffer.push({
        ordered: true,
        children: tokenizeInline(orderedMatch[1].trim()),
      });
      continue;
    }

    paragraphBuffer.push(line.trim());
  }

  flushParagraph(paragraphBuffer, blocks);
  flushList(listBuffer, blocks);

  if (codeFence) {
    blocks.push({
      type: "code",
      language: codeFence.language,
      text: codeFence.lines.join("\n"),
    });
  }

  return blocks;
}

export function inlineText(children) {
  return children.map((child) => child.text).join("");
}
