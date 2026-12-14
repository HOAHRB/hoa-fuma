import { cache } from 'react';
import { source } from '@/lib/source/docs';
import { getMajorCourses } from '@/lib/major-courses-data';
import { termOrder } from '@/lib/major-courses';
import { getYearMajorMap } from '@/lib/docs-home';

export function curriculumName(year: string, major: string) {
  return (
    getYearMajorMap()[year]?.find((entry) => entry.id === major)?.name ?? major
  );
}

export const getCurriculumView = cache(
  (year: string, major: string, term?: string) => {
    const courses = getMajorCourses([year, major]);
    if (
      !courses.length ||
      (term && !courses.some((course) => course.term === term))
    )
      return;

    const href = `/docs/${year}/${major}`;
    const terms = [
      ...new Map(courses.map((course) => [course.term, course.termLabel])),
    ]
      .sort(([left], [right]) => termOrder(left) - termOrder(right))
      .filter(([id]) => source.getPage([year, major, id]));
    const semesterPaths = terms.map(([id]) => `${href}/${id}`);
    return { courses, scope: { href, term, terms }, semesterPaths };
  }
);
