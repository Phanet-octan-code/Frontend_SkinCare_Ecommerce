import React from 'react';
import { RefreshCw, Home } from 'lucide-react';
import { attemptChunkRecoveryReload, clearChunkRecoveryFlag } from '../../utils/chunkRecovery';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('UI Exception caught by ErrorBoundary:', error, errorInfo);
    attemptChunkRecoveryReload(error);
  }

  render() {
    if (this.state.hasError) {
      const homeHref = import.meta.env.BASE_URL || '/';
      return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center p-6 text-center bg-[#FAF9F5]">
          <div className="max-w-md w-full bg-white p-8 rounded-3xl border border-[#ECE8DE] shadow-xs">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#71856B]/10 text-[#71856B] flex items-center justify-center mb-4">
              <span className="font-serif text-2xl font-bold">ÉB</span>
            </div>
            <h2 className="font-serif text-xl sm:text-2xl text-[#1F2520] mb-2 font-normal">
              Botanical Dispensary
            </h2>
            <p className="text-xs sm:text-sm text-[#7A8578] mb-6">
              We encountered a display issue while loading this page. Please refresh or return to the main dispensary.
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  clearChunkRecoveryFlag();
                  this.setState({ hasError: false });
                  window.location.reload();
                }}
                className="px-5 py-2.5 rounded-full bg-[#1F2520] hover:bg-[#71856B] text-white text-xs font-semibold tracking-wider uppercase transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw size={14} />
                <span>Reload Page</span>
              </button>
              <a
                href={homeHref}
                className="px-5 py-2.5 rounded-full border border-[#ECE8DE] hover:border-[#1F2520] text-[#1F2520] text-xs font-semibold tracking-wider uppercase transition-colors flex items-center gap-1.5 no-underline"
              >
                <Home size={14} />
                <span>Return Home</span>
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
