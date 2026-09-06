import { useEffect } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { reportOperationalError } from '@/lib/report-operational-error';

export default function OperationalMonitor() {
  const { isAuthenticated } = useAuth();

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const onError = event => reportOperationalError('frontend', window.location.pathname, event.error || event.message);
    const onRejection = event => reportOperationalError('operation', window.location.pathname, event.reason);
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, [isAuthenticated]);

  return null;
}