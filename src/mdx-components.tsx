import type { MDXComponents } from "mdx/types";

/**
 * How Markdown renders in posts. Links, focus and colours come from
 * globals.css; this only sets the rhythm of the prose.
 */
const components: MDXComponents = {
  h2: (props) => <h2 className="mt-6 text-[1.125rem]" {...props} />,
  h3: (props) => <h3 className="mt-4" {...props} />,
  ul: (props) => <ul className="list-disc pl-5 marker:text-mute" {...props} />,
  ol: (props) => (
    <ol className="list-decimal pl-5 marker:text-mute" {...props} />
  ),
  li: (props) => <li className="mt-1 first:mt-0" {...props} />,
  blockquote: (props) => (
    <blockquote className="border-line border-l-2 pl-4 text-mute" {...props} />
  ),
  code: (props) => (
    <code
      className="rounded bg-tile px-1 py-0.5 text-[0.9em] [pre_&]:bg-transparent [pre_&]:p-0"
      {...props}
    />
  ),
  pre: (props) => (
    <pre
      className="overflow-x-auto rounded-lg bg-tile p-4 text-[0.875rem] leading-relaxed"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: focusable so a keyboard can scroll a long line of code
      tabIndex={0}
      {...props}
    />
  ),
  hr: () => <hr className="border-line" />,
};

export function useMDXComponents(): MDXComponents {
  return components;
}
