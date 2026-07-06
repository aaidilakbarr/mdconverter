# Markdown Forge

Markdown Forge is a React-based Markdown converter that helps turn `.md` content into downloadable `.docx` and `.pdf` files. It includes a live preview, basic Markdown parsing, responsive layout, and familiar form feedback such as success, warning, and error modals.

## Features

- Write or paste Markdown directly into the editor
- Upload `.md` files from your device
- Live preview for:
  - headings
  - paragraphs
  - blockquotes
  - ordered and unordered lists
  - code blocks
  - tables
  - horizontal dividers
- Export to Word (`.docx`)
- Export to PDF (`.pdf`)
- Responsive layout for desktop, tablet, and mobile
- Client-side safety handling for:
  - blank input validation
  - file type validation
  - file size validation
  - safer export file names
  - sanitized preview links
- Modal-based feedback for success and error states

## Tech Stack

- React 19
- Vite 7
- `docx` for Word export
- `jspdf` for PDF export

## Project Structure

```text
.
├── index.html
├── package.json
├── src
│   ├── App.jsx
│   ├── main.jsx
│   ├── styles.css
│   └── lib
│       ├── exporters.js
│       └── markdown.js
└── README.md
```

## Getting Started

### 1. Install dependencies

```bash
npm install
```

On Windows PowerShell with execution policy restrictions, use:

```powershell
npm.cmd install
```

### 2. Start development server

```bash
npm run dev
```

On Windows PowerShell:

```powershell
npm.cmd run dev
```

### 3. Build for production

```bash
npm run build
```

On Windows PowerShell:

```powershell
npm.cmd run build
```

### 4. Preview production build

```bash
npm run preview
```

## How to Use

1. Type or paste Markdown into the input panel.
2. Optionally upload a `.md` file.
3. Review the formatted content in the live preview.
4. Enter a file name for export.
5. Click `Export Word` or `Export PDF`.

If the input is blank, the app shows a danger modal with `Input Can't Be Blank`.

If export succeeds, the app shows `Export Complete`.

## Supported Markdown

This project currently supports a practical subset of Markdown:

- `#` through `######` headings
- paragraphs
- `> blockquotes`
- `-` and `*` unordered lists
- `1.` ordered lists
- fenced code blocks with triple backticks
- inline formatting:
  - `**bold**`
  - `*italic*`
  - `` `inline code` ``
  - `[link](https://example.com)`
- tables using pipe syntax
- `---` horizontal dividers

## Export Notes

### Word export

Word export uses the `docx` package and preserves the supported block structure in editable `.docx` output.

### PDF export

PDF export uses `jspdf` and renders the parsed Markdown into a PDF layout.

Important note:

- Emoji are normalized into safe text fallbacks such as `[fire]`, `[rocket]`, or generic `[emoji]` during PDF export.
- This is intentional to keep the PDF bundle lighter and avoid font-rendering issues that commonly happen with emoji in `jspdf`.

## Validation and Safety

This project includes lightweight client-side hardening:

- only Markdown-like files are accepted for upload
- upload size is limited to 2 MB
- export file names are sanitized
- preview links are sanitized to block unsafe protocols
- modal feedback is used for common form and export states
- `Content-Security-Policy`, `nosniff`, and referrer policy meta tags are included in `index.html`

Note:

- These protections are client-side only.
- If you add a backend later, validation must also be enforced server-side.

## Known Limitations

- Markdown support is intentionally limited and does not aim to be full CommonMark compliance
- Nested lists are not deeply handled
- Complex table edge cases may need additional parser rules
- PDF layout is custom-rendered, so output may not match the browser preview exactly
- Emoji in PDF are converted to text fallbacks instead of rendered as true emoji glyphs

## Suggested Next Improvements

- Add full Markdown parser support with a dedicated parsing library
- Add richer table export in Word
- Add theme switching
- Add autosave to local storage
- Add drag-and-drop file upload
- Add automated tests for parser and exporters

## License

This project currently does not include a license file. Add one if you plan to distribute or open-source it.
