import React from 'react';
import { reportOperationalError } from '@/lib/report-operational-error';

export default class AppErrorBoundary extends React.Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    reportOperationalError('frontend', window.location.pathname, error);
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
          <div className="max-w-md border border-destructive rounded-sm p-6 text-center font-mono">
            <h1 className="text-destructive font-bold">APPLICATION ERROR RECORDED</h1>
            <p className="text-muted-foreground text-xs mt-3">Reload the app to retry. Recurrent matching errors automatically trigger a diagnostic run.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}