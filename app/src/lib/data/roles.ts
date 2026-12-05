/**
 * Role sections: group free-text job titles (companies' `roles_open`) and
 * contact titles into categories → sub-categories.
 *
 * CONTRACT shared by backend and UI. Types, ids, labels and order below are
 * fixed; the backend fills in `classifyRole`.
 */

export const ROLE_CATEGORIES = [
  {
    id: "engineering",
    label: "Engineering",
    emoji: "🛠️",
    subs: [
      { id: "software", label: "Software" }, // SWE, founding eng, full-stack, frontend/backend, MTS, product/design engineer
      { id: "forward_deployed", label: "Forward Deployed & Solutions" }, // FDE, solutions/field/deployed engineer
      { id: "ai_ml", label: "AI/ML & Research" }, // ML/AI engineer, research, applied scientist, data scientist
      { id: "hardware", label: "Hardware" }, // mechanical, electrical, PCB, avionics, RF, robotics hardware
    ],
  },
  {
    id: "product",
    label: "Product",
    emoji: "🧭",
    subs: [{ id: "product_management", label: "Product Management" }],
  },
  {
    id: "design",
    label: "Design",
    emoji: "🎨",
    subs: [{ id: "design", label: "Design" }],
  },
  {
    id: "gtm",
    label: "GTM & Growth",
    emoji: "📈",
    subs: [
      { id: "growth", label: "Growth" }, // growth, GTM, GTM engineer
      { id: "sales", label: "Sales" }, // AE, account manager, BD, head of sales
      { id: "marketing", label: "Marketing" }, // marketing, content, social, brand marketing
      { id: "customer_success", label: "Customer Success" },
    ],
  },
  {
    id: "operations",
    label: "Operations & Business",
    emoji: "🧩",
    subs: [{ id: "operations", label: "Operations & Business" }], // chief of staff, ops, founder's associate, talent, finance
  },
  {
    id: "other",
    label: "Other & Open",
    emoji: "✨",
    subs: [{ id: "other", label: "Other & Open" }], // open application, "any team", unclassified
  },
] as const;

export type RoleCategoryId = (typeof ROLE_CATEGORIES)[number]["id"];
export type RoleSubId = (typeof ROLE_CATEGORIES)[number]["subs"][number]["id"];

export interface ClassifiedRole {
  title: string; // original text, unchanged
  category: RoleCategoryId;
  sub: RoleSubId;
  intern: boolean; // intern / internship / co-op / residency / summer/fall/off-cycle intern
}

/**
 * Role filter value used in URLs (`?role=`): a category id ("engineering")
 * or "category:sub" ("engineering:ai_ml"). Empty string = all roles.
 */
export type RoleFilter = string;


/**
 * Classify one job title into a role section.
 *
 * How it works (first match wins inside each list):
 * 1. Lowercase; punctuation other than + # & / becomes spaces.
 * 2. `intern` is set independently: intern / internship / co-op / residency /
 *    apprentice / off-cycle / "summer 2027" (any season + year).
 * 3. PRE rules: things that look technical but aren't ("Clinical Research
 *    Coordinator", geologist, nurse), open applications, GTM/growth (so
 *    "GTM Engineer" is growth), forward deployed / solutions / field /
 *    sales engineers, support engineers, and product/design engineers
 *    (→ engineering:software, before the product/design rules).
 * 4. If the title's head noun is technical (engineer, developer, scientist,
 *    researcher, technician, MTS…), only engineering rules apply — hardware,
 *    then AI/ML, then software — so "Software Engineer, Financial Platform"
 *    stays in engineering and "ML Engineer, Underwriting" is AI/ML.
 * 5. Otherwise business nouns win over technical qualifiers: product
 *    management, design, sales, marketing, customer success, strong
 *    operations nouns (chief of staff, recruiter, finance, legal…), then
 *    hardware, AI/ML, software, and finally weak words ("product",
 *    manager, lead, associate, customer…). So "Account Executive, AI" is
 *    sales and "Research Intern" is AI/ML.
 * 6. Nothing matched → other.
 */
export function classifyRole(title: string): ClassifiedRole {
  const t = normalize(title);
  const intern = INTERN_RE.test(t);
  const rules = [...PRE_RULES, ...(TECH_HEAD.test(t) ? TECH_RULES : BUSINESS_RULES)];
  for (const [re, category, sub] of rules) {
    if (re.test(t)) return { title, category, sub, intern };
  }
  return { title, category: "other", sub: "other", intern };
}

/* ---------- Rules ---------- */

function normalize(title: string): string {
  return ` ${title.toLowerCase().replace(/[^a-z0-9+#&/]+/g, " ").replace(/\s+/g, " ").trim()} `;
}

/** intern / internship / co-op / residency / "summer 2026" / off-cycle / apprentice. */
const INTERN_RE =
  /\b(intern|interns|internship|internships|intership|co op|coop|residency|off cycle|apprentice|apprenticeship|werkstudent|working student|(summer|fall|autumn|winter|spring) (20)?\d\d)\b/;

type Rule = readonly [RegExp, RoleCategoryId, RoleSubId];

/**
 * Whole-word matcher on the normalized title (lowercase, padded with spaces,
 * punctuation other than + # & / turned into spaces).
 */
const w = (...alts: string[]) => new RegExp(`(?<=[ /])(?:${alts.join("|")})(?=[ /])`);

/** Technical head nouns: these titles stay in engineering. */
const TECH_HEAD = w(
  "engineer", "engineers", "engineering", "developer", "developers", "dev", "swe", "sde", "scientist",
  "scientists", "researcher", "researchers", "technician", "technicians", "programmer", "mts",
  "member of technical staff", "technical staff", "architect", "hacker", "mle", "machinist", "fabricator",
);

const PRE_RULES: readonly Rule[] = [
  // Not what they look like.
  [w("clinical research", "clinical trials?", "research coordinator", "geolog\\w*", "geophysic\\w*", "nurse", "nursing", "physician", "pharmacist", "medical assistant", "veterinar\\w*", "driver", "chef", "cook", "warehouse", "educator", "teacher", "tutor"), "other", "other"],
  [w("open application", "open applications", "general application", "general app", "open role", "open position", "any role", "any team", "all roles", "don t see", "dont see", "future opportunit\\w*", "talent pool", "talent community", "general interest", "spontaneous application", "pitch your own role"), "other", "other"],

  // Recruiters / sourcers are operations, even "GTM Recruiter" or "Technical Sourcer".
  // (Only the job nouns: "Software Engineer, Intern - Campus Recruiting" stays engineering.)
  [w("recruiters?", "recruiting coordinat\\w*", "sourcers?", "hrbp", "talent acquisition"), "operations", "operations"],

  // Business developers / developer marketing are not developers.
  [w("business developer", "business development"), "gtm", "sales"],
  [w("developer marketing", "developer relations", "devrel", "developer advocate", "developer experience", "technical writer", "technical content", "community architect", "community manager"), "gtm", "marketing"],

  // GTM engineers and growth engineers are growth roles ("ML Engineer, Growth" stays ML).
  [w("gtm", "go to market", "growth engineer\\w*", "growth hack\\w*"), "gtm", "growth"],

  // Forward deployed / solutions / field / sales engineers.
  [w("forward deployed", "forward deploy", "deployed", "deployments?", "deployment \\w+", "solutions? engineer\\w*", "solutions? architect", "solutions? consultant", "solutions? lead", "solutions? specialist", "solutions? manager", "field engineer\\w*", "field application\\w*", "field service", "field technician", "implementation\\w*", "integrations focus", "customer engineer\\w*", "sales engineer\\w*", "pre sales", "presales", "technical account manager", "tam", "onboarding engineer", "fde", "fdes", "technical success", "customer facing engineer"), "engineering", "forward_deployed"],

  // Support engineers are customer success.
  [w("support engineer\\w*", "technical support", "it support"), "gtm", "customer_success"],

  // Hardware design engineers are hardware, not "design engineer" (software).
  [w("(?:mechanical|harness|rf|hardware|electrical|pcb|industrial|chip|asic|circuit) design\\w*"), "engineering", "hardware"],

  // Product/design engineers are engineers.
  [w("product engineer\\w*", "product engineering", "design engineer\\w*", "design engineering", "ux engineer", "ui engineer", "design technologist", "creative technologist"), "engineering", "software"],
];

const HARDWARE: Rule = [
  w("mechanical", "electrical", "electronics?", "pcb", "pcba", "smt", "avionics", "rf", "thermal", "sensors?", "hardware", "power electronics", "gnc", "guidance", "navigation", "harness design", "harness manufacturing", "harness engineer\\w*", "wire harness", "structures", "structural", "firmware", "embedded", "fpga", "asic", "eda", "analog", "mixed signal", "manufacturing", "mechatronics", "propulsion", "aerospace", "materials", "chemical", "process engineer", "test engineer", "test technician", "technicians?", "machinist", "machining", "welder", "assembler", "assembly", "cad", "plm", "optical", "optics", "opto", "photonics", "battery", "batteries", "actuator\\w*", "controls engineer", "control systems", "integration and test", "i&t", "quality engineer", "supplier quality", "quality inspector", "reliability", "nuclear", "semiconductor", "silicon", "chip", "vlsi", "rtl", "verification engineer", "design for manufactur\\w*", "dfm", "npi", "fabricat\\w*", "composites?", "hvac", "civil engineer", "plasma", "laser", "spacecraft", "spaceflight", "satellite", "rocket", "drone", "drones", "uav", "electromechanical", "motor", "motors", "power systems", "high voltage", "cnc", "metrology", "industrial engineer", "antenna", "radio", "sdr", "astrodynamics", "flight dynamics", "orbital", "flight test", "hitl", "ground support", "vehicle", "wearables?", "soft goods", "additive", "construction engineer", "facilities", "supply chain", "controls", "civil", "architectural", "instrumentation", "airworthiness", "radiation", "aerothermal", "aerodynamic\\w*", "ground station", "test operations", "data center", "robotics engineer\\w*", "robotics hardware"),
  "engineering",
  "hardware",
];

const AI_ML: Rule = [
  w("ml", "mle", "machine learning", "ai", "a i", "llm", "llms", "genai", "gen ai", "deep learning", "computer vision", "vision", "nlp", "research\\w*", "scientist", "scientists", "science", "data scien\\w*", "applied scien\\w*", "inference", "training", "pretraining", "pre training", "post training", "rl", "reinforcement learning", "perception", "evals?", "evaluation\\w*", "models?", "modeling", "modelling", "quant", "quants", "quantitative", "statistician", "statistics", "phd", "bioinformatic\\w*", "computational", "data engineer\\w*", "data analyst", "data analytics", "analytics engineer", "data", "autonomy", "autonomous", "speech", "robot learning", "robotics learning", "policy learning", "mathematician", "math", "agents", "ai agents?", "agent systems", "agentic", "neural", "slam", "state estimation", "mapping", "biosignal\\w*"),
  "engineering",
  "ai_ml",
];

const SOFTWARE: Rule = [
  w("software", "swe", "sde", "engineer", "engineers", "engineering", "developer", "developers", "dev", "devs", "devops", "sre", "site reliability", "full stack", "fullstack", "frontend", "front end", "backend", "back end", "infrastructure", "infra", "platform", "security", "cybersecurity", "mobile", "ios", "android", "web", "member of technical staff", "mts", "technical staff", "cto", "programmer", "architect", "coder", "coders", "qa", "tech lead", "technical lead", "technical", "hacker", "hackers", "it", "information technology", "cloud", "systems", "database", "blockchain", "smart contracts?", "solidity", "rust", "python", "typescript", "react", "node js", "golang", "java", "kernel", "compiler\\w*", "distributed systems", "game developer", "unity", "unreal", "technologist", "tools", "tooling"),
  "engineering",
  "software",
];

const TECH_RULES: readonly Rule[] = [HARDWARE, AI_ML, SOFTWARE];

const BUSINESS_RULES: readonly Rule[] = [
  // Growth.
  [w("growth"), "gtm", "growth"],

  // Design (before product: "Product Designer" is design).
  [w("designer", "designers", "design", "ux", "ui", "illustrat\\w*", "animator", "creative director", "art director", "3d artist", "3d modeler", "artist", "user research\\w*", "ux research\\w*"), "design", "design"],

  // Product management.
  [w("product manager\\w*", "product management", "product lead", "head of product", "vp product", "vp of product", "product owner", "pm", "apm", "product director", "director of product", "product ops", "product operations", "product strategy", "product analyst", "technical program manager", "program manager", "tpm", "chief product officer", "cpo", "product builder", "product intern"), "product", "product_management"],

  // Sales.
  [w("sales", "salesperson", "account executive\\w*", "ae", "aes", "account manager", "account management", "business development", "business developer", "bd", "bdr", "bdrs", "sdr", "sdrs", "partnerships?", "partner development", "revenue", "commercial", "deal\\w*", "closer", "enterprise accounts?", "channel", "broker", "seller", "selling", "inside sales", "sales development", "capture manag\\w*", "new business"), "gtm", "sales"],

  // Marketing.
  [w("marketing", "marketer", "marketeer", "content", "social", "social media", "community", "brand", "communications?", "comms", "pr", "public relations", "seo", "copywriter\\w*", "scriptwriter", "writer", "editor", "creator", "creators", "influencer\\w*", "ugc", "video\\w*", "producer", "devrel", "developer relations", "developer advocate", "advocate", "evangelist", "ambassador\\w*", "events?", "storyteller", "journalist", "media", "demand gen\\w*", "lifecycle", "campus", "podcast\\w*", "audience", "creative strategist", "creative", "camera", "livestream", "e commerce", "ecommerce", "doom scroller", "curator of gatherings"), "gtm", "marketing"],

  // Customer success / support.
  [w("customer success", "customer support", "customer experience", "cx", "support", "client success", "client services?", "customer service", "customer operations", "account specialist", "helpdesk", "help desk", "customer care", "patient success", "member success", "student success", "mission success", "customer onboarding", "onboarding specialist", "onboarding expert", "success manager", "success"), "gtm", "customer_success"],

  // Strong operations & business nouns.
  [w("chief of staff", "cos", "founder s associate", "founders associate", "founder associate", "founder s office", "founders office", "ceo s office", "talent", "recruit\\w*", "staffing", "people ops", "people operations", "people partner", "head of people", "hr", "human resources", "benefits", "finance", "financial", "financing", "accounting", "accountant", "bookkeep\\w*", "controller", "cfo", "coo", "chief operating officer", "legal", "counsel", "litigation", "attorney", "lawyer", "paralegal", "compliance", "regulatory", "policy", "executive assistant", "office manager", "bizops", "biz ops", "business operations", "strategy & operations", "strategy and operations", "strategy & ops", "investment\\w*", "investor", "venture", "private equity", "underwriter", "underwriting", "insurance", "actuar\\w*", "tax", "payroll", "treasury", "fp&a", "credit", "loan", "collections?", "procurement", "purchasing", "buyer", "logistics", "supply chain", "production planning", "production scheduler", "dispatcher", "entrepreneur in residence", "founder in residence", "eir", "generalist", "special projects", "strategic projects", "consultant", "business analyst", "operations analyst", "risk", "trust & safety", "t&s", "investigator", "workforce", "wfm", "fraud", "real estate", "category", "country manager", "general manager", "launch", "mba"), "operations", "operations"],

  // Technical qualifiers on non-engineer titles ("Avionics Intern", "Research Intern").
  HARDWARE,
  AI_ML,
  SOFTWARE,

  // Weak product word ("Product Builder", "Engineering, Product" is caught above).
  [w("product"), "product", "product_management"],

  // Weak operations & business words (titles with nothing more specific).
  [w("operations?", "ops", "operator", "operators", "associate", "people", "admin\\w*", "assistant", "office", "project manager", "project management", "program", "fleet", "coordinator", "manager", "head", "director", "lead", "vp", "chief", "president", "ceo", "founder", "founders", "cofounder", "co founder", "founding team", "gm", "strategy", "strategic", "business", "analyst", "fellow", "fellowship", "specialist", "executive", "partner", "owner", "planner", "planning", "management trainee", "trainee", "fixer", "lab", "mis", "process excellence", "automation", "capacity", "execution", "contracts?", "market intelligence", "market operations", "builder"), "operations", "operations"],

  // Weak customer words.
  [w("customer\\w*", "client\\w*", "onboarding", "service", "services", "care", "agent"), "gtm", "customer_success"],
];

/**
 * Contact titles (people at the company, not job postings). Same sections,
 * plus one rule for founders and executives: founder / co-founder / CEO /
 * president / COO / owner / managing partner go to "operations"
 * (Operations & Business) — unless the title also says CTO or another
 * technical word, in which case it is engineering (the engineering rules
 * pick the sub, e.g. "Co-founder, Head of AI" → ai_ml, default software).
 * A founder title that also names design / product / GTM keeps that section
 * ("Co-founder & CPO" → product, "Co-founder and Product Designer" → design).
 * Everything else is plain `classifyRole`.
 */
export function classifyContactTitle(title: string): ClassifiedRole {
  const t = normalize(title);
  const founderish = w("founder", "founders", "cofounder", "co founder", "founding partner", "ceo", "chief executive", "president", "coo", "chief operating officer", "owner", "managing partner", "managing director", "chairman", "chairwoman", "chair").test(t);
  if (!founderish) return classifyRole(title);
  const intern = INTERN_RE.test(t);
  if (w("cto", "chief technology", "chief technical", "technical", "engineer\\w*", "chief scientist", "chief ai", "head of ai", "research\\w*", "scientist", "ml", "ai", "hardware", "software", "developer").test(t)) {
    for (const [re, category, sub] of TECH_RULES) {
      if (re.test(t) && sub !== "software") return { title, category, sub, intern };
    }
    return { title, category: "engineering", sub: "software", intern };
  }
  if (w("design", "designer", "creative", "chief design officer").test(t)) return { title, category: "design", sub: "design", intern };
  if (w("product", "cpo", "chief product officer").test(t)) return { title, category: "product", sub: "product_management", intern };
  if (w("growth", "gtm", "go to market", "cgo").test(t)) return { title, category: "gtm", sub: "growth", intern };
  if (w("sales", "revenue", "cro", "chief revenue officer", "business development").test(t)) return { title, category: "gtm", sub: "sales", intern };
  if (w("marketing", "cmo", "chief marketing officer", "brand").test(t)) return { title, category: "gtm", sub: "marketing", intern };
  return { title, category: "operations", sub: "operations", intern };
}

/* ---------- Filters ---------- */

/** Normalize a `?role=` value: invalid → "" (all roles). */
export function parseRoleFilter(value: string | null | undefined): RoleFilter {
  if (!value) return "";
  const [cat, sub, ...rest] = value.trim().split(":");
  const c = categoryMeta(cat);
  if (!c || rest.length) return "";
  if (sub === undefined || sub === "") return c.id;
  return c.subs.some((s) => s.id === sub) ? `${c.id}:${sub}` : "";
}

/** Does this classified role match a (normalized) role filter? "" matches all. */
export function matchesRoleFilter(role: ClassifiedRole, filter: RoleFilter): boolean {
  if (!filter) return true;
  const [cat, sub] = filter.split(":");
  return role.category === cat && (!sub || role.sub === sub);
}

const CATEGORY_RANK = new Map<string, number>(ROLE_CATEGORIES.map((c, i) => [c.id, i]));
const SUB_RANK = new Map<string, number>(
  ROLE_CATEGORIES.flatMap((c) => c.subs.map((s) => s.id as string)).map((id, i) => [id, i]),
);

/** ROLE_CATEGORIES order (category, then sub), then title. */
export function compareRoles(a: ClassifiedRole, b: ClassifiedRole): number {
  return (
    CATEGORY_RANK.get(a.category)! - CATEGORY_RANK.get(b.category)! ||
    SUB_RANK.get(a.sub)! - SUB_RANK.get(b.sub)! ||
    a.title.localeCompare(b.title, "en", { sensitivity: "base", numeric: true })
  );
}

/** Classify a company's `roles_open`: trims, drops blanks and duplicates, sorts. */
export function classifyRoles(titles: readonly string[]): ClassifiedRole[] {
  const seen = new Set<string>();
  const out: ClassifiedRole[] = [];
  for (const raw of titles) {
    const title = raw.trim();
    const key = title.toLowerCase();
    if (!title || seen.has(key)) continue;
    seen.add(key);
    out.push(classifyRole(title));
  }
  return out.sort(compareRoles);
}

export function categoryMeta(id: string) {
  return ROLE_CATEGORIES.find((c) => c.id === id) ?? null;
}

export function roleFilterLabel(filter: RoleFilter): string {
  const [cat, sub] = filter.split(":");
  const c = categoryMeta(cat);
  if (!c) return "All roles";
  const s = sub ? c.subs.find((x) => x.id === sub) : null;
  return s && c.subs.length > 1 ? `${c.label} · ${s.label}` : c.label;
}
