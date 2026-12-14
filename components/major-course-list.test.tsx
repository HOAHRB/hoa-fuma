// @vitest-environment jsdom
import { act, type ComponentProps } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MajorCourseList } from './major-course-list';
import { LocalNavigation } from './navigation-link';
import type { MajorCourse } from '@/lib/major-courses';

vi.mock('next/navigation', () => ({
  usePathname: () => window.location.pathname,
}));

vi.mock('next/link', () => ({
  default: ({
    href,
    onNavigate,
    onClick,
    prefetch: _prefetch,
    ...props
  }: ComponentProps<typeof import('next/link').default>) => (
    <a
      {...props}
      href={String(href)}
      onClick={(event) => {
        onClick?.(event);
        onNavigate?.({ preventDefault: () => event.preventDefault() });
      }}
    />
  ),
}));

const base: MajorCourse = {
  href: '/docs/2024/cs/fresh-autumn/A',
  code: 'A',
  title: '程序设计',
  term: 'fresh-autumn',
  termLabel: '第一学年秋季',
  nature: '必修',
  assessment: '考试',
  credit: 3,
  hours: 48,
  courseCategory: '专业课',
  offeringCollege: '计算机学院',
};
const courses = [
  base,
  {
    ...base,
    href: '/docs/2024/cs/fresh-spring/B',
    code: 'B',
    title: '实践',
    nature: '选修',
    assessment: '考查',
    credit: 1,
    hours: 16,
    term: 'fresh-spring',
    termLabel: '第一学年春季',
    courseCategory: '其他',
    offeringCollege: '创新学院',
  },
];

describe('major course list interaction', () => {
  let host: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  beforeEach(async () => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    host = document.createElement('div');
    document.body.append(host);
    root = createRoot(host);
    await act(() => root.render(<MajorCourseList courses={courses} />));
  });
  afterEach(async () => {
    await act(() => root.unmount());
    host.remove();
    window.history.replaceState(null, '', '/');
  });
  const select = async (label: string, value: string) => {
    if (
      ['课程类别', '开课学院'].includes(label) &&
      !document.querySelector('[role=dialog]')
    ) {
      await act(() =>
        [...host.querySelectorAll('button')]
          .find((node) => node.textContent?.startsWith('更多筛选'))!
          .click()
      );
    }
    const node = [...document.querySelectorAll('label')]
      .find((item) => item.firstChild?.textContent === label)!
      .querySelector('select')!;
    await act(() => {
      node.value = value;
      node.dispatchEvent(new Event('change', { bubbles: true }));
    });
  };
  const links = () => [...host.querySelectorAll('a')];

  it('groups semantic category colors while distinguishing sports and English', async () => {
    const categories = [
      '专业基础',
      '专业核心',
      '思政',
      '体育',
      '英语',
      '海外课程',
      '跨专业发展',
      '创新学分课程',
      '开放课程',
      '其他',
      '未知类别',
    ];
    await act(() =>
      root.render(
        <MajorCourseList
          courses={categories.map((courseCategory, i) => ({
            ...base,
            href: `${base.href}-${i}`,
            title: courseCategory,
            courseCategory,
          }))}
        />
      )
    );
    const categoryPill = (label: string) =>
      links()
        .find((card) => card.firstElementChild?.textContent === label)!
        .querySelector('.rounded-full:last-child')!;
    expect(categoryPill('专业基础').className).toContain('bg-[#e9e2bf]');
    expect(categoryPill('专业核心').className).toContain('bg-[#efd8ce]');
    expect(categoryPill('思政').className).toContain('bg-[#eed9dc]');
    expect(categoryPill('体育').className).toContain('bg-[#dde8d7]');
    expect(categoryPill('英语').className).toContain('bg-[#dce6f3]');
    for (const label of categories.slice(5, 9)) {
      expect(categoryPill(label).className).toBe(
        categoryPill('海外课程').className
      );
      expect(categoryPill(label).className).toContain('bg-fd-muted');
    }
    expect(categoryPill('其他').textContent).toBe('考试');
    expect(categoryPill('未知类别').className).toContain('bg-fd-muted');
  });

  it('keeps elective and assessment pills filled but neutral', () => {
    const pills = [...links()[1].querySelectorAll('.rounded-full')];
    expect(pills.map((node) => node.textContent)).toEqual(['选修', '考查']);
    for (const pill of pills) expect(pill.className).toContain('bg-fd-muted');
  });

  it('keeps numeric details below the college and colors only known status pills', () => {
    const card = links()[0];
    const college = [...card.children].find(
      (node) => node.textContent === '计算机学院'
    )!;
    expect(college.nextElementSibling?.textContent).toBe('3 学分 · 48 学时');
    const pills = [...card.querySelectorAll('.rounded-full')];
    expect(pills.map((node) => node.textContent)).toEqual([
      '必修',
      '考试',
      '专业课',
    ]);
    expect(pills[0].className).toContain('text-[#2b5d70]');
    expect(pills[1].className).toContain('text-[#62427e]');
    expect(pills[2].className).toContain('text-fd-muted-foreground');
  });

  it('preserves zero credit and omits missing numeric details', async () => {
    await act(() =>
      root.render(
        <MajorCourseList
          courses={[
            { ...base, credit: 0, hours: null },
            { ...courses[1], credit: null, hours: null },
          ]}
        />
      )
    );
    expect(links()[0].textContent).toContain('0 学分');
    expect(links()[0].textContent).not.toContain('学时');
    expect(links()[1].textContent).not.toMatch(/学分|学时/);
  });

  it('filters in combination, explains empty results, and clears filters', async () => {
    expect(links()).toHaveLength(2);
    expect(links()[0].textContent).toContain('3 学分');
    expect(links()[0].textContent).toContain('48 学时');
    await select('课程性质', '选修');
    expect(links()).toHaveLength(1);
    expect(links()[0].getAttribute('href')).toBe(courses[1].href);
    await select('考核方式', '考试');
    expect(links()).toHaveLength(0);
    expect(host.textContent).toContain('没有符合条件的课程');
    await act(() =>
      [...host.querySelectorAll('button')]
        .find((node) => node.textContent === '清除全部')!
        .click()
    );
    expect(links()).toHaveLength(2);
  });
  it('changes grouping and sorts courses within each group', async () => {
    await select('分类方式', 'assessment');
    expect(
      [...host.querySelectorAll('h3')].map((node) => node.textContent)
    ).toEqual(['考试1 门次', '考查1 门次']);
    expect(links()[0].textContent).toContain('第一学年秋季');
    await select('分类方式', 'none');
    await select('排序方式', 'credit-asc');
    expect(links()[0].textContent).toContain('实践');
    expect(host.querySelectorAll('h3')).toHaveLength(1);
    await select('排序方式', 'hours-asc');
    expect(links()[0].textContent).toContain('实践');
  });
  it('groups by the new metadata and keeps category pills last', async () => {
    await select('分类方式', 'offeringCollege');
    expect(
      [...host.querySelectorAll('h3')].map((node) => node.textContent)
    ).toEqual(['创新学院1 门次', '计算机学院1 门次']);
    await select('分类方式', 'courseCategory');
    expect(
      [...host.querySelectorAll('h3')].map((node) => node.textContent)
    ).toEqual(['其他1 门次', '专业课1 门次']);
    const professional = links().find((node) =>
      node.textContent?.includes('程序设计')
    )!;
    expect(professional.textContent?.endsWith('专业课')).toBe(true);
    expect(
      links().find((node) => node.textContent?.includes('实践'))!.textContent
    ).not.toContain('其他');
  });
  it('links to term routes from the heading without adding a filter', async () => {
    await act(() =>
      root.render(
        <MajorCourseList
          courses={courses}
          scope={{
            href: '/docs/2024/cs',
            terms: courses.map(({ term, termLabel }) => [term, termLabel]),
          }}
        />
      )
    );
    const trigger = host.querySelector('h2 button') as HTMLButtonElement;
    expect(trigger.textContent).toBe('全部学期');
    await act(() => trigger.click());
    expect(
      document.querySelector('a[aria-current=page]')?.getAttribute('href')
    ).toBe('/docs/2024/cs');
    expect(
      document.querySelector('a[href="/docs/2024/cs/fresh-spring"]')
        ?.textContent
    ).toBe('第一学年春季');
  });
  it('switches semesters locally and keeps filters when revisiting the overview', async () => {
    const scope = {
      href: '/docs/2024/cs',
      terms: courses.map(({ term, termLabel }): [string, string] => [
        term,
        termLabel,
      ]),
    };
    window.history.replaceState(null, '', scope.href);
    const render = () =>
      act(() =>
        root.render(
          <LocalNavigation
            paths={[
              scope.href,
              ...scope.terms.map(([id]) => `${scope.href}/${id}`),
            ]}
          >
            <MajorCourseList courses={courses} scope={scope} />
          </LocalNavigation>
        )
      );
    await render();
    await select('课程性质', '选修');
    const trigger = host.querySelector('h2 button') as HTMLButtonElement;
    await act(() => trigger.click());
    const target = document.querySelector<HTMLAnchorElement>(
      'a[href="/docs/2024/cs/fresh-autumn"]'
    )!;
    await act(() => {
      expect(
        target.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true })
        )
      ).toBe(false);
    });
    expect(location.pathname).toBe('/docs/2024/cs/fresh-autumn');
    await render();
    expect(trigger.textContent).toBe(base.termLabel);
    expect(links()).toHaveLength(0);
    window.history.replaceState(null, '', scope.href);
    await render();
    expect(trigger.textContent).toBe('全部学期');
    expect(links().map((link) => link.getAttribute('href'))).toEqual([
      courses[1].href,
    ]);
  });
  it('omits redundant term controls and pills on semester pages', async () => {
    await act(() =>
      root.render(
        <MajorCourseList
          key="semester"
          courses={courses}
          scope={{
            href: '/docs/2024/cs',
            term: base.term,
            terms: [[base.term, base.termLabel]],
          }}
        />
      )
    );
    expect(host.textContent).not.toContain('开课学期');
    expect(host.textContent).not.toContain('按学期');
    expect(host.textContent).not.toContain('学期顺序');
    expect(host.querySelector('h2')?.textContent).toBe(base.termLabel);
    expect(links()[0].textContent).not.toContain(base.termLabel);
    expect(links()).toHaveLength(1);
    await select('分类方式', 'nature');
    expect(host.querySelector('h3')?.textContent).toBe('必修1 门次');
    await select('排序方式', 'credit-desc');
    expect(links()).toHaveLength(1);
  });
  it('filters category and college together, hides other category pills, and resets both', async () => {
    expect(links()[0].textContent).toContain('专业课');
    expect(links()[0].textContent).toContain('计算机学院');
    expect(links()[1].textContent).not.toContain('其他');
    await select('课程类别', '其他');
    expect(links()).toHaveLength(1);
    expect(links()[0].textContent).toContain('实践');
    await select('开课学院', '计算机学院');
    expect(links()).toHaveLength(0);
    await act(() =>
      document
        .querySelector<HTMLButtonElement>('[aria-label="关闭更多筛选"]')!
        .click()
    );
    await act(() =>
      [...host.querySelectorAll('button')]
        .find((node) => node.textContent === '清除全部')!
        .click()
    );
    expect(links()).toHaveLength(2);
  });
  it('removes a single active filter without clearing the others', async () => {
    await select('课程性质', '选修');
    await select('考核方式', '考查');
    await act(() =>
      host
        .querySelector<HTMLButtonElement>('[aria-label="移除性质：选修"]')!
        .click()
    );
    expect(host.querySelector('[aria-label="移除性质：选修"]')).toBeNull();
    expect(host.querySelector('[aria-label="移除考核：考查"]')).not.toBeNull();
    expect(links()).toHaveLength(1);
  });
  it('does not show new filters when all courses lack the metadata', async () => {
    await act(() =>
      root.render(
        <MajorCourseList
          key="legacy"
          courses={[
            { ...base, courseCategory: undefined, offeringCollege: undefined },
          ]}
        />
      )
    );
    expect(host.textContent).not.toContain('课程类别');
    expect(host.textContent).not.toContain('开课学院');
  });
});
