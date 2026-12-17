import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Errore sconosciuto' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App crash:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#0f0f11] p-6 text-center text-white">
          <h2 className="mb-2 text-lg font-bold">Si è verificato un errore</h2>
          <p className="mb-4 max-w-md text-xs text-zinc-400">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-zinc-950"
          >
            Ricarica
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
