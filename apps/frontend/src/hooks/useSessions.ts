import { useState, useEffect } from 'react';
import { useAuth } from './useAuth';
import { Session } from '@freemonitor/types';
import { rpc, unwrap } from '@/lib/rpc';
import { useToastContext } from '@/components/providers/toast-provider';

export const useSessions = () => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();
  const { addToast } = useToastContext();

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const data = await unwrap<Session[]>(rpc.api.v1.auth.sessions.$get());
      setSessions(data);
    } catch (error) {
      console.error('获取会话列表失败:', error);
      addToast({ title: '获取会话列表失败', variant: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    try {
      await unwrap<void>(rpc.api.v1.auth.sessions[':id'].$delete({ param: { id: sessionId } }));
      setSessions(sessions.filter(session => session.id !== sessionId));
      addToast({ title: '会话已撤销', variant: 'success' });
    } catch (error) {
      console.error('撤销会话失败:', error);
      addToast({ title: '撤销会话失败', variant: 'error' });
    }
  };

  const handleRevokeOtherSessions = async () => {
    try {
      await unwrap<void>(rpc.api.v1.auth.sessions.$delete());
      await fetchSessions();
      addToast({ title: '其他设备已登出', variant: 'success' });
    } catch (error) {
      console.error('登出其他设备失败:', error);
      addToast({ title: '登出其他设备失败', variant: 'error' });
    }
  };

  useEffect(() => {
    if (user) {
      fetchSessions();
    }
  }, [user]);

  return {
    sessions,
    loading,
    fetchSessions,
    handleRevokeSession,
    handleRevokeOtherSessions
  };
};