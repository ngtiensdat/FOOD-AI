// Mục đích: React Context Provider quản lý kết nối WebSocket (Socket.IO) cho toàn bộ ứng dụng.
// Ý nghĩa: Cung cấp socket instance và trạng thái kết nối (isConnected) thông qua Context, tránh kết nối thừa (thiết lập 1 lần ở root).
// Các biến đặc biệt: useSocket() hook để lấy socket bất kỳ đâu trong cây component.
'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuthStore } from '@/store/useAuthStore';
import { BACKEND_URL } from '@/configs/api.config';
import { authService } from '@/services/auth.service';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
});

export const useSocket = () => useContext(SocketContext);

export const SocketProvider = ({ children }: { children: React.ReactNode }) => {
  const [socket] = useState<Socket | null>(() => {
    if (typeof window === 'undefined') return null;
    const socketUrl = BACKEND_URL;
    return io(`${socketUrl}/notifications`, {
      transports: ['websocket'],
      withCredentials: true,
      autoConnect: false,
      reconnectionAttempts: 5,
    });
  });
  
  const [isConnected, setIsConnected] = useState(false);
  const user = useAuthStore((state) => state.user);

  useEffect(() => {
    return () => {
      if (socket) {
        socket.disconnect();
      }
    };
  }, [socket]);

  useEffect(() => {
    if (!socket) return;

    const onConnect = () => {
      setIsConnected(true);
      if (user && user.id) {
        socket.emit('register', user.id);
      }
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);

    let active = true;

    // If user is logged in, fetch a short-lived socket JWT via same-origin proxy before connecting.
    if (user && user.id) {
      if (!socket.connected) {
        authService
          .getSocketToken()
          .then((res) => {
            if (!active || !res?.token) return;
            socket.auth = { token: res.token };
            if (!socket.connected) {
              socket.connect();
            }
          })
          .catch(() => {
            // Fallback to cookie handshake if token endpoint is temporarily unavailable
            if (!active || socket.connected) return;
            socket.connect();
          });
      } else {
        // If already connected but user changes, re-register
        socket.emit('register', user.id);
      }
    } else {
      if (socket.connected) {
        socket.disconnect();
      }
    }

    return () => {
      active = false;
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [socket, user]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};
