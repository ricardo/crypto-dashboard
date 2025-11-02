import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { EventEmitter } from 'events';
import { FinnhubService } from '../finnhub/finnhub.service';
import { DatabaseService } from '../database/database.service';
import {
  ExchangeRateData,
  HourlyAverage,
  CONSTANTS,
} from '../types/exchange-rate.types';

@Injectable()
export class ExchangeService extends EventEmitter implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ExchangeService.name);
  private emissionTimer: NodeJS.Timeout | null = null;
  private hourlyCheckTimer: NodeJS.Timeout | null = null;
  private statusTimer: NodeJS.Timeout | null = null;

  // Data buffers - Map by symbol
  private latestRates: Map<string, ExchangeRateData | null> = new Map();
  private currentHourData: Map<string, ExchangeRateData[]> = new Map();
  private currentHours: Map<string, string> = new Map();
  private recentDataPoints: Map<string, ExchangeRateData[]> = new Map();

  constructor(
    private readonly finnhubService: FinnhubService,
    private readonly databaseService: DatabaseService,
  ) {
    super();
  }

  onModuleInit() {
    this.logger.log('Initializing Exchange Service');

    // Initialize data structures for each symbol
    CONSTANTS.CRYPTO_PAIRS.forEach((symbol) => {
      this.latestRates.set(symbol, null);
      this.currentHourData.set(symbol, []);
      this.currentHours.set(symbol, this.getCurrentHourKey());
      this.recentDataPoints.set(symbol, []);
    });

    this.setupFinnhubListeners();
    this.startEmissionTimer();
    this.startHourlyCheck();
    this.startStatusReport();
  }

  onModuleDestroy() {
    this.logger.log('Destroying Exchange Service');
    this.stopTimers();
    this.removeFinnhubListeners();
  }

  /**
   * Set up listeners for Finnhub service events
   */
  private setupFinnhubListeners(): void {
    this.finnhubService.on('trade', (data: ExchangeRateData) => {
      this.handleTradeData(data);
    });

    this.finnhubService.on('connected', () => {
      this.logger.log('Finnhub service connected');
      this.emit('finnhub-status', { status: 'connected' });
    });

    this.finnhubService.on('disconnected', () => {
      this.logger.warn('Finnhub service disconnected');
      this.emit('finnhub-status', { status: 'disconnected' });
    });

    this.finnhubService.on('reconnecting', (data: any) => {
      this.logger.log(`Finnhub reconnecting (attempt ${data.attempt})`);
      this.emit('finnhub-status', { status: 'reconnecting', attempt: data.attempt });
    });
  }

  /**
   * Remove Finnhub listeners
   */
  private removeFinnhubListeners(): void {
    this.finnhubService.removeAllListeners('trade');
    this.finnhubService.removeAllListeners('connected');
    this.finnhubService.removeAllListeners('disconnected');
    this.finnhubService.removeAllListeners('reconnecting');
  }

  /**
   * Handle incoming trade data
   */
  private handleTradeData(data: ExchangeRateData): void {
    const symbol = data.symbol;

    // Update latest rate for this symbol
    this.latestRates.set(symbol, data);

    // Add to hourly buffer for this symbol
    const hourlyData = this.currentHourData.get(symbol) || [];
    hourlyData.push(data);
    this.currentHourData.set(symbol, hourlyData);

    // Check if we've moved to a new hour for this symbol
    const hourKey = this.getCurrentHourKey();
    const currentHour = this.currentHours.get(symbol);
    if (hourKey !== currentHour) {
      this.processHourlyAverage(symbol);
      this.currentHours.set(symbol, hourKey);
    }
  }

  /**
   * Start timer to emit data every 2 seconds
   */
  private startEmissionTimer(): void {
    this.emissionTimer = setInterval(() => {
      // Emit latest rates for all symbols
      this.latestRates.forEach((rate, symbol) => {
        if (rate) {
          // Store to recent data points buffer (for chart persistence)
          const recentPoints = this.recentDataPoints.get(symbol) || [];
          recentPoints.push(rate);
          // Keep only last 60 points (2x CHART_MAX_POINTS for safety)
          if (recentPoints.length > 60) {
            recentPoints.shift();
          }
          this.recentDataPoints.set(symbol, recentPoints);

          // Emit the update
          this.emit('rate-update', rate);

          // Also emit live hourly average for current hour
          const liveAverage = this.getLiveHourlyAverage(symbol);
          if (liveAverage) {
            this.emit('hourly-average', liveAverage);
          }
        }
      });
    }, CONSTANTS.DATA_EMISSION_INTERVAL);

    this.logger.log(`Started emission timer (every ${CONSTANTS.DATA_EMISSION_INTERVAL}ms)`);
  }

  /**
   * Start timer to check hourly average calculation
   */
  private startHourlyCheck(): void {
    // Check every minute if we need to calculate hourly average
    this.hourlyCheckTimer = setInterval(() => {
      const hourKey = this.getCurrentHourKey();
      // Check each symbol
      CONSTANTS.CRYPTO_PAIRS.forEach((symbol) => {
        const currentHour = this.currentHours.get(symbol);
        if (hourKey !== currentHour) {
          this.processHourlyAverage(symbol);
          this.currentHours.set(symbol, hourKey);
        }
      });
    }, 60000); // Check every minute

    this.logger.log('Started hourly check timer');
  }

  /**
   * Start status report timer
   */
  private startStatusReport(): void {
    // Report status every 30 seconds
    this.statusTimer = setInterval(() => {
      this.logger.log('=== Data Status Report ===');
      CONSTANTS.CRYPTO_PAIRS.forEach((symbol) => {
        const latestRate = this.latestRates.get(symbol);
        const dataPoints = this.currentHourData.get(symbol)?.length || 0;

        if (latestRate) {
          this.logger.log(`✅ ${symbol}: Last rate ${latestRate.rate}, ${dataPoints} data points this hour`);
        } else {
          this.logger.warn(`❌ ${symbol}: NO DATA RECEIVED`);
        }
      });
      this.logger.log('========================');
    }, 30000); // Every 30 seconds

    this.logger.log('Started status report timer');
  }

  /**
   * Stop all timers
   */
  private stopTimers(): void {
    if (this.emissionTimer) {
      clearInterval(this.emissionTimer);
      this.emissionTimer = null;
    }

    if (this.hourlyCheckTimer) {
      clearInterval(this.hourlyCheckTimer);
      this.hourlyCheckTimer = null;
    }

    if (this.statusTimer) {
      clearInterval(this.statusTimer);
      this.statusTimer = null;
    }
  }

  /**
   * Get current hour key (ISO string truncated to hour in UTC)
   */
  private getCurrentHourKey(): string {
    const now = new Date();
    now.setUTCMinutes(0, 0, 0);
    return now.toISOString();
  }

  /**
   * Process and save hourly average for a specific symbol
   */
  private processHourlyAverage(symbol: string): void {
    const hourlyData = this.currentHourData.get(symbol) || [];

    if (hourlyData.length === 0) {
      return;
    }

    // Calculate average
    const sum = hourlyData.reduce((acc, data) => acc + data.rate, 0);
    const average = sum / hourlyData.length;

    const currentHour = this.currentHours.get(symbol) || this.getCurrentHourKey();
    const hourlyAverage: HourlyAverage = {
      symbol: symbol,
      hour: currentHour,
      average: average,
      dataPointsCount: hourlyData.length,
    };

    this.logger.log(
      `Hourly average for ${symbol} ${hourlyAverage.hour}: ${hourlyAverage.average} ` +
      `(${hourlyAverage.dataPointsCount} data points)`,
    );

    // Save to database
    try {
      this.databaseService.insertHourlyAverage(hourlyAverage);
      this.emit('hourly-average', hourlyAverage);
    } catch (error) {
      this.logger.error(`Failed to save hourly average for ${symbol}`, error);
    }

    // Reset buffer for new hour
    this.currentHourData.set(symbol, []);
  }

  /**
   * Get the latest rate for a specific symbol
   */
  getLatestRate(symbol: string): ExchangeRateData | null {
    return this.latestRates.get(symbol) || null;
  }

  /**
   * Get all latest rates
   */
  getAllLatestRates(): Map<string, ExchangeRateData | null> {
    return this.latestRates;
  }

  /**
   * Get recent data points for a specific symbol (for chart persistence)
   */
  getRecentDataPoints(symbol: string, limit: number = 30): ExchangeRateData[] {
    const points = this.recentDataPoints.get(symbol) || [];
    return points.slice(-limit);
  }

  /**
   * Get current hourly average for a specific symbol (from database)
   */
  getCurrentHourlyAverage(symbol: string): HourlyAverage | null {
    try {
      return this.databaseService.getLatestHourlyAverage(symbol);
    } catch (error) {
      this.logger.error(`Failed to get current hourly average for ${symbol}`, error);
      return null;
    }
  }

  /**
   * Get hourly averages for the last N hours for a specific symbol
   */
  getHourlyAverages(symbol: string, limit: number = 24): HourlyAverage[] {
    try {
      return this.databaseService.getHourlyAverages(symbol, limit);
    } catch (error) {
      this.logger.error('Failed to get hourly averages', error);
      return [];
    }
  }

  /**
   * Calculate live hourly average for current hour for a specific symbol
   */
  getLiveHourlyAverage(symbol: string): HourlyAverage | null {
    const hourlyData = this.currentHourData.get(symbol) || [];

    if (hourlyData.length === 0) {
      return null;
    }

    const sum = hourlyData.reduce((acc, data) => acc + data.rate, 0);
    const average = sum / hourlyData.length;

    const currentHour = this.currentHours.get(symbol) || this.getCurrentHourKey();
    return {
      symbol: symbol,
      hour: currentHour,
      average: average,
      dataPointsCount: hourlyData.length,
    };
  }

  /**
   * Get Finnhub connection status
   */
  getFinnhubStatus(): string {
    return this.finnhubService.getStatus();
  }
}
