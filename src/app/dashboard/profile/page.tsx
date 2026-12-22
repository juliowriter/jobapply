"use client";

import { apiFetch, errorMessage } from "@/lib/api-client";
import { useEffect, useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, Save, Pencil, X, Upload } from "lucide-react";
import Link from "next/link";
import { ProgressSteps } from "@/components/ui/progress-steps";
import { useCreditRates } from "@/hooks/use-credit-rates";

const RESUME_IMPORT_STEPS = [
  { label: "Reading PDF", duration: 5000 },
  { label: "Extracting profile data with AI", duration: 25000 },
  { label: "Saving to profile", duration: 5000 },
];

interface Profile {
  name: string;
  profileEmail: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  professionalSummary: string;
  writingSample: string | null;
  currentTitle: string;
  yearsExperience: number;
  willingToRelocate: boolean;
  preferredWorkType: string;
}

interface Skill {
  id: number;
  name: string;
  category: string;
  proficiency: string;
  yearsUsed: number | null;
  isPrimary: boolean;
}

interface Experience {
  id: number;
  company: string;
  title: string;
  location: string | null;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
  description: string | null;
  achievements: string[];
  technologies: string[];
}

interface Education {
  id: number;
  institution: string;
  degree: string;
  fieldOfStudy: string | null;
  startDate: string | null;
  endDate: string | null;
  description: string | null;
}

interface Certification {
  id: number;
  name: string;
  issuingOrg: string | null;
  issueDate: string | null;
  expiryDate: string | null;
}

const EMPTY_CERT = { name: "", issuingOrg: "", issueDate: "", expiryDate: "" };

interface Language {
  id: number;
  name: string;
  proficiency: string;
}

function toDateInput(value: string | null | undefined): string {
  if (!value) return "";
  return value.substring(0, 10);
}

function formatDateDisplay(value: string | null | undefined): string {
  if (!value) return "";
  const [year, month] = value.substring(0, 10).split("-");
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${monthNames[parseInt(month) - 1]} ${year}`;
}

const CATEGORIES = [
  { value: "language", label: "Language" },
  { value: "framework", label: "Framework" },
  { value: "database", label: "Database" },
  { value: "devops", label: "DevOps" },
  { value: "cloud", label: "Cloud" },
  { value: "methodology", label: "Methodology" },
  { value: "tool", label: "Tool" },
  { value: "soft_skill", label: "Soft Skill" },
  { value: "other", label: "Other" },
];

const PROFICIENCIES = [
  { value: "beginner", label: "Beginner" },
  { value: "intermediate", label: "Intermediate" },
  { value: "advanced", label: "Advanced" },
  { value: "expert", label: "Expert" },
];

const LANGUAGE_LEVELS = [
  { value: "native", label: "Native" },
  { value: "fluent", label: "Fluent" },
  { value: "advanced", label: "Advanced" },
  { value: "regular", label: "Regular" },
  { value: "basic", label: "Basic" },
];

export default function ProfilePage() {
  const { getRateCredits } = useCreditRates();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [skills, setSkills] = useState<Skill[]>([]);
  const [experience, setExperience] = useState<Experience[]>([]);
  const [education, setEducation] = useState<Education[]>([]);
  const [languages, setLanguages] = useState<Language[]>([]);
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [newCert, setNewCert] = useState(EMPTY_CERT);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Skill form state
  const [newSkill, setNewSkill] = useState({ name: "", category: "other", proficiency: "advanced", yearsUsed: "" });
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [editingSkill, setEditingSkill] = useState<number | null>(null);

  // Experience form state
  const expFormRef = useRef<HTMLDivElement>(null);
  const [showExpForm, setShowExpForm] = useState(false);
  const [editingExp, setEditingExp] = useState<number | null>(null);
  const [expForm, setExpForm] = useState({
    company: "", title: "", location: "", startDate: "", endDate: "", isCurrent: false,
    description: "", achievements: "", technologies: "",
  });

  // Education form state
  const eduFormRef = useRef<HTMLDivElement>(null);
  const [showEduForm, setShowEduForm] = useState(false);
  const [editingEdu, setEditingEdu] = useState<number | null>(null);
  const [eduForm, setEduForm] = useState({
    institution: "", degree: "", fieldOfStudy: "", startDate: "", endDate: "", description: "",
  });

  // Language form state
  const [newLanguage, setNewLanguage] = useState({ name: "", proficiency: "fluent" });

  useEffect(() => {
    fetchAll();
  }, []);

  async function fetchAll() {
    // Each list falls back to [] so one failing endpoint can't crash the page
    const list = async <T,>(url: string): Promise<T[]> => {
      try {
        const data = await apiFetch<T[]>(url);
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    };
    const [p, sk, ex, ed, la, ce] = await Promise.all([
      apiFetch<Profile>("/api/profile").catch((err) => {
        setMessage(`Failed: ${errorMessage(err, "Couldn't load your profile.")}`);
        return null;
      }),
      list<Skill>("/api/skills"),
      list<Experience>("/api/experience"),
      list<Education>("/api/education"),
      list<Language>("/api/languages"),
      list<Certification>("/api/certifications"),
    ]);
    if (p) setProfile(p);
    setSkills(sk);
    setExperience(ex);
    setEducation(ed);
    setLanguages(la);
    setCertifications(ce);
  }

  /** Show the server's error (e.g. a validation message) for a failed save. */
  async function showSaveError(res: Response, fallback: string) {
    const data = await res.json().catch(() => ({}));
    setMessage(`Failed: ${data.error || fallback}`);
    setTimeout(() => setMessage(""), 5000);
  }

  async function importResume(file: File) {
    setImporting(true);
    setMessage("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/profile/import-resume", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        const parts: string[] = [];
        if (data.summary.profileUpdated) parts.push("profile updated");
        if (data.summary.skillsAdded > 0) parts.push(`${data.summary.skillsAdded} skills added`);
        if (data.summary.skillsSkipped > 0) parts.push(`${data.summary.skillsSkipped} skills already existed`);
        if (data.summary.experienceAdded > 0) parts.push(`${data.summary.experienceAdded} experiences added`);
        if (data.summary.educationAdded > 0) parts.push(`${data.summary.educationAdded} education entries added`);
        if (data.summary.certificationsAdded > 0) parts.push(`${data.summary.certificationsAdded} certifications added`);
        if (data.summary.languagesAdded > 0) parts.push(`${data.summary.languagesAdded} languages added`);
        setMessage(`Resume imported: ${parts.join(", ")}`);
        window.dispatchEvent(new Event("credits-updated"));
        await fetchAll();
      } else if (res.status === 402) {
        setMessage(`insufficient:${data.error}`);
      } else {
        setMessage(`Failed: ${data.error || "Unknown error"}`);
      }
    } catch {
      setMessage("Failed: Could not upload resume. Please try again.");
    }

    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function saveProfile() {
    if (!profile) return;
    setSaving(true);
    const res = await fetch("/api/profile", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    setSaving(false);
    if (res.ok) {
      setMessage("Profile saved!");
      setTimeout(() => setMessage(""), 3000);
    } else {
      await showSaveError(res, "Could not save profile");
    }
  }

  async function addSkill() {
    if (!newSkill.name) return;
    const res = await fetch("/api/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newSkill,
        yearsUsed: newSkill.yearsUsed ? parseInt(newSkill.yearsUsed) : null,
      }),
    });
    if (res.ok) {
      setNewSkill({ name: "", category: "other", proficiency: "advanced", yearsUsed: "" });
      const sRes = await fetch("/api/skills");
      if (sRes.ok) setSkills(await sRes.json());
    } else {
      await showSaveError(res, "Could not add skill");
    }
  }

  async function deleteSkill(id: number) {
    const res = await fetch(`/api/skills/${id}`, { method: "DELETE" });
    if (!res.ok) return showSaveError(res, "Could not delete skill");
    setSkills(skills.filter((s) => s.id !== id));
  }

  async function saveExperience() {
    const body = {
      ...expForm,
      achievements: expForm.achievements.split("\n").filter(Boolean),
      technologies: expForm.technologies.split(",").map((t) => t.trim()).filter(Boolean),
    };

    const method = editingExp ? "PUT" : "POST";
    const url = editingExp ? `/api/experience/${editingExp}` : "/api/experience";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      setShowExpForm(false);
      setEditingExp(null);
      setExpForm({ company: "", title: "", location: "", startDate: "", endDate: "", isCurrent: false, description: "", achievements: "", technologies: "" });
      const eRes = await fetch("/api/experience");
      if (eRes.ok) setExperience(await eRes.json());
    } else {
      await showSaveError(res, "Could not save experience");
    }
  }

  async function deleteExperience(id: number) {
    if (!window.confirm("Delete this experience? This cannot be undone.")) return;
    const prev = experience;
    setExperience(experience.filter((e) => e.id !== id));
    try {
      const res = await fetch(`/api/experience/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    } catch {
      setExperience(prev);
      setMessage("Failed to delete experience");
      setTimeout(() => setMessage(""), 3000);
    }
  }

  function editExp(exp: Experience) {
    try {
      setEditingExp(exp.id);
      setExpForm({
        company: exp.company,
        title: exp.title,
        location: exp.location || "",
        startDate: toDateInput(exp.startDate),
        endDate: toDateInput(exp.endDate),
        isCurrent: exp.isCurrent,
        description: exp.description || "",
        achievements: (exp.achievements || []).join("\n"),
        technologies: (exp.technologies || []).join(", "),
      });
      setShowExpForm(true);
      setTimeout(() => expFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (err) {
      console.error("Failed to open edit form:", err);
      setMessage("Failed to open edit form");
      setTimeout(() => setMessage(""), 3000);
    }
  }

  async function saveEducation() {
    const method = editingEdu ? "PUT" : "POST";
    const url = editingEdu ? `/api/education/${editingEdu}` : "/api/education";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(eduForm),
    });

    if (res.ok) {
      setShowEduForm(false);
      setEditingEdu(null);
      setEduForm({ institution: "", degree: "", fieldOfStudy: "", startDate: "", endDate: "", description: "" });
      const edRes = await fetch("/api/education");
      if (edRes.ok) setEducation(await edRes.json());
    } else {
      await showSaveError(res, "Could not save education");
    }
  }

  async function deleteEducation(id: number) {
    if (!window.confirm("Delete this education entry? This cannot be undone.")) return;
    const prev = education;
    setEducation(education.filter((e) => e.id !== id));
    try {
      const res = await fetch(`/api/education/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Delete failed");
    } catch {
      setEducation(prev);
      setMessage("Failed to delete education");
      setTimeout(() => setMessage(""), 3000);
    }
  }

  function editEdu(edu: Education) {
    setEditingEdu(edu.id);
    setEduForm({
      institution: edu.institution,
      degree: edu.degree,
      fieldOfStudy: edu.fieldOfStudy || "",
      startDate: toDateInput(edu.startDate),
      endDate: toDateInput(edu.endDate),
      description: edu.description || "",
    });
    setShowEduForm(true);
    setTimeout(() => eduFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
  }

  async function addCertification() {
    if (!newCert.name.trim()) return;
    const res = await fetch("/api/certifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newCert),
    });
    if (!res.ok) return showSaveError(res, "Could not add certification");
    setNewCert(EMPTY_CERT);
    const cRes = await fetch("/api/certifications");
    if (cRes.ok) setCertifications(await cRes.json());
  }

  async function deleteCertification(id: number) {
    const res = await fetch(`/api/certifications/${id}`, { method: "DELETE" });
    if (!res.ok) return showSaveError(res, "Could not delete certification");
    setCertifications((prev) => prev.filter((c) => c.id !== id));
  }

  async function addLanguage() {
    if (!newLanguage.name.trim()) return;
    const res = await fetch("/api/languages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newLanguage),
    });
    if (res.ok) {
      setNewLanguage({ name: "", proficiency: "fluent" });
      const lRes = await fetch("/api/languages");
      if (lRes.ok) setLanguages(await lRes.json());
    } else {
      await showSaveError(res, "Could not add language");
    }
  }

  async function deleteLanguage(id: number) {
    const res = await fetch(`/api/languages/${id}`, { method: "DELETE" });
    if (!res.ok) return showSaveError(res, "Could not delete language");
    setLanguages(languages.filter((l) => l.id !== id));
  }

  if (!profile) {
    return message.startsWith("Failed:")
      ? <div className="text-sm text-destructive">{message.replace(/^Failed:\s*/, "")}</div>
      : <div className="animate-pulse">Loading...</div>;
  }

  return (
    <div className="max-w-4xl space-y-6 md:space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl md:text-3xl font-bold">Profile</h1>
        <div className="flex items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,application/pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) importResume(file);
            }}
          />
          <Button
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
          >
            <Upload className="h-4 w-4 mr-2" />
            {importing ? "Importing..." : "Import from Resume"}
          </Button>
        </div>
      </div>
      {message && (
        <div className={`p-3 rounded-md text-sm ${
          message.startsWith("insufficient:")
            ? "bg-yellow-50 border border-yellow-200 text-yellow-800 dark:bg-yellow-950 dark:border-yellow-800 dark:text-yellow-200"
            : message.startsWith("Failed")
              ? "bg-red-50 border border-red-200 text-red-800 dark:bg-red-950 dark:border-red-800 dark:text-red-200"
              : "bg-green-50 border border-green-200 text-green-800 dark:bg-green-950 dark:border-green-800 dark:text-green-200"
        }`}>
          {message.startsWith("insufficient:")
            ? <>Insufficient credits. <Link href="/dashboard/credits" className="underline font-medium">Buy Credits</Link></>
            : message
          }
        </div>
      )}
      <ProgressSteps
        steps={RESUME_IMPORT_STEPS}
        isActive={importing}
        className="-mt-3"
      />
      <p className="text-xs text-muted-foreground -mt-4">
        Upload a PDF resume to auto-fill your profile, skills, experience, and education. Costs {getRateCredits("resume_import")} credits.
      </p>

      {/* Personal Info */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-sm font-medium">Full Name</label>
              <Input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Current Title</label>
              <Input value={profile.currentTitle || ""} onChange={(e) => setProfile({ ...profile, currentTitle: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Contact Email</label>
              <Input type="email" value={profile.profileEmail || ""} onChange={(e) => setProfile({ ...profile, profileEmail: e.target.value })} placeholder="Email for resumes (optional)" />
            </div>
            <div>
              <label className="text-sm font-medium">Phone</label>
              <Input value={profile.phone || ""} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Location</label>
              <Input value={profile.location || ""} onChange={(e) => setProfile({ ...profile, location: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Years of Experience</label>
              <Input type="number" value={profile.yearsExperience || ""} onChange={(e) => setProfile({ ...profile, yearsExperience: parseInt(e.target.value) || 0 })} />
            </div>
            <div>
              <label className="text-sm font-medium">LinkedIn URL</label>
              <Input value={profile.linkedinUrl || ""} onChange={(e) => setProfile({ ...profile, linkedinUrl: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">GitHub URL</label>
              <Input value={profile.githubUrl || ""} onChange={(e) => setProfile({ ...profile, githubUrl: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Portfolio URL</label>
              <Input value={profile.portfolioUrl || ""} onChange={(e) => setProfile({ ...profile, portfolioUrl: e.target.value })} />
            </div>
          </div>
          <div>
            <label className="text-sm font-medium">Preferred Work Type</label>
            <Select
              value={profile.preferredWorkType}
              onChange={(e) => setProfile({ ...profile, preferredWorkType: e.target.value })}
              options={[
                { value: "remote", label: "Remote" },
                { value: "hybrid", label: "Hybrid" },
                { value: "onsite", label: "Onsite" },
                { value: "any", label: "Any" },
              ]}
            />
          </div>
          <div>
            <label className="text-sm font-medium">Professional Summary</label>
            <Textarea
              rows={5}
              value={profile.professionalSummary || ""}
              onChange={(e) => setProfile({ ...profile, professionalSummary: e.target.value })}
            />
          </div>
          <div>
            <label className="text-sm font-medium">Writing Sample (optional)</label>
            <Textarea
              rows={4}
              maxLength={5000}
              value={profile.writingSample || ""}
              onChange={(e) => setProfile({ ...profile, writingSample: e.target.value })}
              placeholder="Paste a few paragraphs you wrote yourself, such as an email or an old cover letter"
            />
            <p className="text-xs text-muted-foreground mt-1">Cover letters will follow your tone and vocabulary.</p>
          </div>
          <Button onClick={saveProfile} disabled={saving}>
            <Save className="h-4 w-4 mr-2" />
            {saving ? "Saving..." : "Save Profile"}
          </Button>
        </CardContent>
      </Card>

      {/* Skills */}
      <Card>
        <CardHeader>
          <CardTitle>Skills</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {skills.map((skill) => (
              <Badge
                key={skill.id}
                variant={skill.isPrimary ? "default" : "secondary"}
                className="flex items-center gap-1 cursor-default"
              >
                {skill.name}
                {skill.yearsUsed && <span className="opacity-70">({skill.yearsUsed}y)</span>}
                <button onClick={() => deleteSkill(skill.id)} className="ml-1 hover:text-destructive">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-end">
            <div className="col-span-2 sm:col-span-1">
              <label className="text-sm font-medium">Skill Name</label>
              <Input
                placeholder="e.g. Python"
                value={newSkill.name}
                onChange={(e) => setNewSkill({ ...newSkill, name: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && addSkill()}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Category</label>
              <Select
                value={newSkill.category}
                onChange={(e) => setNewSkill({ ...newSkill, category: e.target.value })}
                options={CATEGORIES}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Level</label>
              <Select
                value={newSkill.proficiency}
                onChange={(e) => setNewSkill({ ...newSkill, proficiency: e.target.value })}
                options={PROFICIENCIES}
              />
            </div>
            <div className="flex gap-2 items-end">
              <div className="w-20">
                <label className="text-sm font-medium">Years</label>
                <Input
                  type="number"
                  placeholder="Yrs"
                  value={newSkill.yearsUsed}
                  onChange={(e) => setNewSkill({ ...newSkill, yearsUsed: e.target.value })}
                />
              </div>
              <Button onClick={addSkill} size="icon" className="shrink-0">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Work Experience */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Work Experience</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setShowExpForm(!showExpForm);
              setEditingExp(null);
              setExpForm({ company: "", title: "", location: "", startDate: "", endDate: "", isCurrent: false, description: "", achievements: "", technologies: "" });
              if (!showExpForm) setTimeout(() => expFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
            }}
          >
            <Plus className="h-4 w-4 mr-1" />
            Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showExpForm && (
            <div ref={expFormRef} className="border rounded-lg p-4 space-y-3 bg-muted/30">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Company</label>
                  <Input value={expForm.company} onChange={(e) => setExpForm({ ...expForm, company: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Title</label>
                  <Input value={expForm.title} onChange={(e) => setExpForm({ ...expForm, title: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Location</label>
                  <Input value={expForm.location} onChange={(e) => setExpForm({ ...expForm, location: e.target.value })} />
                </div>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-sm font-medium">Start Date</label>
                    <Input type="date" value={expForm.startDate} onChange={(e) => setExpForm({ ...expForm, startDate: e.target.value })} />
                  </div>
                  <div className="flex-1">
                    <label className="text-sm font-medium">End Date</label>
                    <Input
                      type="date"
                      value={expForm.endDate}
                      onChange={(e) => setExpForm({ ...expForm, endDate: e.target.value })}
                      disabled={expForm.isCurrent}
                    />
                  </div>
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={expForm.isCurrent}
                  onChange={(e) => setExpForm({ ...expForm, isCurrent: e.target.checked, endDate: "" })}
                />
                Current position
              </label>
              <div>
                <label className="text-sm font-medium">Description</label>
                <Textarea value={expForm.description} onChange={(e) => setExpForm({ ...expForm, description: e.target.value })} rows={2} />
              </div>
              <div>
                <label className="text-sm font-medium">Achievements (one per line)</label>
                <Textarea value={expForm.achievements} onChange={(e) => setExpForm({ ...expForm, achievements: e.target.value })} rows={4} placeholder="Led team of 10 engineers..." />
              </div>
              <div>
                <label className="text-sm font-medium">Technologies (comma-separated)</label>
                <Input value={expForm.technologies} onChange={(e) => setExpForm({ ...expForm, technologies: e.target.value })} placeholder="Java, Spring, Docker..." />
              </div>
              <div className="flex gap-2">
                <Button onClick={saveExperience}>
                  <Save className="h-4 w-4 mr-1" />
                  {editingExp ? "Update" : "Add Experience"}
                </Button>
                <Button variant="outline" onClick={() => { setShowExpForm(false); setEditingExp(null); }}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          {experience.map((exp) => (
            <div key={exp.id} className="border rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{exp.title}</h3>
                  <p className="text-sm text-muted-foreground">
                    {exp.company} {exp.location && `| ${exp.location}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatDateDisplay(exp.startDate)} - {exp.isCurrent ? "Present" : formatDateDisplay(exp.endDate)}
                  </p>
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => editExp(exp)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteExperience(exp.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
              {exp.description && <p className="text-sm mt-2">{exp.description}</p>}
              {exp.achievements && exp.achievements.length > 0 && (
                <ul className="list-disc list-inside text-sm mt-2 space-y-1">
                  {exp.achievements.map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              )}
              {exp.technologies && exp.technologies.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {exp.technologies.map((t, i) => (
                    <Badge key={i} variant="outline" className="text-xs">{t}</Badge>
                  ))}
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Education */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Education</CardTitle>
          <Button
            size="sm"
            onClick={() => {
              setShowEduForm(!showEduForm);
              setEditingEdu(null);
              setEduForm({ institution: "", degree: "", fieldOfStudy: "", startDate: "", endDate: "", description: "" });
              if (!showEduForm) setTimeout(() => eduFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
            }}
          >
            <Plus className="h-4 w-4 mr-1" />
            Add
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {showEduForm && (
            <div ref={eduFormRef} className="border rounded-lg p-4 space-y-3 bg-muted/30">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-sm font-medium">Institution</label>
                  <Input value={eduForm.institution} onChange={(e) => setEduForm({ ...eduForm, institution: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium">Degree</label>
                  <Input value={eduForm.degree} onChange={(e) => setEduForm({ ...eduForm, degree: e.target.value })} placeholder="e.g. Bachelor of Science" />
                </div>
                <div>
                  <label className="text-sm font-medium">Field of Study</label>
                  <Input value={eduForm.fieldOfStudy} onChange={(e) => setEduForm({ ...eduForm, fieldOfStudy: e.target.value })} placeholder="e.g. Computer Science" />
                </div>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <label className="text-sm font-medium">Start Date</label>
                    <Input type="date" value={eduForm.startDate} onChange={(e) => setEduForm({ ...eduForm, startDate: e.target.value })} />
                  </div>
                  <div className="flex-1">
                    <label className="text-sm font-medium">End Date</label>
                    <Input type="date" value={eduForm.endDate} onChange={(e) => setEduForm({ ...eduForm, endDate: e.target.value })} />
                  </div>
                </div>
              </div>
              <div>
                <label className="text-sm font-medium">Description</label>
                <Textarea value={eduForm.description} onChange={(e) => setEduForm({ ...eduForm, description: e.target.value })} rows={2} placeholder="Notable coursework, honors, activities..." />
              </div>
              <div className="flex gap-2">
                <Button onClick={saveEducation}>
                  <Save className="h-4 w-4 mr-1" />
                  {editingEdu ? "Update" : "Add Education"}
                </Button>
                <Button variant="outline" onClick={() => { setShowEduForm(false); setEditingEdu(null); }}>
                  Cancel
                </Button>
              </div>
            </div>
          )}
          {education.map((edu) => (
            <div key={edu.id} className="border rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold">{edu.degree}</h3>
                  <p className="text-sm text-muted-foreground">{edu.institution}</p>
                  {edu.fieldOfStudy && <p className="text-sm">{edu.fieldOfStudy}</p>}
                  {(edu.startDate || edu.endDate) && (
                    <p className="text-xs text-muted-foreground">
                      {formatDateDisplay(edu.startDate)}{edu.startDate && edu.endDate && " - "}{formatDateDisplay(edu.endDate)}
                    </p>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="icon" onClick={() => editEdu(edu)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteEducation(edu.id)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
              {edu.description && <p className="text-sm mt-1 text-muted-foreground">{edu.description}</p>}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Certifications */}
      <Card>
        <CardHeader>
          <CardTitle>Certifications</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {certifications.map((cert) => (
            <div key={cert.id} className="border rounded-lg p-3 flex items-start justify-between">
              <div>
                <p className="font-medium text-sm">{cert.name}</p>
                <p className="text-xs text-muted-foreground">
                  {[cert.issuingOrg, formatDateDisplay(cert.issueDate), cert.expiryDate && `expires ${formatDateDisplay(cert.expiryDate)}`].filter(Boolean).join(" | ")}
                </p>
              </div>
              <Button variant="ghost" size="icon" aria-label={`Delete ${cert.name}`} onClick={() => deleteCertification(cert.id)}>
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          ))}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input value={newCert.name} onChange={(e) => setNewCert({ ...newCert, name: e.target.value })} placeholder="e.g. AWS Solutions Architect" />
            </div>
            <div>
              <label className="text-sm font-medium">Issued by</label>
              <Input value={newCert.issuingOrg} onChange={(e) => setNewCert({ ...newCert, issuingOrg: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Issue Date</label>
              <Input type="date" value={newCert.issueDate} onChange={(e) => setNewCert({ ...newCert, issueDate: e.target.value })} />
            </div>
            <div>
              <label className="text-sm font-medium">Expiry Date</label>
              <Input type="date" value={newCert.expiryDate} onChange={(e) => setNewCert({ ...newCert, expiryDate: e.target.value })} />
            </div>
          </div>
          <Button onClick={addCertification} disabled={!newCert.name.trim()}>
            <Plus className="h-4 w-4 mr-1" />
            Add Certification
          </Button>
        </CardContent>
      </Card>

      {/* Languages */}
      <Card>
        <CardHeader>
          <CardTitle>Languages</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {languages.map((lang) => (
              <Badge
                key={lang.id}
                variant="secondary"
                className="flex items-center gap-1 cursor-default capitalize"
              >
                {lang.name}
                <span className="opacity-70">({lang.proficiency})</span>
                <button onClick={() => deleteLanguage(lang.id)} className="ml-1 hover:text-destructive">
                  <X className="h-3 w-3" />
                </button>
              </Badge>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-end">
            <div>
              <label className="text-sm font-medium">Language</label>
              <Input
                placeholder="e.g. English"
                value={newLanguage.name}
                onChange={(e) => setNewLanguage({ ...newLanguage, name: e.target.value })}
                onKeyDown={(e) => e.key === "Enter" && addLanguage()}
              />
            </div>
            <div>
              <label className="text-sm font-medium">Level</label>
              <Select
                value={newLanguage.proficiency}
                onChange={(e) => setNewLanguage({ ...newLanguage, proficiency: e.target.value })}
                options={LANGUAGE_LEVELS}
              />
            </div>
            <div>
              <Button onClick={addLanguage} size="icon" className="shrink-0">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
