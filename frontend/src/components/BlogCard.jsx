import { Link } from 'react-router-dom';
import './BlogCard.css';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api$/, '');

const formatDate = (dateStr) =>
  new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

const excerpt = (text, length = 160) => {
  if (!text) return '';
  const stripped = text.replace(/\s+/g, ' ').trim();
  return stripped.length > length ? `${stripped.slice(0, length).trim()}…` : stripped;
};

const BlogCard = ({ blog }) => {
  const imageUrl = blog.image ? `${API_ORIGIN}${blog.image}` : null;

  return (
    <article className="blog-card">
      {imageUrl && (
        <Link to={`/blogs/${blog._id}`} className="blog-card-image-link">
          <img src={imageUrl} alt="" className="blog-card-image" />
        </Link>
      )}
      <div className="blog-card-body">
        <p className="blog-card-meta">
          {blog.author?.name || 'Unknown author'} · {formatDate(blog.createdAt)}
        </p>
        <h2 className="blog-card-title">
          <Link to={`/blogs/${blog._id}`}>{blog.title}</Link>
        </h2>
        <p className="blog-card-excerpt">{excerpt(blog.content)}</p>
        {blog.tags?.length > 0 && (
          <div className="blog-card-tags">
            {blog.tags.map((tag) => (
              <span key={tag} className="tag">
                {tag}
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
};

export default BlogCard;
