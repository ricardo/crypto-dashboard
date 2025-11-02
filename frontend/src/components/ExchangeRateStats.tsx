import './ExchangeRateStats.css';

interface ExchangeRateStatsProps {
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'reconnecting';
}

export function ExchangeRateStats({
  connectionStatus,
}: ExchangeRateStatsProps) {

  const getStatusColor = (): string => {
    switch (connectionStatus) {
      case 'connected':
        return '#4caf50';
      case 'connecting':
        return '#ff9800';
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
      case 'connecting':
        return 'Connecting...';
      case 'reconnecting':
        return 'Disconnected. Trying to reconnect...';
      default:
        return 'Disconnected';
    }
  };

  return (
    <div className="status-container">
      <div className="status-label">
        STATUS
      </div>
      <div className="status-indicator">
        <span
          className={`status-dot ${connectionStatus === 'connected' ? 'steady' : 'pulse'}`}
          style={{ backgroundColor: getStatusColor() }}
        />
        {getStatusText()}
      </div>
    </div>
  );
}
