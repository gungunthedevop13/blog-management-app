import api from './axios';

export const signupRequest = (data) => api.post('/auth/signup', data);

export const loginRequest = (data) => api.post('/auth/login', data);

export const getProfileRequest = () => api.get('/auth/profile');

export const updateProfileRequest = (formData) =>
  api.put('/auth/profile', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
