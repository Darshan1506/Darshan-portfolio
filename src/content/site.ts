/**
 * Everything the home page says about its owner. This text is final and the
 * owner's own: use it word for word.
 */

/** A run of text, optionally linked. */
export type Span = { text: string; href?: string };

export type Link = { label: string; href: string };

export type Job = {
  when: string;
  /** The place, linked when it has a site. */
  place: { label: string; href?: string };
  role: string;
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
  links: Link[];
};

const role = "Full stack engineer";

export const site: Site = {
  title: "Darshan Rajpurohit",
  description: role,
  owner: {
    name: "Darshan Rajpurohit",
    role,
    email: "darshanrajpurohit47@gmail.com",
  },
  about: [
    [
      {
        text: "You must be wondering why there's a bridge here. It's the Bandra-Worli Sea Link in Mumbai, the city where I've spent my whole life. I wanted this page to open with something that's a part of me.",
      },
    ],
    [
      {
        text: "As a kid, I always wanted to build something people would use. A car, a building, an umbrella, a rocket, anything. Software is how I get to do it.",
      },
    ],
    [
      {
        text: "Give me a problem I care about and I'll take it all the way, from the first idea to the thing people use.",
      },
    ],
    [
      { text: "I joined " },
      { text: "021 Trade", href: "https://021.trade" },
      {
        text: ", a stock brokerage, as a founding full stack engineer. I helped build its whole frontend from scratch and went on to lead the frontend team. On the backend, I've worked on the systems that process stock exchange data (NSE/BSE) and send live prices to every service that needs them.",
      },
    ],
    [
      { text: "Before that, I ran my own agency with my friend " },
      { text: "Priti", href: "https://x.com/pritisinghhhh" },
      {
        text: " for a year, working with UK clients. I spent most of it building a phishing simulator from scratch, which trains employees to spot phishing emails and generates reports.",
      },
    ],
    [
      {
        text: "Away from work, I love movies and shows, and everything about how they're made: the cinematography, the craft, the whole process. I'm also into coffee, and I like to travel. I haven't done much of it yet, but I'm planning to.",
      },
    ],
  ],
  jobs: [
    {
      when: "2024–present",
      place: { label: "021 Trade", href: "https://021.trade" },
      role: "Sr. software engineer",
    },
    {
      when: "2026",
      place: { label: "HyDRAULIC", href: "https://www.hydrau.lc" },
      role: "Contract",
    },
    { when: "2023", place: { label: "Freelancing" }, role: "Freelancer" },
    { when: "2022", place: { label: "Qutrix" }, role: "Engineering intern" },
  ],
  links: [
    { label: "GitHub", href: "https://github.com/Darshan1506" },
    {
      label: "LinkedIn",
      href: "https://www.linkedin.com/in/darshan-rajpurohit-b9a0b01b7",
    },
    { label: "X", href: "https://x.com/daarrsshhaannnn" },
  ],
};
