import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { BASE } from '../api.js';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext(null);
export const useSocket = () => useContext(SocketContext);

// One authenticated socket per logged-in session
export function SocketProvider({ children }) {
  const { token } = useAuth();
  const [socket, setSocket] = useState(null);
  useEffect(() => {
    if (!token) { setSocket(null); return; }
    const s = io(BASE || undefined, { auth: { token } });
    setSocket(s);
    return () => s.disconnect();
  }, [token]);
  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
}
