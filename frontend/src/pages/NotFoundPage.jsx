import { Link } from 'react-router-dom';

const NotFoundPage = () => (
  <div className="container" style={{ padding: '100px 24px', textAlign: 'center' }}>
    <p style={{ fontFamily: 'var(--font-meta)', color: 'var(--sienna)', fontSize: 13, letterSpacing: 1.5, textTransform: 'uppercase' }}>
      404
    </p>
    <h1 style={{ fontSize: 32, fontStyle: 'italic', margin: '12px 0 24px' }}>
      This page has been torn out.
    </h1>
    <Link to="/" className="btn btn-secondary btn-sm">
      Back to the front page
    </Link>
  </div>
);

export default NotFoundPage;