import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { ExchangeRateChart } from './ExchangeRateChart';
import { ExchangeRateData, HourlyAverage } from '../types/exchange-rate.types';

// Mock Chart.js
vi.mock('react-chartjs-2', () => ({
  Line: () => <div data-testid="mock-chart">Chart</div>,
}));

describe('ExchangeRateChart', () => {
  const mockSymbol = 'BINANCE:ETHUSDC';

  const mockLatestRate: ExchangeRateData = {
    symbol: mockSymbol,
    rate: 2150.50,
    timestamp: Date.now(),
  };

  const mockHourlyAverage: HourlyAverage = {
    symbol: mockSymbol,
    hour: '2024-01-15T14:00:00.000Z',
    average: 2125.00,
    dataPointsCount: 1800,
  };

  const mockHistoricalData: ExchangeRateData[] = [
    { symbol: mockSymbol, rate: 2100, timestamp: Date.now() - 20000 },
    { symbol: mockSymbol, rate: 2125, timestamp: Date.now() - 10000 },
    { symbol: mockSymbol, rate: 2150, timestamp: Date.now() },
  ];

  it('should render chart title', () => {
    render(
      <ExchangeRateChart
        symbol={mockSymbol}
        latestRate={null}
        hourlyAverage={null}
        historicalData={[]}
      />
    );

    expect(screen.getByText('ETH → USDC')).toBeInTheDocument();
  });

  it('should show waiting message when no data', () => {
    render(
      <ExchangeRateChart
        symbol={mockSymbol}
        latestRate={null}
        hourlyAverage={null}
        historicalData={[]}
      />
    );

    expect(screen.getByText('Waiting for data...')).toBeInTheDocument();
  });

  it('should render chart when historical data exists', () => {
    render(
      <ExchangeRateChart
        symbol={mockSymbol}
        latestRate={mockLatestRate}
        hourlyAverage={mockHourlyAverage}
        historicalData={mockHistoricalData}
      />
    );

    expect(screen.getByTestId('mock-chart')).toBeInTheDocument();
  });

  it('should display current price', () => {
    render(
      <ExchangeRateChart
        symbol={mockSymbol}
        latestRate={mockLatestRate}
        hourlyAverage={mockHourlyAverage}
        historicalData={mockHistoricalData}
      />
    );

    expect(screen.getByText(/Current price:/)).toBeInTheDocument();
    expect(screen.getByText(/2,150\.50 USDC/)).toBeInTheDocument();
  });

  it('should display hourly average', () => {
    render(
      <ExchangeRateChart
        symbol={mockSymbol}
        latestRate={mockLatestRate}
        hourlyAverage={mockHourlyAverage}
        historicalData={mockHistoricalData}
      />
    );

    expect(screen.getByText(/1h Avg:/)).toBeInTheDocument();
    expect(screen.getByText(/2,125\.00 USDC/)).toBeInTheDocument();
  });

  it('should show placeholder when no rate data', () => {
    render(
      <ExchangeRateChart
        symbol={mockSymbol}
        latestRate={null}
        hourlyAverage={null}
        historicalData={[]}
      />
    );

    // Should show em dashes for missing data
    const infoSection = screen.getByText(/Current price:/).parentElement;
    expect(infoSection?.textContent).toContain('—');
  });

  it('should display last update timestamp', () => {
    render(
      <ExchangeRateChart
        symbol={mockSymbol}
        latestRate={mockLatestRate}
        hourlyAverage={mockHourlyAverage}
        historicalData={mockHistoricalData}
      />
    );

    expect(screen.getByText(/Last update:/)).toBeInTheDocument();
    expect(screen.getByText(/UTC/)).toBeInTheDocument();
  });
});
