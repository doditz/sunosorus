import React, { useEffect, useState } from 'react';
import { Bell, X } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';

export default function AdminNotificationBanner({ onOpen }) {
  const { user } = useAuth();
  const [notification, setNotification] = useState(null);
  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    const load = () => base44.entities.AdminNotification.filter({ recipient_user_id: user.id, read: false }, '-created_date', 1).then(rows => setNotification(rows[0] || null));
    load(); const unsubscribe = base44.entities.AdminNotification.subscribe(load); return unsubscribe;
  }, [user?.id, user?.role]);
  if (!notification) return null;
  const close = async () => { await base44.entities.AdminNotification.update(notification.id, { read: true }); setNotification(null); };
  return <div className="absolute z-50 top-3 right-4 max-w-md border border-neon-warm bg-neon-bg shadow-lg p-3 flex gap-3 font-mono"><Bell className="w-4 h-4 text-neon-warm shrink-0" /><button onClick={onOpen} className="text-left"><span className="block text-[11px] text-neon-warm">{notification.title}</span><span className="block text-[10px] text-neon-text mt-1">{notification.message}</span></button><button onClick={close} title="Mark read" className="text-neon-muted hover:text-neon-text"><X className="w-4 h-4" /></button></div>;
}