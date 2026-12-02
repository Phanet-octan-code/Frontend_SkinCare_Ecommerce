import React from 'react';

/**
 * Clean OR divider matching ÉLIXIR BOTANIQUE editorial typography.
 */
export function AuthOrDivider({ label = 'OR' }) {
  return (
    <div className="relative flex items-center py-2 my-1 select-none" role="separator" aria-label={label}>
      <div className="flex-grow border-t border-[#ECE8DE]" />
      <span className="shrink mx-3.5 text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8C9388]">
        {label}
      </span>
      <div className="flex-grow border-t border-[#ECE8DE]" />
    </div>
  );
}

/**
 * Official Google Sign-In / Registration button styled for ÉLIXIR BOTANIQUE.
 */
export default function GoogleSignInButton({
  onClick,
  loading = false,
  disabled = false,
  text = 'Continue with Google',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      aria-busy={loading}
      className="w-full py-3.5 px-6 rounded-full bg-white hover:bg-[#FAF9F5] text-[#1F2520] border border-[#DADCE0] hover:border-[#71856B]/55 text-xs sm:text-sm font-medium tracking-wide flex items-center justify-center gap-3 shadow-2xs hover:shadow-sm hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
    >
      {loading ? (
        <span
          className="w-[18px] h-[18px] rounded-full border-2 border-[#DADCE0] border-t-[#71856B] animate-spin shrink-0"
          aria-hidden="true"
        />
      ) : (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
          className="shrink-0"
          aria-hidden="true"
        >
          <path
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            fill="#4285F4"
          />
          <path
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            fill="#34A853"
          />
          <path
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            fill="#EA4335"
          />
        </svg>
      )}
      <span>{loading ? 'Connecting to Google...' : text}</span>
    </button>
  );
}
