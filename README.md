# Crypto Exchange Rate Dashboard

## 1. Get your Finnhub API key at https://finnhub.io/register

## 2. Set up environment

```
cp .env.example .env
```

Edit .env and add your FINNHUB_API_KEY

## 3. Start the application

**For development (with hot reload):**

Include shared paths from Docker -> Preferences... -> Resources -> File Sharing.

```bash
docker-compose -f docker-compose.dev.yml up --build
```

**For production:**
```bash
docker-compose up --build
```

## 4. Access the dashboard at http://localhost:5173




Real-time ETH → BTC exchange rate dashboard with WebSocket streaming and hourly averages.

## Tech Stack

- **Backend**: NestJS + TypeScript + WebSockets + SQLite
- **Frontend**: React + TypeScript + Vite + Chart.js
- **Infrastructure**: Docker + Docker Compose
- **Data Source**: Finnhub.io WebSocket API

## Features

- Real-time exchange rate updates every 2 seconds
- Live Chart.js visualization
- Hourly average calculation and persistence
- WebSocket connection with automatic reconnection
- Clean TypeScript interfaces throughout
- Fully containerized with Docker

## Prerequisites

- Docker and Docker Compose installed
- Finnhub.io API key (free tier available)

## Setup Instructions

### 1. Get Finnhub API Key

1. Register at [https://finnhub.io/register](https://finnhub.io/register)
2. Copy your API key from the dashboard

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` and add your Finnhub API key:
```
FINNHUB_API_KEY=your_actual_api_key_here
```

### 3. Start the Application

```bash
docker-compose up --build
```

This will:
- Build and start the NestJS backend on port 3000
- Build and start the React frontend on port 5173
- Set up SQLite database with volume persistence

### 4. Access the Dashboard

Open your browser and navigate to:
```
http://localhost:5173
```

## Architecture

### Backend (NestJS)
- WebSocket gateway for client connections
- Finnhub.io WebSocket client for live data
- SQLite database for hourly averages
- Automatic reconnection with exponential backoff
- Data emission every 2 seconds

### Frontend (React + Vite)
- Real-time chart with Chart.js
- WebSocket client with auto-reconnect
- Displays last 60 data points (2 minutes)
- Shows hourly average and last update timestamp

## Project Structure

```
able-crypto-dashboard-2/
├── backend/                      # NestJS backend service
│   ├── src/
│   │   ├── database/            # SQLite database service
│   │   ├── finnhub/             # Finnhub WebSocket client
│   │   ├── exchange/            # Exchange service & gateway
│   │   ├── types/               # TypeScript interfaces
│   │   ├── app.module.ts        # Root module
│   │   └── main.ts              # Application entry point
│   ├── Dockerfile               # Production build
│   ├── Dockerfile.dev           # Development with hot reload
│   ├── package.json
│   └── tsconfig.json
├── frontend/                     # React + Vite frontend
│   ├── src/
│   │   ├── components/          # React components
│   │   │   ├── ExchangeRateChart.tsx
│   │   │   └── ExchangeRateStats.tsx
│   │   ├── hooks/               # Custom React hooks
│   │   │   └── useWebSocket.ts
│   │   ├── types/               # TypeScript interfaces
│   │   ├── App.tsx              # Main app component
│   │   └── main.tsx             # Application entry point
│   ├── Dockerfile               # Production build
│   ├── Dockerfile.dev           # Development with hot reload
│   ├── nginx.conf
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml           # Production orchestration
├── docker-compose.dev.yml       # Development with hot reload
├── .env.example                 # Environment variables template
└── README.md
```

## Development

### Docker Development (Recommended - with Hot Reload)

The easiest way to develop with automatic hot reload:

```bash
# Start development environment with hot reload
docker-compose -f docker-compose.dev.yml up

# Or rebuild if you changed package.json
docker-compose -f docker-compose.dev.yml up --build
```

**What you get:**
- ✅ Backend hot reload - changes to `.ts` files automatically restart the server
- ✅ Frontend hot reload - changes to `.tsx/.ts/.css` files instantly update the browser
- ✅ No need to install Node.js locally
- ✅ Volume mounts keep your code in sync
- ✅ Isolated development environment

**Making changes:**
1. Edit any file in `backend/src/` or `frontend/src/`
2. Save the file
3. Changes appear automatically (backend restarts, frontend hot-reloads)

**Viewing logs:**
```bash
# All services
docker-compose -f docker-compose.dev.yml logs -f

# Backend only
docker-compose -f docker-compose.dev.yml logs -f backend

# Frontend only
docker-compose -f docker-compose.dev.yml logs -f frontend
```

**Stopping:**
```bash
docker-compose -f docker-compose.dev.yml down
```

### Local Development (without Docker)

**Backend Development**:
```bash
cd backend

# Install dependencies
npm install

# Set environment variables
export FINNHUB_API_KEY=your_api_key_here

# Run in development mode with hot reload
npm run start:dev

# Backend will be available at http://localhost:3000
# WebSocket endpoint: ws://localhost:3000/exchange
```

**Frontend Development**:
```bash
cd frontend

# Install dependencies
npm install

# Create .env file
echo "VITE_BACKEND_URL=http://localhost:3000" > .env

# Run development server
npm run dev

# Frontend will be available at http://localhost:5173
```

### Production Build (Optimized for Deployment)

Use this for production deployments or testing production builds:

```bash
# Build and start production services
docker-compose up --build

# Stop services
docker-compose down

# Stop and remove volumes (clears database)
docker-compose down -v
```

**Differences from Development:**
- ❌ No hot reload (requires rebuild for changes)
- ✅ Multi-stage builds (smaller images)
- ✅ Production dependencies only
- ✅ Optimized for performance
- ✅ Frontend served by Nginx

## Environment Variables

### Backend (.env)
```bash
FINNHUB_API_KEY=your_api_key          # Required: Finnhub.io API key
BACKEND_PORT=3000                      # Optional: Backend port (default: 3000)
BACKEND_HOST=0.0.0.0                   # Optional: Backend host (default: 0.0.0.0)
DATABASE_PATH=./data                   # Optional: SQLite database path
```

### Frontend (.env)
```bash
VITE_BACKEND_URL=http://localhost:3000  # Backend URL for WebSocket connection
```

## API Endpoints

### WebSocket
- **Endpoint**: `ws://localhost:3000/exchange`
- **Protocol**: Socket.IO
- **Events**:
  - `message` - Receives exchange rate updates and hourly averages
  - `connect` - Connection established
  - `disconnect` - Connection closed

### Message Types
```typescript
// Rate Update
{
  type: 'RATE_UPDATE',
  data: {
    symbol: 'BINANCE:ETHUSDT',
    rate: 0.062345,
    timestamp: 1234567890
  }
}

// Hourly Average
{
  type: 'HOURLY_AVERAGE',
  data: {
    hour: '2024-01-15T14:00:00.000Z',
    average: 0.062234,
    dataPointsCount: 1800
  }
}

// Connection Status
{
  type: 'CONNECTION_STATUS',
  data: {
    status: 'connected' | 'disconnected' | 'reconnecting',
    message: 'Status message'
  }
}
```

## Data Flow

1. **Backend connects to Finnhub.io** - Establishes WebSocket connection with automatic reconnection
2. **Receives trade data** - Subscribes to `BINANCE:ETHUSDT` symbol
3. **Buffers incoming data** - Stores trade data in memory
4. **Emits every 2 seconds** - Broadcasts latest rate to all connected clients
5. **Calculates hourly averages** - Computes average from all data points in the hour
6. **Persists to SQLite** - Saves hourly averages to database
7. **Frontend receives updates** - React app updates chart and stats in real-time
8. **Chart displays last 2 minutes** - Rolling window of 60 data points

## Key Features

### Backend
- **Robust reconnection logic**: Exponential backoff (1s, 2s, 5s, 10s, 30s)
- **Data buffering**: Ensures no data loss during reconnection
- **Hourly persistence**: SQLite database with automatic cleanup
- **Type safety**: Strict TypeScript throughout
- **Logging**: Comprehensive logging with NestJS Logger

### Frontend
- **Real-time updates**: WebSocket with automatic reconnection
- **Responsive charts**: Chart.js with smooth animations
- **Visual feedback**: Connection status indicator
- **Error handling**: Graceful error display
- **Mobile friendly**: Responsive design

## Troubleshooting

### Backend not connecting to Finnhub
- Verify your `FINNHUB_API_KEY` is set correctly in `.env`
- Check Finnhub API key is valid at [https://finnhub.io/dashboard](https://finnhub.io/dashboard)
- Free tier has rate limits - ensure you're within limits
- Check backend logs: `docker-compose logs backend`

### Frontend not receiving data
- Ensure backend is running and healthy
- Check browser console for WebSocket errors
- Verify `VITE_BACKEND_URL` is set correctly
- Test WebSocket endpoint: `curl http://localhost:3000`

### Database issues
- Clear database volume: `docker-compose down -v`
- Check database file permissions in `backend/data/`
- Verify SQLite is working: Check backend logs

### Port conflicts
- Change ports in `docker-compose.yml` if 3000 or 5173 are in use
- Update `VITE_BACKEND_URL` accordingly

### Docker build fails
- Clear Docker cache: `docker-compose build --no-cache`
- Ensure you have enough disk space
- Check Docker daemon is running

## Performance Notes

- **Data emission interval**: 2 seconds (configurable in `CONSTANTS`)
- **Chart data points**: 60 maximum (2 minutes at 2-second intervals)
- **Database cleanup**: Keeps last 7 days of hourly averages
- **Memory usage**: Buffers current hour of data in memory
- **WebSocket overhead**: Minimal, uses binary protocol

## License

MIT
