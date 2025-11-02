import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from './database.service';
import { HourlyAverage } from '../types/exchange-rate.types';
import * as fs from 'fs';
import * as path from 'path';

describe('DatabaseService', () => {
  let service: DatabaseService;
  const testDbPath = './test-data';

  beforeEach(async () => {
    // Create test directory if it doesn't exist
    if (!fs.existsSync(testDbPath)) {
      fs.mkdirSync(testDbPath, { recursive: true });
    }

    // Set test database path
    process.env.DATABASE_PATH = testDbPath;

    const module: TestingModule = await Test.createTestingModule({
      providers: [DatabaseService],
    }).compile();

    service = module.get<DatabaseService>(DatabaseService);
    await service.onModuleInit();
  });

  afterEach(async () => {
    // Clean up
    await service.onModuleDestroy();

    // Remove test database
    const dbFile = path.resolve(testDbPath, 'exchange_rates.db');
    if (fs.existsSync(dbFile)) {
      fs.unlinkSync(dbFile);
    }
    if (fs.existsSync(testDbPath)) {
      fs.rmdirSync(testDbPath, { recursive: true });
    }
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('insertHourlyAverage', () => {
    it('should insert a new hourly average', () => {
      const hourlyAverage: HourlyAverage = {
        symbol: 'BINANCE:ETHUSDC',
        hour: '2024-01-15T14:00:00.000Z',
        average: 2150.50,
        dataPointsCount: 1800,
      };

      expect(() => service.insertHourlyAverage(hourlyAverage)).not.toThrow();
    });

    it('should update existing hourly average on conflict', () => {
      const hourlyAverage: HourlyAverage = {
        symbol: 'BINANCE:ETHUSDC',
        hour: '2024-01-15T14:00:00.000Z',
        average: 2150.50,
        dataPointsCount: 1800,
      };

      // Insert first time
      service.insertHourlyAverage(hourlyAverage);

      // Update with new values
      const updated: HourlyAverage = {
        ...hourlyAverage,
        average: 2200.75,
        dataPointsCount: 1850,
      };

      expect(() => service.insertHourlyAverage(updated)).not.toThrow();

      // Verify the update
      const result = service.getLatestHourlyAverage('BINANCE:ETHUSDC');
      expect(result?.average).toBe(2200.75);
      expect(result?.dataPointsCount).toBe(1850);
    });
  });

  describe('getLatestHourlyAverage', () => {
    it('should return null when no data exists', () => {
      const result = service.getLatestHourlyAverage('BINANCE:ETHUSDC');
      expect(result).toBeNull();
    });

    it('should return the most recent hourly average', () => {
      // Insert multiple hourly averages
      const older: HourlyAverage = {
        symbol: 'BINANCE:ETHUSDC',
        hour: '2024-01-15T13:00:00.000Z',
        average: 2100.00,
        dataPointsCount: 1800,
      };

      const newer: HourlyAverage = {
        symbol: 'BINANCE:ETHUSDC',
        hour: '2024-01-15T14:00:00.000Z',
        average: 2150.00,
        dataPointsCount: 1800,
      };

      service.insertHourlyAverage(older);
      service.insertHourlyAverage(newer);

      const result = service.getLatestHourlyAverage('BINANCE:ETHUSDC');
      expect(result?.hour).toBe('2024-01-15T14:00:00.000Z');
      expect(result?.average).toBe(2150.00);
    });
  });

  describe('getHourlyAverages', () => {
    it('should return empty array when no data exists', () => {
      const result = service.getHourlyAverages('BINANCE:ETHUSDC');
      expect(result).toEqual([]);
    });

    it('should return limited number of averages', () => {
      // Insert 5 hourly averages
      for (let i = 0; i < 5; i++) {
        const avg: HourlyAverage = {
          symbol: 'BINANCE:ETHUSDC',
          hour: `2024-01-15T${String(10 + i).padStart(2, '0')}:00:00.000Z`,
          average: 2100 + i * 10,
          dataPointsCount: 1800,
        };
        service.insertHourlyAverage(avg);
      }

      // Get last 3
      const result = service.getHourlyAverages('BINANCE:ETHUSDC', 3);
      expect(result.length).toBe(3);

      // Should be in descending order (newest first)
      expect(result[0].hour).toBe('2024-01-15T14:00:00.000Z');
    });
  });
});
