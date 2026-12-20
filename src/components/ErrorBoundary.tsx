import { Component, ErrorInfo, ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary:', error, info);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      if (friendly.includes('Missing or insufficient permissions')) {
        friendly = 'You do not have permission to perform that action. Please sign in and try again.';
      } else if (friendly.startsWith('{')) {
        try {
          const parsed = JSON.parse(friendly);
          friendly = parsed.error || friendly;
        } catch {
          // keep original
        }
      }
      return (
        <div className="w-full h-full flex items-center justify-center bg-[#120e16] text-[#f5efe2] p-6">
          <div className="max-w-md w-full rounded-xl border border-[#d4a24c]/35 bg-[#191220] p-6 text-center shadow-2xl">
            <h2 className="font-display text-xl font-bold text-[#ecc372]">Something went wrong</h2>
            <p className="text-xs text-[#c8bca6] mt-2 leading-relaxed break-words">{friendly}</p>
            <button
              onClick={this.handleReload}
              className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a24c] text-[#1a1109] font-semibold text-sm hover:bg-[#e5b55e] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Game
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
