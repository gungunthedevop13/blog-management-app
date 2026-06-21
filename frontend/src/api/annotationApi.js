import api from './axios';

export const getAnnotationsRequest = (blogId) => api.get(`/blogs/${blogId}/annotations`);

export const createAnnotationRequest = (blogId, payload) =>
  api.post(`/blogs/${blogId}/annotations`, payload);

export const deleteAnnotationRequest = (id) => api.delete(`/annotations/${id}`);
