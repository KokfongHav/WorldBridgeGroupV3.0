import type { CSSProperties, ReactNode } from 'react';
import { cx, useReveal } from '../hooks/useReveal';

interface RevealProps {
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

/** A `<div class="rv">` that fades up when scrolled into view. */
export default function Reveal({ className, style, children }: RevealProps) {
  const [ref, shown] = useReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={cx(className, 'rv', shown && 'in')} style={style}>
      {children}
    </div>
  );
}
