import type { SectionKind } from "@/lib/resume/types";

export interface Track {
  id: TrackId;
  name: string;
  /** One line on what this track's recruiters look for. */
  look: string;
  order: SectionKind[];
  why: Partial<Record<SectionKind, string>>;
  /** Skills that make a resume read as "for this track". Used for ordering and the gap note. */
  focus: string[];
  /** Shown when none of the focus skills appear in any source. */
  gap?: string;
  /** Adds a fill-in line the student must complete (e.g. GATE score). */
  blank?: { section: SectionKind; text: string };
}

export const TRACK_IDS = ["product", "service", "semi", "saas", "startup", "fintech", "data", "core", "psu", "research"] as const;
export type TrackId = (typeof TRACK_IDS)[number];

export const TRACKS: Track[] = [
  {
    id: "product",
    name: "Product-based",
    look: "DSA, shipped projects, measurable impact.",
    order: ["SUMMARY", "PROJECTS", "EXPERIENCE", "SKILLS", "ACHIEVEMENTS", "EDUCATION", "CERTIFICATIONS"],
    why: {
      PROJECTS: "Product recruiters read shipped work first, so Projects sit above Experience.",
      ACHIEVEMENTS: "Contest ratings are a quick DSA signal for online-test shortlists.",
      EDUCATION: "CGPA matters less here, so it goes near the end.",
    },
    focus: ["dsa", "system-design", "typescript", "javascript", "java", "cpp", "go", "python", "react", "nodejs", "rest"],
  },
  {
    id: "service",
    name: "Service-based / IT consulting",
    look: "Breadth, certifications, communication, CGPA cut-offs.",
    order: ["SUMMARY", "EDUCATION", "SKILLS", "EXPERIENCE", "PROJECTS", "CERTIFICATIONS", "ACHIEVEMENTS"],
    why: {
      EDUCATION: "Mass recruiters filter on CGPA and backlogs first.",
      SKILLS: "Show breadth: languages, databases, tools.",
      CERTIFICATIONS: "Certifications read as proof of breadth.",
    },
    focus: ["java", "python", "sql", "dbms", "oop", "javascript", "html", "css", "communication", "agile", "testing"],
  },
  {
    id: "semi",
    name: "Semiconductor / VLSI / embedded",
    look: "Verilog or RTL, lab projects, relevant coursework.",
    order: ["SUMMARY", "EDUCATION", "PROJECTS", "SKILLS", "EXPERIENCE", "CERTIFICATIONS", "ACHIEVEMENTS"],
    why: { EDUCATION: "Relevant coursework goes up front.", PROJECTS: "Lab and hardware projects lead." },
    focus: ["verilog", "systemverilog", "vhdl", "rtl", "fpga", "vlsi", "verification", "embedded", "c", "rtos", "pcb", "matlab"],
    gap: "None of your sources mention Verilog, RTL, FPGA or embedded work, so none has been added. Put a lab project on GitHub or your resume first, or pick another track.",
  },
  {
    id: "saas",
    name: "Enterprise SaaS",
    look: "Backend depth, APIs, cloud, reliability.",
    order: ["SUMMARY", "EXPERIENCE", "PROJECTS", "SKILLS", "CERTIFICATIONS", "EDUCATION", "ACHIEVEMENTS"],
    why: { EXPERIENCE: "Real internship work with APIs and databases leads.", CERTIFICATIONS: "Database and cloud certifications count here." },
    focus: ["rest", "nodejs", "java", "spring", "postgresql", "aws", "docker", "kubernetes", "microservices", "testing", "ci-cd"],
  },
  {
    id: "startup",
    name: "Early-stage startup",
    look: "Proof you ship: live links, ownership, range.",
    order: ["SUMMARY", "PROJECTS", "EXPERIENCE", "ACHIEVEMENTS", "SKILLS", "EDUCATION", "CERTIFICATIONS"],
    why: { PROJECTS: "Founders click links. Live projects go first.", ACHIEVEMENTS: "Ownership, like leading a fest tech team, matters here." },
    focus: ["react", "nextjs", "nodejs", "typescript", "python", "postgresql", "firebase", "vercel", "llm", "flutter"],
  },
  {
    id: "fintech",
    name: "Fintech / banking tech",
    look: "Correct, secure backends, SQL, attention to detail.",
    order: ["SUMMARY", "EXPERIENCE", "SKILLS", "PROJECTS", "CERTIFICATIONS", "EDUCATION", "ACHIEVEMENTS"],
    why: { EXPERIENCE: "Backend and database work leads.", SKILLS: "SQL and data correctness go up front." },
    focus: ["java", "sql", "postgresql", "spring", "security", "auth", "rest", "kafka", "testing", "python"],
  },
  {
    id: "data",
    name: "Data / AI-ML",
    look: "Python, statistics, ML projects with real results.",
    order: ["SUMMARY", "PROJECTS", "SKILLS", "EDUCATION", "EXPERIENCE", "CERTIFICATIONS", "ACHIEVEMENTS"],
    why: { PROJECTS: "Data teams want projects with datasets and results." },
    focus: ["python", "pandas", "numpy", "scikit-learn", "pytorch", "tensorflow", "machine-learning", "deep-learning", "nlp", "statistics", "sql", "llm"],
    gap: "Your sources have no ML or data-science work, so this resume shows what you have. Run a match against a data JD to see the exact gap.",
  },
  {
    id: "core",
    name: "Core engineering (mech / civil / EEE)",
    look: "Domain projects, plant or site internships, AutoCAD or MATLAB.",
    order: ["SUMMARY", "EDUCATION", "PROJECTS", "EXPERIENCE", "SKILLS", "CERTIFICATIONS", "ACHIEVEMENTS"],
    why: { EDUCATION: "Branch and coursework come first." },
    focus: ["autocad", "solidworks", "ansys", "catia", "matlab", "simulink", "plc", "embedded"],
    gap: "Everything in your sources is software work. Core roles expect domain projects or plant internships, so another track will serve you better.",
  },
  {
    id: "psu",
    name: "Government / PSU",
    look: "GATE score, CGPA, branch fit, plain formatting.",
    order: ["EDUCATION", "ACHIEVEMENTS", "SKILLS", "PROJECTS", "EXPERIENCE", "CERTIFICATIONS", "SUMMARY"],
    why: { EDUCATION: "PSUs shortlist on GATE score and CGPA. Add your real score.", ACHIEVEMENTS: "Exam ranks come before projects." },
    focus: ["dbms", "os", "computer-networks", "dsa", "c", "java"],
    blank: { section: "EDUCATION", text: "GATE score: [your GATE score and year]" },
  },
  {
    id: "research",
    name: "Research / higher studies",
    look: "Coursework, research projects, publications, references.",
    order: ["SUMMARY", "EDUCATION", "PROJECTS", "ACHIEVEMENTS", "SKILLS", "EXPERIENCE", "CERTIFICATIONS"],
    why: { EDUCATION: "CGPA and relevant courses come first.", PROJECTS: "Frame each project as a question and what you found." },
    focus: ["python", "machine-learning", "statistics", "matlab", "deep-learning", "nlp", "computer-vision"],
  },
];

export const TRACK_BY_ID: ReadonlyMap<TrackId, Track> = new Map(TRACKS.map((t) => [t.id, t]));

export function isTrackId(v: unknown): v is TrackId {
  return typeof v === "string" && (TRACK_IDS as readonly string[]).includes(v);
}
