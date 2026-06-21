import api from './axios';

export const getBlogsRequest = (params = {}) => api.get('/blogs', { params });

export const getBlogByIdRequest = (id) => api.get(`/blogs/${id}`);

export const getMyBlogsRequest = () => api.get('/blogs/user/me');

export const createBlogRequest = (formData) =>
  api.post('/blogs', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const updateBlogRequest = (id, formData) =>
  api.put(`/blogs/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

export const deleteBlogRequest = (id) => api.delete(`/blogs/${id}`);
