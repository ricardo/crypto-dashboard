import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { ExchangeService } from './exchange.service';
import {
  ExchangeRateData,
  HourlyAverage,
  WebSocketMessage,
  WebSocketMessageType,
  ConnectionStatus,
  CONSTANTS,
} from '../types/exchange-rate.types';

@WebSocketGateway({
  cors: {
    origin: '*', // For development - should be configured properly in production
  },
  namespace: '/exchange',
})
export class ExchangeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ExchangeGateway.name);

  constructor(private readonly exchangeService: ExchangeService) {}

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway initialized');
    this.setupExchangeListeners();
  }

  handleConnection(client: Socket) {
    this.logger.log(`Client connected: ${client.id}`);

    // Send initial state to the newly connected client
    this.sendInitialState(client);

    // Send connection status
    const statusMessage: WebSocketMessage<ConnectionStatus> = {
      type: WebSocketMessageType.CONNECTION_STATUS,
      data: {
        status: this.exchangeService.getFinnhubStatus() === 'connected'
          ? 'connected'
          : 'disconnected',
        message: 'Connected to exchange rate service',
      },
      timestamp: Date.now(),
    };
    client.emit('message', statusMessage);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  /**
   * Set up listeners for ExchangeService events
   */
  private setupExchangeListeners(): void {
    // Listen for rate updates
    this.exchangeService.on('rate-update', (data: ExchangeRateData) => {
      this.broadcastRateUpdate(data);
    });

    // Listen for hourly averages
    this.exchangeService.on('hourly-average', (data: HourlyAverage) => {
      this.broadcastHourlyAverage(data);
    });

    // Listen for Finnhub status changes
    this.exchangeService.on('finnhub-status', (status: any) => {
      this.broadcastConnectionStatus(status);
    });

    this.logger.log('Exchange service listeners set up');
  }

  /**
   * Send initial state to a newly connected client
   */
  private sendInitialState(client: Socket): void {
    // Send recent data points for chart persistence as a single batch
    CONSTANTS.CRYPTO_PAIRS.forEach((symbol) => {
      const recentPoints = this.exchangeService.getRecentDataPoints(symbol, 30);
      this.logger.log(`Sending ${recentPoints.length} recent points for ${symbol} to new client ${client.id}`);
      if (recentPoints.length > 0) {
        const message: WebSocketMessage<ExchangeRateData[]> = {
          type: WebSocketMessageType.HISTORICAL_DATA,
          data: recentPoints,
          timestamp: Date.now(),
        };
        client.emit('message', message);
      }

      // Send latest hourly average if available
      const hourlyAverage = this.exchangeService.getCurrentHourlyAverage(symbol);
      if (hourlyAverage) {
        const message: WebSocketMessage<HourlyAverage> = {
          type: WebSocketMessageType.HOURLY_AVERAGE,
          data: hourlyAverage,
          timestamp: Date.now(),
        };
        client.emit('message', message);
      }

      // Also send live hourly average for current hour
      const liveHourlyAverage = this.exchangeService.getLiveHourlyAverage(symbol);
      if (liveHourlyAverage) {
        const message: WebSocketMessage<HourlyAverage> = {
          type: WebSocketMessageType.HOURLY_AVERAGE,
          data: liveHourlyAverage,
          timestamp: Date.now(),
        };
        client.emit('message', message);
      }
    });
  }

  /**
   * Broadcast rate update to all connected clients
   */
  private broadcastRateUpdate(data: ExchangeRateData): void {
    const message: WebSocketMessage<ExchangeRateData> = {
      type: WebSocketMessageType.RATE_UPDATE,
      data: data,
      timestamp: Date.now(),
    };

    this.server.emit('message', message);
  }

  /**
   * Broadcast hourly average to all connected clients
   */
  private broadcastHourlyAverage(data: HourlyAverage): void {
    const message: WebSocketMessage<HourlyAverage> = {
      type: WebSocketMessageType.HOURLY_AVERAGE,
      data: data,
      timestamp: Date.now(),
    };

    this.server.emit('message', message);
    this.logger.log(`Broadcasted hourly average: ${data.average}`);
  }

  /**
   * Broadcast connection status to all connected clients
   */
  private broadcastConnectionStatus(status: any): void {
    const connectionStatus: ConnectionStatus = {
      status: status.status,
      message: status.attempt
        ? `Reconnecting (attempt ${status.attempt})`
        : status.status,
    };

    const message: WebSocketMessage<ConnectionStatus> = {
      type: WebSocketMessageType.CONNECTION_STATUS,
      data: connectionStatus,
      timestamp: Date.now(),
    };

    this.server.emit('message', message);
    this.logger.debug(`Broadcasted connection status: ${status.status}`);
  }

  /**
   * Get the number of connected clients
   */
  getConnectedClients(): number {
    return this.server.sockets.sockets.size;
  }
}
