/** Text helpers that work without a model. */

export const VECTOR_SIZE = 1536;

const STOP_WORDS = new Set(
  'a an and are as at be by for from has have in is it of on or our that the their this to was we were will with you your'.split(' ')
);

export const KNOWN_SKILLS = [
  'JavaScript', 'TypeScript', 'Python', 'Java', 'Go', 'Rust', 'C++', 'C#', 'Ruby', 'PHP', 'Kotlin',
  'Swift', 'Scala', 'SQL', 'HTML', 'CSS', 'React', 'Next.js', 'Vue', 'Angular', 'Svelte', 'Node.js',
  'NestJS', 'Express', 'Django', 'Flask', 'FastAPI', 'Spring Boot', 'Rails', 'GraphQL', 'REST',
  'gRPC', 'PostgreSQL', 'MySQL', 'MongoDB', 'Redis', 'Elasticsearch', 'Kafka', 'RabbitMQ', 'AWS',
  'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'Ansible', 'Linux', 'Git', 'CI/CD', 'Jenkins',
  'Datadog', 'Prometheus', 'Grafana', 'Spark', 'Airflow', 'Snowflake', 'Tableau', 'Power BI',
  'Excel', 'Machine Learning', 'Deep Learning', 'NLP', 'PyTorch', 'TensorFlow', 'scikit-learn',
  'Pandas', 'NumPy', 'LLM', 'Figma', 'User Research', 'Roadmapping', 'Agile', 'Scrum', 'Jira',
  'Product Strategy', 'A/B Testing', 'Prisma', 'Tailwind CSS', 'Flutter', 'React Native', 'Android',
  'iOS', 'Selenium', 'Cypress', 'Jest', 'Microservices', 'System Design', 'Security', 'Salesforce',
];

/** Whole-word, case-insensitive match that copes with names like C++ and Node.js. */
export function mentions(text: string, term: string): boolean {
  const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // "Go" and "REST" are also everyday words, so short names must keep their capitals
  const flags = term.length <= 4 ? '' : 'i';
  return new RegExp(`(^|[^A-Za-z0-9+#])${escaped}($|[^A-Za-z0-9+#])`, flags).test(text);
}

export function findSkills(text: string, extra: string[] = []): string[] {
  const seen = new Map<string, string>();
  for (const skill of [...extra, ...KNOWN_SKILLS]) {
    const key = skill.toLowerCase();
    if (!seen.has(key) && mentions(text, skill)) seen.set(key, skill);
  }
  return [...seen.values()];
}

/** Years from "6+ years", or null when the text does not say. */
export function statedYears(text: string): number | null {
  const years = [...text.matchAll(/(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years|yrs)/gi)]
    .map((match) => Number(match[1]))
    .filter((value) => value <= 45);
  return years.length ? Math.max(...years) : null;
}

/** Normalised word-count vector. Texts that share words point the same way. */
export function keywordVector(text: string): number[] {
  const vector = new Array<number>(VECTOR_SIZE).fill(0);
  for (const word of text.toLowerCase().match(/[a-z0-9+#.]+/g) ?? []) {
    const clean = word.replace(/^\.+|\.+$/g, '');
    if (clean.length < 2 || STOP_WORDS.has(clean)) continue;
    let hash = 2166136261;
    for (let i = 0; i < clean.length; i++) hash = Math.imul(hash ^ clean.charCodeAt(i), 16777619);
    vector[(hash >>> 0) % VECTOR_SIZE]! += 1;
  }
  const damped = vector.map((count) => (count ? 1 + Math.log(count) : 0));
  const length = Math.hypot(...damped);
  // pgvector cannot compare an all-zero vector
  if (!length) return damped.map((_, i) => (i ? 0 : 1));
  return damped.map((value) => Number((value / length).toFixed(6)));
}
