/**
 * Words that show a skill was used without naming it: "built backend endpoints" is REST work.
 * This is the second key of the "by meaning" rule. Embeddings alone rated a Docker bullet almost as
 * close to "Kubernetes" (0.855) as a real endpoint bullet was to "REST APIs" (0.860), so a resume line
 * only earns a skill when it is semantically close AND contains one of these terms.
 */
export const RELATED_TERMS: Record<string, string[]> = {
  rest: ["endpoint", "endpoints", "api", "apis", "http", "backend service", "crud", "routes"],
  graphql: ["schema", "resolver", "resolvers", "apollo"],
  microservices: ["services", "service-oriented", "independently deployed"],
  auth: ["login", "sign-in", "role-based access", "permissions", "sessions", "access control", "tokens"],
  websockets: ["real-time", "realtime", "live updates", "socket"],
  dsa: ["leetcode", "codeforces", "codechef", "competitive programming", "problems solved", "algorithmic", "graph", "dynamic programming"],
  "system-design": ["architecture", "scalable", "load balancing", "caching", "sharding", "high availability"],
  testing: ["test", "tests", "tested", "test cases", "coverage", "qa"],
  "ci-cd": ["pipeline", "pipelines", "automated deploy", "automated deployment", "github actions", "workflow"],
  docker: ["container", "containers", "containerised", "containerized", "image"],
  kubernetes: ["kubectl", "helm", "pods", "cluster", "eks", "gke", "aks"],
  aws: ["ec2", "s3", "lambda", "rds", "cloudfront", "dynamodb"],
  gcp: ["cloud run", "bigquery", "app engine", "firestore"],
  sql: ["queries", "query", "joins", "database", "schema", "tables"],
  dbms: ["database", "schema", "normalisation", "normalization", "indexes", "transactions"],
  "data-analysis": ["dashboard", "insights", "analysis", "analysed", "analyzed", "visualisation", "visualization", "csv", "report"],
  "machine-learning": ["model", "trained", "classifier", "regression", "prediction", "accuracy", "dataset"],
  nlp: ["text classification", "sentiment", "tokeniser", "tokenizer", "chatbot", "transformer"],
  "computer-vision": ["image", "images", "object detection", "classification", "camera", "qr"],
  llm: ["gpt", "gemini", "prompt", "embeddings", "chatbot", "retrieval"],
  git: ["pull request", "pull requests", "code review", "code reviews", "branching", "merge"],
  linux: ["shell", "server", "ssh", "cron", "systemd"],
  agile: ["sprint", "sprints", "standup", "stand-up", "kanban"],
  leadership: ["led", "lead", "mentored", "organised", "organized", "captain", "head"],
  teamwork: ["team", "collaborated", "together with"],
  communication: ["presented", "documentation", "wrote docs", "client", "stakeholders"],
  "problem-solving": ["debugged", "solved", "fixed", "root cause"],
  security: ["encryption", "vulnerability", "vulnerabilities", "hashing", "xss", "csrf"],
  embedded: ["microcontroller", "sensor", "sensors", "firmware", "arduino", "esp32", "gpio"],
  "react-native": ["mobile app", "android and ios"],
  android: ["mobile app", "play store", "apk"],
};

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The first related term for this skill found in the line, or null. */
export function relatedTermIn(skillKey: string, line: string): string | null {
  for (const term of RELATED_TERMS[skillKey] ?? []) {
    if (new RegExp(`(?<![\\p{L}\\p{N}])${escape(term)}(?![\\p{L}\\p{N}])`, "iu").test(line)) return term;
  }
  return null;
}

/** Query text embedded for a skill requirement: the name plus how using it reads on a resume. */
export function skillQueryText(label: string, key: string): string {
  const terms = RELATED_TERMS[key];
  return terms ? `${label}: ${terms.slice(0, 5).join(", ")}` : `Hands-on work with ${label}`;
}
