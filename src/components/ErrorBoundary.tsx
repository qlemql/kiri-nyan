import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCcw } from 'lucide-react';
import { trackException } from '@/services/analytics/analytics';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    trackException(error.message || 'React ErrorBoundary crash', true, 'error_boundary');
    console.error('[ErrorBoundary]', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="overlay-bg" role="alertdialog" aria-modal="true" aria-label="오류 안내">
          <div className="scroll-modal">
            <div className="modal-heading">일시적인 오류가 발생했어요</div>
            <p className="card-desc">
              잠시 문제가 생겼습니다. 다시 불러오면 저장된 기록으로 바로 이어갈 수 있어요.
            </p>
            <button
              type="button"
              className="stamp-btn vermilion"
              onClick={() => window.location.reload()}
            >
              <RotateCcw size={18} />
              <span>다시 불러오기</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
