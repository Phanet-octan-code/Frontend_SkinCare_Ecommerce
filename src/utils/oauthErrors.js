const OAUTH_ERROR_MESSAGES = {
  cancelled: 'Google sign-in was cancelled. You can try again or sign in with your email.',
  access_denied: 'Google sign-in access was denied.',
  invalid_state: 'Your authentication session expired or failed security validation. Please try again.',
  invalid_callback: 'Invalid or incomplete Google authentication response received.',
  unverified_email: 'Your Google account email is not verified. Please verify your Gmail address with Google first.',
  invalid_profile: 'Google did not provide a valid verified email address.',
  account_conflict: 'This email is already linked to a different Google account.',
  account_inactive: 'Your customer account has been deactivated. Please contact store support.',
  google_not_configured: 'Google OAuth credentials are not configured yet on the backend server (.env).',
  oauth_failed: 'Unable to complete Google authentication. Please try again.',
};

export function getGoogleOAuthErrorMessage(code) {
  if (!code || typeof code !== 'string') {
    return OAUTH_ERROR_MESSAGES.oauth_failed;
  }
  const normalized = code.trim().toLowerCase();
  return OAUTH_ERROR_MESSAGES[normalized] || OAUTH_ERROR_MESSAGES.oauth_failed;
}
