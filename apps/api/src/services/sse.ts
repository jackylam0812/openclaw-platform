type SSECallback = (data: { message: string; level: string; createdAt: Date }) => void;

class SSEManager {
  private subscribers = new Map<string, Set<SSECallback>>();

  subscribe(tenantId: string, callback: SSECallback): () => void {
    if (!this.subscribers.has(tenantId)) {
      this.subscribers.set(tenantId, new Set());
    }
    this.subscribers.get(tenantId)!.add(callback);

    return () => {
      const subs = this.subscribers.get(tenantId);
      if (subs) {
        subs.delete(callback);
        if (subs.size === 0) {
          this.subscribers.delete(tenantId);
        }
      }
    };
  }

  emit(tenantId: string, data: { message: string; level: string; createdAt: Date }) {
    const subs = this.subscribers.get(tenantId);
    if (subs) {
      for (const callback of subs) {
        callback(data);
      }
    }
  }
}

export const sseManager = new SSEManager();
