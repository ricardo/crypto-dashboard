/**
 * Exchange rate data point
 */
export interface ExchangeRateData {
  symbol: string;
  rate: number;
  timestamp: number;
}

/**
 * Hourly average persisted in database
 */
export interface HourlyAverage {
  id?: number;
  symbol: string; // Crypto pair symbol (e.g., "BINANCE:ETHUSDT")
  hour: string; // ISO timestamp for the hour (e.g., "2024-01-15T14:00:00.000Z")
  average: number;
  dataPointsCount: number;
  createdAt?: string;
}

/**
 * WebSocket message types sent to clients
 */
export enum WebSocketMessageType {
  RATE_UPDATE = 'RATE_UPDATE',
  HOURLY_AVERAGE = 'HOURLY_AVERAGE',
  HISTORICAL_DATA = 'HISTORICAL_DATA',
  CONNECTION_STATUS = 'CONNECTION_STATUS',
  ERROR = 'ERROR',
}

/**
 * WebSocket message structure
 */
export interface WebSocketMessage<T = any> {
  type: WebSocketMessageType;
  data: T;
  timestamp?: number;
}

/**
 * Connection status payload
 */
export interface ConnectionStatus {
  status: 'connected' | 'disconnected' | 'reconnecting';
  message?: string;
}

/**
 * Application constants
 */
export const CONSTANTS = {
  DATA_EMISSION_INTERVAL: 5000, // 5 seconds in milliseconds
  CHART_MAX_POINTS: 30, // Maximum points to display on chart
  RECONNECT_DELAYS: [1000, 2000, 5000], // Exponential backoff for reconnection (ms)
  CRYPTO_PAIRS: ['BINANCE:ETHUSDC', 'BINANCE:ETHUSDT', 'BINANCE:ETHBTC'] as const, // Crypto pairs to track
} as const;

/**
 * Symbol display names
 */
export const SYMBOL_NAMES: Record<string, string> = {
  'BINANCE:ETHUSDC': 'ETH → USDC',
  'BINANCE:ETHUSDT': 'ETH → USDT',
  'BINANCE:ETHBTC': 'ETH → BTC',
  'BINANCE:ETHEUR': 'ETH → EUR'
};
