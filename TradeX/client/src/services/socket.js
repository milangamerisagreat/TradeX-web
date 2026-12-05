import { io } from 'socket.io-client';

let socket = null;
const url = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export function connectSocket(token) {
  if (socket) socket.disconnect();
  socket = io(url, { auth: { token }, transports: ['websocket', 'polling'] });
  return socket;
}
export const getSocket = () => socket;
export function disconnectSocket() { socket?.disconnect(); socket = null; }
