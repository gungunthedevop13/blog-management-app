import { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { getMyBlogsRequest, deleteBlogRequest } from '../api/blogApi';
import { useAuth } from '../context/useAuth';
import Loader from '../components/Loader';
import '../components/shared.css';
import './DashboardPage.css';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');
const WORDS_PER_MINUTE = 200;
const PAGE_SIZE = 8;
const VIEW_STORAGE_KEY = 'dashboard-view';

const formatDate = (dateStr) =>
  new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const wordCount = (html = '') => {
  const text = html.replace(/<[^>]*>/g, ' '); // strip tags if content is HTML
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.length;
};

const readMinutes = (html) => Math.max(1, Math.round(wordCount(html) / WORDS_PER_MINUTE));

// Derives real stat-card values from the blogs already on hand — no fabricated metrics.
const computeStats = (blogs) => {
  if (!blogs.length) return null;

  const totalWords = blogs.reduce((sum, b) => sum + wordCount(b.content), 0);
  const avgReadMinutes = Math.max(1, Math.round(totalWords / blogs.length / WORDS_PER_MINUTE));

  const tagCounts = blogs.reduce((counts, b) => {
    (b.tags || []).forEach((tag) => {
      counts[tag] = (counts[tag] || 0) + 1;
    });
    return counts;
  }, {});
  const topTagEntry = Object.entries(tagCounts).sort((a, b) => b[1] - a[1])[0];

  return {
    totalPosts: blogs.length,
    avgReadMinutes,
    topTag: topTagEntry ? topTagEntry[0] : null,
    topTagCount: topTagEntry ? topTagEntry[1] : 0,
    lastPublished: blogs[0]?.createdAt, // API already sorts newest-first
  };
};

const matchesSearch = (blog, query) => {
  if (!query) return true;
  const q = query.toLowerCase();
  const inTitle = blog.title?.toLowerCase().includes(q);
  const inTags = (blog.tags || []).some((tag) => tag.toLowerCase().includes(q));
  return inTitle || inTags;
};

// Buckets posts by calendar day across the last 14 days (or full range if older),
// so the chart always has something to show even with few posts.
const computePostsPerDay = (blogs) => {
  if (!blogs.length) return { labels: [], counts: [] };

  const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
  const counts = blogs.reduce((acc, b) => {
    const key = dayKey(b.createdAt);
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const earliest = new Date(Math.min(...blogs.map((b) => new Date(b.createdAt))));
  const today = new Date();
  const daySpan = Math.max(6, Math.round((today - earliest) / 86400000));
  const days = Math.min(daySpan + 1, 14);

  const labels = [];
  const series = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = dayKey(d);
    labels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
    series.push(counts[key] || 0);
  }

  return { labels, counts: series };
};

const GridIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="7" height="7" />
    <rect x="14" y="3" width="7" height="7" />
    <rect x="3" y="14" width="7" height="7" />
    <rect x="14" y="14" width="7" height="7" />
  </svg>
);

const ListIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="8" y1="6" x2="21" y2="6" />
    <line x1="8" y1="12" x2="21" y2="12" />
    <line x1="8" y1="18" x2="21" y2="18" />
    <line x1="3" y1="6" x2="3.01" y2="6" />
    <line x1="3" y1="12" x2="3.01" y2="12" />
    <line x1="3" y1="18" x2="3.01" y2="18" />
  </svg>
);

const DashboardPage = () => {
  const { user } = useAuth();
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [confirmId, setConfirmId] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState('createdAt'); // 'createdAt' | 'title'
  const [sortDir, setSortDir] = useState('desc'); // 'asc' | 'desc'
  const [currentPage, setCurrentPage] = useState(1);
  const [view, setView] = useState(() => {
    if (typeof window === 'undefined') return 'grid';
    return localStorage.getItem(VIEW_STORAGE_KEY) || 'grid';
  });

  const stats = useMemo(() => computeStats(blogs), [blogs]);
  const postsPerDay = useMemo(() => computePostsPerDay(blogs), [blogs]);
  const recentActivity = useMemo(
    () =>
      [...blogs]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5),
    [blogs]
  );

  const chartCanvasRef = useRef(null);
  const chartInstanceRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const fetchMyBlogs = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await getMyBlogsRequest();
        if (cancelled) return;
        setBlogs(data.blogs);
      } catch (err) {
        if (cancelled) return;
        setError(err.response?.data?.message || 'Could not load your posts.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchMyBlogs();

    return () => {
      cancelled = true;
    };
  }, []);

  // Reset to page 1 whenever the visible result set would change shape
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortKey, sortDir]);

  useEffect(() => {
    if (!chartCanvasRef.current || postsPerDay.labels.length === 0) return undefined;

    let ChartJS;
    let cancelled = false;

    import('chart.js/auto').then((mod) => {
      if (cancelled) return;
      ChartJS = mod.default;

      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
      }

      chartInstanceRef.current = new ChartJS(chartCanvasRef.current, {
        type: 'bar',
        data: {
          labels: postsPerDay.labels,
          datasets: [
            {
              label: 'Posts published',
              data: postsPerDay.counts,
              backgroundColor: '#993c1d',
              borderRadius: 4,
              maxBarThickness: 36,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1, color: '#5f5e5a' }, grid: { color: 'rgba(0,0,0,0.06)' } },
            x: { ticks: { color: '#5f5e5a' }, grid: { display: false } },
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [postsPerDay]);

  const changeView = (next) => {
    setView(next);
    localStorage.setItem(VIEW_STORAGE_KEY, next);
  };

  const filteredSortedBlogs = useMemo(() => {
    const filtered = blogs.filter((b) => matchesSearch(b, searchQuery));

    const sorted = [...filtered].sort((a, b) => {
      let result = 0;
      if (sortKey === 'title') {
        result = (a.title || '').localeCompare(b.title || '');
      } else {
        result = new Date(a.createdAt) - new Date(b.createdAt);
      }
      return sortDir === 'asc' ? result : -result;
    });

    return sorted;
  }, [blogs, searchQuery, sortKey, sortDir]);

  const pageCount = Math.max(1, Math.ceil(filteredSortedBlogs.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, pageCount);
  const pagedBlogs = filteredSortedBlogs.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const toggleSort = (key) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'title' ? 'asc' : 'desc');
    }
  };

  const sortIndicator = (key) => {
    if (sortKey !== key) return null;
    return <span className="dashboard-sort-arrow">{sortDir === 'asc' ? '↑' : '↓'}</span>;
  };

  const handleDelete = async (id) => {
    setDeletingId(id);
    try {
      await deleteBlogRequest(id);
      setBlogs((prev) => prev.filter((b) => b._id !== id));
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete this post.');
    } finally {
      setDeletingId(null);
      setConfirmId(null);
    }
  };

  const renderDeleteControl = (blog) =>
    confirmId === blog._id ? (
      <span className="dashboard-confirm-group">
        <button
          className="btn btn-danger btn-sm"
          onClick={() => handleDelete(blog._id)}
          disabled={deletingId === blog._id}
        >
          {deletingId === blog._id ? 'Deleting…' : 'Confirm'}
        </button>
        <button className="btn btn-text btn-sm" onClick={() => setConfirmId(null)}>
          Cancel
        </button>
      </span>
    ) : (
      <button className="btn btn-text btn-sm" onClick={() => setConfirmId(blog._id)}>
        Delete
      </button>
    );

  return (
  <div className="container-wide dashboard-page">
    <div className="dashboard-bg" aria-hidden="true">
      <div className="dashboard-bg-blob is-1" />
      <div className="dashboard-bg-blob is-2" />
      <div className="dashboard-bg-blob is-3" />
    </div>

    <div className="dashboard-header">
      <div className="dashboard-profile">
        <div className="dashboard-avatar">
          {user?.avatar ? (
            <img src={`${API_ORIGIN}${user.avatar}`} alt={user.name} />
          ) : (
            <span>{user?.name?.charAt(0).toUpperCase()}</span>
          )}
        </div>
        <div>
          <h1 className="dashboard-title">{user?.name}</h1>
          <p className="dashboard-email">{user?.email}</p>
        </div>
      </div>
      <div className="dashboard-actions">
        <Link to="/profile" className="btn btn-secondary btn-sm">
          Edit profile
        </Link>
        <Link to="/blogs/new" className="btn btn-primary btn-sm">
          New post
        </Link>
      </div>
    </div>

      {stats && (
        <div className="dashboard-stats-grid">
          <div className="dashboard-stat-card">
            <p className="dashboard-stat-label">Total posts</p>
            <p className="dashboard-stat-value">{stats.totalPosts}</p>
          </div>
          <div className="dashboard-stat-card">
            <p className="dashboard-stat-label">Avg. read time</p>
            <p className="dashboard-stat-value">{stats.avgReadMinutes} min</p>
          </div>
          <div className="dashboard-stat-card">
            <p className="dashboard-stat-label">Most-used tag</p>
            <p className="dashboard-stat-value">
              {stats.topTag ? stats.topTag : '—'}
              {stats.topTag && <span className="dashboard-stat-sub"> · {stats.topTagCount}</span>}
            </p>
          </div>
          <div className="dashboard-stat-card">
            <p className="dashboard-stat-label">Last published</p>
            <p className="dashboard-stat-value dashboard-stat-value-sm">{formatDate(stats.lastPublished)}</p>
          </div>
        </div>
      )}

      <div className="dashboard-section-header">
        <div className="dashboard-section-header-left">
          <h2 className="dashboard-section-title">Your posts</h2>
          {!loading && !error && <span className="dashboard-count-pill">{blogs.length}</span>}
        </div>
        {!loading && !error && blogs.length > 0 && (
          <div className="dashboard-section-header-right">
            <input
              type="search"
              className="dashboard-search-input"
              placeholder="Search by title or tag…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search your posts"
            />
            <div className="dashboard-view-toggle" role="group" aria-label="Switch view">
              <button
                type="button"
                className={`dashboard-view-toggle-btn${view === 'grid' ? ' is-active' : ''}`}
                onClick={() => changeView('grid')}
                aria-pressed={view === 'grid'}
                aria-label="Grid view"
                title="Grid view"
              >
                <GridIcon />
              </button>
              <button
                type="button"
                className={`dashboard-view-toggle-btn${view === 'list' ? ' is-active' : ''}`}
                onClick={() => changeView('list')}
                aria-pressed={view === 'list'}
                aria-label="List view"
                title="List view"
              >
                <ListIcon />
              </button>
            </div>
          </div>
        )}
      </div>

      {loading && <Loader />}

      {!loading && error && <p className="dashboard-banner dashboard-banner-error">{error}</p>}

      {!loading && !error && blogs.length === 0 && (
        <div className="dashboard-empty dashboard-card">
          <p>You haven't published anything yet.</p>
          <Link to="/blogs/new" className="btn btn-primary btn-sm">
            Write your first post
          </Link>
        </div>
      )}

      {!loading && !error && blogs.length > 0 && view === 'list' && (
        <div className="dashboard-card dashboard-table-card">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>
                  <button type="button" className="dashboard-th-sort" onClick={() => toggleSort('title')}>
                    Title {sortIndicator('title')}
                  </button>
                </th>
                <th>Tags</th>
                <th>
                  <button type="button" className="dashboard-th-sort" onClick={() => toggleSort('createdAt')}>
                    Published {sortIndicator('createdAt')}
                  </button>
                </th>
                <th />
                <th />
              </tr>
            </thead>
            <tbody>
              {pagedBlogs.length === 0 && (
                <tr>
                  <td colSpan={5} className="dashboard-no-results">
                    No posts match "{searchQuery}"
                  </td>
                </tr>
              )}

              {pagedBlogs.map((blog) => (
                <tr key={blog._id}>
                  <td>
                    <div className="dashboard-post-cell">
                      {blog.image ? (
                        <img className="dashboard-post-thumb" src={`${API_ORIGIN}${blog.image}`} alt="" />
                      ) : (
                        <span className="dashboard-post-thumb dashboard-post-thumb-placeholder">
                          {blog.title?.charAt(0).toUpperCase()}
                        </span>
                      )}
                      <div>
                        <Link to={`/blogs/${blog._id}`} className="dashboard-table-title">
                          {blog.title}
                        </Link>
                        <span className="dashboard-table-readtime">{readMinutes(blog.content)} min read</span>
                      </div>
                    </div>
                  </td>
                  <td className="dashboard-table-tags">
                    {blog.tags && blog.tags.length > 0 ? (
                      <>
                        {blog.tags.slice(0, 2).map((tag) => (
                          <span className="dashboard-tag-chip" key={tag}>
                            {tag}
                          </span>
                        ))}
                        {blog.tags.length > 2 && (
                          <span className="dashboard-tag-chip dashboard-tag-chip-more">+{blog.tags.length - 2}</span>
                        )}
                      </>
                    ) : (
                      <span className="dashboard-table-tags-empty">—</span>
                    )}
                  </td>
                  <td className="dashboard-table-date">{formatDate(blog.createdAt)}</td>
                  <td className="dashboard-table-status">
                    <span className="dashboard-status-badge">Published</span>
                  </td>
                  <td className="dashboard-table-actions">
                    <Link to={`/blogs/${blog._id}/edit`} className="btn btn-text btn-sm">
                      Edit
                    </Link>
                    {renderDeleteControl(blog)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {pageCount > 1 && (
            <div className="dashboard-pagination">
              <button
                type="button"
                className="btn btn-text btn-sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
              >
                Previous
              </button>
              <span className="dashboard-pagination-label">
                Page {safePage} of {pageCount}
              </span>
              <button
                type="button"
                className="btn btn-text btn-sm"
                onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
                disabled={safePage === pageCount}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}

      {!loading && !error && blogs.length > 0 && view === 'grid' && (
        <>
          {pagedBlogs.length === 0 ? (
            <div className="dashboard-card dashboard-empty">
              <p>No posts match "{searchQuery}"</p>
            </div>
          ) : (
            <div className="dashboard-card-grid">
              {pagedBlogs.map((blog) => (
                <div className="dashboard-card dashboard-post-card" key={blog._id}>
                  {blog.image ? (
                    <img className="dashboard-post-card-thumb" src={`${API_ORIGIN}${blog.image}`} alt="" />
                  ) : (
                    <span className="dashboard-post-card-thumb-placeholder">
                      {blog.title?.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="dashboard-post-card-body">
                    <div className="dashboard-post-card-top">
                      <Link to={`/blogs/${blog._id}`} className="dashboard-post-card-title">
                        {blog.title}
                      </Link>
                      <span className="dashboard-status-badge">Published</span>
                    </div>
                    <p className="dashboard-post-card-meta">
                      {formatDate(blog.createdAt)} · {readMinutes(blog.content)} min read
                    </p>
                    <div className="dashboard-post-card-footer">
                      <Link to={`/blogs/${blog._id}/edit`} className="btn btn-text btn-sm">
                        Edit
                      </Link>
                      {renderDeleteControl(blog)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {pageCount > 1 && (
            <div className="dashboard-pagination">
              <button
                type="button"
                className="btn btn-text btn-sm"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage === 1}
              >
                Previous
              </button>
              <span className="dashboard-pagination-label">
                Page {safePage} of {pageCount}
              </span>
              <button
                type="button"
                className="btn btn-text btn-sm"
                onClick={() => setCurrentPage((p) => Math.min(pageCount, p + 1))}
                disabled={safePage === pageCount}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
      {!loading && !error && blogs.length > 0 && (
        <div className="dashboard-insights-grid">
          <div className="dashboard-card dashboard-insight-card">
            <h3 className="dashboard-insight-title">Posts over time</h3>
            <div className="dashboard-chart-wrap">
              <canvas
                ref={chartCanvasRef}
                role="img"
                aria-label="Bar chart showing posts published per day over recent days"
              />
            </div>
          </div>

          <div className="dashboard-card dashboard-insight-card">
            <h3 className="dashboard-insight-title">Recent activity</h3>
            {recentActivity.length === 0 ? (
              <p className="dashboard-activity-empty">No activity yet.</p>
            ) : (
              <div className="dashboard-activity-list">
                {recentActivity.map((blog) => (
                  <div className="dashboard-activity-item" key={blog._id}>
                    <span className="dashboard-activity-icon">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </span>
                    <div>
                      <p className="dashboard-activity-text">
                        Published <strong>{blog.title}</strong>
                      </p>
                      <p className="dashboard-activity-date">{formatDate(blog.createdAt)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardPage;
