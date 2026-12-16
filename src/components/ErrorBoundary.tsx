import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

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
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      let displayDetail = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error && parsed?.operationType) {
          displayDetail = `Cloud sync ${parsed.operationType} failed (${parsed.path || 'database'}): ${parsed.error}`;
        }
      } catch {
        // Plain error message
      }

      return (
        <div className="min-h-screen bg-[#F6F6F5] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E4E4E2] rounded-lg p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#141416] shrink-0 mt-0.5" />
              <div className="space-y-3">
                <h1 className="text-lg font-semibold text-[#141416]">
                  Something interrupted Bentley Dockside Listing Pages
                </h1>
                <p className="text-sm text-[#55575E] leading-relaxed break-words">
                  {displayDetail}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    this.setState({ hasError: false, message: '' });
                    window.location.reload();
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#141416] rounded-md hover:bg-[#2B2C31] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Reload Workspace
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
