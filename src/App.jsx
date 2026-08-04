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

const FEATURES = [
  {
    title: "Upload & instant parse",
    text: "Paste Markdown or drop in a .md file — it parses the moment you type.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 16V4m0 0L7 9m5-5 5 5" />
        <path d="M4 17v2a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2" />
      </svg>
    ),
  },
  {
    title: "Live editorial preview",
    text: "Headings, lists, quotes, code, and tables render as a styled page.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    ),
  },
  {
    title: "Word (.docx) export",
    text: "Ship editable block structure straight into a Word document.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
        <path d="M9 13l1.5 4L12 13l1.5 4L15 13" />
      </svg>
    ),
  },
  {
    title: "PDF export",
    text: "Render the same content into a clean, downloadable PDF.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" />
        <path d="M9 12h6M9 15h6" />
      </svg>
    ),
  },
  {
    title: "Client-side safety",
    text: "File validation, sanitized names and links, and a strict CSP.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l8 3v6c0 4.5-3 7.5-8 9-5-1.5-8-4.5-8-9V6l8-3Z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
  {
    title: "Accessible & responsive",
    text: "Keyboard focus, reduced-motion support, and a layout down to mobile.",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="5" r="2" />
        <path d="M9 9h6l-1 5h2M12 14v6" />
      </svg>
    ),
  },
];

const STEPS = [
  { num: "01", title: "Paste or upload", text: "Drop Markdown into the editor or upload a .md file from your device." },
  { num: "02", title: "Preview live", text: "Headings, lists, quotes, code, and tables take shape as you type." },
  { num: "03", title: "Export", text: "Pick Word or PDF and download a clean, client-ready file." },
];

const FAQS = [
  {
    q: "What Markdown does the forge support?",
    a: "Headings, paragraphs, blockquotes, ordered and unordered lists, fenced code, inline bold/italic/code/link, tables, and dividers.",
  },
  {
    q: "Is there a file size limit?",
    a: "Uploads cap at 2 MB to keep parsing snappy in-browser.",
  },
  {
    q: "Where does my content go?",
    a: "Nowhere. Everything runs client-side — nothing leaves your browser.",
  },
  {
    q: "Why do emoji show as text in the PDF?",
    a: "jspdf font handling normalizes emoji into safe text fallbacks to keep the bundle light and avoid rendering glitches.",
  },
  {
    q: "Can I edit the exported Word file?",
    a: "Yes. The .docx output keeps an editable block structure you can keep working on.",
  },
];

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
  const [isPastHero, setIsPastHero] = useState(false);
  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const modalButtonRef = useRef(null);
  const heroRef = useRef(null);
  const toolRef = useRef(null);
  const mastheadRef = useRef(null);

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

  useEffect(() => {
    const hero = heroRef.current;
    const tool = toolRef.current;

    if (!hero || !tool || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          hero.setAttribute("data-heated", entry.isIntersecting ? "true" : "false");
        }
      },
      { threshold: 0.25 },
    );

    observer.observe(tool);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const masthead = mastheadRef.current;
    const hero = heroRef.current;

    if (!masthead || !hero || typeof IntersectionObserver === "undefined") {
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const past = !entry.isIntersecting;
          setIsPastHero(past);
          masthead.setAttribute("data-scrolled", past ? "true" : "false");
        }
      },
      { threshold: 0 },
    );

    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const elements = document.querySelectorAll("[data-reveal]");

    if (typeof IntersectionObserver === "undefined") {
      elements.forEach((element) => element.classList.add("is-visible"));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
    );

    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, []);

  function showModal(title, message, variant = "neutral") {
    setModalState({ title, message, variant });
  }

  function triggerUpload() {
    fileInputRef.current?.click();
  }

  function scrollToTop() {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function scrollToTool() {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    toolRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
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

      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        accept=".md,text/markdown"
        onChange={handleFileChange}
      />

      <header className="masthead" ref={mastheadRef}>
        <a className="masthead__brand" href="#top">
          MARKDOWN FORGE
        </a>
        <nav className="masthead__nav" aria-label="Page sections">
          <a href="#tool">Tool</a>
          <a href="#features">Features</a>
          <a href="#how">How</a>
          <a href="#faq">FAQ</a>
        </nav>
        <button className="button button--solid masthead__cta" onClick={triggerUpload} type="button">
          Upload .md
        </button>
      </header>

      <header className="hero" id="top" ref={heroRef}>
        <div className="hero__inner">
          <p className="eyebrow">The Markdown Forge</p>
          <h1 className="hero__headline">
            Forge your words into documents.
            <span className="hero__ember" aria-hidden="true" />
          </h1>
          <p className="hero__lede">
            Paste Markdown, watch it take shape, and export clean Word or PDF — all in your browser.
          </p>
          <div className="hero__actions">
            <button className="button button--solid" onClick={triggerUpload} type="button">
              Upload .md
            </button>
            <a className="button button--ghost" href="#tool">
              Jump to the forge ↓
            </a>
          </div>
          <ul className="hero__stats" data-reveal style={{ "--reveal-delay": "120ms" }}>
            <li>
              <strong>MD → DOCX / PDF</strong>
              <span>Formats</span>
            </li>
            <li>
              <strong>100%</strong>
              <span>Client-side</span>
            </li>
            <li>
              <strong>2 MB</strong>
              <span>Upload cap</span>
            </li>
          </ul>
        </div>
      </header>

      <main id="main-content" className="workspace">
        <section id="tool" ref={toolRef} className="tool">
          <div className="section-head" data-reveal>
            <p className="panel__kicker">The forge</p>
            <h2>Studio</h2>
          </div>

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

          <p className="status" key={status} aria-live="polite">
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
        </section>

        <section id="features" className="features">
          <div className="section-head" data-reveal>
            <p className="panel__kicker">What's in the forge</p>
            <h2>Six things it does well</h2>
          </div>
          <div className="features__grid">
            {FEATURES.map((feature, index) => (
              <div
                className="features__cell"
                data-reveal
                key={feature.title}
                style={{ "--reveal-delay": `${index * 70}ms` }}
              >
                <FeatureCard feature={feature} />
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="how">
          <div className="section-head" data-reveal>
            <p className="panel__kicker">How it works</p>
            <h2>From raw text to finished file</h2>
          </div>
          <ol className="how__steps">
            {STEPS.map((step, index) => (
              <Step key={step.num} index={index} step={step} />
            ))}
          </ol>
        </section>

        <section id="faq" className="faq">
          <div className="section-head" data-reveal>
            <p className="panel__kicker">FAQ</p>
            <h2>Questions before you forge</h2>
          </div>
          <div className="faq__list">
            {FAQS.map((item, index) => (
              <details
                className="faq__item"
                data-reveal
                key={item.q}
                style={{ "--reveal-delay": `${index * 60}ms` }}
              >
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="cta-final" data-reveal>
          <h2>Ready to forge a document?</h2>
          <button className="button button--solid" onClick={scrollToTool} type="button">
            Open the forge
          </button>
        </div>
        <div className="footer__meta" data-reveal style={{ "--reveal-delay": "150ms" }}>
          <p className="footer__brand">Markdown Forge — forge words into documents.</p>
          <p className="footer__note">Built with React 19 + Vite. 100% client-side. · © 2026</p>
        </div>
      </footer>

      {isPastHero ? (
        <button
          aria-label="Back to top"
          className="back-to-top"
          onClick={scrollToTop}
          type="button"
        >
          ↑
        </button>
      ) : null}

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

function FeatureCard({ feature }) {
  function handlePointerMove(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  return (
    <article className="feature-card" onPointerMove={handlePointerMove}>
      <div className="feature-card__icon" aria-hidden="true">
        {feature.icon}
      </div>
      <h3>{feature.title}</h3>
      <p>{feature.text}</p>
    </article>
  );
}

function Step({ index, step }) {
  return (
    <li className="step" data-reveal style={{ "--reveal-delay": `${index * 120}ms` }}>
      <div className="step__badge" aria-hidden="true">
        {step.num}
      </div>
      <h3>{step.title}</h3>
      <p>{step.text}</p>
    </li>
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
