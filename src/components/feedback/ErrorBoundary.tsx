import React from 'react';
import { AlertTriangle, RotateCcw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught an error:', error, info.componentStack);
  }

  handleReload = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.reload();
  };

  handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: '' });
    window.location.assign('/');
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="min-h-dvh bg-[#090A08] text-[#F6F7F3] flex items-center justify-center p-6 font-sans"
      >
        <div className="w-full max-w-lg rounded-3xl bg-[#151813] border border-white/10 p-7 sm:p-10 text-center space-y-6 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/12 border border-rose-400/30 text-rose-300 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-rose-300 tabular-nums">
              Error 500 · Unexpected Issue
            </p>
            <h1 className="type-h2 text-[#F6F7F3]">
              Something interrupted the studio view.
            </h1>
            <p className="text-sm text-[#A9AEA4] leading-relaxed">
              We encountered an unexpected error while displaying this screen. You can retry loading the page or return to the homepage.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="min-h-[48px] px-6 rounded-full bg-[#C5FF3D] hover:bg-[#B4F028] text-[#090A08] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="min-h-[48px] px-6 rounded-full bg-transparent border border-white/15 hover:border-[#C5FF3D]/55 text-[#F6F7F3] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Return Home</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
