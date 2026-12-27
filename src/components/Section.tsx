import type { ReactNode } from "react";

type SectionProps = {
  id?: string;
  title: string;
  children: ReactNode;
};

/** A section: a quiet heading beside its content (stacked below 641px). */
export function Section({ id, title, children }: SectionProps) {
  return (
    <section
      id={id}
      className="mt-[clamp(36px,5vw,56px)] grid grid-cols-1 gap-x-8 gap-y-2 min-[641px]:grid-cols-[minmax(0,1fr)_minmax(0,2.6fr)]"
    >
      <h2 className="font-normal text-mute">{title}</h2>
      {children}
    </section>
  );
}
