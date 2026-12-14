import type { IconName } from '@/cards/icons';

export interface PresetCatalogItem {
  id: string;
  label: string;
  value: string;
  icon?: IconName;
  link?: string;
}

export interface PresetCatalogCategory {
  id: string;
  label: string;
  items: readonly PresetCatalogItem[];
}

export const BADGE_PRESET_CATEGORIES: readonly PresetCatalogCategory[] = [
  {
    id: 'social',
    label: 'Social',
    items: [
      {
        id: 'telegram',
        label: 'Telegram',
        value: '@zSnow_7',
        icon: 'telegram',
        link: 'https://t.me/zSnow_7',
      },
      {
        id: 'github',
        label: 'GitHub',
        value: 'zSnowww',
        icon: 'github',
        link: 'https://github.com/zSnowww',
      },
      {
        id: 'email',
        label: 'Email',
        value: 'contact',
        icon: 'mail',
        link: 'mailto:contact@zsnow.dev',
      },
      { id: 'x', label: 'X', value: '@handle', icon: 'x', link: 'https://x.com/handle' },
      {
        id: 'discord',
        label: 'Discord',
        value: 'community',
        icon: 'discord',
        link: 'https://discord.gg/invite',
      },
      {
        id: 'linkedin',
        label: 'LinkedIn',
        value: 'profile',
        icon: 'linkedin',
        link: 'https://linkedin.com/in/username',
      },
      {
        id: 'youtube',
        label: 'YouTube',
        value: '@channel',
        icon: 'youtube',
        link: 'https://youtube.com/@channel',
      },
      {
        id: 'instagram',
        label: 'Instagram',
        value: '@handle',
        icon: 'instagram',
        link: 'https://instagram.com/handle',
      },
      {
        id: 'bluesky',
        label: 'Bluesky',
        value: '@handle.bsky.social',
        icon: 'bluesky',
        link: 'https://bsky.app/profile/handle.bsky.social',
      },
      {
        id: 'twitch',
        label: 'Twitch',
        value: 'live',
        icon: 'twitch',
        link: 'https://twitch.tv/channel',
      },
      {
        id: 'website',
        label: 'Website',
        value: 'portfolio',
        icon: 'globe',
        link: 'https://example.com',
      },
      {
        id: 'dev',
        label: 'DEV',
        value: 'articles',
        icon: 'devto',
        link: 'https://dev.to/username',
      },
      {
        id: 'spotify',
        label: 'Spotify',
        value: 'now playing',
        icon: 'spotify',
        link: 'https://open.spotify.com',
      },
    ],
  },
  {
    id: 'languages',
    label: 'Languages',
    items: [
      { id: 'typescript', label: 'TypeScript', value: '5.x', icon: 'typescript' },
      { id: 'javascript', label: 'JavaScript', value: 'ES2024', icon: 'javascript' },
      { id: 'python', label: 'Python', value: '3.13', icon: 'python' },
      { id: 'rust', label: 'Rust', value: '2024', icon: 'rust' },
      { id: 'go', label: 'Go', value: '1.24', icon: 'go' },
      { id: 'bun', label: 'Bun', value: '1.2', icon: 'bun' },
      { id: 'nodejs', label: 'Node.js', value: '22 LTS', icon: 'nodejs' },
      { id: 'deno', label: 'Deno', value: '2.x', icon: 'deno' },
      { id: 'java', label: 'Java', value: '21 LTS', icon: 'java' },
      { id: 'csharp', label: 'C#', value: '.NET 9', icon: 'csharp' },
      { id: 'cpp', label: 'C++', value: 'C++23', icon: 'cpp' },
      { id: 'swift', label: 'Swift', value: '6.0', icon: 'swift' },
      { id: 'kotlin', label: 'Kotlin', value: '2.1', icon: 'kotlin' },
      { id: 'php', label: 'PHP', value: '8.4', icon: 'php' },
    ],
  },
  {
    id: 'stack',
    label: 'Frontend Stack',
    items: [
      { id: 'react', label: 'React', value: '18.x', icon: 'react' },
      { id: 'vite', label: 'Vite', value: '6.x', icon: 'vite' },
      { id: 'tailwind', label: 'Tailwind', value: '3.4', icon: 'tailwind' },
      { id: 'nextjs', label: 'Next.js', value: '15.x', icon: 'nextjs' },
      { id: 'astro', label: 'Astro', value: '5.x', icon: 'astro' },
      { id: 'svelte', label: 'Svelte', value: '5.x', icon: 'svelte' },
      { id: 'vue', label: 'Vue', value: '3.5', icon: 'vue' },
      { id: 'nuxt', label: 'Nuxt', value: '3.x', icon: 'nuxt' },
      { id: 'remix', label: 'Remix', value: '2.x', icon: 'remix' },
      { id: 'solidjs', label: 'SolidJS', value: '1.9', icon: 'solidjs' },
      { id: 'angular', label: 'Angular', value: '19.x', icon: 'angular' },
      { id: 'htmx', label: 'HTMX', value: '2.0', icon: 'htmx' },
    ],
  },
  {
    id: 'backend',
    label: 'Backend & Data',
    items: [
      { id: 'hono', label: 'Hono', value: '4.x', icon: 'hono' },
      { id: 'express', label: 'Express', value: '5.x', icon: 'express' },
      { id: 'fastapi', label: 'FastAPI', value: '0.115', icon: 'fastapi' },
      { id: 'nestjs', label: 'NestJS', value: '11.x', icon: 'nestjs' },
      { id: 'django', label: 'Django', value: '5.1', icon: 'django' },
      { id: 'graphql', label: 'GraphQL', value: 'API', icon: 'graphql' },
      { id: 'trpc', label: 'tRPC', value: '11.x', icon: 'trpc' },
      { id: 'postgresql', label: 'PostgreSQL', value: '17', icon: 'postgresql' },
      { id: 'sqlite', label: 'SQLite', value: '3.x', icon: 'sqlite' },
      { id: 'redis', label: 'Redis', value: '7.4', icon: 'redis' },
      { id: 'mongodb', label: 'MongoDB', value: '8.0', icon: 'mongodb' },
      { id: 'prisma', label: 'Prisma', value: '6.x', icon: 'prisma' },
      { id: 'drizzle', label: 'Drizzle', value: 'ORM', icon: 'drizzle' },
    ],
  },
  {
    id: 'cloud',
    label: 'Cloud & DevOps',
    items: [
      { id: 'cloudflare', label: 'Cloudflare', value: 'Workers', icon: 'cloudflare' },
      { id: 'vercel', label: 'Vercel', value: 'Deployed', icon: 'vercel' },
      { id: 'docker', label: 'Docker', value: 'Ready', icon: 'docker' },
      { id: 'kubernetes', label: 'Kubernetes', value: 'Cluster', icon: 'kubernetes' },
      { id: 'aws', label: 'AWS', value: 'Cloud', icon: 'aws' },
      { id: 'supabase', label: 'Supabase', value: 'Backend', icon: 'supabase' },
      { id: 'github-actions', label: 'GitHub Actions', value: 'CI/CD', icon: 'githubactions' },
      { id: 'terraform', label: 'Terraform', value: 'IaC', icon: 'terraform' },
      { id: 'nginx', label: 'NGINX', value: 'Proxy', icon: 'nginx' },
      { id: 'linux', label: 'Linux', value: 'x86_64', icon: 'linux' },
    ],
  },
  {
    id: 'project',
    label: 'Project',
    items: [
      { id: 'license', label: 'License', value: 'MIT' },
      { id: 'stars', label: 'Stars', value: '128', icon: 'star' },
      { id: 'release', label: 'Release', value: 'v1.0.0' },
      { id: 'version', label: 'Version', value: 'v1.0.0', icon: 'tag' },
      { id: 'npm', label: 'npm', value: 'v1.0.0', icon: 'npm' },
      { id: 'downloads', label: 'Downloads', value: '12.4k/mo', icon: 'download' },
      { id: 'prs-welcome', label: 'PRs Welcome', value: 'Open', icon: 'pr' },
      { id: 'docs', label: 'Docs', value: 'Read', icon: 'book' },
      { id: 'sponsors', label: 'Sponsors', value: 'Welcome', icon: 'heart' },
      { id: 'changelog', label: 'Changelog', value: 'Updated', icon: 'commit' },
    ],
  },
  {
    id: 'status',
    label: 'Status & Quality',
    items: [
      { id: 'build', label: 'Build', value: 'Passing', icon: 'check' },
      { id: 'coverage', label: 'Coverage', value: '87.5%' },
      { id: 'uptime', label: 'Uptime', value: '99.9%' },
      { id: 'tests', label: 'Tests', value: '100% Pass', icon: 'check' },
      { id: 'types', label: 'Types', value: 'Strict', icon: 'shield' },
      { id: 'security', label: 'Security', value: 'Audited', icon: 'lock' },
      { id: 'lint', label: 'Lint', value: 'Clean', icon: 'wrench' },
      { id: 'lighthouse', label: 'Lighthouse', value: '100/100', icon: 'lighthouse' },
      { id: 'bugs', label: 'Bugs', value: '0 Open', icon: 'bug' },
      { id: 'maintained', label: 'Maintained', value: 'Yes', icon: 'activity' },
    ],
  },
  {
    id: 'ai',
    label: 'AI & Agents',
    items: [
      { id: 'mcp', label: 'MCP', value: 'Compatible', icon: 'mcp' },
      { id: 'ai-sdk', label: 'AI SDK', value: '4.x', icon: 'aisdk' },
      { id: 'openai', label: 'OpenAI', value: 'GPT-4o', icon: 'openai' },
      { id: 'gemini', label: 'Gemini', value: '2.5', icon: 'gemini' },
      { id: 'claude', label: 'Claude', value: 'Sonnet', icon: 'claude' },
      { id: 'ollama', label: 'Ollama', value: 'Local', icon: 'ollama' },
      { id: 'langchain', label: 'LangChain', value: 'Agents', icon: 'langchain' },
    ],
  },
] as const;

export const BADGE_PRESET_NAMES: readonly string[] = BADGE_PRESET_CATEGORIES.map(
  (category) => category.id,
);

export const BADGE_PRESET_LINKS: Record<string, string> = Object.fromEntries(
  BADGE_PRESET_CATEGORIES.flatMap((category) =>
    category.items.flatMap((item) => (item.link ? [[item.id, item.link]] : [])),
  ),
);

const CATEGORY_MAP = new Map<string, PresetCatalogCategory>(
  BADGE_PRESET_CATEGORIES.map((category) => [category.id, category]),
);

/** Find a preset category by its id (case-insensitive). */
export function findPresetCategory(category: string): PresetCatalogCategory | undefined {
  return CATEGORY_MAP.get(category.trim().toLowerCase());
}

/** Find a preset item within a category by either `id` or `label` (case-insensitive). */
export function findPresetItem(category: string, key: string): PresetCatalogItem | undefined {
  const group = findPresetCategory(category);
  if (!group) return undefined;
  const normalized = key.trim().toLowerCase();
  if (!normalized) return undefined;
  return group.items.find(
    (entry) => entry.id.toLowerCase() === normalized || entry.label.toLowerCase() === normalized,
  );
}
