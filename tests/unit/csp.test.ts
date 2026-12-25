import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { themeScript } from "@/lib/time";
import {
  HEADER_POLICY,
  hashSource,
  inlineScripts,
  pagePolicy,
  withPolicy,
} from "../../scripts/csp.mjs";

const page = (head: string, body = "") =>
  `<!DOCTYPE html><html><head><meta charSet="utf-8"/>${head}</head><body>${body}</body></html>`;

const policyOf = (html: string) =>
  /<meta http-equiv="Content-Security-Policy" content="([^"]*)"\/>/.exec(
    html,
  )?.[1] ?? "";

describe("inlineScripts", () => {
  it("keeps inline scripts a browser would run, exactly as written", () => {
    const html = page(
      `<script>a()</script><script type="module">b()</script>`,
      `<script src="/c.js"></script><script type="application/ld+json">{"x":1}</script><script async="" src="/d.js"></script><script>
 e()</script>`,
    );
    expect(inlineScripts(html)).toEqual(["a()", "b()", "\n e()"]);
  });
});

describe("hashSource", () => {
  it("is the base64 SHA-256 of the UTF-8 text, as browsers compute it", () => {
    expect(hashSource("")).toBe(
      "'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='",
    );
    const text = 'self.__next_f.push([1,"é"])';
    expect(hashSource(text)).toBe(
      `'sha256-${createHash("sha256").update(Buffer.from(text, "utf8")).digest("base64")}'`,
    );
  });
});

describe("pagePolicy", () => {
  it("allows only this site's files and the given hashes", () => {
    const policy = pagePolicy(["'sha256-b'", "'sha256-a'", "'sha256-a'"]);
    expect(policy).toContain("script-src 'self' 'sha256-a' 'sha256-b';");
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("style-src 'self';");
    expect(policy).toContain("object-src 'none'");
    expect(policy).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
  });

  it("keeps frame-ancestors in the header, where it works", () => {
    expect(HEADER_POLICY).toContain("frame-ancestors 'none'");
    expect(HEADER_POLICY).not.toContain("script-src");
  });
});

describe("withPolicy", () => {
  const html = page(
    `<script>${themeScript}</script><script src="/a.js"></script>`,
    `<script>self.__next_f.push([0])</script><script type="application/ld+json">{}</script>`,
  );

  it("allows the theme script and Next.js's inline scripts by hash", () => {
    const policy = policyOf(withPolicy(html));
    expect(policy).toContain(hashSource(themeScript));
    expect(policy).toContain(hashSource("self.__next_f.push([0])"));
    expect(policy).not.toContain(hashSource("{}"));
  });

  it("puts the policy straight after the charset, before every script", () => {
    const out = withPolicy(html);
    const meta = out.indexOf('http-equiv="Content-Security-Policy"');
    expect(out.indexOf('<meta charSet="utf-8"/>')).toBeLessThan(meta);
    expect(meta).toBeLessThan(out.indexOf("<script"));
  });

  it("replaces an earlier policy, so running twice changes nothing", () => {
    const once = withPolicy(html);
    expect(withPolicy(once)).toBe(once);
    expect(once.match(/Content-Security-Policy/g)).toHaveLength(1);
  });

  it.each([
    ["an inline event handler", `<button onclick="x()">x</button>`],
    ["a javascript: link", `<a href="javascript:x()">x</a>`],
    ["a style attribute", `<p style="color:red">x</p>`],
    ["a style element", `<style>p{color:red}</style>`],
  ])("fails the build on %s, which the policy would block", (_, markup) => {
    expect(() => withPolicy(page("", markup), { name: "x.html" })).toThrow(
      /x\.html: .* would be blocked/,
    );
  });

  it("hashes inline styles only where allowed (Next.js's error page)", () => {
    const errorPage = page(
      "<style>body{margin:0}</style>",
      `<div style="font-family:&quot;Segoe UI&quot;">x</div>`,
    );
    const policy = policyOf(withPolicy(errorPage, { allowInlineStyles: true }));
    expect(policy).toContain(
      `style-src 'self' ${hashSource("body{margin:0}")} 'unsafe-hashes' ${hashSource('font-family:"Segoe UI"')};`,
    );
    expect(policy).not.toContain("unsafe-inline");
  });
});
