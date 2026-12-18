import { cx } from '../hooks/useReveal';

/** Page numbers to show: always the first and last, plus a window around the current page, with gaps as null. */
function pageList(page: number, total: number): (number | null)[] {
  const keep = new Set([1, total, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((n) => keep.add(n));
  if (page >= total - 2) [total - 3, total - 2, total - 1].forEach((n) => keep.add(n));
  const nums = [...keep].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const out: (number | null)[] = [];
  nums.forEach((n, i) => {
    if (i > 0 && n - nums[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}

type Props = {
  page: number;
  total: number;
  onChange: (page: number) => void;
  label: string;
  /** Address of each page. With it the numbers are real links, which search engines can follow. */
  href?: (page: number) => string;
};

export default function Pagination({ page, total, onChange, label, href }: Props) {
  if (total <= 1) return null;

  const item = (n: number, text: string, opts: { aria?: string; on?: boolean; rel?: string } = {}) => {
    const disabled = n < 1 || n > total;
    const props = {
      className: cx('chip', opts.on && 'on'),
      'aria-label': opts.aria,
      'aria-current': opts.on ? ('page' as const) : undefined,
    };
    if (!href) {
      return (
        <button type="button" key={text} {...props} disabled={disabled} onClick={() => onChange(n)}>
          {text}
        </button>
      );
    }
    if (disabled) {
      return (
        <span key={text} {...props} aria-disabled="true">
          {text}
        </span>
      );
    }
    return (
      <a
        key={text}
        {...props}
        href={href(n)}
        rel={opts.rel}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          e.preventDefault();
          onChange(n);
        }}
      >
        {text}
      </a>
    );
  };

  return (
    <nav className="pager" aria-label={label}>
      {item(page - 1, '← Prev', { aria: 'Previous page', rel: 'prev' })}
      {pageList(page, total).map((n, i) =>
        n === null ? (
          <span key={`gap${i}`} className="pager-gap" aria-hidden="true">
            …
          </span>
        ) : (
          item(n, String(n), { aria: `Page ${n}`, on: n === page })
        ),
      )}
      {item(page + 1, 'Next →', { aria: 'Next page', rel: 'next' })}
    </nav>
  );
}
