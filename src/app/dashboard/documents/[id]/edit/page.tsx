"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { ApiError, apiFetch, errorMessage } from "@/lib/api-client";
import { useCreditRates } from "@/hooks/use-credit-rates";
import { ArrowLeft, Save, FileDown, Loader2, Sparkles } from "lucide-react";

interface DocumentData {
  id: number;
  docType: string;
  contentHtml: string;
  version: number;
  jobTitle: string;
  company: string;
  pdfPath: string | null;
  matchReport: { matched: string[]; missing: string[] } | null;
}

export default function DocumentEditPage() {
  const params = useParams();
  const router = useRouter();
  const editorRef = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<DocumentData | null>(null);
  const [saving, setSaving] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [message, setMessage] = useState("");
  const [hasChanges, setHasChanges] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [improving, setImproving] = useState(false);
  const { getRateCredits } = useCreditRates();

  useEffect(() => {
    fetchDocument();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.id]);

  async function fetchDocument() {
    const res = await fetch(`/api/documents/${params.id}`);
    if (res.ok) {
      const data = await res.json();
      setDoc(data);
    } else {
      setMessage("Document not found");
    }
  }

  function getEditorHtml(): string {
    if (!editorRef.current || !doc) return "";
    // Reconstruct the full HTML document with the edited body content
    const bodyContent = editorRef.current.innerHTML;
    // Extract head/style from original contentHtml
    const headMatch = doc.contentHtml.match(/<head[^>]*>([\s\S]*?)<\/head>/i);
    const head = headMatch ? headMatch[0] : "";
    return `<!DOCTYPE html>\n<html>\n${head}\n<body>\n${bodyContent}\n</body>\n</html>`;
  }

  const handleInput = useCallback(() => {
    setHasChanges(true);
  }, []);

  async function saveDraft() {
    if (!doc) return;
    setSaving(true);
    setMessage("");

    const contentHtml = getEditorHtml();

    const res = await fetch(`/api/documents/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentHtml }),
    });

    if (res.ok) {
      const data = await res.json();
      // Saving removes the outdated PDF
      setDoc({ ...doc, contentHtml, pdfPath: null, matchReport: data.matchReport });
      setHasChanges(false);
      setMessage("Draft saved");
      setTimeout(() => setMessage(""), 3000);
    } else {
      setMessage("Failed to save");
    }
    setSaving(false);
  }

  async function improve() {
    if (!doc) return;
    setImproving(true);
    setMessage("");
    try {
      const data = await apiFetch<{ id: number }>(`/api/documents/${doc.id}/improve`, {
        method: "POST",
        body: JSON.stringify({ instruction, contentHtml: getEditorHtml() }),
      });
      window.dispatchEvent(new Event("credits-updated"));
      setInstruction("");
      setHasChanges(false);
      router.replace(`/dashboard/documents/${data.id}/edit`);
    } catch (err) {
      setMessage(err instanceof ApiError && err.status === 402
        ? `${err.message}. You can buy credits on the Credits page.`
        : errorMessage(err));
    }
    setImproving(false);
  }

  async function createPdf() {
    if (!doc) return;
    setGeneratingPdf(true);
    setMessage("");

    const contentHtml = getEditorHtml();

    const res = await fetch(`/api/documents/${doc.id}/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentHtml }),
    });

    if (res.ok) {
      const data = await res.json();
      setDoc({ ...doc, contentHtml, pdfPath: data.pdfPath });
      setHasChanges(false);
      setMessage("PDF created!");
      if (data.pdfPath) {
        window.open(data.pdfPath, "_blank");
      }
    } else {
      const data = await res.json();
      setMessage(`PDF error: ${data.error}`);
    }
    setGeneratingPdf(false);
  }

  // Extract body content from the full HTML for the contentEditable div
  function getBodyContent(html: string): string {
    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
    return bodyMatch ? bodyMatch[1] : html;
  }

  // Set editor content via ref once on load — avoids dangerouslySetInnerHTML re-render cursor reset
  useEffect(() => {
    if (doc && editorRef.current) {
      editorRef.current.innerHTML = getBodyContent(doc.contentHtml);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.id]);

  if (!doc) {
    return <div className="animate-pulse">Loading...</div>;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-lg md:text-xl font-bold">
              Edit {doc.docType === "resume" ? "Resume" : "Cover Letter"}
            </h1>
            <p className="text-sm text-muted-foreground">
              {doc.jobTitle} at {doc.company} (v{doc.version})
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={saveDraft}
            disabled={saving || !hasChanges}
          >
            {saving ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-1" />
            )}
            Save Draft
          </Button>
          <Button
            size="sm"
            onClick={createPdf}
            disabled={generatingPdf}
          >
            {generatingPdf ? (
              <Loader2 className="h-4 w-4 mr-1 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4 mr-1" />
            )}
            Create PDF
          </Button>
        </div>
      </div>

      {message && (
        <div className="p-3 rounded-md bg-muted text-sm">{message}</div>
      )}

      {/* Improve with AI */}
      <Card className="p-4 space-y-2">
        <label htmlFor="improve" className="text-sm font-medium">Improve with AI</label>
        <Textarea
          id="improve"
          rows={2}
          maxLength={2000}
          value={instruction}
          onChange={(e) => setInstruction(e.target.value)}
          disabled={improving}
          placeholder="What should change? E.g. 'Shorten the summary', 'Put my AWS work first', 'Make the tone less formal'"
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button size="sm" onClick={improve} disabled={improving || instruction.trim().length < 3}>
            {improving ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Sparkles className="h-4 w-4 mr-1" />}
            {improving ? "Working..." : `Apply (${getRateCredits("improve_document")} cr)`}
          </Button>
          <p className="text-xs text-muted-foreground">Uses the text below, including your edits, and saves a new version.</p>
        </div>
      </Card>

      {doc.matchReport && (
        <Card className="p-4 space-y-3">
          <p className="text-sm font-medium">
            Job keywords: {doc.matchReport.matched.length} of {doc.matchReport.matched.length + doc.matchReport.missing.length} in your resume
          </p>
          {doc.matchReport.matched.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {doc.matchReport.matched.map((k) => <Badge key={k} variant="success">{k}</Badge>)}
            </div>
          )}
          {doc.matchReport.missing.length > 0 && (
            <>
              <div className="flex flex-wrap gap-1">
                {doc.matchReport.missing.map((k) => <Badge key={k} variant="outline">{k}</Badge>)}
              </div>
              <p className="text-xs text-muted-foreground">
                The outlined terms are in the job posting but not in your resume. We never add skills you did not list.
                If one is true for you, add it to your profile and generate again, or type it in below. Updates when you save.
              </p>
            </>
          )}
        </Card>
      )}

      {/* Editor */}
      <Card className="overflow-hidden">
        <div
          ref={editorRef}
          contentEditable={!improving}
          suppressContentEditableWarning
          onInput={handleInput}
          className={doc.docType === "resume" ? "doc-editor doc-editor--resume p-6 md:p-10 min-h-[600px] focus:outline-none" : "doc-editor doc-editor--cover p-6 md:p-10 min-h-[600px] focus:outline-none"}
          style={{
            fontFamily: "Arial, Helvetica, sans-serif",
            fontSize: doc.docType === "resume" ? "10pt" : "11pt",
            lineHeight: doc.docType === "resume" ? "1.3" : "1.4",
            color: "#1a1a1a",
            maxWidth: doc.docType === "resume" ? "7.4in" : "6.5in",
            margin: "0 auto",
          }}
        />
      </Card>

      <style jsx global>{`
        /* Resume — must mirror src/lib/resume-style.ts so the editor preview matches the PDF. */
        .doc-editor--resume h1 { font-size: 22pt; font-weight: 700; margin: 0 0 2pt 0; color: #111; letter-spacing: 0.2pt; text-align: center; }
        .doc-editor--resume h1 + p { font-size: 9.5pt; color: #444; margin: 0 0 2pt 0; text-align: center; }
        .doc-editor--resume h2 {
          font-size: 11pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.6pt;
          margin: 12pt 0 4pt 0; padding-bottom: 2pt; border-bottom: 0.75pt solid #333; color: #1a1a1a;
        }
        .doc-editor--resume h2:first-of-type { margin-top: 8pt; }
        .doc-editor--resume h3 { font-size: 11pt; font-weight: 700; margin: 7pt 0 1pt 0; color: #1a1a1a; }
        .doc-editor--resume h3 + p { font-size: 9.5pt; color: #444; margin: 0 0 3pt 0; }
        .doc-editor--resume p { margin: 0 0 4pt 0; }
        .doc-editor--resume p[style*="text-align:center"] { font-size: 10pt; color: #333; margin: 4pt 0 6pt 0; font-weight: 600; }
        .doc-editor--resume ul { margin: 1pt 0 6pt 0; padding-left: 16pt; list-style: disc; }
        .doc-editor--resume li { margin-bottom: 2pt; }
        .doc-editor--resume hr { border: none; border-top: 0.5pt solid #ccc; margin: 6pt 0; }
        .doc-editor--resume strong { font-weight: 700; }
        .doc-editor--resume a { color: inherit; text-decoration: underline; }

        /* Cover letter: must mirror COVER_LETTER_CSS in src/lib/document-html.ts. */
        .doc-editor--cover h1 { font-size: 14pt; margin: 0 0 12pt 0; font-weight: bold; }
        .doc-editor--cover p { margin: 0 0 10pt 0; }
        .doc-editor--cover strong { font-weight: 600; }
      `}</style>
    </div>
  );
}
