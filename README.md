# HireLense — Smart HR Resume Shortlisting Studio

A fast, zero-setup, **100% client-side** HR web application to upload resumes in bulk, match company-required keywords (with smart synonyms & whole-word accuracy), highlight matched terms inside each resume, and shortlist the top candidates (e.g., **Top 10 / 100**).

## Key Features

- **Company Requirement Builder**: Configure **Must-Have** skills (e.g., `Java`, `Logical Reasoning`) and **Preferred / Bonus** skills (`Spring Boot`, `SQL`, `DSA`, `Problem Solving`, `Communication`), with quick role presets.
- **Smart Keyword Matching**:
  - **Strict Mode** — qualify only candidates who match *all* must-have keywords and meet the minimum score.
  - **Whole Word Matching** — prevents false matches (e.g., `Java` never matches `JavaScript`).
  - **Smart Synonyms** — matches related terms automatically (e.g., *Analytical Thinking* / *Quantitative Aptitude* → `Logical Reasoning`).
- **Bulk Resume Parsing (PDF, DOCX, TXT, MD, RTF)**:
  - Drag & drop multiple files, upload an entire folder, or paste resume text.
  - Powered by **PDF.js** and **Mammoth.js**, with a built-in **pure-JS offline DOCX extractor** (`DecompressionStream`).
  - Auto-extracts candidate Name, Email, Phone Number, Experience, and Word Count.
- **Interactive Resume Inspector**: Slide-over drawer with color-coded keyword highlighting (`Must-Have` in green, `Bonus` in blue), jump-to-match navigation, snippets-only view, and auto-saved HR notes.
- **Multi-Drive Persistence & Exports**:
  - Create and switch between multiple hiring drives saved locally in browser `localStorage`.
  - Export **Shortlisted CSV**, **All Candidates CSV**, copy shortlisted emails, or **Print / Save PDF Report**.
- **Built-in Demo Mode**: One-click **"Try with 25 Sample Resumes"** button for instant testing.

## Tech Stack

- **HTML5**, **CSS3** (CSS Variables, Grid/Flexbox, Light/Dark theme, `@media print`)
- **Vanilla JavaScript (ES6+)**
- **PDF.js (`3.11.174`)** & **Mammoth.js (`1.6.0`)** + pure-JS ZIP/XML fallback
- **Browser Web APIs**: `localStorage`, Drag & Drop, `webkitdirectory`, `DecompressionStream`, Clipboard, Blob/URL

## How It Works

1. **Upload** resumes in bulk (or load the 25 sample resumes).
2. **Parse** text and extract metadata (`parser.js`) locally inside the browser.
3. **Score & Rank** every candidate (`app.js`) using weighted must-have and bonus scoring:
   `Score = (Must-Have % × W) + (Bonus % × (1 - W))`
4. **Shortlist & Export** the top `N` qualified candidates with full keyword highlights and CSV/PDF reports.

## Data Storage & Privacy

All data is stored **100% locally in your browser's `localStorage`** — resumes never leave your computer or get uploaded to any external server.

## Run Locally

No installation or server required! Simply open `index.html` in Chrome, Edge, or any modern browser.

## Project Structure

```text
├── index.html       # Main UI layout & modals
├── styles.css       # Light/Dark theme, responsive & print styles
├── app.js           # Matching, scoring, highlighting, exports & persistence
├── parser.js        # PDF, DOCX, TXT, MD, RTF parser & metadata extractor
├── sampleData.js    # Role presets, synonyms dictionary & 25 sample resumes
└── README.md        # Documentation
```
