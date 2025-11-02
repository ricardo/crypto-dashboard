import { Test, TestingModule } from '@nestjs/testing';
import { ExchangeService } from './exchange.service';
import { FinnhubService } from '../finnhub/finnhub.service';
import { DatabaseService } from '../database/database.service';
import { ExchangeRateData } from '../types/exchange-rate.types';

describe('ExchangeService', () => {
  let service: ExchangeService;
  let finnhubService: FinnhubService;
  let databaseService: DatabaseService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExchangeService,
        {
          provide: FinnhubService,
          useValue: {
            on: jest.fn(),
            removeAllListeners: jest.fn(),
            getStatus: jest.fn().mockReturnValue('connected'),
          },
        },
        {
          provide: DatabaseService,
          useValue: {
            insertHourlyAverage: jest.fn(),
            getLatestHourlyAverage: jest.fn(),
            getHourlyAverages: jest.fn().mockReturnValue([]),
          },
        },
      ],
    }).compile();

    service = module.get<ExchangeService>(ExchangeService);
    finnhubService = module.get<FinnhubService>(FinnhubService);
    databaseService = module.get<DatabaseService>(DatabaseService);

    // Initialize the service
    service.onModuleInit();
  });

  afterEach(() => {
    // Clean up timers
    service.onModuleDestroy();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getCurrentHourKey', () => {
    it('should return UTC hour key with zero minutes/seconds', () => {
      // Access private method through prototype
      const getCurrentHourKey = service['getCurrentHourKey'].bind(service);
      const hourKey = getCurrentHourKey();

      // Parse the returned ISO string
      const date = new Date(hourKey);

      // Verify it's in UTC (minutes and seconds should be 0)
      expect(date.getUTCMinutes()).toBe(0);
      expect(date.getUTCSeconds()).toBe(0);
      expect(date.getUTCMilliseconds()).toBe(0);

      // Verify it's a valid ISO string
      expect(hourKey).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:00:00\.000Z$/);
    });
  });

  describe('getLiveHourlyAverage', () => {
    it('should calculate average from current hour data', () => {
      const symbol = 'BINANCE:ETHUSDC';

      // Simulate some trade data
      const mockTrades: ExchangeRateData[] = [
        { symbol, rate: 2000, timestamp: Date.now() },
        { symbol, rate: 2100, timestamp: Date.now() },
        { symbol, rate: 2200, timestamp: Date.now() },
      ];

      // Add trades to the buffer
      mockTrades.forEach((trade) => {
        service['handleTradeData'](trade);
      });

      const liveAverage = service.getLiveHourlyAverage(symbol);

      expect(liveAverage).toBeDefined();
      expect(liveAverage?.average).toBe(2100); // (2000 + 2100 + 2200) / 3
      expect(liveAverage?.dataPointsCount).toBe(3);
      expect(liveAverage?.symbol).toBe(symbol);
    });

    it('should return null when no data available', () => {
      const liveAverage = service.getLiveHourlyAverage('BINANCE:ETHUSDC');
      expect(liveAverage).toBeNull();
    });
  });

  describe('getRecentDataPoints', () => {
    it('should return empty array initially', () => {
      const points = service.getRecentDataPoints('BINANCE:ETHUSDC');
      expect(points).toEqual([]);
    });

    it('should return limited number of points', () => {
      const symbol = 'BINANCE:ETHUSDC';
      const limit = 5;

      const points = service.getRecentDataPoints(symbol, limit);
      expect(points.length).toBeLessThanOrEqual(limit);
    });
  });

  describe('getLatestRate', () => {
    it('should return null initially', () => {
      const rate = service.getLatestRate('BINANCE:ETHUSDC');
      expect(rate).toBeNull();
    });
  });

  describe('getFinnhubStatus', () => {
    it('should return finnhub connection status', () => {
      const status = service.getFinnhubStatus();
      expect(status).toBe('connected');
    });
  });
});
