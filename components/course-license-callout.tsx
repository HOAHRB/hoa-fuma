import Link from '@/components/navigation-link';
import { SITE_NAME } from '@/lib/brand';

export function CourseLicenseNotice() {
  return (
    <>
      除另有说明外，{SITE_NAME} 的课程资料采用{' '}
      <a
        href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans"
        target="_blank"
        rel="license noopener noreferrer"
        className="hover:text-foreground underline underline-offset-2"
      >
        知识共享署名-非商业性使用-相同方式共享 4.0 国际许可协议（CC BY-NC-SA
        4.0）
      </a>
      。
    </>
  );
}

export function CourseLicenseCallout() {
  return (
    <div className="not-prose my-6 rounded-lg border border-orange-100 bg-orange-50 px-3 py-2 text-sm leading-7 text-orange-800 dark:border-orange-400/30 dark:bg-orange-400/20 dark:text-orange-300">
      ©{' '}
      <Link href="/copyright" className="underline">
        版权声明
      </Link>
      {' · '}
      <CourseLicenseNotice />
    </div>
  );
}
