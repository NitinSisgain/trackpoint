import { io, Socket } from 'socket.io-client';
import { getCurrentUser } from '@/lib/mockData';

let socket: Socket | null = null;

export const getSocket = (): Socket => {
  if (socket) return socket;

  socket = io('https://sisgain.com', {
    path: '/leadflow_pro_api/socket.io',
    withCredentials: true,
    transports: ['polling', 'websocket'],
  });

  socket.on('connect', () => {
    const user = getCurrentUser();
    const roleRaw = localStorage.getItem('role');

    let roleId: string | undefined;
    if (roleRaw) {
      try {
        const role = JSON.parse(roleRaw);
        roleId = role?._id || role?.id;
      } catch {
        // ignore
      }
    }

    const userId = (user as any)?._id || user?.id;
    if (userId || roleId) {
      socket?.emit('join', { userId, roleId });
    }

    if (socket && userId) {
      (socket as any).userId = userId;
    }
  });

  socket.on('disconnect', () => {
    // noop
  });

  return socket;
};
