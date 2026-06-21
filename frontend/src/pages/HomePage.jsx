import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { getBlogsRequest } from '../api/blogApi';
import BlogCard from '../components/BlogCard';
import Loader from '../components/Loader';
import './HomePage.css';

const PAGE_SIZE = 8;

/* The reader's mark — a small sketched star that fades in on hover/focus
   of an index row, like someone just starred that entry. Decorative only. */
const MarginMark = () => (
  <svg className="home-index-mark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
    <path d="M12 2v20M4.5 7.5l15 9M19.5 7.5l-15 9" />
  </svg>
);

/* A loose scatter of margin doodles — feather, book, bookmark, cup,
   loupe, spark — that pop into the hero's outer edges once the text
   has settled, then drift lazily in place. Purely decorative, so they
   sit outside the text column and stay out of the way on small screens. */
const HeroDecor = () => (
  <div className="home-hero-decor" aria-hidden="true">
    <svg className="home-hero-decor-icon is-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 4 9 15" />
      <path d="M9 15c-3 1-5 3-6 6 3-1 5-3 6-6Z" />
      <path d="M16 3c2 0 5 3 5 5l-3 3-5-5 3-3Z" />
    </svg>
    <svg className="home-hero-decor-icon is-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13.5" />
      <path d="M4 19.5A1.5 1.5 0 0 1 5.5 18H20" />
      <path d="M8 8h8M8 11.5h5" />
    </svg>
    <svg className="home-hero-decor-icon is-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 3h12v18l-6-4-6 4V3Z" />
    </svg>
    <svg className="home-hero-decor-icon is-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9Z" />
      <path d="M16 10h2a2 2 0 0 1 0 4h-2" />
      <path d="M7 4c0 1 1 1 1 2s-1 1-1 2M11 4c0 1 1 1 1 2s-1 1-1 2" />
    </svg>
    <svg className="home-hero-decor-icon is-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5 21 21" />
    </svg>
    <svg className="home-hero-decor-icon is-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2c0 4 2 8 6 10-4 2-6 6-6 10-0-4-2-8-6-10 4-2 6-6 6-10Z" />
    </svg>
  </div>
);

/* Crafted line-icons for the empty / error states. */
const EmptyIcon = ({ kind }) => {
  if (kind === 'error') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 2 20h20L12 3Z" />
        <path d="M12 10v4" />
        <circle cx="12" cy="17" r="0.5" fill="currentColor" />
      </svg>
    );
  }
  if (kind === 'no-results') {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5 21 21" />
        <path d="M8 10.5h5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v13.5" />
      <path d="M4 19.5A1.5 1.5 0 0 1 5.5 18H20" />
      <path d="M8 8h8M8 11.5h5" />
    </svg>
  );
};

/* Builds a compact page list with "…" gaps for runs longer than 7 pages. */
const buildPageList = (current, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const keep = new Set([1, 2, totalPages - 1, totalPages, current - 1, current, current + 1]);
  const sorted = [...keep].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const withGaps = [];
  sorted.forEach((p, idx) => {
    if (idx > 0 && p - sorted[idx - 1] > 1) withGaps.push(`gap-${p}`);
    withGaps.push(p);
  });
  return withGaps;
};

const pad2 = (n) => String(n).padStart(2, '0');

/* Reusable hook: marks an element visible once it crosses into the
   viewport, so list/section reveals are driven by scroll position
   rather than firing all at once on mount. Respects reduced motion
   by marking everything visible immediately. */
const useReveal = (options = {}) => {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisible(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -40px 0px', ...options }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return [ref, visible];
};

/* A single index row: scroll-reveals on entry, and tilts/lifts toward
   the cursor on hover — the "magnetic" feel without moving the row's
   actual document position. */
const IndexRow = ({ blog, index: rowIndex }) => {
  const [ref, visible] = useReveal();
  const cardRef = useRef(null);

  const handleMouseMove = useCallback((e) => {
    const node = cardRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty('--tilt-x', `${(-py * 3.2).toFixed(2)}deg`);
    node.style.setProperty('--tilt-y', `${(px * 3.2).toFixed(2)}deg`);
    node.style.setProperty('--glow-x', `${(px + 0.5) * 100}%`);
    node.style.setProperty('--glow-y', `${(py + 0.5) * 100}%`);
  }, []);

  const handleMouseLeave = useCallback(() => {
    const node = cardRef.current;
    if (!node) return;
    node.style.setProperty('--tilt-x', '0deg');
    node.style.setProperty('--tilt-y', '0deg');
  }, []);

  return (
    <div
      ref={ref}
      className={`home-index-row${visible ? ' is-visible' : ''}`}
      style={{ '--stagger': `${Math.min(rowIndex, 7) * 45}ms` }}
      tabIndex={-1}
    >
      <div className="home-index-num-col">
        <span className="home-index-num">{pad2(rowIndex + 1)}</span>
        <MarginMark />
      </div>
      <div
        className="home-index-content"
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        data-cursor="hover"
      >
        {!blog.image && <div className="blog-card-image-placeholder" aria-hidden="true" />}
        <BlogCard blog={blog} />
      </div>
    </div>
  );
};

const HomePage = () => {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [displayTotal, setDisplayTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const resultsRef = useRef(null);
  const searchInputRef = useRef(null);
  const heroCardRef = useRef(null);
  const cursorRef = useRef(null);
  const cursorPos = useRef({ x: 0, y: 0 });
  const cursorTarget = useRef({ x: 0, y: 0 });

  /* Theme now lives app-wide in ThemeContext (toggle moved to Navbar) —
     HomePage no longer owns or initializes it, just renders normally
     since every color here is a CSS variable that already responds
     to the [data-theme] attribute on <html>. */

  /* ---------------- data fetching ---------------- */

  useEffect(() => {
    let cancelled = false;

    const fetchBlogs = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await getBlogsRequest({ page, limit: PAGE_SIZE, search: search || undefined });
        if (cancelled) return;
        setBlogs(data.blogs);
        setPages(data.pagination.pages || 1);
        setTotal(data.pagination.total ?? data.blogs.length);
      } catch (err) {
        if (cancelled) return;
        setError(err.response?.data?.message || 'Could not load posts right now.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchBlogs();

    return () => {
      cancelled = true;
    };
  }, [page, search]);

  // Count the stat up from its previous value instead of snapping straight
  // to the new number — a small bit of life in the hero's index card.
  useEffect(() => {
    if (loading) return undefined;
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplayTotal(total);
      return undefined;
    }
    const from = displayTotal;
    const to = total;
    if (from === to) return undefined;
    const duration = 550;
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayTotal(Math.round(from + (to - from) * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [total, loading]);

  // "/" jumps to the search field, like a library catalogue shortcut.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== '/') return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      searchInputRef.current?.focus();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  /* ---------------- custom cursor (hero only) ---------------- */
  /* A soft ink-blot that trails the pointer inside the hero, snapping
     to a wider "held" state over anything tagged data-cursor="hover".
     Skipped on touch devices and under reduced motion, since it adds
     nothing there and only risks getting in the way. */
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isTouch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;
    if (prefersReduced || isTouch) return undefined;

    const hero = document.querySelector('.home-hero');
    const cursor = cursorRef.current;
    if (!hero || !cursor) return undefined;

    let raf;
    const loop = () => {
      cursorPos.current.x += (cursorTarget.current.x - cursorPos.current.x) * 0.18;
      cursorPos.current.y += (cursorTarget.current.y - cursorPos.current.y) * 0.18;
      cursor.style.transform = `translate(${cursorPos.current.x}px, ${cursorPos.current.y}px) translate(-50%, -50%)`;
      raf = requestAnimationFrame(loop);
    };

    const handleMove = (e) => {
      const rect = hero.getBoundingClientRect();
      cursorTarget.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      cursor.classList.add('is-active');
    };
    const handleLeave = () => cursor.classList.remove('is-active');
    const handleEnter = (e) => {
      const rect = hero.getBoundingClientRect();
      cursorPos.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      cursorTarget.current = { ...cursorPos.current };
    };

    const handleOver = (e) => {
      if (e.target.closest('[data-cursor="hover"], button, a, input')) {
        cursor.classList.add('is-hovering');
      }
    };
    const handleOut = (e) => {
      if (e.target.closest('[data-cursor="hover"], button, a, input')) {
        cursor.classList.remove('is-hovering');
      }
    };

    hero.addEventListener('mouseenter', handleEnter);
    hero.addEventListener('mousemove', handleMove);
    hero.addEventListener('mouseleave', handleLeave);
    hero.addEventListener('mouseover', handleOver);
    hero.addEventListener('mouseout', handleOut);
    raf = requestAnimationFrame(loop);

    return () => {
      hero.removeEventListener('mouseenter', handleEnter);
      hero.removeEventListener('mousemove', handleMove);
      hero.removeEventListener('mouseleave', handleLeave);
      hero.removeEventListener('mouseover', handleOver);
      hero.removeEventListener('mouseout', handleOut);
      cancelAnimationFrame(raf);
    };
  }, []);

  /* ---------------- hero showcase tilt ---------------- */
  /* The showcase card stack leans gently toward the cursor, like a
     real card lifted off a desk — parallax depth, not a full 3D spin. */
  const handleHeroCardMove = useCallback((e) => {
    const node = heroCardRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    node.style.setProperty('--card-tilt-x', `${(-py * 8).toFixed(2)}deg`);
    node.style.setProperty('--card-tilt-y', `${(px * 8).toFixed(2)}deg`);
  }, []);

  const handleHeroCardLeave = useCallback(() => {
    const node = heroCardRef.current;
    if (!node) return;
    node.style.setProperty('--card-tilt-x', '0deg');
    node.style.setProperty('--card-tilt-y', '0deg');
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setSearch('');
    setPage(1);
  };

  const goToPage = (next) => {
    setPage(next);
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pageList = buildPageList(page, pages);

  /* ---------------- categories (derived from real data only) ---------------- */
  /* No invented taxonomy: the filter bar reflects whatever category
     field is actually present on the fetched page of posts. If posts
     don't carry one, the bar simply doesn't render. This means the
     filter narrows the current page client-side rather than querying
     the server — an honest tradeoff until category becomes a real
     query param. */
  const categories = useMemo(() => {
    const found = new Set();
    blogs.forEach((b) => {
      const cat = b.category || b.tag || (Array.isArray(b.tags) ? b.tags[0] : null);
      if (cat) found.add(cat);
    });
    return Array.from(found);
  }, [blogs]);

  const filteredBlogs = useMemo(() => {
    if (activeCategory === 'all') return blogs;
    return blogs.filter((b) => {
      const cat = b.category || b.tag || (Array.isArray(b.tags) ? b.tags[0] : null);
      return cat === activeCategory;
    });
  }, [blogs, activeCategory]);

  useEffect(() => {
    setActiveCategory('all');
  }, [blogs.length === 0]);

  // The lead feature only appears on an unfiltered first page — that's the
  // one context where "the newest thing here" is an honest claim to make.
  const showFeature = page === 1 && !search && activeCategory === 'all' && filteredBlogs.length > 0;
  const featureBlog = showFeature ? filteredBlogs[0] : null;
  const indexBlogs = showFeature ? filteredBlogs.slice(1) : filteredBlogs;
  const indexStartOffset = showFeature ? 1 : 0;

  return (
    <div className="home-page">
      <div className="home-bg" aria-hidden="true">
        <span className="home-bg-blob is-1" />
        <span className="home-bg-blob is-2" />
        <span className="home-bg-blob is-3" />
        <span className="home-bg-blob is-4" />
      </div>

      <section className="home-hero">
        <div className="home-cursor" ref={cursorRef} aria-hidden="true" />
        <HeroDecor />
        <div className="container home-hero-grid">
          <div className="home-hero-main">
            <p className="home-eyebrow">
              <span className="home-eyebrow-mark" />
              Notes &amp; essays
            </p>
            <h1 className="home-title">
              Notes worth keeping <em>the margin for.</em>
            </h1>
            <p className="home-subtitle">
              A quiet corner for writing that rewards a second read — essays, field notes,
              and the occasional argument with yourself.
            </p>

            <form className="home-search" onSubmit={handleSearchSubmit} role="search" data-cursor="hover">
              <svg className="home-search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="5.25" stroke="currentColor" strokeWidth="1.4" />
                <path d="M11 11L14.5 14.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
              <input
                ref={searchInputRef}
                type="search"
                placeholder="Search posts, topics, authors…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                aria-label="Search posts"
              />
              {!searchInput && (
                <span className="home-search-kbd" aria-hidden="true">/</span>
              )}
              {searchInput && (
                <button
                  type="button"
                  className="home-search-clear"
                  onClick={handleClearSearch}
                  aria-label="Clear search"
                >
                  ×
                </button>
              )}
              <button type="submit" className="home-search-btn">
                Search
              </button>
            </form>
          </div>

          {!loading && !error && (
            <aside
              className="home-hero-card home-showcase"
              ref={heroCardRef}
              onMouseMove={handleHeroCardMove}
              onMouseLeave={handleHeroCardLeave}
              data-cursor="hover"
            >
              <div className="home-showcase-backdrop" aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
              </div>
              <div className="home-showcase-doc">
                <div className="home-showcase-doc-bar">
                  <span className="home-showcase-doc-name">latest.md</span>
                  <span className="home-showcase-doc-pill">Reading</span>
                </div>
                <div className="home-showcase-doc-page">
                  <p className="home-showcase-doc-kicker">Latest entry</p>
                  <h3 className="home-showcase-doc-title">
                    {(featureBlog || blogs[0])?.title || 'Notes worth keeping the margin for'}
                  </h3>
                </div>
                <div className="home-showcase-doc-byline">The Archive</div>
              </div>

              <div className="home-showcase-rail">
                <div className="home-showcase-rail-block">
                  <p className="home-showcase-rail-label">Index</p>
                  <div className="home-showcase-stat-row">
                    <span className="home-showcase-stat-num">{displayTotal}</span>
                    <span className="home-showcase-stat-name">{total === 1 ? 'entry' : 'entries'}</span>
                  </div>
                  <div className="home-showcase-stat-row">
                    <span className="home-showcase-stat-num">{pages}</span>
                    <span className="home-showcase-stat-name">{pages === 1 ? 'page' : 'pages'}</span>
                  </div>
                </div>
                <div className="home-showcase-rail-block">
                  <p className="home-showcase-rail-label">Reading now</p>
                  <ul className="home-showcase-checklist">
                    <li>Opening note</li>
                    <li>Margin marks</li>
                    <li>Index settled</li>
                  </ul>
                </div>
              </div>
            </aside>
          )}
        </div>
      </section>

      <main className="container home-results" ref={resultsRef}>
        {categories.length > 1 && !search && (
          <div className="home-filters" role="tablist" aria-label="Filter by category">
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              className={`home-filter-pill${activeCategory === 'all' ? ' is-active' : ''}`}
              onClick={() => setActiveCategory('all')}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat}
                className={`home-filter-pill${activeCategory === cat ? ' is-active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {search && !loading && (
          <div className="home-search-status">
            <span>
              {error ? '' : `${total} result${total === 1 ? '' : 's'} for `}
              {!error && <strong>&ldquo;{search}&rdquo;</strong>}
            </span>
            <button type="button" className="btn-text" onClick={handleClearSearch}>
              Clear
            </button>
          </div>
        )}

        {loading && (
          <div className="home-loading">
            <Loader />
          </div>
        )}

        {!loading && error && (
          <div className="home-empty-state">
            <div className="home-empty-icon">
              <EmptyIcon kind="error" />
            </div>
            <p className="home-empty-title">Something went wrong</p>
            <p className="home-empty-text">{error}</p>
          </div>
        )}

        {!loading && !error && blogs.length === 0 && (
          <div className="home-empty-state">
            <div className="home-empty-icon">
              <EmptyIcon kind={search ? 'no-results' : 'empty'} />
            </div>
            <p className="home-empty-title">
              {search ? `No posts found for "${search}"` : 'Nothing published yet'}
            </p>
            <p className="home-empty-text">
              {search
                ? 'Try a different search term, or browse everything instead.'
                : 'Be the first to write something worth keeping the margin for.'}
            </p>
            {search && (
              <button type="button" className="btn-secondary" onClick={handleClearSearch}>
                Browse all posts
              </button>
            )}
          </div>
        )}

        {!loading && !error && blogs.length > 0 && filteredBlogs.length === 0 && (
          <div className="home-empty-state">
            <div className="home-empty-icon">
              <EmptyIcon kind="no-results" />
            </div>
            <p className="home-empty-title">No posts in &ldquo;{activeCategory}&rdquo; on this page</p>
            <p className="home-empty-text">Try another category, or view everything.</p>
            <button type="button" className="btn-secondary" onClick={() => setActiveCategory('all')}>
              View all
            </button>
          </div>
        )}

        {!loading && !error && filteredBlogs.length > 0 && (
          <>
            {featureBlog && (
              <article className="home-feature" data-cursor="hover">
                <p className="home-feature-eyebrow">No. 01 · Latest entry</p>
                {!featureBlog.image && <div className="blog-card-image-placeholder" aria-hidden="true" />}
                <BlogCard blog={featureBlog} />
              </article>
            )}

            <div className="home-index">
              {indexBlogs.map((blog, i) => (
                <IndexRow key={blog._id} blog={blog} index={i + indexStartOffset} />
              ))}
            </div>
          </>
        )}

        {!loading && !error && pages > 1 && activeCategory === 'all' && (
          <nav className="home-pagination" aria-label="Pagination">
            <button
              className="home-pagination-arrow"
              disabled={page <= 1}
              onClick={() => goToPage(Math.max(1, page - 1))}
            >
              ← Newer
            </button>

            <span className="home-pagination-pages">
              {pageList.map((item) =>
                typeof item === 'number' ? (
                  <button
                    key={item}
                    className="home-pagination-page"
                    aria-current={item === page ? 'page' : undefined}
                    onClick={() => goToPage(item)}
                  >
                    {item}
                  </button>
                ) : (
                  <span key={item} className="home-pagination-ellipsis">…</span>
                )
              )}
            </span>

            <span className="home-pagination-status">
              Page {page} of {pages}
            </span>

            <button
              className="home-pagination-arrow"
              disabled={page >= pages}
              onClick={() => goToPage(Math.min(pages, page + 1))}
            >
              Older →
            </button>
          </nav>
        )}
      </main>
    </div>
  );
};

export default HomePage;
