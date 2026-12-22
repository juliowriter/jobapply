/**
 * Renders resumes and cover letters. Names, employers, titles, dates and
 * credentials always come from the candidate's profile; the AI only supplies
 * the summary, bullets, skill order and letter paragraphs.
 */

export interface CandidateProfile {
  name: string;
  email: string;
  phone: string | null;
  location: string | null;
  linkedin: string | null;
  github: string | null;
  portfolio: string | null;
  currentTitle: string | null;
  yearsExperience: number | null;
  summary: string | null;
  skills: { name: string; category: string; proficiency: string; years: number | null }[];
  experience: {
    id: number;
    company: string;
    title: string;
    location: string | null;
    start: string;
    end: string;
    description: string | null;
    achievements: string[];
    technologies: string[];
  }[];
  education: { institution: string; degree: string; fieldOfStudy: string | null; start: string; end: string; description: string | null }[];
  certifications: { name: string; issuingOrg: string | null; issued: string; expires: string }[];
  languages: { name: string; proficiency: string }[];
}

export interface ResumeContent {
  summary: string;
  experience: { id: number; bullets: string[] }[];
  skills: string[];
}

export interface LetterContent {
  greeting: string;
  paragraphs: string[];
}

/** Plain AI text → safe HTML text, without the characters that trip ATS parsers. */
export function cleanText(text: string): string {
  return text
    .replace(/(\d)\s*—\s*(\d)/g, "$1–$2")
    .replace(/\s*—\s*/g, ", ")
    .replace(/[\u2010\u2011]/g, "-")
    .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, "")
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function esc(text: string | null | undefined): string {
  return cleanText(text || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** DATE column → "March 2023" (UTC, because DATE has no time zone). */
export function monthYear(value: Date | string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  return isNaN(d.getTime()) ? "" : `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const range = (start: string, end: string) => [start, end].filter(Boolean).join(" - ");
const line = (parts: (string | null | undefined)[]) => parts.map(esc).filter(Boolean).join(" | ");
const list = (items: string[]) => {
  const li = items.map(esc).filter(Boolean).map((i) => `<li>${i}</li>`).join("\n");
  return li ? `<ul>\n${li}\n</ul>` : "";
};
const shortUrl = (url: string | null) => (url || "").replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

export function renderResume(profile: CandidateProfile, content: ResumeContent, jobTitle: string): string {
  const out: string[] = [`<h1>${esc(profile.name)}</h1>`];
  const links = line([shortUrl(profile.linkedin), shortUrl(profile.github), shortUrl(profile.portfolio)]);
  out.push(`<p>${line([profile.email, profile.phone, profile.location])}${links ? `<br>${links}` : ""}</p>`);
  out.push(`<p style="text-align:center"><strong>Applying for: ${esc(jobTitle)}</strong></p>`);

  if (content.summary.trim()) out.push(`<h2>Professional Summary</h2>\n<p>${esc(content.summary)}</p>`);

  if (profile.experience.length > 0) {
    out.push("<h2>Professional Experience</h2>");
    for (const job of profile.experience) {
      const written = content.experience.find((e) => e.id === job.id);
      out.push(`<h3>${esc(job.title)}</h3>\n<p>${line([job.company, job.location, range(job.start, job.end)])}</p>`);
      // An entry the AI skipped keeps the candidate's own words
      out.push(list(written ? written.bullets : job.achievements));
    }
  }

  if (profile.education.length > 0) {
    out.push("<h2>Education</h2>");
    for (const e of profile.education) {
      const hasField = e.fieldOfStudy && !e.degree.toLowerCase().includes(e.fieldOfStudy.toLowerCase());
      out.push(`<p><strong>${esc(e.degree)}${hasField ? ` in ${esc(e.fieldOfStudy)}` : ""}</strong><br>${line([e.institution, range(e.start, e.end)])}</p>`);
    }
  }

  if (profile.certifications.length > 0) {
    out.push("<h2>Certifications</h2>");
    out.push(list(profile.certifications.map((c) =>
      [c.name, c.issuingOrg, c.issued, c.expires && `expires ${c.expires}`].filter(Boolean).join(", "))));
  }

  if (content.skills.length > 0) out.push(`<h2>Core Skills</h2>\n<p>${content.skills.map(esc).join(", ")}</p>`);

  if (profile.languages.length > 0) {
    const names = profile.languages.map((l) => `${l.name} (${l.proficiency.charAt(0).toUpperCase()}${l.proficiency.slice(1)})`);
    out.push(`<h2>Languages</h2>\n<p>${names.map(esc).join(", ")}</p>`);
  }
  return out.filter(Boolean).join("\n");
}

export function renderCoverLetter(
  profile: CandidateProfile,
  content: LetterContent,
  job: { title: string; company: string },
  today: string,
): string {
  return [
    `<p>${esc(today)}</p>`,
    `<p><strong>${esc(profile.name)}</strong><br>${line([profile.phone, profile.email, profile.location, shortUrl(profile.linkedin)])}</p>`,
    `<h1>${esc(job.title)}, ${esc(job.company)}</h1>`,
    `<p>${esc(content.greeting)}</p>`,
    ...content.paragraphs.map((p) => `<p>${esc(p)}</p>`),
    `<p>Sincerely,<br><strong>${esc(profile.name)}</strong></p>`,
  ].join("\n");
}
