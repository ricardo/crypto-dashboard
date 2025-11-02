import { Test, TestingModule } from '@nestjs/testing';
import { ExchangeGateway } from './exchange.gateway';
import { ExchangeService } from './exchange.service';
import { Server, Socket } from 'socket.io';

describe('ExchangeGateway', () => {
  let gateway: ExchangeGateway;
  let exchangeService: ExchangeService;

  const mockSocket = {
    id: 'test-socket-id',
    emit: jest.fn(),
  } as unknown as Socket;

  const mockServer = {
    emit: jest.fn(),
    sockets: {
      sockets: new Map([['test-id', mockSocket]]),
    },
  } as unknown as Server;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ExchangeGateway,
        {
          provide: ExchangeService,
          useValue: {
            on: jest.fn(),
            getRecentDataPoints: jest.fn().mockReturnValue([]),
            getCurrentHourlyAverage: jest.fn().mockReturnValue(null),
            getLiveHourlyAverage: jest.fn().mockReturnValue(null),
            getFinnhubStatus: jest.fn().mockReturnValue('connected'),
          },
        },
      ],
    }).compile();

    gateway = module.get<ExchangeGateway>(ExchangeGateway);
    exchangeService = module.get<ExchangeService>(ExchangeService);
    gateway.server = mockServer;
  });

  it('should be defined', () => {
    expect(gateway).toBeDefined();
  });

  describe('handleConnection', () => {
    it('should send initial state to connected client', () => {
      gateway.handleConnection(mockSocket);

      // Should call getRecentDataPoints for each symbol
      expect(exchangeService.getRecentDataPoints).toHaveBeenCalled();

      // Should emit connection status
      expect(mockSocket.emit).toHaveBeenCalledWith(
        'message',
        expect.objectContaining({
          type: 'CONNECTION_STATUS',
        }),
      );
    });
  });

  describe('handleDisconnect', () => {
    it('should handle client disconnection', () => {
      expect(() => gateway.handleDisconnect(mockSocket)).not.toThrow();
    });
  });

  describe('getConnectedClients', () => {
    it('should return number of connected clients', () => {
      const count = gateway.getConnectedClients();
      expect(count).toBe(1);
    });
  });

  describe('afterInit', () => {
    it('should setup exchange service listeners', () => {
      gateway.afterInit(mockServer);

      // Verify listeners were set up
      expect(exchangeService.on).toHaveBeenCalledWith('rate-update', expect.any(Function));
      expect(exchangeService.on).toHaveBeenCalledWith('hourly-average', expect.any(Function));
      expect(exchangeService.on).toHaveBeenCalledWith('finnhub-status', expect.any(Function));
    });
  });
});
