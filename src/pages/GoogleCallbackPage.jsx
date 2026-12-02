import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getGoogleOAuthErrorMessage } from '../utils/oauthErrors';
import Breadcrumbs from '../components/navigation/Breadcrumbs';
import { AlertCircle, ArrowLeft, Leaf } from 'lucide-react';

export default function GoogleCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { completeGoogleLogin, isAuthenticated } = useAuth();
  const { showToast } = useToast();

  const codeParam = searchParams.get('code');
  const errorParam = searchParams.get('error');

  const [asyncError, setAsyncError] = useState(null);
  const processedRef = useRef(false);
  const destinationRef = useRef('/account/profile');

  const initialError = errorParam
    ? getGoogleOAuthErrorMessage(errorParam)
    : !codeParam && !isAuthenticated
      ? getGoogleOAuthErrorMessage('invalid_callback')
      : null;

  const errorMessage = asyncError || initialError;

  // Immediate redirect once AuthContext becomes authenticated (immune to StrictMode double-invoke)
  useEffect(() => {
    if (isAuthenticated && !errorParam) {
      navigate(destinationRef.current || '/account/profile', { replace: true });
    }
  }, [isAuthenticated, errorParam, navigate]);

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    if (errorParam) {
      showToast(getGoogleOAuthErrorMessage(errorParam), 'error');
      return;
    }

    if (!codeParam) {
      if (!isAuthenticated) {
        showToast(getGoogleOAuthErrorMessage('invalid_callback'), 'error');
      }
      return;
    }

    completeGoogleLogin(codeParam)
      .then((res) => {
        const destination =
          typeof res?.redirect_to === 'string' && res.redirect_to.startsWith('/') && !res.redirect_to.startsWith('//')
            ? res.redirect_to
            : '/account/profile';
        destinationRef.current = destination;
        navigate(destination, { replace: true });
      })
      .catch((err) => {
        const msg = err?.userMessage || getGoogleOAuthErrorMessage('invalid_state');
        setAsyncError(msg);
        showToast(msg, 'error');
      });
  }, [codeParam, errorParam, completeGoogleLogin, isAuthenticated, navigate, showToast]);

  return (
    <div className="bg-[#FAF9F5] min-h-screen py-10 sm:py-16">
      <div className="w-full max-w-md mx-auto px-4">
        <Breadcrumbs
          items={[
            { label: 'Client Sign In', link: '/login' },
            { label: 'Google Authentication' },
          ]}
        />

        <div className="rounded-3xl bg-white border border-[#ECE8DE] p-7 sm:p-10 shadow-xs text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF2EB] text-[#71856B] text-[11px] font-semibold tracking-wider uppercase mb-4">
            <Leaf size={12} />
            <span>ÉLIXIR BOTANIQUE</span>
          </div>

          {errorMessage ? (
            <div className="space-y-4">
              <div className="w-12 h-12 rounded-full bg-[#C55A48]/10 text-[#C55A48] flex items-center justify-center mx-auto">
                <AlertCircle size={24} />
              </div>
              <h1 className="font-serif text-xl sm:text-2xl font-normal text-[#1F2520]">
                Google Sign-In Could Not Complete
              </h1>
              <p className="text-xs sm:text-sm text-[#5A6358] leading-relaxed">
                {errorMessage}
              </p>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="w-full py-3.5 px-6 rounded-full bg-[#1F2520] hover:bg-[#71856B] text-white text-xs sm:text-sm font-medium tracking-wide inline-flex items-center justify-center gap-2 shadow-xs transition-all no-underline"
                >
                  <ArrowLeft size={15} />
                  <span>Return to Sign In</span>
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-4" role="status" aria-live="polite">
              <div className="w-10 h-10 rounded-full border-2 border-[#ECE8DE] border-t-[#71856B] animate-spin mx-auto" />
              <h1 className="font-serif text-xl sm:text-2xl font-normal text-[#1F2520]">
                Completing Google Sign-In
              </h1>
              <p className="text-xs sm:text-sm text-[#5A6358]">
                Verifying your Gmail account and syncing your ÉLIXIR BOTANIQUE dispensary profile...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
