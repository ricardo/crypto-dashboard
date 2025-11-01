import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import WebSocket from 'ws';
import { EventEmitter } from 'events';
import {
  ExchangeRateData,
  CONSTANTS,
} from '../types/exchange-rate.types';

@Injectable()
export class FinnhubService extends EventEmitter implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(FinnhubService.name);
  private ws: WebSocket | null = null;
  private reconnectAttempt = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private isConnecting = false;
  private shouldReconnect = true;
  private readonly apiKey: string;
  private readonly wsUrl: string;

  constructor() {
    super();
    this.apiKey = process.env.FINNHUB_API_KEY || '';

    if (!this.apiKey) {
      this.logger.error('FINNHUB_API_KEY environment variable is not set');
      throw new Error('FINNHUB_API_KEY is required');
    }

    this.wsUrl = `wss://ws.finnhub.io?token=${this.apiKey}`;
  }

  onModuleInit() {
    this.logger.log('Initializing Finnhub WebSocket service');
    this.connect();
  }

  onModuleDestroy() {
    this.logger.log('Destroying Finnhub WebSocket service');
    this.shouldReconnect = false;
    this.disconnect();
  }

  /**
   * Connect to Finnhub WebSocket
   */
  private connect(): void {
    if (this.isConnecting || this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    this.isConnecting = true;
    this.logger.log(`Connecting to Finnhub WebSocket (attempt ${this.reconnectAttempt + 1})`);

    try {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;

      ws.on('open', () => this.handleOpen());
      ws.on('message', (data: WebSocket.Data) => this.handleMessage(data));
      ws.on('error', (error: Error) => this.handleError(error));
      ws.on('close', (code: number, reason: Buffer) => this.handleClose(code, reason));
      ws.on('ping', () => this.handlePing());
    } catch (error) {
      this.logger.error('Failed to create WebSocket connection', error);
      this.isConnecting = false;
      this.scheduleReconnect();
    }
  }

  /**
   * Handle WebSocket open event
   */
  private handleOpen(): void {
    this.logger.log('Connected to Finnhub WebSocket');
    this.isConnecting = false;
    this.reconnectAttempt = 0;

    // Subscribe to all crypto pairs
    CONSTANTS.CRYPTO_PAIRS.forEach((symbol) => {
      this.subscribe(symbol);
    });
    this.emit('connected');
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(data: WebSocket.Data): void {
    try {
      const message: any = JSON.parse(data.toString());

      // Log all message types for debugging
      this.logger.debug(`Finnhub message type: ${message.type}`);

      if (message.type === 'trade' && message.data && message.data.length > 0) {
        // Group trades by symbol for logging
        const tradesBySymbol: Record<string, number> = {};

        // Process each trade in the message
        message.data.forEach((trade: any) => {
          const exchangeRate: ExchangeRateData = {
            symbol: trade.s,
            rate: trade.p,
            timestamp: trade.t,
          };

          // Count trades per symbol
          tradesBySymbol[trade.s] = (tradesBySymbol[trade.s] || 0) + 1;

          this.logger.debug(`Received trade: ${trade.s} @ ${trade.p}`);
          this.emit('trade', exchangeRate);
        });

        // Log summary
        Object.keys(tradesBySymbol).forEach((symbol) => {
          this.logger.log(`📊 ${symbol}: ${tradesBySymbol[symbol]} trades`);
        });
      } else if (message.type === 'ping') {
        // Finnhub sends periodic pings
        this.logger.debug('Received ping from Finnhub');
      } else {
        // Log any other message types (including subscription confirmations)
        this.logger.log(`Finnhub message: ${JSON.stringify(message)}`);
      }
    } catch (error) {
      this.logger.error('Failed to parse WebSocket message', error);
    }
  }

  /**
   * Handle WebSocket errors
   */
  private handleError(error: Error): void {
    this.logger.error('WebSocket error occurred', error);
    this.emit('error', error);
  }

  /**
   * Handle WebSocket close event
   */
  private handleClose(code: number, reason: Buffer): void {
    const reasonStr = reason.toString() || 'Unknown reason';
    this.logger.warn(`WebSocket closed with code ${code}: ${reasonStr}`);
    this.isConnecting = false;
    this.ws = null;
    this.emit('disconnected');

    if (this.shouldReconnect) {
      this.scheduleReconnect();
    }
  }

  /**
   * Handle WebSocket ping
   */
  private handlePing(): void {
    this.logger.debug('Received ping');
  }

  /**
   * Subscribe to a symbol
   */
  private subscribe(symbol: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.logger.warn('Cannot subscribe: WebSocket is not open');
      return;
    }

    const subscribeMessage = JSON.stringify({
      type: 'subscribe',
      symbol: symbol,
    });

    this.ws.send(subscribeMessage);
    this.logger.log(`✅ Subscribing to ${symbol}`);
  }

  /**
   * Unsubscribe from a symbol
   */
  private unsubscribe(symbol: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    const unsubscribeMessage = JSON.stringify({
      type: 'unsubscribe',
      symbol: symbol,
    });

    this.ws.send(unsubscribeMessage);
    this.logger.log(`Unsubscribed from ${symbol}`);
  }

  /**
   * Schedule reconnection with exponential backoff
   */
  private scheduleReconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    const delayIndex = Math.min(
      this.reconnectAttempt,
      CONSTANTS.RECONNECT_DELAYS.length - 1,
    );
    const delay = CONSTANTS.RECONNECT_DELAYS[delayIndex];

    this.logger.log(`Scheduling reconnect in ${delay}ms`);
    this.reconnectTimer = setTimeout(() => {
      this.reconnectAttempt++;
      this.connect();
    }, delay);

    this.emit('reconnecting', { attempt: this.reconnectAttempt + 1, delay });
  }

  /**
   * Disconnect from WebSocket
   */
  private disconnect(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    if (this.ws) {
      // Unsubscribe from all crypto pairs
      CONSTANTS.CRYPTO_PAIRS.forEach((symbol) => {
        this.unsubscribe(symbol);
      });
      this.ws.close();
      this.ws = null;
    }
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Get connection status
   */
  getStatus(): string {
    if (!this.ws) return 'disconnected';

    switch (this.ws.readyState) {
      case WebSocket.CONNECTING:
        return 'connecting';
      case WebSocket.OPEN:
        return 'connected';
      case WebSocket.CLOSING:
        return 'closing';
      case WebSocket.CLOSED:
        return 'disconnected';
      default:
        return 'unknown';
    }
  }
}
