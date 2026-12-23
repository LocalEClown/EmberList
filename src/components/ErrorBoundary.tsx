import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('EmberList ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#0e0e10] text-[#f4f4f5] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#17171a] border border-[#2a2a30] p-6 space-y-4">
            <h1 className="font-display text-xl font-bold text-[#f4f4f5]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#a1a1aa] leading-relaxed break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#f97316] text-[#0e0e10] font-semibold text-sm hover:bg-[#fb923c] transition-colors"
            >
              Reload EmberList
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
