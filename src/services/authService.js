import apiClient, { getBackendOrigin, getGoogleAuthOrigin } from './api';

const persistSession = (payload) => {
  const token = payload?.token || payload?.data?.token;
  const customer = payload?.customer || payload?.data?.customer || payload?.data;
  if (token) {
    localStorage.setItem('skincare_customer_token', token);
    if (customer) {
      localStorage.setItem('skincare_customer_user', JSON.stringify(customer));
    }
  }
  return { token, customer };
};

export const authService = {
  /**
   * Register a new customer
   * @param {{ name: string, email: string, password: string, password_confirmation: string, phone?: string }} data
   */
  async register(data) {
    const res = await apiClient.post('/customer/register', data);
    persistSession(res.data);
    return res.data;
  },

  /**
   * Login customer
   * @param {{ email: string, password: string }} data
   */
  async login(data) {
    const res = await apiClient.post('/customer/login', data);
    persistSession(res.data);
    return res.data;
  },

  /**
   * Build the backend Google OAuth 2.0 redirect URL.
   * @param {string} redirectTo Relative frontend route after login
   */
  getGoogleRedirectUrl(redirectTo = '/account/profile') {
    const safeRedirect =
      typeof redirectTo === 'string' && redirectTo.startsWith('/') && !redirectTo.startsWith('//')
        ? redirectTo
        : '/account/profile';

    const params = new URLSearchParams({
      redirect_to: safeRedirect,
    });

    if (typeof window !== 'undefined' && window.location?.origin) {
      const basePath = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
      params.set('frontend_origin', `${window.location.origin}${basePath}`);
    }

    return `${getGoogleAuthOrigin()}/api/auth/google/redirect?${params.toString()}`;
  },

  /**
   * Exchange single-use Google callback code for Sanctum session token & customer profile.
   * @param {string} code
   */
  async exchangeGoogleCode(code) {
    const res = await apiClient.post(`${getBackendOrigin()}/api/auth/google/exchange`, { code });
    persistSession(res.data);
    return res.data;
  },

  /**
   * Request password reset instructions
   * @param {{ email: string }} data
   */
  async forgotPassword(data) {
    const res = await apiClient.post('/customer/forgot-password', data);
    return res.data;
  },

  /**
   * Reset password with token
   * @param {{ email: string, token: string, password: string, password_confirmation: string }} data
   */
  async resetPassword(data) {
    const res = await apiClient.post('/customer/reset-password', data);
    persistSession(res.data);
    return res.data;
  },

  /**
   * Logout customer
   */
  async logout() {
    try {
      await apiClient.post('/customer/logout');
    } finally {
      localStorage.removeItem('skincare_customer_token');
      localStorage.removeItem('skincare_customer_user');
    }
  },

  /**
   * Get current authenticated customer profile
   */
  async getProfile() {
    const res = await apiClient.get('/customer/profile');
    const customer = res.data?.customer || res.data?.data?.customer || res.data?.data;
    if (customer) {
      localStorage.setItem('skincare_customer_user', JSON.stringify(customer));
    }
    return res.data;
  },

  /**
   * Update profile details
   */
  async updateProfile(data) {
    const res = await apiClient.put('/customer/profile', data);
    const customer = res.data?.customer || res.data?.data?.customer || res.data?.data;
    if (customer) {
      localStorage.setItem('skincare_customer_user', JSON.stringify(customer));
    }
    return res.data;
  },

  /**
   * Update password with current password verification
   * @param {{ current_password?: string, password: string, password_confirmation: string }} data
   */
  async updatePassword(data) {
    const res = await apiClient.put('/customer/password', data);
    return res.data;
  },

  /**
   * Retrieve cached customer session from localStorage
   */
  getCurrentUser() {
    try {
      const userStr = localStorage.getItem('skincare_customer_user');
      return userStr ? JSON.parse(userStr) : null;
    } catch {
      return null;
    }
  },

  /**
   * Check if token exists
   */
  hasToken() {
    return Boolean(localStorage.getItem('skincare_customer_token'));
  },
};

export default authService;
