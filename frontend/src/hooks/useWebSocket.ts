import { useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  ExchangeRateData,
  HourlyAverage,
  WebSocketMessage,
  WebSocketMessageType,
  ConnectionStatus,
  CONSTANTS,
} from '../types/exchange-rate.types';

interface UseWebSocketReturn {
  latestRates: Record<string, ExchangeRateData | null>;
  hourlyAverages: Record<string, HourlyAverage | null>;
  historicalData: Record<string, ExchangeRateData[]>;
  connectionStatus: 'connected' | 'disconnected' | 'reconnecting' | 'connecting';
  error: string | null;
}

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000';

// Initialize empty state for all symbols
const initialRates: Record<string, ExchangeRateData | null> = {};
const initialAverages: Record<string, HourlyAverage | null> = {};
const initialHistorical: Record<string, ExchangeRateData[]> = {};
CONSTANTS.CRYPTO_PAIRS.forEach((symbol) => {
  initialRates[symbol] = null;
  initialAverages[symbol] = null;
  initialHistorical[symbol] = [];
});

export function useWebSocket(): UseWebSocketReturn {
  const [latestRates, setLatestRates] = useState<Record<string, ExchangeRateData | null>>(initialRates);
  const [hourlyAverages, setHourlyAverages] = useState<Record<string, HourlyAverage | null>>(initialAverages);
  const [historicalData, setHistoricalData] = useState<Record<string, ExchangeRateData[]>>(initialHistorical);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'reconnecting' | 'connecting'>('connecting');
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const scheduleReconnect = useCallback(() => {
    clearReconnectTimer();

    const delayIndex = Math.min(
      reconnectAttemptRef.current,
      CONSTANTS.RECONNECT_DELAYS.length - 1
    );
    const delay = CONSTANTS.RECONNECT_DELAYS[delayIndex];

    setConnectionStatus('reconnecting');

    reconnectTimerRef.current = setTimeout(() => {
      reconnectAttemptRef.current++;
      connectSocket();
    }, delay);
  }, [clearReconnectTimer]);

  const connectSocket = useCallback(() => {
    // Clean up existing socket
    if (socketRef.current) {
      socketRef.current.removeAllListeners();
      socketRef.current.close();
    }

    const socket = io(`${BACKEND_URL}/exchange`, {
      transports: ['websocket', 'polling'],
      reconnection: false, // We handle reconnection manually
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setConnectionStatus('connected');
      setError(null);
      reconnectAttemptRef.current = 0;
      clearReconnectTimer();
    });

    socket.on('disconnect', (reason) => {
      setConnectionStatus('disconnected');

      // Automatically reconnect unless it was a manual disconnect
      if (reason !== 'io client disconnect') {
        scheduleReconnect();
      }
    });

    socket.on('connect_error', (err) => {
      console.error('WebSocket connection error:', err);
      setError('Unable to connect to server.');
      setConnectionStatus('disconnected');
      scheduleReconnect();
    });

    socket.on('message', (message: WebSocketMessage) => {
      switch (message.type) {
        case WebSocketMessageType.RATE_UPDATE:
          const rateData = message.data as ExchangeRateData;
          setLatestRates((prev) => ({
            ...prev,
            [rateData.symbol]: rateData,
          }));
          break;

        case WebSocketMessageType.HISTORICAL_DATA:
          const histData = message.data as ExchangeRateData[];
          if (histData.length > 0) {
            const symbol = histData[0].symbol;
            setHistoricalData((prev) => ({
              ...prev,
              [symbol]: histData,
            }));
          }
          break;

        case WebSocketMessageType.HOURLY_AVERAGE:
          const avgData = message.data as HourlyAverage;
          setHourlyAverages((prev) => ({
            ...prev,
            [avgData.symbol]: avgData,
          }));
          break;

        case WebSocketMessageType.CONNECTION_STATUS:
          const status = message.data as ConnectionStatus;
          if (status.status === 'disconnected') {
            setError('Backend disconnected from data source');
          } else if (status.status === 'connected') {
            setError(null);
          }
          break;

        case WebSocketMessageType.ERROR:
          setError(message.data?.message || 'Unknown error');
          break;

        default:
          console.warn('Unknown message type:', message.type);
      }
    });
  }, [clearReconnectTimer, scheduleReconnect]);

  useEffect(() => {
    connectSocket();

    return () => {
      clearReconnectTimer();
      if (socketRef.current) {
        socketRef.current.removeAllListeners();
        socketRef.current.close();
        socketRef.current = null;
      }
    };
  }, [connectSocket, clearReconnectTimer]);

  return {
    latestRates,
    hourlyAverages,
    historicalData,
    connectionStatus,
    error,
  };
}
