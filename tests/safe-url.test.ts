import { describe, it, expect } from "vitest";
import { isPrivateAddress, assertPublicHttpUrl, UnsafeUrlError } from "@/lib/safe-url";

describe("isPrivateAddress", () => {
  it.each([
    "127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1",
    "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255",
    "::1", "::", "fe80::1", "fd00::1", "fc00::1", "ff02::1",
    "::ffff:127.0.0.1", "::ffff:7f00:1", "::ffff:10.0.0.1", "64:ff9b::a9fe:a9fe",
    "not-an-ip",
  ])("blocks %s", (ip) => {
    expect(isPrivateAddress(ip)).toBe(true);
  });

  it.each(["8.8.8.8", "1.1.1.1", "172.32.0.1", "104.16.0.1", "2606:4700::1111", "::ffff:8.8.8.8"])(
    "allows %s",
    (ip) => {
      expect(isPrivateAddress(ip)).toBe(false);
    },
  );
});

describe("assertPublicHttpUrl", () => {
  it.each([
    ["file:///etc/passwd", "Only http and https"],
    ["ftp://example.com/", "Only http and https"],
    ["javascript:alert(1)", "Only http and https"],
    ["http://user:pw@8.8.8.8/", "credentials"],
    ["http://8.8.8.8:22/", "Non-standard ports"],
    ["http://127.0.0.1/", "not allowed"],
    ["http://[::1]/", "not allowed"],
    ["http://169.254.169.254/latest/meta-data/", "not allowed"],
    ["http://2130706433/", "not allowed"], // decimal 127.0.0.1
    ["http://0x7f.1/", "not allowed"], // hex 127.0.0.1
    ["http://localhost/", "not allowed"],
    ["http://foo.internal/", "not allowed"],
    ["not a url", "Invalid URL"],
  ])("rejects %s", async (url, msg) => {
    await expect(assertPublicHttpUrl(url)).rejects.toThrow(UnsafeUrlError);
    await expect(assertPublicHttpUrl(url)).rejects.toThrow(msg);
  });

  it("accepts a public IP literal on a standard port", async () => {
    await expect(assertPublicHttpUrl("https://8.8.8.8/")).resolves.toBeInstanceOf(URL);
    await expect(assertPublicHttpUrl("http://8.8.8.8:8080/x")).resolves.toBeInstanceOf(URL);
  });
});
