import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createBlogRequest } from '../api/blogApi';
import BlogForm from '../components/BlogForm';
import './BlogFormPage.css';

const CreateBlogPage = () => {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const handleSubmit = async (formData) => {
    setError('');
    try {
      const { data } = await createBlogRequest(formData);
      navigate(`/blogs/${data.blog._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish your post. Please try again.');
    }
  };

  return (
    <div className="blog-form-page">
      <BlogForm
        onSubmit={handleSubmit}
        submitLabel="Publish post"
        error={error}
        pageTitle="Write a new post"
      />
    </div>
  );
};

export default CreateBlogPage;
