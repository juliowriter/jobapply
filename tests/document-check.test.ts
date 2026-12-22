import { describe, it, expect } from "vitest";
import { buildMatchReport, keepKnownSkills, mentions, unsupportedNumbers, unsupportedTerms } from "@/lib/document-check";
import { renderResume, renderCoverLetter, type CandidateProfile } from "@/lib/document-render";
import { buildSafeDocumentHtml, documentHtmlToText } from "@/lib/document-html";
import { decodeHtmlEntities } from "@/lib/html-entities";

describe("mentions", () => {
  it("matches whole words, ignoring case, plurals and hyphens", () => {
    expect(mentions("Built REST APIs", "rest api")).toBe(true);
    expect(mentions("CI/CD pipelines", "CI/CD pipeline")).toBe(true);
    expect(mentions("Node.js, C++ and C#", "C++")).toBe(true);
    expect(mentions("JavaScript", "Java")).toBe(false);
    expect(mentions("C++", "C")).toBe(false);
    expect(mentions("AWS", "AW")).toBe(false);
    expect(mentions("Uses Node.js.", "Node.js")).toBe(true);
  });
});

describe("truth check", () => {
  const source = '{"skills":["Java","AWS"],"text":"Cut latency by 40%, served 50,000 users across 300+ servers, 2016-08"}';
  it("drops skills the candidate does not have, and duplicates", () => {
    expect(keepKnownSkills(["Java", "Kubernetes", "java", "AWS"], source)).toEqual(["Java", "AWS"]);
  });
  it("accepts numbers in any notation and flags invented ones", () => {
    expect(unsupportedNumbers("40% lower latency for 50K users on 300 servers since 2016", source)).toEqual([]);
    expect(unsupportedNumbers("Saved $2 million and 35%", source)).toEqual(["$2 million", "35"]);
    expect(unsupportedNumbers("August 2016 - February 2023", source)).toEqual(["2023"]);
  });
  it("does not read names as numbers", () => {
    expect(unsupportedNumbers("S3, OAuth2, EC2, K8s, H1", source)).toEqual([]);
  });
  it("flags job terms claimed without support", () => {
    expect(unsupportedTerms("Expert in Java and Terraform", source, ["Java", "Terraform", "Go"])).toEqual(["Terraform"]);
  });
  it("reports keywords found in the document", () => {
    expect(buildMatchReport("Java on AWS", ["Java", "Go"])).toEqual({ matched: ["Java"], missing: ["Go"] });
  });
});

const profile: CandidateProfile = {
  name: "Ana <b>Silva</b>", email: "ana@example.com", phone: "(407) 555\u20110100", location: "Orlando, FL",
  linkedin: "https://www.linkedin.com/in/ana/", github: "https://github.com/ana", portfolio: null,
  currentTitle: null, yearsExperience: null, summary: null, skills: [],
  experience: [
    { id: 1, company: "Acme", title: "Engineer", location: null, start: "March 2020", end: "Present", description: null, achievements: ["Own words"], technologies: [] },
    { id: 2, company: "Beta", title: "Developer", location: "Tampa, FL", start: "May 2016", end: "March 2020", description: null, achievements: ["Kept as is"], technologies: [] },
  ],
  education: [{ institution: "UCF", degree: "BSc", fieldOfStudy: "Physics", start: "", end: "May 2015", description: null }],
  certifications: [{ name: "AWS Architect", issuingOrg: "Amazon", issued: "June 2024", expires: "" }],
  languages: [{ name: "English", proficiency: "fluent" }],
};

describe("renderResume", () => {
  const html = renderResume(profile, { summary: "Engineer — builder", experience: [{ id: 1, bullets: ["Did <x> & y"] }, { id: 99, bullets: ["Ghost"] }], skills: ["Java"] }, "Data Engineer");
  const text = documentHtmlToText(buildSafeDocumentHtml(html, "resume"));
  it("keeps the section order", () => {
    const order = ["Applying for: Data Engineer", "Professional Summary", "Professional Experience", "Education", "Certifications", "Core Skills", "Languages"];
    const at = order.map((h) => text.indexOf(h));
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[0]).toBeGreaterThan(0);
  });
  it("takes facts from the profile and escapes text", () => {
    expect(text).toContain("Engineer\nAcme | March 2020 - Present\n- Did <x> & y");
    expect(text).toContain("Beta | Tampa, FL | May 2016 - March 2020\n- Kept as is");
    expect(text).toContain("BSc in Physics\nUCF | May 2015");
    expect(text).toContain("English (Fluent)");
    expect(text).toContain("(407) 555-0100");
    expect(text).toContain("Engineer, builder");
    expect(text).not.toContain("Ghost");
    expect(html).not.toContain("<b>");
  });
});

it("renderCoverLetter puts date, contact and signature around the text", () => {
  const text = documentHtmlToText(renderCoverLetter(profile, { greeting: "Dear Acme Hiring Team,", paragraphs: ["One.", "Two."] }, { title: "Engineer", company: "Acme" }, "December 22, 2026"));
  expect(text.startsWith("December 22, 2026")).toBe(true);
  expect(text).toMatch(/Dear Acme Hiring Team,\nOne\.\nTwo\.\nSincerely,/);
});

it("decodeHtmlEntities survives invalid code points", () => {
  expect(decodeHtmlEntities("a&#99999999;b&#x26;c")).toBe("ab&c");
});
