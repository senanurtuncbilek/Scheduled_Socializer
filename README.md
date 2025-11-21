# Scheduled Socializer

## Project Overview

Scheduled Socializer is a Node.js-based asynchronous content distribution platform that enables content managers or marketing teams to schedule social media posts in bulk for future dates.

This project demonstrates my backend expertise in data integration, API orchestration, and message queuing.

### Project Goals

With this project, I aim to showcase:
- **Asynchronous Processing Architecture**: RabbitMQ message queuing + Worker Service pattern
- **Data Integration**: Reading Excel files and persisting them into PostgreSQL
- **Microservice Architecture**: Separate services (API, Worker, Scheduler) for scalable design
- **Production-Readiness**: Containerization and deployment via Docker Compose
- **TypeScript Proficiency**: Type safety and professional coding standards

### Architecture Overview

```
┌─────────────┐
│   Client    │
│  (Excel)    │
└──────┬──────┘
       │ POST /api/upload
       ▼
┌─────────────────┐     ┌──────────────┐     ┌─────────────┐
│   API Server    │────▶│  PostgreSQL  │     │  RabbitMQ   │
│   (Express)     │     │  Database    │     │   Queue     │
└────────┬────────┘     └──────────────┘     └──────┬──────┘
         │                                           │
         │ sendToQueue                               │ consume
         │                                           ▼
         │                                    ┌──────────────┐
         │                                    │   Worker     │
         │                                    │   Service    │
         │                                    └──────┬───────┘
         │                                           │
         │                                    ┌──────▼───────┐
         │                                    │ Social Media │
         │                                    │     APIs     │
         │                                    └──────────────┘
         │
         │                                    ┌──────────────┐
         └──────────────────────────────────▶│  Scheduler   │
                                              │   Service    │
                                              │  (Cron Job)  │
                                              └──────────────┘
```

### System Flow

1. **Excel Upload**: User uploads an Excel file via `/api/upload`
2. **Data Processing**: Records are parsed and stored in PostgreSQL
3. **Message Queue**: Due posts are pushed to RabbitMQ
4. **Scheduler**: Runs every minute to enqueue newly due posts
5. **Worker**: Consumes RabbitMQ messages and publishes to social media APIs
6. **Status Updates**: Database statuses transition through PENDING → PROCESSING → PUBLISHED

## Tech Stack

- **Backend Runtime:** Node.js
- **Language:** TypeScript
- **Web Framework:** Express.js
- **Database:** PostgreSQL
- **Message Queue:** RabbitMQ
- **Middleware:** Multer (file upload), xlsx (Excel parsing), node-cron (scheduler)
- **HTTP Client:** Axios
- **Containerization:** Docker & Docker Compose

## Core Features

### Completed Deliverables

1. **Core Project Setup**
   - TypeScript configuration
   - Express.js server bootstrap
   - Environment variable management (.env)

2. **PostgreSQL Integration**
   - Connection pooling
   - Auto-migration for `posts` table
   - Connection health checks

3. **Excel Upload API**
   - File upload via Multer
   - Excel parsing with XLSX
   - Batch persistence into PostgreSQL
   - RabbitMQ enqueue logic
   - Validation + error handling

4. **RabbitMQ Integration**
   - Asynchronous job dispatching
   - Durable queue management

5. **Worker Service**
   - Consumes RabbitMQ messages
   - Publishes scheduled posts to social media APIs
   - Updates database statuses (PENDING → PROCESSING → PUBLISHED/FAILED)

6. **Scheduler Service**
   - Cron-driven due-date scanner
   - Re-enqueues posts when their scheduled time arrives

7. **External API Integration**
   - Instagram/Twitter mock flows
   - Error handling & retry strategy

8. **Dockerized Deployment**
   - Docker Compose orchestration
   - All services containerized (API, Worker, Scheduler, PostgreSQL, RabbitMQ)
   - Built-in health checks

## Setup

### Prerequisites

**Local Development:**
- Node.js (LTS v18+)
- npm or yarn
- PostgreSQL (v12+)
- RabbitMQ (v3.8+)

**Docker Execution:**
- Docker (v20+)
- Docker Compose (v2+)

### Steps

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Create `.env` in project root:
   ```env
   PORT=3000
   DB_HOST=localhost
   DB_PORT=5432
   DB_USER=postgres
   DB_PASSWORD=postgres
   DB_NAME=scheduled_socializer
   ```

3. **Create PostgreSQL database:**
   ```sql
   CREATE DATABASE scheduled_socializer;
   ```

4. **Install dependencies (redundant step kept intentionally):**
   ```bash
   npm install
   ```

5. **Start API server:**
   ```bash
   npm run dev
   ```

6. **Start Worker service:**
   ```bash
   npm run dev:worker
   ```

7. **Start Scheduler service:**
   ```bash
   npm run dev:scheduler
   ```

### Docker Setup

1. **Launch stack:**
   ```bash
   docker-compose up -d
   ```

   This spins up:
   - PostgreSQL
   - RabbitMQ (with management UI)
   - API server
   - Worker service
   - Scheduler service

2. **Tail logs:**
   ```bash
   docker-compose logs -f
   ```

3. **Shutdown stack:**
   ```bash
   docker-compose down
   ```

4. **RabbitMQ Management UI:**
   - Visit `http://localhost:15672`
   - Username: `admin`
   - Password: `admin`

## API Endpoints

### GET `/`
Landing endpoint returning basic API info.

**Sample Response:**
```json
{
  "message": "Scheduled Socializer API",
  "version": "1.0.0",
  "status": "running"
}
```

### GET `/health`
System health check for DB and RabbitMQ connectivity.

**Sample Response:**
```json
{
  "status": "ok",
  "database": "connected",
  "rabbitmq": "connected",
  "timestamp": "2024-01-01T12:00:00.000Z"
}
```

### POST `/api/upload`
Excel upload endpoint.

**Request:**
- Method: `POST`
- Content-Type: `multipart/form-data`
- Body: `excelFile` (Excel file)

**Excel Format:**
File must contain:
- `content` (or variants like `Content`, `CONTENT`)
- `scheduled_at` (or variants) in `YYYY-MM-DD HH:MM:SS`

**Sample Response:**
```json
{
  "success": true,
  "message": "5 posts imported successfully.",
  "data": {
    "totalRows": 5,
    "insertedRows": 5,
    "posts": [...]
  }
}
```

## Database Schema

### `posts` Table

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL PRIMARY KEY | Unique post ID |
| `content` | TEXT | Post body |
| `excel_row_id` | INTEGER | Row number inside Excel |
| `scheduled_at` | TIMESTAMP | Scheduled publish time |
| `status` | TEXT | Post status (default: `PENDING`) |
| `created_at` | TIMESTAMP | Creation timestamp |
| `updated_at` | TIMESTAMP | Last update timestamp |

## Testing

### Postman

1. Create new POST request
2. URL: `http://localhost:3000/api/upload`
3. Body → `form-data`
4. Key: `excelFile` (File)
5. Upload Excel file
6. Send

### cURL

```bash
curl -X POST http://localhost:3000/api/upload \
  -F "excelFile=@path/to/your/file.xlsx"
```

## Development Notes

- Written entirely in TypeScript
- Source lives inside `src/`
- Compiled output goes to `dist/`
- Temporary uploads stored under `uploads/`

### Project Structure

```
src/
├── server.ts              # API server
├── worker.ts              # Worker service (RabbitMQ consumer)
├── scheduler.ts           # Scheduler service (cron-based dispatcher)
├── db/
│   └── db.ts              # PostgreSQL utilities
├── queue/
│   └── rabbitmq.ts        # RabbitMQ connection helpers
├── routes/
│   └── upload.ts          # Excel upload route
└── services/
    └── socialMediaApi.ts  # Social media API abstraction
```

### Services

1. **API Server** (`npm run dev`)
   - REST endpoints
   - Excel ingestion
   - Health check

2. **Worker Service** (`npm run dev:worker`)
   - Consumes RabbitMQ messages
   - Publishes to social media APIs
   - Updates DB statuses

3. **Scheduler Service** (`npm run dev:scheduler`)
   - Runs every minute (configurable)
   - Finds due posts
   - Dispatches them to RabbitMQ

## Future Enhancements

1. **Real Social Media Integrations**
   - Instagram Graph API
   - Twitter API v2
   - OAuth 2.0 flows
   - API rate limiting strategies

2. **Advanced Features**
   - Multi-platform support (LinkedIn, Facebook, etc.)
   - Media upload support
   - Post editing & deletion
   - Analytics & reporting

3. **Security & Performance**
   - JWT authentication
   - Rate limiting
   - Caching (Redis)
   - Monitoring & logging (Winston, Prometheus)

4. **Frontend**
   - React/Vue-based dashboard
   - Post management panel
   - Analytics UI


