'use client';

import NextLink from 'next/link';
import {
  createContext,
  useContext,
  useRef,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { withBasePath } from '@/lib/base-path';
import { NavigationContext } from './navigation-context';

const LocalPaths = createContext<string[]>([]);

export function LocalNavigation({
  paths,
  children,
}: {
  paths: string[];
  children: ReactNode;
}) {
  return <LocalPaths value={paths.map(withBasePath)}>{children}</LocalPaths>;
}

export default function Link({
  href = '#',
  onClick,
  onNavigate,
  replace,
  scroll,
  ...props
}: Omit<ComponentProps<typeof NextLink>, 'href'> & {
  href?: ComponentProps<typeof NextLink>['href'];
}) {
  const navigation = useContext(NavigationContext);
  const localPaths = useContext(LocalPaths);
  const destination = useRef('');

  return (
    <NextLink
      {...props}
      href={href}
      replace={replace}
      scroll={scroll}
      onClick={(event) => {
        destination.current = event.currentTarget.href;
        onClick?.(event);
      }}
      onNavigate={(event) => {
        let cancelled = false;
        onNavigate?.({
          preventDefault() {
            cancelled = true;
            event.preventDefault();
          },
        });
        if (cancelled) return;

        const url = new URL(destination.current);
        if (
          url.origin === window.location.origin &&
          !url.search &&
          !url.hash &&
          localPaths.includes(window.location.pathname) &&
          localPaths.includes(url.pathname)
        ) {
          event.preventDefault();
          if (url.href !== window.location.href) {
            window.history[replace ? 'replaceState' : 'pushState'](
              null,
              '',
              url.pathname
            );
          }
          return;
        }
        if (!navigation) return;
        // Hash-only and current-page links retain Next's native scroll behavior.
        if (
          url.pathname === window.location.pathname &&
          url.search === window.location.search
        )
          return;

        event.preventDefault();
        navigation.startTransition(() => {
          navigation.router[replace ? 'replace' : 'push'](url.href, { scroll });
        });
      }}
    />
  );
}
