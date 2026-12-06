/**
 * What every connection between a folder and its host offers, whatever carries it: a
 * MessagePort in the App's frame, a worker, a loopback socket for an installed build, or a
 * WebSocket to a server. Every message is JSON.
 */

/** The minimum a transport offers. */
export interface Transport {
  send(message: unknown): void;
  onMessage(listener: (message: unknown) => void): () => void;
  /** Socket or worker adapters report disposal so both sides reject outstanding requests. */
  onClose?(listener: (error: Error) => void): () => void;
  close(): void;
}

/** A MessagePort as a transport (the App's frame, a worker). */
export function portTransport(port: MessagePort): Transport {
  return {
    send: (m) => port.postMessage(m),
    onMessage: (listener) => {
      const h = (e: MessageEvent) => listener(e.data);
      port.addEventListener('message', h);
      port.start();
      return () => port.removeEventListener('message', h);
    },
    close: () => port.close(),
  };
}

/** Two transports joined to each other, for tests and for a host and page in one process. */
export function pairedTransports(): [Transport, Transport] {
  type L = (m: unknown) => void;
  const listeners: [Set<L>, Set<L>] = [new Set(), new Set()];
  const closers: [Set<(e: Error) => void>, Set<(e: Error) => void>] = [new Set(), new Set()];
  let closed = false;
  const side = (me: 0 | 1): Transport => {
    const other = me === 0 ? 1 : 0;
    return {
      send: (m) => {
        if (closed) throw new Error('the transport is closed');
        const copy = JSON.parse(JSON.stringify(m)) as unknown;
        queueMicrotask(() => listeners[other].forEach((l) => l(copy)));
      },
      onMessage: (l) => {
        listeners[me].add(l);
        return () => listeners[me].delete(l);
      },
      onClose: (l) => {
        closers[me].add(l);
        return () => closers[me].delete(l);
      },
      close: () => {
        if (closed) return;
        closed = true;
        const e = new Error('the transport closed');
        closers.forEach((set) => set.forEach((l) => l(e)));
      },
    };
  };
  return [side(0), side(1)];
}
