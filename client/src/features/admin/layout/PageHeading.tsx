import { useEffect, useRef, type RefObject } from 'react';
import { useLocation } from 'react-router';
import { strings } from '../strings';
import { useShell } from './Shell';

// The h1 and the document title of every screen. After a route change it takes the focus and the
// title is announced, because in a single-page app nothing else says that the screen changed.
interface PageHeadingProps {
  title: string;
  // For screens that also need to move the focus here themselves.
  ref?: RefObject<HTMLHeadingElement | null>;
}

export function PageHeading({ title, ref }: PageHeadingProps) {
  const ownRef = useRef<HTMLHeadingElement>(null);
  const heading = ref ?? ownRef;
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
