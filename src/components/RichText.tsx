import { Fragment } from "react";
import type { Span } from "@/content/site";

/** Renders runs of text from site.ts, linking the ones with an href. */
export function RichText({ spans }: { spans: Span[] }) {
  return spans.map((span) =>
    span.href ? (
      <a key={span.text} href={span.href}>
        {span.text}
      </a>
    ) : (
      <Fragment key={span.text}>{span.text}</Fragment>
    ),
  );
}
