/**
 * Canonical skills with the spellings students and JDs actually use.
 * `aliases` are matched case-insensitively on word boundaries; `exact` aliases are case-sensitive
 * because they collide with ordinary words ("Go", "R", "C").
 */
export interface SkillDef {
  key: string;
  label: string;
  aliases: string[];
  exact?: string[];
  group: SkillGroup;
}

export type SkillGroup =
  | "language"
  | "frontend"
  | "backend"
  | "data"
  | "ml"
  | "cloud"
  | "tool"
  | "cs"
  | "hardware"
  | "core"
  | "mobile"
  | "soft";

const S = (key: string, label: string, group: SkillGroup, aliases: string[] = [], exact?: string[]): SkillDef => ({
  key,
  label,
  group,
  // A label that is itself an ambiguous word ("Go", "R") is only matched case-sensitively.
  aliases: exact?.includes(label) ? aliases : [label.toLowerCase(), ...aliases],
  exact,
});

export const SKILLS: SkillDef[] = [
  // languages
  S("javascript", "JavaScript", "language", ["js", "ecmascript", "es6", "es2015", "vanilla js"]),
  S("typescript", "TypeScript", "language", ["ts"]),
  S("python", "Python", "language", ["python3", "py"]),
  S("java", "Java", "language", ["core java", "java 8", "java 17"]),
  S("cpp", "C++", "language", ["cpp", "c plus plus"]),
  S("c", "C", "language", ["c language", "c programming", "embedded c", "ansi c"], ["C"]),
  S("csharp", "C#", "language", ["c sharp", "csharp"]),
  S("go", "Go", "language", ["golang"], ["Go"]),
  S("rust", "Rust", "language"),
  S("kotlin", "Kotlin", "language"),
  S("swift", "Swift", "language"),
  S("php", "PHP", "language"),
  S("ruby", "Ruby", "language"),
  S("scala", "Scala", "language"),
  S("r", "R", "language", ["r programming", "r language"], ["R"]),
  S("dart", "Dart", "language"),
  S("sql", "SQL", "language", ["t-sql", "pl/sql", "plsql", "structured query language"]),
  S("bash", "Bash", "language", ["shell scripting", "shell script", "bash scripting"]),
  S("matlab", "MATLAB", "language"),
  S("verilog", "Verilog", "hardware"),
  S("systemverilog", "SystemVerilog", "hardware", ["system verilog"]),
  S("vhdl", "VHDL", "hardware"),
  S("html", "HTML", "frontend", ["html5"]),
  S("css", "CSS", "frontend", ["css3"]),
  // frontend
  S("react", "React", "frontend", ["react.js", "reactjs", "react js"]),
  S("nextjs", "Next.js", "frontend", ["nextjs", "next js"]),
  S("angular", "Angular", "frontend", ["angularjs", "angular.js"]),
  S("vue", "Vue", "frontend", ["vue.js", "vuejs"]),
  S("svelte", "Svelte", "frontend", ["sveltekit"]),
  S("redux", "Redux", "frontend", ["redux toolkit"]),
  S("tailwind", "Tailwind CSS", "frontend", ["tailwind", "tailwindcss"]),
  S("bootstrap", "Bootstrap", "frontend"),
  // mobile
  S("android", "Android", "mobile", ["android development", "android sdk"]),
  S("ios", "iOS", "mobile", ["ios development"]),
  S("flutter", "Flutter", "mobile"),
  S("react-native", "React Native", "mobile", ["react-native"]),
  // backend
  S("nodejs", "Node.js", "backend", ["nodejs", "node js"], ["Node"]),
  S("express", "Express", "backend", ["express.js", "expressjs"]),
  S("nestjs", "NestJS", "backend", ["nest.js", "nest js"]),
  S("django", "Django", "backend"),
  S("flask", "Flask", "backend"),
  S("fastapi", "FastAPI", "backend", ["fast api"]),
  S("spring", "Spring Boot", "backend", ["springboot", "spring framework"], ["Spring"]),
  S("dotnet", ".NET", "backend", ["dotnet", "asp.net", ".net core"]),
  S("rest", "REST APIs", "backend", ["rest api", "restful", "restful apis", "restful api", "rest apis", "api development"], ["REST"]),
  S("graphql", "GraphQL", "backend"),
  S("grpc", "gRPC", "backend"),
  S("microservices", "Microservices", "backend", ["microservice", "micro-services", "microservice architecture"]),
  S("websockets", "WebSockets", "backend", ["websocket", "socket.io"]),
  S("auth", "Authentication", "backend", ["oauth", "jwt", "oauth2", "authentication", "authorization"]),
  // data stores
  S("postgresql", "PostgreSQL", "data", ["postgres", "postgresql", "psql"]),
  S("mysql", "MySQL", "data"),
  S("mongodb", "MongoDB", "data", ["mongo", "mongoose"]),
  S("redis", "Redis", "data"),
  S("sqlite", "SQLite", "data"),
  S("dynamodb", "DynamoDB", "data"),
  S("cassandra", "Cassandra", "data"),
  S("elasticsearch", "Elasticsearch", "data", ["elastic search", "opensearch"]),
  S("kafka", "Kafka", "data", ["apache kafka"]),
  S("rabbitmq", "RabbitMQ", "data"),
  S("spark", "Apache Spark", "data", ["pyspark"], ["Spark"]),
  S("hadoop", "Hadoop", "data"),
  S("airflow", "Airflow", "data", ["apache airflow"]),
  S("dbms", "DBMS", "cs", ["database management systems", "database management", "databases", "database design"]),
  S("prisma", "Prisma", "data"),
  // data / ml
  S("pandas", "pandas", "ml"),
  S("numpy", "NumPy", "ml"),
  S("scikit-learn", "scikit-learn", "ml", ["sklearn", "scikit learn"]),
  S("tensorflow", "TensorFlow", "ml"),
  S("pytorch", "PyTorch", "ml", ["torch"]),
  S("keras", "Keras", "ml"),
  S("machine-learning", "Machine Learning", "ml", ["ml", "machine learning"]),
  S("deep-learning", "Deep Learning", "ml", ["dl", "neural networks", "neural network"]),
  S("nlp", "NLP", "ml", ["natural language processing"]),
  S("computer-vision", "Computer Vision", "ml", ["opencv", "image processing"]),
  S("llm", "LLMs", "ml", ["llm", "large language models", "generative ai", "genai", "gen ai", "prompt engineering", "rag"]),
  S("statistics", "Statistics", "ml", ["statistical analysis", "probability"]),
  S("data-analysis", "Data Analysis", "ml", ["data analytics", "data analysis", "analytics"]),
  S("power-bi", "Power BI", "ml", ["powerbi"]),
  S("tableau", "Tableau", "ml"),
  S("excel", "Excel", "tool", ["ms excel", "microsoft excel", "advanced excel"]),
  // cloud / devops
  S("aws", "AWS", "cloud", ["amazon web services", "ec2", "s3", "lambda"]),
  S("gcp", "GCP", "cloud", ["google cloud", "google cloud platform"]),
  S("azure", "Azure", "cloud", ["microsoft azure"]),
  S("docker", "Docker", "cloud", ["containers", "containerization", "dockerfile"]),
  S("kubernetes", "Kubernetes", "cloud", ["k8s"]),
  S("terraform", "Terraform", "cloud"),
  S("ci-cd", "CI/CD", "cloud", ["ci/cd", "cicd", "continuous integration", "github actions", "jenkins", "gitlab ci"]),
  S("linux", "Linux", "tool", ["unix", "ubuntu"]),
  S("git", "Git", "tool", ["version control"], ["GitHub", "GitLab"]),
  S("vercel", "Vercel", "cloud"),
  S("firebase", "Firebase", "cloud"),
  S("nginx", "Nginx", "cloud"),
  // testing / tools
  S("testing", "Automated Testing", "tool", ["unit testing", "unit tests", "jest", "pytest", "junit", "vitest", "test automation"]),
  S("selenium", "Selenium", "tool"),
  S("postman", "Postman", "tool"),
  S("figma", "Figma", "tool"),
  S("jira", "Jira", "tool"),
  S("agile", "Agile", "soft", ["scrum", "agile methodology"]),
  // CS fundamentals
  S("dsa", "Data Structures & Algorithms", "cs", ["dsa", "data structures", "algorithms", "data structures and algorithms", "competitive programming"]),
  S("oop", "OOP", "cs", ["object oriented programming", "object-oriented programming", "oops", "object oriented design"]),
  S("os", "Operating Systems", "cs", ["operating systems", "operating system"]),
  S("computer-networks", "Computer Networks", "cs", ["networking", "computer networks", "tcp/ip"]),
  S("system-design", "System Design", "cs", ["system design", "distributed systems", "scalability", "low level design", "high level design"]),
  S("security", "Security", "cs", ["cybersecurity", "cyber security", "application security", "owasp"]),
  // hardware / embedded
  S("rtl", "RTL Design", "hardware", ["rtl", "rtl design"]),
  S("fpga", "FPGA", "hardware"),
  S("embedded", "Embedded Systems", "hardware", ["embedded systems", "firmware", "microcontrollers", "microcontroller", "arduino", "stm32", "raspberry pi"]),
  S("vlsi", "VLSI", "hardware", ["asic", "physical design", "digital design"]),
  S("verification", "Design Verification", "hardware", ["uvm", "design verification", "functional verification"]),
  S("rtos", "RTOS", "hardware", ["freertos", "real-time operating systems"]),
  S("pcb", "PCB Design", "hardware", ["pcb", "altium", "kicad"]),
  // core engineering
  S("autocad", "AutoCAD", "core"),
  S("solidworks", "SolidWorks", "core"),
  S("ansys", "ANSYS", "core"),
  S("catia", "CATIA", "core"),
  S("simulink", "Simulink", "core"),
  S("plc", "PLC", "core", ["scada"]),
  // soft
  S("communication", "Communication", "soft", ["communication skills", "written communication", "verbal communication"]),
  S("teamwork", "Teamwork", "soft", ["team player", "collaboration", "cross-functional"]),
  S("leadership", "Leadership", "soft", ["team lead", "led a team"]),
  S("problem-solving", "Problem Solving", "soft", ["problem-solving", "analytical skills"]),
];

export const SKILL_BY_KEY: ReadonlyMap<string, SkillDef> = new Map(SKILLS.map((s) => [s.key, s]));

export function skillLabel(key: string): string {
  return SKILL_BY_KEY.get(key)?.label ?? key;
}
