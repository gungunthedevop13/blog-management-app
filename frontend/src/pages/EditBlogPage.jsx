import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getBlogByIdRequest, updateBlogRequest } from '../api/blogApi';
import { useAuth } from '../context/useAuth';
import BlogForm from '../components/BlogForm';
import Loader from '../components/Loader';
import './BlogFormPage.css';

const EditBlogPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [blog, setBlog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchBlog = async () => {
      try {
        const { data } = await getBlogByIdRequest(id);

        if (data.blog.author?._id !== user?.id) {
          setError('You are not authorized to edit this post.');
          setLoading(false);
          return;
        }

        setBlog(data.blog);
      } catch (err) {
        setError(err.response?.data?.message || 'This post could not be loaded.');
      } finally {
        setLoading(false);
      }
    };
    fetchBlog();
  }, [id, user]);

  const handleSubmit = async (formData) => {
    setError('');
    try {
      await updateBlogRequest(id, formData);
      navigate(`/blogs/${id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save your changes. Please try again.');
    }
  };

  if (loading) return <Loader />;

  if (error && !blog) {
    return (
      <div className="container blog-form-page">
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div className="container blog-form-page">
      <h1 className="blog-form-title">Edit post</h1>
      <BlogForm initialData={blog} onSubmit={handleSubmit} submitLabel="Save changes" error={error} />
    </div>
  );
};

export default EditBlogPage;