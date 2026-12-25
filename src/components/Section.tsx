import type { ReactNode } from "react";

type SectionProps = {
  id?: string;
  title: string;
  /** "split": heading beside the content (stacked below 641px). "stack": heading above. */
  layout?: "split" | "stack";
  children: ReactNode;
};

/** A home page section: a quiet heading and its content. */
export function Section({
  id,
  title,
  layout = "split",
  children,
}: SectionProps) {
  const grid =
    layout === "split"
      ? "grid grid-cols-1 gap-x-8 gap-y-2 min-[641px]:grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)]"
      : "block";
  return (
    <section id={id} className={`mt-[clamp(36px,5vw,56px)] ${grid}`}>
      <h2 className="font-normal text-mute">{title}</h2>
      {children}
    </section>
  );
}
