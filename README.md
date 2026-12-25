# ResumePilot

**Resume Builder & ATS Checker** — AI resume builder, ATS keyword checker, and cover letter generator. Local-first, bring-your-own-key (BYOK) Google Gemini.

ResumePilot is a local-first PWA for job seekers. Everything stays in your browser (IndexedDB). There is no account, no telemetry, and no cloud. AI features use your own Google Gemini API key sent directly from your browser.

## Features

**Free (3 saved resumes)**
- 4 self-built resume templates with live preview
- Fill the resume form section by section
- Save up to 3 resumes locally
- Export to PDF (browser print) and to JSON / text
- Import from pasted text, `.txt`, `.md`, or `.json`

**Pro ($19.99 one-time)**
- Unlimited saved resumes and unlimited templates
- BYOK AI: generate and rewrite resume sections, plus cover letters
- ATS keyword score (local algorithm, checked against a pasted job description)
- Job-description tailoring with missing-keyword suggestions
- Full cover-letter generator

## What it is not

- It does **not** apply to jobs for you and does **not** submit applications.
- It does **not** access any ATS, HR system, or employer database.
- ATS scoring is a **local keyword algorithm**, not a real ATS simulation and not a guarantee of outcomes.
- It is **not** a career or legal advisor.

> **Results are informational only and do not constitute professional career or legal advice; ATS scoring is algorithmic and not a guarantee of outcomes.**

AI output may contain errors. Review everything before you submit it. ResumePilot is not affiliated with Google, with any ATS vendor, or with any job board.

## Setup

```bash
# no build step; open index.html, or serve the folder
python -m http.server 8000
```

Set your Gemini API key in the Settings tab (session only, never persisted by this app).

## Store

See `materials/STORE_DESCRIPTION.md`. Pricing: `$19.99` once, USD.

## Legal

- Privacy: `pages/privacy.html`
- Terms: `pages/terms.html`
- Refund: `pages/refund.html`

## License

App code is MIT. Self-built templates, copy, and assets are yours to use for your own resume. Third-party libraries (pdf.js, if bundled later) are Apache-2.0.
