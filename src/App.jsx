import { useEffect, useMemo, useRef, useState } from "react";
import { exportToDocx, exportToPdf } from "./lib/exporters";
import { parseMarkdown } from "./lib/markdown";

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024;

const starterMarkdown = `# Project brief

Turn loose Markdown into client-ready documents.

## What to include

- Keep the writing clean and readable
- Preserve headings, lists, quotes, and code
- Export to both Word and PDF

> This workspace is for people who think in Markdown but deliver in documents.

## Sample snippet

\`\`\`bash
npm run build
\`\`\`
`;

function sanitizeExportName(value) {
  const normalized = value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^\.+|\.+$/g, "")
    .slice(0, 80);

  return normalized || "markdown-forge";
}

function sanitizeHref(href) {
  if (!href) {
    return "#";
  }

  const trimmed = href.trim();

  if (trimmed.startsWith("#")) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed, window.location.origin);
    const allowedProtocols = new Set(["http:", "https:", "mailto:", "tel:"]);
    return allowedProtocols.has(url.protocol) ? url.href : "#";
  } catch {
    return "#";
  }
}

function App() {
  const [markdown, setMarkdown] = useState(starterMarkdown);
  const [fileName, setFileName] = useState("markdown-forge");
  const [status, setStatus] = useState("Ready to convert.");
  const [isExporting, setIsExporting] = useState(false);
  const [modalState, setModalState] = useState(null);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const modalButtonRef = useRef(null);

  const blocks = useMemo(() => parseMarkdown(markdown), [markdown]);

  useEffect(() => {
    if (!modalState) {
      return undefined;
    }

    modalButtonRef.current?.focus();

    function handleEscape(event) {
      if (event.key === "Escape") {
        setModalState(null);
      }
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [modalState]);

  function showModal(title, message, variant = "neutral") {
    setModalState({ title, message, variant });
  }

  async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const acceptedTypes = new Set([
      "text/markdown",
      "text/plain",
      "text/x-markdown",
      "",
    ]);

    if (!acceptedTypes.has(file.type) && !file.name.toLowerCase().endsWith(".md")) {
      setStatus("Upload failed: please choose a valid Markdown file.");
      showModal(
        "Upload Failed",
        "Please choose a valid Markdown file before continuing.",
        "danger",
      );
      event.target.value = "";
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      setStatus("Upload failed: file is too large. Please keep it under 2 MB.");
      showModal(
        "File Too Large",
        "The selected file is over 2 MB. Please upload a smaller Markdown file.",
        "danger",
      );
      event.target.value = "";
      return;
    }

    try {
      const content = await file.text();
      setMarkdown(content);
      setFileName(sanitizeExportName(file.name.replace(/\.md$/i, "")));
      setStatus(`Loaded ${file.name}.`);
    } catch {
      setStatus("Upload failed: the file could not be read.");
      showModal(
        "Upload Failed",
        "The file could not be read. Please try another Markdown file.",
        "danger",
      );
    }
    event.target.value = "";
  }

  async function handleExport(kind) {
    if (!markdown.trim()) {
      setStatus("Export blocked: Markdown input is blank.");
      showModal(
        "Input Can't Be Blank",
        "Markdown input must be filled in before the file can be processed.",
        "danger",
      );
      textareaRef.current?.focus();
      return;
    }

    try {
      setIsExporting(true);
      setStatus(`Preparing ${kind.toUpperCase()} export...`);
      const safeName = sanitizeExportName(fileName);
      setFileName(safeName);

      if (kind === "docx") {
        await exportToDocx(blocks, `${safeName}.docx`);
      } else {
        await exportToPdf(blocks, `${safeName}.pdf`);
      }

      setStatus(`${kind.toUpperCase()} export downloaded.`);
      showModal(
        "Export Complete",
        `${kind.toUpperCase()} export finished successfully and has been downloaded.`,
        "success",
      );
    } catch (error) {
      setStatus(`Export failed: ${error instanceof Error ? error.message : "unknown error"}`);
      showModal(
        "Export Failed",
        error instanceof Error
          ? error.message
          : "Something went wrong while exporting the file. Please try again.",
        "danger",
      );
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>

      <header className="hero">
        <div className="hero__masthead">
          <p className="eyebrow">Markdown Forge</p>
          <div className="hero__headline-wrap">
            <h1>Draft in Markdown. Deliver in Word or PDF.</h1>
            <p className="hero__lede">
              A React-based converter with a live editorial preview, quick templates, and export
              actions built for clean handoffs.
            </p>
          </div>
          <div className="hero__rail" aria-hidden="true">
            <span>Input</span>
            <span>Preview</span>
            <span>Export</span>
          </div>
        </div>

        <div className="hero__card">
          <div className="hero__stat">
            <span>Formats</span>
            <strong>MD to DOCX / PDF</strong>
          </div>
          <div className="hero__stat">
            <span>Style</span>
            <strong>Editorial, tactile, readable</strong>
          </div>
          <div className="hero__actions">
            <button className="button button--solid" onClick={() => fileInputRef.current?.click()}>
              Upload .md
            </button>
          </div>
          <input
            ref={fileInputRef}
            className="sr-only"
            type="file"
            accept=".md,text/markdown"
            onChange={handleFileChange}
          />
        </div>
      </header>

      <main id="main-content" className="workspace">
        <section className="toolbar" aria-label="Conversion controls">
          <label className="field">
            <span>Export file name</span>
            <input
              value={fileName}
              maxLength={80}
              onChange={(event) => setFileName(event.target.value)}
            />
          </label>

          <div className="toolbar__actions">
            <button
              className="button button--ghost"
              disabled={isExporting}
              onClick={() => handleExport("docx")}
            >
              Export Word
            </button>
            <button
              className="button button--solid"
              disabled={isExporting}
              onClick={() => handleExport("pdf")}
            >
              Export PDF
            </button>
          </div>
        </section>

        <p className="status" aria-live="polite">
          {status}
        </p>

        <section className="studio-grid">
          <article className="panel panel--editor">
            <div className="panel__header">
              <div>
                <p className="panel__kicker">Source</p>
                <h2>Markdown input</h2>
              </div>
              <span className="panel__note">Plain text, quick edits, zero clutter.</span>
            </div>

            <label className="sr-only" htmlFor="markdown-input">
              Markdown input
            </label>
            <textarea
              id="markdown-input"
              ref={textareaRef}
              value={markdown}
              onChange={(event) => setMarkdown(event.target.value)}
              spellCheck="false"
            />
          </article>

          <article className="panel panel--preview">
            <div className="panel__header">
              <div>
                <p className="panel__kicker">Output</p>
                <h2>Live preview</h2>
              </div>
              <span className="panel__note">Styled to read like a finished page.</span>
            </div>

            <div className="paper-preview">
              {blocks.map((block, index) => (
                <BlockPreview block={block} key={`${block.type}-${index}`} />
              ))}
            </div>
          </article>
        </section>

        <section className="feature-band" aria-label="Product highlights">
          <article>
            <p className="panel__kicker">Why it works</p>
            <h3>Built around the real handoff</h3>
            <p>
              Write once, inspect the layout immediately, then export into formats your clients or
              teammates already use.
            </p>
          </article>
          <article>
            <p className="panel__kicker">Included</p>
            <ul>
              <li>Markdown upload with instant parsing</li>
              <li>Readable preview with heading and code styling</li>
              <li>Separate Word and PDF export actions</li>
            </ul>
          </article>
        </section>
      </main>

      {modalState ? (
        <div className="modal-backdrop" role="presentation">
          <div
            aria-describedby="feedback-modal-message"
            aria-labelledby="feedback-modal-title"
            aria-modal="true"
            className={`modal modal--${modalState.variant}`}
            role="dialog"
          >
            <div className="modal__header">
              <p className="modal__eyebrow">
                {modalState.variant === "danger"
                  ? "Attention"
                  : modalState.variant === "success"
                    ? "Done"
                    : "Notice"}
              </p>
              <h3 id="feedback-modal-title">{modalState.title}</h3>
            </div>
            <p className="modal__message" id="feedback-modal-message">
              {modalState.message}
            </p>
            <div className="modal__actions">
              <button
                ref={modalButtonRef}
                className={`button ${modalState.variant === "danger" ? "button--danger" : "button--solid"}`}
                onClick={() => setModalState(null)}
                type="button"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function BlockPreview({ block }) {
  if (block.type === "heading") {
    const Tag = `h${Math.min(block.level, 6)}`;
    return <Tag>{renderInline(block.children)}</Tag>;
  }

  if (block.type === "paragraph") {
    return <p>{renderInline(block.children)}</p>;
  }

  if (block.type === "quote") {
    return <blockquote>{renderInline(block.children)}</blockquote>;
  }

  if (block.type === "list") {
    const ListTag = block.ordered ? "ol" : "ul";
    return (
      <ListTag>
        {block.items.map((item, index) => (
          <li key={index}>{renderInline(item.children)}</li>
        ))}
      </ListTag>
    );
  }

  if (block.type === "code") {
    return (
      <pre>
        <code>{block.text}</code>
      </pre>
    );
  }

  if (block.type === "table") {
    return (
      <div className="table-wrap">
        <table className="markdown-table">
          <thead>
            <tr>
              {block.headers.map((cell, index) => (
                <th
                  key={index}
                  style={{ textAlign: block.alignments[index] ?? "left" }}
                >
                  {renderInline(cell)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td
                    key={cellIndex}
                    style={{ textAlign: block.alignments[cellIndex] ?? "left" }}
                  >
                    {renderInline(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (block.type === "divider") {
    return <hr />;
  }

  return null;
}

function renderInline(children) {
  return children.map((child, index) => {
    if (child.type === "strong") {
      return <strong key={index}>{child.text}</strong>;
    }
    if (child.type === "emphasis") {
      return <em key={index}>{child.text}</em>;
    }
    if (child.type === "code") {
      return <code key={index}>{child.text}</code>;
    }
    if (child.type === "link") {
      const safeHref = sanitizeHref(child.href);
      return (
        <a href={safeHref} key={index} rel="noreferrer noopener" target="_blank">
          {child.text}
        </a>
      );
    }
    return <span key={index}>{child.text}</span>;
  });
}

export default App;
