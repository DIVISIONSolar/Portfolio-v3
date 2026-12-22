// Pulls the "Professional Experience" section out of the resume PDF into
// data/experience.json, which pages/work.js renders.
//
//   npm run resume                    reads the resume on the CDN
//   npm run resume -- ~/my-resume.pdf reads a local file (or another URL)
//
// Needs pdftotext (Debian/Ubuntu: apt install poppler-utils).
// Commit the updated JSON afterwards; the site build doesn't fetch the PDF.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const source =
  process.argv[2] ??
  "https://cdn.joshsevero.dev/Static/Portfolio/Joshua%20Severo%20Resume.pdf";
const out = fileURLToPath(new URL("data/experience.json", root));

async function readPdf() {
  if (!/^https?:/.test(source)) return readFileSync(source);
  const res = await fetch(source);
  if (!res.ok) throw new Error(`Resume download failed: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

const lines = execFileSync("pdftotext", ["-layout", "-", "-"], {
  input: await readPdf(),
  encoding: "utf8",
})
  .replace(/\f/g, "\n")
  .split("\n")
  .map((line) => line.trimEnd())
  .filter(Boolean);

const start = lines.findIndex((l) => /^\s*(PROFESSIONAL|WORK) EXPERIENCE$/.test(l));
if (start === -1) throw new Error("No PROFESSIONAL EXPERIENCE section found");

// "Company Name          February 2026 - Present"
const jobHeader =
  /^\s*(\S.*?)\s{2,}([A-Z][a-z]+ (?:\d{1,2}, )?\d{4})\s*[-–—]\s*(Present|[A-Z][a-z]+ (?:\d{1,2}, )?\d{4})$/;

const jobs = [];
for (const line of lines.slice(start + 1)) {
  if (/^\s*[A-Z][A-Z &]+$/.test(line)) break; // next section heading

  const header = line.match(jobHeader);
  const job = jobs.at(-1);
  const text = line.trim();

  if (header) {
    jobs.push({
      company: header[1],
      title: "",
      start: header[2],
      end: header[3],
      highlights: [],
    });
  } else if (!job) {
    throw new Error(`Expected a company and date range, got: "${text}"`);
  } else if (text.startsWith("•")) {
    job.highlights.push(text.slice(1).trim());
  } else if (!job.title) {
    job.title = text;
  } else if (job.highlights.length && /^\s/.test(line)) {
    job.highlights[job.highlights.length - 1] += ` ${text}`; // wrapped bullet
  } else {
    throw new Error(`Couldn't understand this resume line: "${text}"`);
  }
}

const incomplete = jobs.find((j) => !j.title || !j.highlights.length);
if (!jobs.length || incomplete) {
  throw new Error(`Missing title or bullets for: ${incomplete?.company ?? "all jobs"}`);
}

writeFileSync(out, `${JSON.stringify(jobs, null, 2)}\n`);
console.log(`Imported ${jobs.length} jobs: ${jobs.map((j) => j.company).join(", ")}`);
