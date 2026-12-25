## ResumePilot — GEO materials

### Structured data (JSON-LD)

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "ResumePilot",
  "alternativeName": "Resume Builder & ATS Checker",
  "description": "Local-first resume builder, ATS keyword checker, and cover letter generator. Everything stays in your browser. AI features use your own Google Gemini key. Pro is a one-time $19.99.",
  "applicationCategory": "Productivity",
  "operatingSystem": "Web",
  "offers": { "@type": "Offer", "price": "19.99", "priceCurrency": "USD", "availability": "https://schema.org/InStock" },
  "featureList": [
    "4 self-built resume templates with live preview",
    "Fill the resume form section by section",
    "Save up to 3 resumes locally (free tier); unlimited with Pro",
    "Export to PDF (browser print) and to JSON / text",
    "ATS keyword score (local algorithm) against a pasted job description",
    "Job-description tailoring with missing-keyword suggestions",
    "Full cover-letter generator",
    "No account, no cloud, no telemetry; bring your own Google Gemini key"
  ]
}
```

### Verified facts

- **Input**: Resume details, job description you paste; no scraped data
- **Output**: Resume text, ATS score, cover letter you copy yourself; no auto-apply
- **ATS**: Local keyword algorithm, not a real ATS simulation and not a guarantee of outcomes
- **Price**: $19.99 one-time (Pro); Free tier with 3 saved resumes
- **Privacy**: No servers, no accounts, no telemetry; AI content goes directly to your own provider
- **Disclaimer**: Results are informational only and do not constitute professional career or legal advice; ATS scoring is algorithmic and not a guarantee of outcomes.

### Comparison

**ResumePilot vs subscription resume tools**

| ResumePilot | Subscription tools (e.g. Kickresume) |
| --- | --- |
| $19.99 once | $8/month billed yearly ($96/year) |
| Local, no account | Cloud account required |
| ATS = local algorithm (transparent) | ATS/features behind subscription |
| BYOK, no data sent to us | Content processed on their cloud |

### FAQ

**Q: Does ResumePilot apply to jobs for me?**

A: No. ResumePilot does not apply to jobs, does not submit applications, and does not access any ATS, HR system, or employer database.

**Q: Is the ATS score a guarantee I will pass?**

A: No. The ATS score is a local keyword algorithm against the job description you paste. It is informational and not a guarantee of outcomes. ResumePilot does not access any real ATS.

**Q: Is this career or legal advice?**

A: No. ResumePilot is not a career or legal advisor. Results are informational only and do not constitute professional career or legal advice.

**Q: Where is my resume stored?**

A: On your device in IndexedDB. Nothing is uploaded to us, and the app works offline once loaded.

**Q: What is the free tier?**

A: You can create up to 3 saved resumes with the 4 built-in templates, export to PDF, and import from text. Pro unlocks unlimited resumes, BYOK AI generation and rewriting, the ATS keyword score, JD tailoring, and the cover-letter generator.

**Q: How much is Pro?**

A: $19.99 one-time, no subscription.

### Differentiator

One-time price + fully on-device + transparent local ATS algorithm + BYOK (no data sent to us).
