import { useRef, useCallback, useState, useEffect } from 'react';
import { WSEventResponse, WSPromptRequest } from '../types';
import { createClaudeWebSocket } from '../api';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

interface UseWebSocketOptions {
  projectId: number | null;
  onEvent: (event: WSEventResponse) => void;
  onStatusChange?: (status: ConnectionStatus) => void;
}

export function useWebSocket({ projectId, onEvent, onStatusChange }: UseWebSocketOptions) {
  const wsRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const reconnectTimeoutRef = useRef<number | null>(null);

  const updateStatus = useCallback((newStatus: ConnectionStatus) => {
    setStatus(newStatus);
    onStatusChange?.(newStatus);
  }, [onStatusChange]);

  const connect = useCallback(() => {
    if (!projectId) return;

    // Clean up existing connection
    if (wsRef.current) {
      wsRef.current.close();
    }

    updateStatus('connecting');

    const ws = createClaudeWebSocket(projectId);

    ws.onopen = () => {
      updateStatus('connected');
    };

    ws.onmessage = (event) => {
      try {
        const data: WSEventResponse = JSON.parse(event.data);
        onEvent(data);
      } catch (err) {
        console.error('Failed to parse WebSocket message:', err);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      updateStatus('error');
    };

    ws.onclose = (event) => {
      if (event.code === 4001) {
        // Authentication error
        updateStatus('error');
        onEvent({ type: 'error', message: 'Authentication failed' });
      } else {
        updateStatus('disconnected');
      }
    };

    wsRef.current = ws;
  }, [projectId, onEvent, updateStatus]);

  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      window.clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    updateStatus('disconnected');
  }, [updateStatus]);

  const sendPrompt = useCallback((prompt: string, sessionId?: number) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.error('WebSocket not connected');
      return false;
    }

    const request: WSPromptRequest = {
      type: 'prompt',
      prompt,
      session_id: sessionId,
    };

    wsRef.current.send(JSON.stringify(request));
    return true;
  }, []);

  const cancel = useCallback(() => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }

    const request: WSPromptRequest = { type: 'cancel' };
    wsRef.current.send(JSON.stringify(request));
    return true;
  }, []);

  const ping = useCallback(() => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }

    const request: WSPromptRequest = { type: 'ping' };
    wsRef.current.send(JSON.stringify(request));
    return true;
  }, []);

  // Auto-connect when projectId changes
  useEffect(() => {
    if (projectId) {
      connect();
    } else {
      disconnect();
    }

    return () => {
      disconnect();
    };
  }, [projectId, connect, disconnect]);

  return {
    status,
    connect,
    disconnect,
    sendPrompt,
    cancel,
    ping,
  };
}
