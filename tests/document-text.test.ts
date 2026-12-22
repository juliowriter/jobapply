import { describe, it, expect } from "vitest";
import { documentHtmlToText } from "@/lib/document-html";

describe("documentHtmlToText", () => {
  it("returns readable text without head, styles or tags", () => {
    const html = "<html><head><style>p{}</style></head><body><h1>Ana</h1><p>a &amp; b<br>c</p><ul><li>x</li><li>y</li></ul></body></html>";
    expect(documentHtmlToText(html)).toBe("Ana\na & b\nc\n- x\n- y");
  });
});
