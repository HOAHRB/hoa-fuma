import { siteHref } from '@/lib/base-path';
import { ArrowLeft } from 'lucide-react';
import Link from '@/components/navigation-link';
import { isYear } from '@/lib/utils';
import { source } from '@/lib/source/docs';
import {
  DocsBody,
  DocsDescription,
  DocsPage,
  DocsTitle,
} from 'fumadocs-ui/layouts/docs/page';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { createRelativeLink } from 'fumadocs-ui/mdx';
import { getLatestCommit } from '@/lib/github';
import { LatestCommit } from '@/components/latest-commit';
import { COURSE_GITHUB_ORG } from '@/lib/constants';
import { PageActions } from '@/components/page-actions';
import { getMDXComponents, NoPrefetchLink } from '@/components/mdx';
import { getDocsCourse } from '@/lib/course-frontmatter';
import { hasVisibleText } from '@/lib/visible-text';
import { getDocsSeoPath } from '@/lib/docs-seo';
import {
  getCourseNavigation,
  getCourseVariants,
} from '@/lib/course-navigation/data';
import { CourseNavigation } from '@/components/course-navigation';
import { MajorCourseList } from '@/components/major-course-list';
import { curriculumName, getCurriculumView } from '@/lib/curriculum-view';
import { getCourseRelations } from '@/lib/course-relations-data';
import { CourseRelations } from '@/components/course-relations';
import { CourseLicenseCallout } from '@/components/course-license-callout';
import { traceStep, traceAsyncStep } from '@/lib/request-trace';

export default async function Page(props: {
  params: Promise<{ year: string; slug?: string[] }>;
}) {
  const params = await props.params;

  const segments = [params.year, ...(params.slug ?? [])];
  const page = traceStep('docs.source.getPage', () => source.getPage(segments));
  if (!page) notFound();

  const course = traceStep('docs.course', () => getDocsCourse(segments));
  const courseCode = course ? segments.at(-1) : undefined;
  const [year, major, term] = segments;
  const curriculum = isYear(year);
  const majorName =
    curriculum && major ? curriculumName(year, major) : undefined;
  const directory = curriculum && [2, 3].includes(segments.length);
  const view = traceStep('docs.majorCourses', () =>
    directory ? getCurriculumView(year, major, term) : undefined
  );
  const majorPage = directory && (!term || Boolean(view));
  const overview = view && term ? source.getPage([year, major]) : page;
  const contentPage = overview ?? page;
  const pageBody = await traceAsyncStep('docs.mdx.load', () =>
    contentPage.data.load()
  );
  const MDX = pageBody.body;
  const title =
    curriculum && !major
      ? `${year} 级`
      : majorPage
        ? majorName
        : page.data.title;
  const code = majorPage && majorName !== major ? major : courseCode;
  const parent = !major
    ? { href: '/', label: '首页' }
    : majorPage
      ? { href: `/docs/${year}`, label: `${year} 级` }
      : {
          href: `/docs/${year}/${major}`,
          label: course ? `${year} 级 / ${majorName}` : majorName,
        };
  const navigation = traceStep('docs.navigation', () =>
    getCourseNavigation(segments)
  );
  const variants = course ? getCourseVariants(segments, course.repoId) : [];
  // Older generated pages use the repository ID as their route segment.
  const repoName = course
    ? (course.repoId ?? params.slug?.at(-1) ?? null)
    : null;
  const latestCommit = repoName
    ? await traceAsyncStep('docs.github', () => getLatestCommit(repoName))
    : null;
  const relations = repoName
    ? traceStep('docs.relations', () => getCourseRelations(segments, repoName))
    : [];

  const githubUrl = repoName
    ? `https://github.com/${COURSE_GITHUB_ORG}/${repoName}`
    : null;

  return (
    <DocsPage
      toc={pageBody.toc}
      full={contentPage.data.full}
      breadcrumb={
        curriculum
          ? {
              component: (
                <nav
                  aria-label="上级导航"
                  className="text-fd-muted-foreground flex min-w-0 text-sm"
                >
                  <Link
                    href={parent.href}
                    prefetch={false}
                    className="hover:text-fd-foreground inline-flex min-h-10 min-w-0 items-center gap-1 wrap-anywhere hover:underline"
                  >
                    <ArrowLeft aria-hidden className="size-4" />
                    {parent.label}
                  </Link>
                </nav>
              ),
            }
          : undefined
      }
    >
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
        <DocsTitle className="max-w-full min-w-0 wrap-anywhere">
          {title}
        </DocsTitle>
        {code && (
          <p className="text-fd-muted-foreground m-0 max-w-full shrink-0 basis-full font-mono text-sm wrap-anywhere sm:basis-auto">
            {code}
          </p>
        )}
      </div>
      {(latestCommit || hasVisibleText(contentPage.data.description)) && (
        <DocsDescription className="mb-0 text-base">
          {latestCommit ? (
            <LatestCommit commit={latestCommit} />
          ) : (
            contentPage.data.description
          )}
        </DocsDescription>
      )}
      <DocsBody>
        {repoName && githubUrl && (
          <div className="mb-2">
            <PageActions githubUrl={githubUrl} />
          </div>
        )}
        {overview && (
          <MDX
            components={getMDXComponents(
              {
                a: createRelativeLink(source, contentPage, NoPrefetchLink),
              },
              {
                course,
                semesterPaths: view?.semesterPaths,
              }
            )}
          />
        )}
        {view && (
          <MajorCourseList
            key={`${year}/${major}`}
            courses={view.courses}
            scope={view.scope}
          />
        )}
        {course && <CourseLicenseCallout />}
        {repoName && relations.length > 0 && (
          <CourseRelations
            key={`relations/${segments.join('/')}`}
            panels={relations}
            currentRepoId={repoName}
            currentHref={`/docs/${segments.join('/')}`}
          />
        )}
        {navigation && (
          <CourseNavigation
            key={segments.join('/')}
            data={navigation}
            relatedCourses={variants.length > 1 ? variants : undefined}
            currentHref={`/docs/${segments.join('/')}`}
          />
        )}
      </DocsBody>
    </DocsPage>
  );
}

// Generate on first visit; do not fetch GitHub metadata for every course at build time.
export function generateStaticParams(): { year: string; slug?: string[] }[] {
  return [];
}

export async function generateMetadata(props: {
  params: Promise<{ year: string; slug?: string[] }>;
}): Promise<Metadata> {
  const params = await props.params;
  const slugs = [params.year, ...(params.slug ?? [])];
  const page = source.getPage(slugs);
  if (!page) notFound();
  const seo = traceStep('docs.metadata.seo', () => getDocsSeoPath(slugs));
  const course = seo.indexable ? getDocsCourse(slugs) : undefined;
  const [year, major, term] = slugs;
  const view =
    isYear(year) && [2, 3].includes(slugs.length)
      ? getCurriculumView(year, major, term)
      : undefined;
  const title = course
    ? `${page.data.title} ${slugs.at(-1)} · 课程资料 | HOAHRB`
    : view
      ? `${year} 级 · ${curriculumName(year, major)} | HOAHRB`
      : isYear(year) && !major
        ? `${year} 级 | HOAHRB`
        : page.data.title;
  const description =
    page.data.description ||
    (course ? `查看 ${page.data.title}的课程资料与课程信息。` : undefined);

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: seo.canonical ?? page.url,
      images: siteHref('/apple-icon.png'),
    },
    twitter: {
      card: 'summary',
      title,
      description,
      images: siteHref('/apple-icon.png'),
    },
    alternates: { canonical: seo.canonical ?? page.url },
    robots: seo.indexable ? undefined : { index: false, follow: true },
  };
}
