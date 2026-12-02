import axios from 'axios';

/**
 * Centralized Axios instance for SkinCare E-Commerce
 */
export const getApiBaseUrl = () => {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLocal =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host.startsWith('192.168.') ||
      host.startsWith('10.') ||
      host.endsWith('.local');

    if (isLocal) {
      return import.meta.env.VITE_LOCAL_API_BASE_URL || import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1';
    }
  }
  return import.meta.env.VITE_PROD_API_BASE_URL || 'https://backend-skincare-ng5o.onrender.com/api/v1';
};

export const API_BASE_URL = getApiBaseUrl();

/**
 * Returns the backend origin (without /api/v1 suffix), e.g. http://127.0.0.1:8000
 */
export const getBackendOrigin = () => API_BASE_URL.replace(/\/api\/v1\/?$/, '').replace(/\/$/, '');

/**
 * Returns the canonical backend origin used for Google OAuth browser redirects
 * so localhost vs 127.0.0.1 session cookies match GOOGLE_REDIRECT_URI.
 */
export const getGoogleAuthOrigin = () => {
  if (import.meta.env.VITE_GOOGLE_AUTH_ORIGIN) {
    return import.meta.env.VITE_GOOGLE_AUTH_ORIGIN.replace(/\/$/, '');
  }
  const origin = getBackendOrigin();
  if (typeof window !== 'undefined' && /^http:\/\/127\.0\.0\.1(:\d+)?$/i.test(origin)) {
    return origin.replace('127.0.0.1', 'localhost');
  }
  return origin;
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 12000, // 12s timeout to avoid prolonged skeleton locking
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach Sanctum Bearer token if customer is authenticated
apiClient.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('skincare_customer_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const currentLang = localStorage.getItem('skincare_boutique_lang') || 'en';
    config.headers['Accept-Language'] = currentLang;
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Handle errors, session expiry, retry & format messages
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    // 1. If request was deliberately canceled (via AbortController or route change), reject immediately without retry
    if (
      axios.isCancel(error) ||
      error.name === 'CanceledError' ||
      error.code === 'ERR_CANCELED' ||
      error.config?.signal?.aborted
    ) {
      return Promise.reject(error);
    }

    const config = error.config;

    // Automatic retry up to 2 times for idempotent GET requests on transient network/timeout error (handles Render cold start wakeup)
    const isNetworkOrTimeout = (!error.response && error.request) || error.code === 'ECONNABORTED' || (error.message && error.message.includes('Network Error'));
    const isColdStartGateway = error.response && (error.response.status === 502 || error.response.status === 503 || error.response.status === 504);

    if (config && (config.method || 'get').toLowerCase() === 'get' && (config._retryCount || 0) < 2 && (isNetworkOrTimeout || isColdStartGateway)) {
      config._retryCount = (config._retryCount || 0) + 1;

      // Failover between local and live cloud backend if connection failed
      if (isNetworkOrTimeout && (!config.baseURL || config.baseURL.includes('127.0.0.1') || config.baseURL.includes('localhost'))) {
        config.baseURL = 'https://backend-skincare-ng5o.onrender.com/api/v1';
      }

      await new Promise((resolve) => setTimeout(resolve, 1500));
      try {
        return await apiClient(config);
      } catch (retryError) {
        if (axios.isCancel(retryError) || retryError.config?.signal?.aborted) {
          return Promise.reject(retryError);
        }
        error = retryError;
      }
    }

    if (error.response) {
      const { status, data } = error.response;

      // Handle token expiration / unauthorized
      if (status === 401) {
        localStorage.removeItem('skincare_customer_token');
        localStorage.removeItem('skincare_customer_user');
        window.dispatchEvent(new CustomEvent('skincare:auth-unauthorized'));
      }

      // Extract best readable error message
      const message =
        data?.message ||
        data?.error ||
        (data?.errors && Object.values(data.errors)[0]?.[0]) ||
        'An unexpected error occurred with the request.';

      error.userMessage = message;
    } else if (error.request) {
      error.userMessage = 'Cannot connect to backend server. Please check your network or server status.';
    } else {
      error.userMessage = error.message;
    }

    return Promise.reject(error);
  }
);

/**
 * Health check utility to verify backend connection
 * @returns {Promise<{ isHealthy: boolean, data?: any, error?: string }>}
 */
export async function checkApiHealth() {
  try {
    const response = await apiClient.get('/store/settings');
    return {
      isHealthy: true,
      data: response.data,
    };
  } catch (error) {
    return {
      isHealthy: false,
      error: error.userMessage || error.message,
    };
  }
}

export default apiClient;
