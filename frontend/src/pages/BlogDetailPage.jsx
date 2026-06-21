import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { getBlogByIdRequest, deleteBlogRequest } from '../api/blogApi';
import { getAnnotationsRequest } from '../api/annotationApi';
import { useAuth } from '../context/useAuth';
import Loader from '../components/Loader';
import MarginNotes from '../components/MarginNotes';
import '../components/shared.css';
import './BlogDetailPage.css';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

const formatDate = (dateStr) =>
  new Date(dateStr).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

const BlogDetailPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [blog, setBlog] = useState(null);
  const [annotations, setAnnotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  useEffect(() => {
    const fetchBlog = async () => {
      setLoading(true);
      setError('');
      try {
        const [{ data }, annotationsRes] = await Promise.all([
          getBlogByIdRequest(id),
          getAnnotationsRequest(id).catch(() => ({ data: { annotations: [] } })),
        ]);
        setBlog(data.blog);
        setAnnotations(annotationsRes.data.annotations);
      } catch (err) {
        setError(err.response?.data?.message || 'This post could not be found.');
      } finally {
        setLoading(false);
      }
    };
    fetchBlog();
  }, [id]);

  const isOwner = user && blog && blog.author?._id === user.id;

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteBlogRequest(id);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete this post.');
      setDeleting(false);
    }
  };

  if (loading) return <Loader />;

  if (error) {
    return (
      <div className="container blog-detail-error">
        <p>{error}</p>
        <Link to="/" className="btn btn-secondary btn-sm">
          Back to all posts
        </Link>
      </div>
    );
  }

  if (!blog) return null;

  const imageUrl = blog.image ? `${API_ORIGIN}${blog.image}` : null;

  return (
    <article className="blog-detail">
      {imageUrl && (
        <div className="blog-detail-hero">
          <img src={imageUrl} alt="" />
        </div>
      )}

      <div className="container blog-detail-content">
        <p className="blog-detail-meta">
          {blog.author?.name} · {formatDate(blog.createdAt)}
          {blog.updatedAt !== blog.createdAt && ' (edited)'}
        </p>
        <h1 className="blog-detail-title">{blog.title}</h1>

        {blog.tags?.length > 0 && (
          <div className="blog-detail-tags">
            {blog.tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
        )}

        {isOwner && (
          <div className="blog-detail-owner-actions">
            <Link to={`/blogs/${id}/edit`} className="btn btn-secondary btn-sm">
              Edit post
            </Link>
            {!confirmingDelete ? (
              <button className="btn btn-danger btn-sm" onClick={() => setConfirmingDelete(true)}>
                Delete post
              </button>
            ) : (
              <span className="blog-detail-confirm">
                Delete permanently?{' '}
                <button className="btn btn-danger btn-sm" onClick={handleDelete} disabled={deleting}>
                  {deleting ? 'Deleting…' : 'Yes, delete'}
                </button>
                <button className="btn btn-text btn-sm" onClick={() => setConfirmingDelete(false)}>
                  Cancel
                </button>
              </span>
            )}
          </div>
        )}
      </div>

      <div className="blog-detail-margin-wrap">
        <p className="margin-hint">
          <span className="margin-hint-mark" aria-hidden="true" /> Select any passage to leave a note in the margin.
        </p>

        <MarginNotes
          blog={blog}
          annotations={annotations}
          onCreate={(a) => setAnnotations((prev) => [...prev, a].sort((x, y) => x.startOffset - y.startOffset))}
          onDelete={(deletedId) => setAnnotations((prev) => prev.filter((a) => a._id !== deletedId))}
        />
      </div>
    </article>
  );
};

export default BlogDetailPage;