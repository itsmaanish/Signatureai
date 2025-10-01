import axios from 'axios';

// Configure axios defaults
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000, // 30 seconds timeout
  headers: {
    'Content-Type': 'multipart/form-data',
  },
});

// Request interceptor for logging
api.interceptors.request.use(
  (config) => {
    console.log('API Request:', config.method?.toUpperCase(), config.url);
    return config;
  },
  (error) => {
    console.error('API Request Error:', error);
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => {
    console.log('API Response:', response.status, response.config.url);
    return response;
  },
  (error) => {
    console.error('API Response Error:', error.response?.status, error.message);
    
    if (error.response?.status === 413) {
      throw new Error('File size too large. Please use smaller images.');
    } else if (error.response?.status === 415) {
      throw new Error('Unsupported file type. Please use PNG, JPG, JPEG, BMP, or TIFF images.');
    } else if (error.response?.status >= 500) {
      throw new Error('Server error. Please try again later.');
    } else if (error.code === 'ECONNABORTED') {
      throw new Error('Request timeout. Please try again.');
    } else if (error.code === 'ERR_NETWORK') {
      throw new Error('Network error. Please check your connection and ensure the backend server is running.');
    }
    
    throw error;
  }
);

/**
 * Verify signatures using the backend API
 * @param {FormData} formData - Form data containing reference_image, test_image, and threshold
 * @returns {Promise<Object>} Verification results
 */
export const verifySignatures = async (formData) => {
  try {
    const response = await api.post('/verify', formData);
    return response.data;
  } catch (error) {
    if (error.response?.data?.error) {
      throw new Error(error.response.data.error);
    }
    throw error;
  }
};

/**
 * Check if the backend API is available
 * @returns {Promise<boolean>} True if API is available
 */
export const checkApiHealth = async () => {
  try {
    const response = await api.get('/health');
    return response.status === 200;
  } catch (error) {
    console.warn('API health check failed:', error.message);
    return false;
  }
};

/**
 * Get API configuration and model information
 * @returns {Promise<Object>} API configuration
 */
export const getApiInfo = async () => {
  try {
    const response = await api.get('/info');
    return response.data;
  } catch (error) {
    console.warn('Failed to get API info:', error.message);
    return null;
  }
};

// Mock API for development/testing when backend is not available
export const mockVerifySignatures = async (formData) => {
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Mock response based on threshold
  const threshold = parseFloat(formData.get('threshold')) || 0.80;
  const mockScore = 0.75 + Math.random() * 0.25; // Random score between 0.75-1.0
  const isGenuine = mockScore >= threshold;
  
  return {
    status: 'success',
    similarity_score: mockScore,
    is_genuine: isGenuine,
    prediction: isGenuine ? 'Genuine' : 'Forged',
    accuracy: Math.min(0.99, 0.5 + Math.abs(mockScore - threshold) * 0.6),
    similarity_breakdown: {
      cosine: (mockScore * 2) - 1, // Convert to [-1, 1] range
      euclidean: 2 - (mockScore * 2),
      manhattan: 3 - (mockScore * 3)
    },
    threshold_used: threshold,
    recommendation: isGenuine 
      ? 'Accept — Signatures appear to match.' 
      : 'Reject — Signatures appear to differ.',
    validation_flags: {
      image1_quality: {
        min_size_ok: true,
        good_contrast: true,
        has_content: true
      },
      image2_quality: {
        min_size_ok: true,
        good_contrast: true,
        has_content: true
      }
    },
    processing_time: 1.5 + Math.random() * 0.5
  };
};

export default api;
