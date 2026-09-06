import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';

export default function AdminNotificationPanel({ refreshKey, onRun }) {
  const { user } = useAuth(); const [items, setItems] = useState([]);
  const load = () => user?.id && base44.entities.AdminNotification.filter({ recipient_user_id: user.id }, '-created_date', 100).then(setItems);
  useEffect(() => { load(); }, [refreshKey, user?.id]);
  const markAll = async () => { const unread = items.filter(i => !i.read); if (unread.length) await base44.entities.AdminNotification.bulkUpdate(unread.map(i => ({ id: i.id, read: true }))); load(); };
  const clear = async () => { if (items.length && window.confirm('Delete all your diagnostic notifications?')) { await base44.entities.AdminNotification.deleteMany({ id: { $in: items.map(i => i.id) } }); load(); } };
  return <section><div className="flex items-center mb-2"><h2 className="text-[10px] text-neon-cyan font-mono tracking-widest">◈ ADMIN NOTIFICATIONS ({items.filter(i => !i.read).length} UNREAD)</h2><button onClick={markAll} className="ml-auto text-neon-cyan" title="Mark all read"><CheckCheck className="w-4 h-4" /></button><button onClick={clear} className="ml-3 text-red-400" title="Delete all"><Trash2 className="w-4 h-4" /></button></div><div className="space-y-1.5">{items.slice(0, 10).map(item => <button key={item.id} onClick={() => onRun(item.diagnostic_run_id)} className={`w-full text-left border px-3 py-2 font-mono ${item.read ? 'border-neon-cyan/20 opacity-60' : 'border-neon-warm/60 bg-neon-warm/5'}`}><Bell className="inline w-3 h-3 mr-2 text-neon-warm" /><span className="text-[10px] text-neon-text">{item.message}</span><span className="float-right text-[9px] text-neon-muted">{new Date(item.occurred_at).toLocaleString()}</span></button>)}{!items.length && <p className="text-[10px] text-neon-muted font-mono">No automation notifications.</p>}</div></section>;
}