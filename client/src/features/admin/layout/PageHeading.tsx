import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { strings } from '../strings';
import { useShell } from './Shell';

// The h1 and the document title of every screen. After a route change it takes the focus and the
// title is announced, because in a single-page app nothing else says that the screen changed.
export function PageHeading({ title }: { title: string }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const { pathname, key } = useLocation();
  const { initialKey, announce } = useShell();

  useEffect(() => {
    if (key === initialKey) return;
    heading.current?.focus();
    announce(title);
    // Only the path counts: a new query or a title that arrives later must not move the focus.
  }, [pathname]);

  return (
    <>
      <title>{strings.title(title)}</title>
      <h1
        ref={heading}
        tabIndex={-1}
        className="m-0 text-[clamp(24px,4vw,32px)] leading-[1.2] font-semibold tracking-[-0.02em]"
      >
        {title}
      </h1>
    </>
  );
}
