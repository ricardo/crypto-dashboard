import { useEffect, useRef, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  ChartOptions,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { ExchangeRateData, HourlyAverage, CONSTANTS, SYMBOL_NAMES } from '../types/exchange-rate.types';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

interface ExchangeRateChartProps {
  symbol: string;
  latestRate: ExchangeRateData | null;
  hourlyAverage: HourlyAverage | null;
}

interface ChartDataPoint {
  timestamp: number;
  rate: number;
}

export function ExchangeRateChart({ symbol, latestRate, hourlyAverage }: ExchangeRateChartProps) {
  const [dataPoints, setDataPoints] = useState<ChartDataPoint[]>([]);
  const chartRef = useRef(null);

  // Update data points when new rate arrives for this symbol
  useEffect(() => {
    if (!latestRate || latestRate.symbol !== symbol) return;

    setDataPoints((prev) => {
      const newDataPoint: ChartDataPoint = {
        timestamp: latestRate.timestamp,
        rate: latestRate.rate,
      };

      // Add new point and keep only the last CHART_MAX_POINTS
      const updated = [...prev, newDataPoint];
      if (updated.length > CONSTANTS.CHART_MAX_POINTS) {
        return updated.slice(updated.length - CONSTANTS.CHART_MAX_POINTS);
      }
      return updated;
    });
  }, [latestRate, symbol]);

  // Handle window resize to keep chart responsive
  useEffect(() => {
    let resizeTimeout: ReturnType<typeof setTimeout>;

    const handleResize = () => {
      clearTimeout(resizeTimeout);
      resizeTimeout = setTimeout(() => {
        if (chartRef.current) {
          chartRef.current.resize();
        }
      }, 150);
    };

    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(resizeTimeout);
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Format timestamp for display on chart (UTC)
  const formatTime = (timestamp: number): string => {
    const date = new Date(timestamp);
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
  };

  // Format timestamp in UTC format: "2025-10-22 14:32 UTC"
  const formatUTCTimestamp = (timestamp: number): string => {
    const date = new Date(timestamp);
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes} UTC`;
  };

  // Extract currency from symbol (e.g., "BINANCE:ETHUSDC" -> "USDC")
  const getCurrencyFromSymbol = (symbol: string): string => {
    // Symbol format: BINANCE:ETHXXX where XXX is the currency
    const match = symbol.match(/ETH(.+)$/);
    return match ? match[1] : '';
  };

  // Format price with thousand separators
  const formatPrice = (price: number): string => {
    return price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  // Get display name for symbol
  const displayName = SYMBOL_NAMES[symbol] || symbol;
  const currency = getCurrencyFromSymbol(symbol);

  // Prepare chart data
  const chartData = {
    labels: dataPoints.map((point) => formatTime(point.timestamp)),
    datasets: [
      {
        label: displayName,
        data: dataPoints.map((point) => point.rate),
        borderColor: 'rgba(75, 192, 100, 0.68)',
        backgroundColor: 'rgba(85, 226, 104, 0.27)',
        fill: true,
        tension: 0,
        pointRadius: 0,
        borderWidth: 2,
      },
    ],
  };

  // Chart options
  const options: ChartOptions<'line'> = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    layout: {
      padding: {
        left: 0,
        bottom: 0
      },
    },
    plugins: {
      legend: {
        display: false,
      },
      title: {
        display: false,
      },
      tooltip: {
        mode: 'index',
        intersect: false,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        titleColor: '#fff',
        bodyColor: '#fff',
        borderColor: 'rgba(75, 192, 98, 1)',
        borderWidth: 1,
        callbacks: {
          title: (context) => {
            const dataIndex = context[0].dataIndex;
            const timestamp = dataPoints[dataIndex]?.timestamp;
            if (timestamp) {
              const date = new Date(timestamp);
              const hours = String(date.getUTCHours()).padStart(2, '0');
              const minutes = String(date.getUTCMinutes()).padStart(2, '0');
              const seconds = String(date.getUTCSeconds()).padStart(2, '0');
              return `${hours}:${minutes}:${seconds} UTC`;
            }
            return '';
          },
          label: (context) => {
            const value = context.parsed.y;
            return value !== null ? `Rate: ${formatPrice(value)} ${currency}` : 'N/A';
          },
        },
      },
    },
    scales: {
      x: {
        display: false,
        title: {
          display: false,
        },
        ticks: {
          display: false,
        },
      },
      y: {
        display: false,
        title: {
          display: false,
        },
        ticks: {
          display: false,
        },
      },
    },
  };

  return (
    <div style={{ width: '100%' }}>
      <div style={{
        fontSize: '16px',
        fontWeight: 'bold',
        color: '#333',
        marginBottom: '12px',
        textAlign: 'left',
      }}>
        {displayName}
      </div>
      <div style={{
        width: '100%',
        height: '160px',
        position: 'relative',
        border: '1px solid #ddd',
        borderRadius: '8px',
        overflow: 'hidden',
        padding: '0px',
      }}>
        {dataPoints.length === 0 ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: '100%',
              color: '#666',
              fontSize: '14px',
              margin: '0px',
            }}
          >
            Waiting for data...
          </div>
        ) : (
          <Line ref={chartRef} data={chartData} options={options} />
        )}
      </div>

      <div style={{
        marginTop: '12px',
        fontSize: '13px',
        color: '#666',
        lineHeight: '1.6'
      }}>
        <div>
          Last update: {latestRate ? formatUTCTimestamp(latestRate.timestamp) : '—'}
        </div>
        <div>
          1h Avg: {hourlyAverage ? `${formatPrice(hourlyAverage.average)} ${currency}` : '—'}
        </div>
      </div>
    </div>
  );
}
