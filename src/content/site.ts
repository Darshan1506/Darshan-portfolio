/**
 * Everything the home page says about its owner.
 *
 * Name, email, social links and projects are placeholders from the approved
 * design. Replace each `TODO` with the real thing; never invent real-looking values.
 */

/** A run of text, optionally linked. */
export type Span = { text: string; href?: string };

export type Link = { label: string; href: string };

export type Job = {
  when: string;
  company: Link;
  role: string;
};

export type Project = {
  name: string;
  kind: string;
  summary: string;
};

export type Site = {
  title: string;
  /** For search results and share previews. */
  description: string;
  owner: {
    name: string;
    role: string;
    email: string;
  };
  about: Span[][];
  jobs: Job[];
  projects: Project[];
  projectsNote?: string;
  links: Link[];
};

const employer: Link = { label: "021.trade", href: "https://021.trade" };

const intro: Span[] = [
  { text: "I'm a full stack engineer at " },
  { text: employer.label, href: employer.href },
  { text: ", a stock broker with an app for stocks, futures and options." },
];

export const site: Site = {
  title: "Mumbai engineer portfolio",
  // The about page's first paragraph, as plain text.
  description: intro.map((span) => span.text).join(""),
  owner: {
    name: "Your name", // TODO: real name
    role: "Full stack engineer from Mumbai",
    email: "hello@example.com", // TODO: real email
  },
  about: [
    intro,
    // TODO: confirm — draft copy.
    [
      {
        text: "I work across the whole product, from the database to the button you press.",
      },
    ],
  ],
  jobs: [{ when: "Now", company: employer, role: "Full stack engineer" }],
  // TODO: replace these three sample projects with real ones.
  projects: [
    {
      name: "Tidewatch",
      kind: "Web app",
      summary: "High tide and rain alerts for the commute",
    },
    {
      name: "Splitwala",
      kind: "Mobile",
      summary: "Splits a dinner bill from one photo",
    },
    {
      name: "Tinylog",
      kind: "Open source",
      summary: "A logger small enough to read in one sitting",
    },
  ],
  // TODO: remove once the projects above are real.
  projectsNote: "These three projects are samples until yours go in.",
  // TODO: real profile URLs.
  links: [
    { label: "GitHub", href: "https://github.com" },
    { label: "LinkedIn", href: "https://www.linkedin.com" },
    { label: "X", href: "https://x.com" },
  ],
};
