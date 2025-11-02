import { useWebSocket } from './hooks/useWebSocket';
import { ExchangeRateChart } from './components/ExchangeRateChart';
import { ExchangeRateStats } from './components/ExchangeRateStats';
import { CONSTANTS } from './types/exchange-rate.types';
import './App.css';

function App() {
  const { latestRates, hourlyAverages, historicalData, connectionStatus, error } = useWebSocket();

  return (
    <div className="app">
      <header className="app-header">
        <h1 className="app-title">Dashboard</h1>
      </header>

      <main className="app-main">
        {error && (
          <div className="error-banner">
            <strong>Error:</strong> {error}
          </div>
        )}

        <div className="charts-grid">
          {CONSTANTS.CRYPTO_PAIRS.map((symbol) => (
            <div key={symbol} className="chart-container">
              <ExchangeRateChart
                symbol={symbol}
                latestRate={latestRates[symbol]}
                hourlyAverage={hourlyAverages[symbol]}
                historicalData={historicalData[symbol] || []}
              />
            </div>
          ))}
        </div>

        <ExchangeRateStats
          connectionStatus={connectionStatus}
        />
      </main>
    </div>
  );
}

export default App;
