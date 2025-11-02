import { renderHook, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useWebSocket } from './useWebSocket';
import { io } from 'socket.io-client';

// Mock socket.io-client
vi.mock('socket.io-client');

describe('useWebSocket', () => {
  let mockSocket: any;

  beforeEach(() => {
    // Create mock socket
    mockSocket = {
      on: vi.fn((event, callback) => {
        mockSocket.callbacks = mockSocket.callbacks || {};
        mockSocket.callbacks[event] = callback;
      }),
      emit: vi.fn(),
      close: vi.fn(),
      removeAllListeners: vi.fn(),
    };

    // Mock io to return our mock socket
    (io as any).mockReturnValue(mockSocket);
  });

  it('should initialize with connecting status', () => {
    const { result } = renderHook(() => useWebSocket());

    expect(result.current.connectionStatus).toBe('connecting');
    expect(result.current.error).toBeNull();
  });

  it('should transition to connected status on connect event', async () => {
    const { result } = renderHook(() => useWebSocket());

    // Simulate connection
    mockSocket.callbacks.connect();

    await waitFor(() => {
      expect(result.current.connectionStatus).toBe('connected');
    });
  });

  it('should transition to reconnecting on disconnect', async () => {
    const { result } = renderHook(() => useWebSocket());

    // First connect
    mockSocket.callbacks.connect();

    await waitFor(() => {
      expect(result.current.connectionStatus).toBe('connected');
    });

    // Then disconnect
    mockSocket.callbacks.disconnect('transport close');

    await waitFor(() => {
      expect(result.current.connectionStatus).toBe('reconnecting');
    });
  });

  it('should handle RATE_UPDATE messages', async () => {
    const { result } = renderHook(() => useWebSocket());

    const rateUpdate = {
      type: 'RATE_UPDATE',
      data: {
        symbol: 'BINANCE:ETHUSDC',
        rate: 2150.50,
        timestamp: Date.now(),
      },
    };

    mockSocket.callbacks.message(rateUpdate);

    await waitFor(() => {
      expect(result.current.latestRates['BINANCE:ETHUSDC']).toEqual(rateUpdate.data);
    });
  });

  it('should handle HISTORICAL_DATA messages', async () => {
    const { result } = renderHook(() => useWebSocket());

    const historicalData = {
      type: 'HISTORICAL_DATA',
      data: [
        { symbol: 'BINANCE:ETHUSDC', rate: 2100, timestamp: Date.now() - 10000 },
        { symbol: 'BINANCE:ETHUSDC', rate: 2150, timestamp: Date.now() },
      ],
    };

    mockSocket.callbacks.message(historicalData);

    await waitFor(() => {
      expect(result.current.historicalData['BINANCE:ETHUSDC']).toHaveLength(2);
    });
  });

  it('should handle HOURLY_AVERAGE messages', async () => {
    const { result } = renderHook(() => useWebSocket());

    const hourlyAverage = {
      type: 'HOURLY_AVERAGE',
      data: {
        symbol: 'BINANCE:ETHUSDC',
        hour: '2024-01-15T14:00:00.000Z',
        average: 2125.00,
        dataPointsCount: 1800,
      },
    };

    mockSocket.callbacks.message(hourlyAverage);

    await waitFor(() => {
      expect(result.current.hourlyAverages['BINANCE:ETHUSDC']).toEqual(hourlyAverage.data);
    });
  });

  it('should handle connection errors', async () => {
    const { result } = renderHook(() => useWebSocket());

    const error = new Error('Connection failed');
    mockSocket.callbacks.connect_error(error);

    await waitFor(() => {
      expect(result.current.error).toBe('Unable to connect to server.');
      expect(result.current.connectionStatus).toBe('reconnecting');
    });
  });
});
