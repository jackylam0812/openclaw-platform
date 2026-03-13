"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { API_URL } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Radio, Unplug } from "lucide-react";

interface LogEntry {
  message: string;
  level: string;
  createdAt: string;
}

const levelColors: Record<string, string> = {
  info: "text-gray-300",
  error: "text-red-400",
  success: "text-green-400",
};

export function LogViewer({ tenantId }: { tenantId: string }) {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [connected, setConnected] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  const connect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
    }

    const es = new EventSource(`${API_URL}/api/tenants/${tenantId}/logs`);
    eventSourceRef.current = es;

    es.onopen = () => setConnected(true);

    es.onmessage = (event) => {
      const data: LogEntry = JSON.parse(event.data);
      setLogs((prev) => [...prev, data]);
    };

    es.onerror = () => {
      setConnected(false);
      es.close();
      eventSourceRef.current = null;
    };
  }, [tenantId]);

  const disconnect = useCallback(() => {
    if (eventSourceRef.current) {
      eventSourceRef.current.close();
      eventSourceRef.current = null;
    }
    setConnected(false);
  }, []);

  useEffect(() => {
    return () => disconnect();
  }, [disconnect]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <Button
          size="sm"
          variant={connected ? "destructive" : "default"}
          onClick={connected ? disconnect : connect}
        >
          {connected ? (
            <>
              <Unplug className="h-3.5 w-3.5 mr-1.5" /> Disconnect
            </>
          ) : (
            <>
              <Radio className="h-3.5 w-3.5 mr-1.5" /> Connect
            </>
          )}
        </Button>
        {connected && (
          <span className="text-xs text-green-600 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500 animate-pulse" />
            Live
          </span>
        )}
      </div>
      <div
        ref={scrollRef}
        className="bg-gray-950 rounded-lg p-4 h-80 overflow-y-auto font-mono text-xs"
      >
        {logs.length === 0 ? (
          <p className="text-gray-500">
            {connected
              ? "Waiting for logs..."
              : "Click Connect to stream deployment logs"}
          </p>
        ) : (
          logs.map((log, i) => (
            <div key={i} className="flex gap-2 leading-relaxed">
              <span className="text-gray-600 shrink-0">
                {new Date(log.createdAt).toLocaleTimeString()}
              </span>
              <span className={cn(levelColors[log.level] || "text-gray-300")}>
                {log.message}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
