import './ExchangeRateStats.css';

interface ExchangeRateStatsProps {
  connectionStatus: 'connected' | 'disconnected' | 'reconnecting';
}

export function ExchangeRateStats({
  connectionStatus,
}: ExchangeRateStatsProps) {

  const getStatusColor = (): string => {
    switch (connectionStatus) {
      case 'connected':
        return '#4caf50';
      case 'reconnecting':
        return '#ff9800';
      case 'disconnected':
        return '#f44336';
      default:
        return '#999';
    }
  };

  const getStatusText = (): string => {
    switch (connectionStatus) {
      case 'connected':
        return 'Connected';
      case 'reconnecting':
        return 'Reconnecting...';
      case 'disconnected':
        return 'Disconnected';
      default:
        return 'Unknown';
    }
  };

  return (
    <div className="status-container">
      <div className="status-label">
        STATUS
      </div>
      <div className="status-indicator">
        <span
          className="status-dot"
          style={{ backgroundColor: getStatusColor() }}
        />
        {getStatusText()}
      </div>
    </div>
  );
}
