import { Component, type ReactNode } from "react";
import { logger } from "../lib/logger";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    logger.error("frontend_unhandled_error", { error: error.message });
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-zinc-950 text-zinc-100">
          <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 text-center">
            <h1 className="mb-2 text-xl font-semibold">Something went wrong</h1>
            <p className="text-sm text-zinc-400">Please refresh the page.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
