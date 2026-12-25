/**
 * Structured data for search engines. A data block, not a script: browsers
 * never run it, so the Content-Security-Policy doesn't need to allow it.
 */
export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON with "<" escaped, so it can't close the tag
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}

/** JSON with every "<" escaped, so "</script>" in a value can't end the block. */
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
