import { inlineText } from "./markdown";

const emojiFallbacks = new Map([
  ["🔥", "[fire]"],
  ["✨", "[sparkles]"],
  ["🚀", "[rocket]"],
  ["🎯", "[target]"],
  ["✅", "[check]"],
  ["💡", "[idea]"],
  ["📌", "[pin]"],
  ["📣", "[announce]"],
  ["📈", "[growth]"],
  ["📍", "[location]"],
  ["❤️", "[love]"],
  ["❤", "[love]"],
  ["😍", "[love-eyes]"],
  ["👍", "[thumbs-up]"],
  ["🙏", "[thanks]"],
  ["🎉", "[celebrate]"],
  ["💥", "[impact]"],
  ["⭐", "[star]"],
  ["🌟", "[star]"],
  ["💯", "[100]"],
]);
const emojiPattern = /[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Presentation}]/gu;

function docxRuns(children, TextRun) {
  return children.map((child) => {
    if (child.type === "strong") {
      return new TextRun({ text: child.text, bold: true });
    }
    if (child.type === "emphasis") {
      return new TextRun({ text: child.text, italics: true });
    }
    if (child.type === "code") {
      return new TextRun({ text: child.text, font: "Courier New" });
    }
    if (child.type === "link") {
      return new TextRun({
        text: `${child.text} (${child.href})`,
        style: "Hyperlink",
      });
    }
    return new TextRun(child.text);
  });
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function setPdfFont(pdf, fallbackFont = "times", fallbackStyle = "normal") {
  pdf.setFont(fallbackFont, fallbackStyle);
}

function normalizePdfText(text) {
  let normalized = text ?? "";

  emojiFallbacks.forEach((fallback, emoji) => {
    normalized = normalized.split(emoji).join(fallback);
  });

  normalized = normalized.replace(/\uFE0F/g, "");
  normalized = normalized.replace(emojiPattern, "[emoji]");

  return normalized;
}

function measureWrappedHeight(pdf, text, width, lineHeight) {
  setPdfFont(pdf);
  const lines = pdf.splitTextToSize(normalizePdfText(text) || " ", width);
  return {
    lines,
    height: Math.max(lines.length, 1) * lineHeight,
  };
}

export async function exportToDocx(blocks, filename) {
  const { Document, HeadingLevel, Packer, Paragraph, TextRun } = await import("docx");
  const headingMap = {
    1: HeadingLevel.HEADING_1,
    2: HeadingLevel.HEADING_2,
    3: HeadingLevel.HEADING_3,
    4: HeadingLevel.HEADING_4,
    5: HeadingLevel.HEADING_5,
    6: HeadingLevel.HEADING_6,
  };
  const children = blocks.flatMap((block) => {
    if (block.type === "heading") {
      return [
        new Paragraph({
          heading: headingMap[block.level] ?? HeadingLevel.HEADING_2,
          children: docxRuns(block.children, TextRun),
          spacing: { after: 200 },
        }),
      ];
    }

    if (block.type === "paragraph") {
      return [
        new Paragraph({
          children: docxRuns(block.children, TextRun),
          spacing: { after: 160 },
        }),
      ];
    }

    if (block.type === "quote") {
      return [
        new Paragraph({
          children: docxRuns(block.children, TextRun),
          indent: { left: 500 },
          border: {
            left: { color: "0D9488", size: 12, space: 8 },
          },
          spacing: { after: 160 },
        }),
      ];
    }

    if (block.type === "list") {
      return block.items.map(
        (item) =>
          new Paragraph({
            children: docxRuns(item.children, TextRun),
            bullet: item.ordered ? undefined : { level: 0 },
            numbering: item.ordered
              ? {
                  reference: "markdown-numbered",
                  level: 0,
                }
              : undefined,
            spacing: { after: 80 },
          }),
      );
    }

    if (block.type === "code") {
      return block.text.split("\n").map(
        (line) =>
          new Paragraph({
            children: [new TextRun({ text: line || " ", font: "Courier New" })],
            shading: { fill: "E6FFFB" },
            spacing: { after: 40 },
          }),
      );
    }

    return [new Paragraph({ text: "" })];
  });

  const documentFile = new Document({
    numbering: {
      config: [
        {
          reference: "markdown-numbered",
          levels: [
            {
              level: 0,
              format: "decimal",
              text: "%1.",
              alignment: "start",
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(documentFile);
  saveBlob(blob, filename);
}

export async function exportToPdf(blocks, filename) {
  const { jsPDF } = await import("jspdf");
  const pdf = new jsPDF({
    unit: "pt",
    format: "a4",
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 54;
  const maxWidth = pageWidth - margin * 2;
  let cursorY = 68;
  const lineHeight = 18;

  const ensureRoom = (needed = 24) => {
    if (cursorY + needed < pageHeight - margin) {
      return;
    }
    pdf.addPage();
    cursorY = 68;
  };

  for (const block of blocks) {
    if (block.type === "heading") {
      const size = Math.max(24 - block.level * 2, 14);
      const text = normalizePdfText(inlineText(block.children));
      setPdfFont(pdf, "times", "bold");
      pdf.setFontSize(size);
      const lines = pdf.splitTextToSize(text, maxWidth);
      ensureRoom(lines.length * (size + 2));
      pdf.text(lines, margin, cursorY);
      cursorY += lines.length * (size + 4);
      continue;
    }

    if (block.type === "paragraph") {
      const text = normalizePdfText(inlineText(block.children));
      setPdfFont(pdf, "times", "normal");
      pdf.setFontSize(12);
      const lines = pdf.splitTextToSize(text, maxWidth);
      ensureRoom(lines.length * lineHeight);
      pdf.text(lines, margin, cursorY);
      cursorY += lines.length * lineHeight;
      continue;
    }

    if (block.type === "quote") {
      const text = normalizePdfText(inlineText(block.children));
      pdf.setDrawColor(13, 148, 136);
      pdf.line(margin, cursorY - 12, margin, cursorY + 20);
      setPdfFont(pdf, "times", "italic");
      pdf.setTextColor(30, 41, 59);
      const lines = pdf.splitTextToSize(text, maxWidth - 18);
      ensureRoom(lines.length * lineHeight + 12);
      pdf.text(lines, margin + 12, cursorY);
      cursorY += lines.length * lineHeight;
      pdf.setTextColor(0, 0, 0);
      continue;
    }

    if (block.type === "list") {
      pdf.setFontSize(12);
      block.items.forEach((item, index) => {
        const marker = block.ordered ? `${index + 1}.` : "\u2022";
        const text = normalizePdfText(`${marker} ${inlineText(item.children)}`);
        setPdfFont(pdf, "times", "normal");
        const lines = pdf.splitTextToSize(text, maxWidth - 12);
        ensureRoom(lines.length * lineHeight);
        pdf.text(lines, margin + 12, cursorY);
        cursorY += lines.length * lineHeight;
      });
      continue;
    }

    if (block.type === "code") {
      pdf.setFont("courier", "normal");
      pdf.setFontSize(10);
      const lines = block.text.split("\n");
      ensureRoom(lines.length * 14 + 16);
      pdf.setFillColor(230, 255, 251);
      pdf.rect(margin, cursorY - 10, maxWidth, lines.length * 14 + 12, "F");
      pdf.text(lines, margin + 12, cursorY + 4);
      cursorY += lines.length * 14 + 18;
      continue;
    }

    if (block.type === "table") {
      const columnCount = Math.max(
        block.headers.length,
        ...block.rows.map((row) => row.length),
      );
      const tableWidth = maxWidth;
      const columnWidth = tableWidth / Math.max(columnCount, 1);
      const cellPaddingX = 8;
      const cellPaddingY = 8;
      const contentWidth = columnWidth - cellPaddingX * 2;
      const rowGap = 16;

      const renderRow = (cells, isHeader = false) => {
        const measured = Array.from({ length: columnCount }, (_, index) => {
          const text = normalizePdfText(inlineText(cells[index] ?? []));
          return measureWrappedHeight(pdf, text, contentWidth, lineHeight - 2);
        });

        const rowHeight =
          Math.max(...measured.map((cell) => cell.height), lineHeight - 2) + cellPaddingY * 2;

        ensureRoom(rowHeight + 2);

        let cellX = margin;
        measured.forEach((cell, index) => {
          if (isHeader) {
            pdf.setFillColor(235, 235, 235);
          } else {
            pdf.setFillColor(index % 2 === 0 ? 255 : 248, index % 2 === 0 ? 255 : 248, index % 2 === 0 ? 255 : 248);
          }

          pdf.setDrawColor(196, 196, 196);
          pdf.rect(cellX, cursorY, columnWidth, rowHeight, "FD");

          setPdfFont(pdf, "times", isHeader ? "bold" : "normal");
          pdf.setFontSize(isHeader ? 11 : 10.5);

          const align = block.alignments[index] ?? "left";
          const textX =
            align === "right"
              ? cellX + columnWidth - cellPaddingX
              : align === "center"
                ? cellX + columnWidth / 2
                : cellX + cellPaddingX;

          cell.lines.forEach((line, lineIndex) => {
            pdf.text(line, textX, cursorY + cellPaddingY + 11 + lineIndex * (lineHeight - 2), {
              align: align === "center" ? "center" : align === "right" ? "right" : "left",
              baseline: "top",
            });
          });

          cellX += columnWidth;
        });

        cursorY += rowHeight;
      };

      renderRow(block.headers, true);
      block.rows.forEach((row) => renderRow(row, false));
      cursorY += rowGap;
      continue;
    }

    if (block.type === "divider") {
      ensureRoom(16);
      pdf.setDrawColor(180, 180, 180);
      pdf.line(margin, cursorY, margin + maxWidth, cursorY);
      cursorY += 18;
      continue;
    }

    cursorY += 18;
  }

  pdf.save(filename);
}
