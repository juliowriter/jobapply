/** Sources whose terms require a visible credit with a link to the listing. */
const CREDITED: Record<string, string> = { himalayas: "Himalayas", remotive: "Remotive" };

export function SourceCredit({ source, url }: { source: string; url: string | null }) {
  if (!CREDITED[source] || !url) return null;
  return (
    <a href={url} target="_blank" rel="noopener" className="text-xs text-muted-foreground underline hover:text-primary">
      via {CREDITED[source]}
    </a>
  );
}
