import { io, Socket } from 'socket.io-client';

class SocketService {
  public socket: Socket;

  constructor() {
    this.socket = io('/', {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    });
  }

  public emitWithAck<T = { ok: boolean; error?: string; roomId?: string; seatIndex?: number }>(
    event: string,
    payload: unknown
  ): Promise<T> {
    return new Promise((resolve) => {
      this.socket.timeout(8000).emit(event, payload, (err: Error | null, response: T) => {
        if (err) {
          resolve({ ok: false, error: '网络请求超时，请重试' } as unknown as T);
          return;
        }
        resolve(response);
      });
    });
  }
}

export const socketService = new SocketService();
