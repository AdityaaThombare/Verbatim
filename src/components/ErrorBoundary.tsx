import { Component, type ErrorInfo, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "An unexpected interface error occurred.",
    };
  }

  public override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("BriefReady ErrorBoundary caught:", error, info.componentStack);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, message: "" });
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-6 text-[#18181B]">
          <section
            role="alert"
            className="w-full max-w-md rounded-lg border border-[#E4E2DC] bg-white p-6"
          >
            <h1 className="text-lg font-semibold tracking-tight">Something interrupted the workspace</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#52525B]">
              {this.state.message} Your saved browser draft has not been sent anywhere.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 rounded-md bg-[#18181B] px-3.5 py-2 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#27272A]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Try recovering workspace
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-md border border-[#E4E2DC] bg-white px-3.5 py-2 text-sm font-medium text-[#18181B] transition-colors hover:bg-[#F4F3EF]"
              >
                Reload page
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
