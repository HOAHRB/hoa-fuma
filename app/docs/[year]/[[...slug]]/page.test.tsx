import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  course: {} as { repoId?: string } | undefined,
  latestCommit: vi.fn(),
  navigation: vi.fn(),
  variants: vi.fn(),
  relations: vi.fn(),
  courses: vi.fn(),
}));

vi.mock('@/lib/base-path', () => ({ siteHref: (path: string) => path }));
vi.mock('@/lib/docs-home', () => ({
  getYearMajorMap: () => ({ '2025': [{ id: '01041', name: '自动化' }] }),
}));
vi.mock('@/lib/source/docs', () => ({
  source: {
    getPage: () => ({
      data: {
        title: 'Original course',
        load: async () => ({ body: () => null }),
      },
    }),
  },
}));
vi.mock('fumadocs-ui/layouts/docs/page', () => ({
  DocsBody: 'div',
  DocsDescription: 'div',
  DocsPage: 'div',
  DocsTitle: 'h1',
}));
vi.mock('fumadocs-ui/mdx', () => ({ createRelativeLink: () => 'a' }));
vi.mock('@/lib/github', () => ({ getLatestCommit: mocks.latestCommit }));
vi.mock('@/components/latest-commit', () => ({ LatestCommit: () => null }));
vi.mock('@/lib/constants', () => ({ COURSE_GITHUB_ORG: 'HOAHRB-Courses' }));
vi.mock('@/components/page-actions', () => ({ PageActions: 'actions' }));
vi.mock('@/components/mdx', () => ({
  getMDXComponents: () => ({}),
  NoPrefetchLink: 'a',
}));
vi.mock('@/lib/course-frontmatter', () => ({
  getDocsCourse: () => mocks.course,
}));
vi.mock('@/lib/visible-text', () => ({ hasVisibleText: () => false }));
vi.mock('@/lib/docs-seo', () => ({
  getDocsSeoPath: () => ({ indexable: false }),
}));
vi.mock('@/lib/course-navigation/data', () => ({
  getCourseNavigation: mocks.navigation,
  getCourseVariants: mocks.variants,
}));
vi.mock('@/components/course-navigation', () => ({
  CourseNavigation: () => null,
}));
vi.mock('@/lib/course-relations-data', () => ({
  getCourseRelations: mocks.relations,
}));
vi.mock('@/components/course-relations', () => ({
  CourseRelations: () => null,
}));
vi.mock('@/components/major-course-list', () => ({
  MajorCourseList: () => null,
}));
vi.mock('@/lib/major-courses-data', () => ({ getMajorCourses: mocks.courses }));

beforeEach(() => {
  mocks.latestCommit.mockReset().mockResolvedValue(null);
  mocks.navigation.mockReset().mockReturnValue(undefined);
  mocks.variants.mockReset().mockReturnValue([]);
  mocks.relations.mockReset().mockReturnValue([]);
  mocks.courses.mockReset().mockReturnValue([]);
});

it('keeps the same tab title for the overview and directly loaded semesters', async () => {
  mocks.courses.mockReturnValue([
    { term: 'fresh-autumn', termLabel: '大一秋' },
  ]);
  const { generateMetadata } = await import('./page');
  for (const slug of [['01041'], ['01041', 'fresh-autumn']]) {
    const metadata = await generateMetadata({
      params: Promise.resolve({ year: '2025', slug }),
    });
    expect(metadata.title).toBe('2025 级自动化 · 培养方案 | HOAHRB');
  }
});

it('preselects the requested semester while providing the complete curriculum', async () => {
  const autumn = { term: 'fresh-autumn', termLabel: '大一秋' };
  const spring = { term: 'fresh-spring', termLabel: '大一春' };
  mocks.course = undefined;
  mocks.courses.mockReturnValue([spring, autumn]);
  const { default: Page } = await import('./page');
  const page = await Page({
    params: Promise.resolve({ year: '2025', slug: ['01041', autumn.term] }),
  });
  const [heading, , body] = page.props.children;
  const parent = page.props.breadcrumb.component.props.children;
  expect(parent.props.href).toBe('/docs/2025');
  expect(parent.props.children.at(-1)).toBe('2025 级');
  expect(heading.props.children[0].props.children).toBe('自动化');
  expect(heading.props.children[1].props.children).toBe('01041');
  expect(body.props.children[2].props).toMatchObject({
    courses: [spring, autumn],
    scope: {
      href: '/docs/2025/01041',
      term: autumn.term,
      terms: [
        [autumn.term, autumn.termLabel],
        [spring.term, spring.termLabel],
      ],
    },
  });
});

it.each([
  [[], '2025 级培养方案', '/', '首页'],
  [['01041'], '自动化', '/docs/2025', '2025 级'],
  [
    ['01041', 'fresh-autumn'],
    'Original course',
    '/docs/2025/01041',
    '2025 级 · 自动化培养方案',
  ],
  [
    ['01041', 'fresh-autumn', 'CODE'],
    'Original course',
    '/docs/2025/01041',
    '2025 级 · 自动化培养方案',
  ],
] as const)(
  'links %j to its named destination',
  async (slug, title, href, label) => {
    mocks.course = slug.length === 3 ? {} : undefined;
    const { default: Page } = await import('./page');
    const page = await Page({
      params: Promise.resolve({ year: '2025', slug: [...slug] }),
    });
    const parent = page.props.breadcrumb.component.props.children;
    expect(parent.props.href).toBe(href);
    expect(parent.props.children.at(-1)).toBe(label);
    const heading = page.props.children[0].props.children;
    expect(heading[0].props.children).toBe(title);
    if (slug.length === 1) expect(heading[1].props.children).toBe('01041');
  }
);

it('renders resource relationships after the body and before course offerings', async () => {
  mocks.course = { repoId: 'SharedResource' };
  const panels = [
    { id: 'Sequence', kind: 'series', name: '系列', courses: [] },
  ];
  mocks.relations.mockReturnValue(panels);
  mocks.navigation.mockReturnValue({ records: [] });
  const { default: Page } = await import('./page');
  const page = await Page({
    params: Promise.resolve({
      year: '2025',
      slug: ['CS', 'fresh-autumn', 'ORIGINAL'],
    }),
  });
  expect(mocks.relations).toHaveBeenCalledWith(
    ['2025', 'CS', 'fresh-autumn', 'ORIGINAL'],
    'SharedResource'
  );
  const children = page.props.children[2].props.children;
  expect(children.at(-2).props).toMatchObject({
    panels,
    currentRepoId: 'SharedResource',
    currentHref: '/docs/2025/CS/fresh-autumn/ORIGINAL',
  });
  expect(children.at(-1).props.data).toEqual({ records: [] });
});

it('passes real repository variants to navigation while keeping the original route as current', async () => {
  mocks.course = { repoId: 'RESOURCE' };
  const data = { records: [] };
  const variants = [
    { code: 'ORIGINAL', name: '原始课程', data },
    { code: 'OTHER', name: '其他课号', data },
  ];
  mocks.navigation.mockReturnValue(data);
  mocks.variants.mockReturnValue(variants);
  const { default: Page } = await import('./page');
  const page = await Page({
    params: Promise.resolve({
      year: '2025',
      slug: ['CS', 'fresh-autumn', 'ORIGINAL'],
    }),
  });
  expect(mocks.variants).toHaveBeenCalledWith(
    ['2025', 'CS', 'fresh-autumn', 'ORIGINAL'],
    'RESOURCE'
  );
  const navigation = page.props.children[2].props.children.at(-1);
  expect(navigation.props).toMatchObject({
    data,
    relatedCourses: variants,
    currentHref: '/docs/2025/CS/fresh-autumn/ORIGINAL',
  });
});

it('does not serialize the same records twice when there are no other variants', async () => {
  mocks.course = { repoId: 'RESOURCE' };
  const data = { records: [] };
  mocks.navigation.mockReturnValue(data);
  mocks.variants.mockReturnValue([{ code: 'ORIGINAL', name: '课程', data }]);
  const { default: Page } = await import('./page');
  const page = await Page({
    params: Promise.resolve({
      year: '2025',
      slug: ['CS', 'fresh-autumn', 'ORIGINAL'],
    }),
  });
  const navigation = page.props.children[2].props.children.at(-1);
  expect(navigation.props.data).toBe(data);
  expect(navigation.props.relatedCourses).toBeUndefined();
});

it.each([
  [{ repoId: 'RESOURCE' }, 'RESOURCE'],
  [{}, 'ORIGINAL'],
] as const)(
  'uses the resource ID for GitHub, with legacy fallback: %j',
  async (course, repo) => {
    mocks.course = course;
    const { default: Page } = await import('./page');
    const page = await Page({
      params: Promise.resolve({
        year: '2025',
        slug: ['CS', 'fresh-autumn', 'ORIGINAL'],
      }),
    });
    expect(mocks.latestCommit).toHaveBeenCalledWith(repo);
    const body = page.props.children[2];
    expect(body.props.children[0].props.children.props.githubUrl).toBe(
      `https://github.com/HOAHRB-Courses/${repo}`
    );
  }
);

it('does not query GitHub for a navigation page', async () => {
  mocks.course = undefined;
  const { default: Page } = await import('./page');
  await Page({ params: Promise.resolve({ year: '2025', slug: ['CS'] }) });
  expect(mocks.latestCommit).not.toHaveBeenCalled();
});

it('shows the original course code beside the title with responsive wrapping', async () => {
  mocks.course = { repoId: 'RESOURCE' };
  const { default: Page } = await import('./page');
  const page = await Page({
    params: Promise.resolve({
      year: '2025',
      slug: ['CS', 'fresh-autumn', 'ORIGINAL-LONG-CODE'],
    }),
  });
  const heading = page.props.children[0];
  expect(heading.props.children[0].props.children).toBe('Original course');
  expect(heading.props.children[1].props.children).toBe('ORIGINAL-LONG-CODE');
  expect(heading.props.className).toContain('flex-wrap');
  expect(heading.props.className).toContain('items-baseline');
  expect(heading.props.children[1].props.className).toContain('basis-full');
  expect(heading.props.children[1].props.className).toContain('sm:basis-auto');
  expect(heading.props.children[1].props.className).toContain('shrink-0');
});

it('does not show a course code below navigation page titles', async () => {
  mocks.course = undefined;
  const { default: Page } = await import('./page');
  const page = await Page({
    params: Promise.resolve({ year: '2025', slug: ['CS'] }),
  });
  expect(page.props.children[0].props.children[1]).toBeUndefined();
});
