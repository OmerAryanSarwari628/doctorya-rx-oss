import React from 'react';
import i18n from '../i18n';
import { APP_VERSION } from '../version.js';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, report: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Uncaught error:", error, errorInfo);
    const report = this.buildReport(error, errorInfo);
    this.setState({ error, errorInfo, report });
  }

  buildReport(error, errorInfo) {
    const safeWindow = typeof window !== 'undefined' ? window : null;
    const safeNavigator = typeof navigator !== 'undefined' ? navigator : null;
    let route = null;
    let displayMode = 'browser';
    let viewport = null;

    try {
      if (safeWindow?.location) {
        route = `${safeWindow.location.pathname}${safeWindow.location.search}${safeWindow.location.hash}`;
      }
    } catch (e) {}

    try {
      if (safeWindow?.matchMedia?.('(display-mode: standalone)')?.matches) {
        displayMode = 'standalone';
      }
    } catch (e) {}

    try {
      if (safeWindow) {
        viewport = { width: safeWindow.innerWidth, height: safeWindow.innerHeight };
      }
    } catch (e) {}

    return {
      timestamp: new Date().toISOString(),
      route,
      app: {
        name: 'Doctorya-RX',
        version: APP_VERSION
      },
      environment: {
        userAgent: safeNavigator?.userAgent ?? null,
        language: safeNavigator?.language ?? null,
        platform: safeNavigator?.platform ?? null,
        online: safeNavigator?.onLine ?? null,
        displayMode,
        viewport
      },
      error: {
        message: error?.message || String(error),
        name: error?.name ?? null,
        stack: error?.stack ?? null
      },
      react: {
        componentStack: errorInfo?.componentStack ?? null
      }
    };
  }

  downloadReport = () => {
    if (!this.state.report) return;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `doctorya-rx-error-report-${timestamp}.json`;
    const blob = new Blob([JSON.stringify(this.state.report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  copyReport = async () => {
    if (!this.state.report) return;
    const text = JSON.stringify(this.state.report, null, 2);
    try {
      await navigator.clipboard.writeText(text);
      this.setState({ copied: true });
      this.copyTimer = setTimeout(() => this.setState({ copied: false }), 3000);
    } catch (e) {}
  };

  reloadPage = () => {
    try {
      window.location.reload();
    } catch (e) {}
  };

  componentWillUnmount() {
    if (this.copyTimer) clearTimeout(this.copyTimer);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-red-50 p-4 text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">{i18n.t('error.somethingWentWrong')}</h1>
          <p className="text-gray-700 mb-4">{i18n.t('error.refreshPage')}</p>
          <div className="flex flex-wrap items-center justify-center gap-3 mb-4">
            <button
              type="button"
              onClick={this.downloadReport}
              className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
            >
              Download error report
            </button>
            <button
              type="button"
              onClick={this.copyReport}
              className="px-4 py-2 bg-white text-red-700 border border-red-200 rounded hover:bg-red-50 transition-colors"
            >
              Copy report
            </button>
            <button
              type="button"
              onClick={this.reloadPage}
              className="px-4 py-2 bg-gray-900 text-white rounded hover:bg-gray-800 transition-colors"
            >
              Reload page
            </button>
          </div>
          {this.state.copied && (
            <div className="text-xs text-green-700 mb-2">Copied</div>
          )}
          <details className="whitespace-pre-wrap bg-white p-4 rounded shadow text-left text-xs text-red-800 w-full max-w-2xl overflow-auto">
            <summary className="cursor-pointer font-bold mb-2">{i18n.t('error.details')}</summary>
            {this.state.error && this.state.error.toString()}
            <br />
            {this.state.errorInfo && this.state.errorInfo.componentStack}
            <br />
            {this.state.report && JSON.stringify(this.state.report, null, 2)}
          </details>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
