# JD Resume Studio

[简体中文](README.md) · **English** · [Project page](https://a279679426.github.io/en/jd-resume-studio.html)

## How can I tailor a one-page resume to a job posting screenshot?

Read a job posting from a screenshot, check the text and identify evidence in your work history. Preview the layout as you edit, then export Word or print to PDF.

### Match each requirement to evidence

If the job asks for data analysis, find a specific analytics project. Explain what you did and how you checked the result. Leave unsupported claims out. Switch templates, review the length and download Word from the top right.

![Match each requirement to evidence](docs/resume.png)

### Try the layout before connecting a model

Edit the sample profile first. Run npm run setup:ocr to prepare OCR language data. For model-assisted rewriting, set DEEPSEEK_API_KEY in a local .env.local and restart. Remove unnecessary personal information before calling an external service.

## Quick start

Node.js 24 · http://127.0.0.1:11133

```sh
git clone https://github.com/a279679426/jd-resume-studio.git
cd jd-resume-studio
npm ci
npm test
npm start
```

Tested three-stage rewriting and fixed fields with a mock model. Exported and inspected the Word document from the sample resume. Live model calls and real screenshot recognition were not tested.
