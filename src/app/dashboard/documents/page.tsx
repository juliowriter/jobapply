"use client";

import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download, FileText, Mail, Trash2, Pencil } from "lucide-react";
import Link from "next/link";

interface Document {
  id: number;
  docType: string;
  version: number;
  isActive: boolean;
  pdfPath: string | null;
  modelUsed: string | null;
  createdAt: string;
  jobTitle: string;
  company: string;
}

export default function DocumentsPage() {
  const [docs, setDocs] = useState<Document[]>([]);

  useEffect(() => {
    fetchDocs();
  }, []);

  async function fetchDocs() {
    const res = await fetch("/api/documents");
    if (res.ok) {
      setDocs(await res.json());
    }
  }

  async function deleteDoc(id: number) {
    if (!window.confirm("Delete this document? This cannot be undone.")) return;
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (res.ok) {
      fetchDocs();
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl md:text-3xl font-bold">Generated Documents</h1>

      {docs.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center text-muted-foreground">
            No documents generated yet. Visit a job listing and click &quot;Generate Resume&quot; or &quot;Generate Cover Letter&quot;.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {docs.map((doc) => (
            <Card key={doc.id}>
              <CardContent className="p-3 md:p-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    {doc.docType === "resume" ? (
                      <FileText className="h-5 w-5 text-primary shrink-0" />
                    ) : (
                      <Mail className="h-5 w-5 text-primary shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-sm md:text-base truncate">
                        {doc.docType === "resume" ? "Resume" : "Cover Letter"} for {doc.jobTitle}
                      </p>
                      <p className="text-xs md:text-sm text-muted-foreground">
                        {doc.company} | v{doc.version} | {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-8 sm:ml-0">
                    {doc.isActive && <Badge variant="success">Active</Badge>}
                    <Link href={`/dashboard/documents/${doc.id}/edit`}>
                      <Button variant="outline" size="sm">
                        <Pencil className="h-4 w-4 mr-1" />
                        Edit
                      </Button>
                    </Link>
                    {doc.pdfPath && (
                      <a href={doc.pdfPath} target="_blank" rel="noopener noreferrer">
                        <Button variant="outline" size="sm">
                          <Download className="h-4 w-4 mr-1" />
                          PDF
                        </Button>
                      </a>
                    )}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteDoc(doc.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
