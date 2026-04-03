import axios from 'axios';

const API = axios.create({ baseURL: 'http://localhost:5001/api' });

// Attach JWT token if available (admin mode)
API.interceptors.request.use((config) => {
  const token = localStorage.getItem('lib_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export default API;
