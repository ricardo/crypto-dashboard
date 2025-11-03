# Able Crypto Exchange Rate Dashboard

Real-time cryptocurrency exchange rate dashboard with chartjs, WebSocket streaming and hourly averages.

![Crypto Dashboard](https://github.com/user-attachments/assets/a375c219-4f13-41f3-9e42-92161908077c)

## Setup Instructions

### 1. Get your Finnhub API key

Register at https://finnhub.io/register and copy your API key.

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and add your API key:
```
FINNHUB_API_KEY=your_actual_api_key_here
```

### 3. Start the application

**Production:**
```bash
docker-compose up --build
```

**Development (with hot reload):**
```bash
docker-compose -f docker-compose.dev.yml up --build
```

### 4. Access the dashboard

Open http://localhost:5173 in your browser.


## Running tests

**Backend tests:**
```bash
cd backend
npm install
npm test
```

**Frontend tests:**
```bash
cd frontend
npm install
npm test
```
