import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Database from 'better-sqlite3';
import { HourlyAverage } from '../types/exchange-rate.types';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private db: Database.Database;
  private readonly dbPath: string;

  constructor() {
    const dataDir = process.env.DATABASE_PATH || './data';

    // Ensure data directory exists
    const dirPath = path.dirname(dataDir);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
      this.logger.log(`Created data directory: ${dirPath}`);
    }

    this.dbPath = path.resolve(dataDir, 'exchange_rates.db');
  }

  onModuleInit() {
    this.logger.log(`Initializing database at: ${this.dbPath}`);
    this.db = new Database(this.dbPath);
    this.initializeSchema();
  }

  onModuleDestroy() {
    this.logger.log('Closing database connection');
    if (this.db) {
      this.db.close();
    }
  }

  /**
   * Initialize database schema
   */
  private initializeSchema(): void {
    const createTableSQL = `
      CREATE TABLE IF NOT EXISTS hourly_averages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        symbol TEXT NOT NULL,
        hour TEXT NOT NULL,
        average REAL NOT NULL,
        data_points_count INTEGER NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        UNIQUE(symbol, hour)
      )
    `;

    const createIndexSQL = `
      CREATE INDEX IF NOT EXISTS idx_symbol_hour
      ON hourly_averages(symbol, hour DESC)
    `;

    try {
      this.db.exec(createTableSQL);
      this.db.exec(createIndexSQL);
      this.logger.log('Database schema initialized successfully');
    } catch (error) {
      this.logger.error('Failed to initialize database schema', error);
      throw error;
    }
  }

  /**
   * Insert or update hourly average
   */
  insertHourlyAverage(hourlyAverage: HourlyAverage): void {
    const stmt = this.db.prepare(`
      INSERT INTO hourly_averages (symbol, hour, average, data_points_count)
      VALUES (@symbol, @hour, @average, @dataPointsCount)
      ON CONFLICT(symbol, hour)
      DO UPDATE SET
        average = @average,
        data_points_count = @dataPointsCount,
        created_at = datetime('now')
    `);

    try {
      stmt.run({
        symbol: hourlyAverage.symbol,
        hour: hourlyAverage.hour,
        average: hourlyAverage.average,
        dataPointsCount: hourlyAverage.dataPointsCount,
      });
      this.logger.debug(`Saved hourly average for ${hourlyAverage.symbol} ${hourlyAverage.hour}: ${hourlyAverage.average}`);
    } catch (error) {
      this.logger.error('Failed to insert hourly average', error);
      throw error;
    }
  }

  /**
   * Get the most recent hourly average for a specific symbol
   */
  getLatestHourlyAverage(symbol: string): HourlyAverage | null {
    const stmt = this.db.prepare(`
      SELECT id, symbol, hour, average, data_points_count as dataPointsCount, created_at as createdAt
      FROM hourly_averages
      WHERE symbol = ?
      ORDER BY hour DESC
      LIMIT 1
    `);

    try {
      return stmt.get(symbol) as HourlyAverage || null;
    } catch (error) {
      this.logger.error(`Failed to get latest hourly average for ${symbol}`, error);
      return null;
    }
  }

  /**
   * Get hourly averages for the last N hours for a specific symbol
   */
  getHourlyAverages(symbol: string, limit: number = 24): HourlyAverage[] {
    const stmt = this.db.prepare(`
      SELECT id, symbol, hour, average, data_points_count as dataPointsCount, created_at as createdAt
      FROM hourly_averages
      WHERE symbol = ?
      ORDER BY hour DESC
      LIMIT ?
    `);

    try {
      return stmt.all(symbol, limit) as HourlyAverage[];
    } catch (error) {
      this.logger.error(`Failed to get hourly averages for ${symbol}`, error);
      return [];
    }
  }

  /**
   * Get hourly average for a specific symbol and hour
   */
  getHourlyAverageByHour(symbol: string, hour: string): HourlyAverage | null {
    const stmt = this.db.prepare(`
      SELECT id, symbol, hour, average, data_points_count as dataPointsCount, created_at as createdAt
      FROM hourly_averages
      WHERE symbol = ? AND hour = ?
    `);

    try {
      return stmt.get(symbol, hour) as HourlyAverage || null;
    } catch (error) {
      this.logger.error(`Failed to get hourly average for ${symbol} ${hour}`, error);
      return null;
    }
  }

  /**
   * Delete old hourly averages (keep last N days)
   */
  cleanupOldAverages(daysToKeep: number = 7): number {
    const stmt = this.db.prepare(`
      DELETE FROM hourly_averages
      WHERE datetime(hour) < datetime('now', '-${daysToKeep} days')
    `);

    try {
      const result = stmt.run();
      this.logger.log(`Cleaned up ${result.changes} old hourly averages`);
      return result.changes;
    } catch (error) {
      this.logger.error('Failed to cleanup old averages', error);
      return 0;
    }
  }
}
