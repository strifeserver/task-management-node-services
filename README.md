# Task Management Microservice - Node.js / Express

This repository contains the Node.js microservice for the Task Management Platform. It handles asynchronous jobs, email notifications, data analytics, exports, and scheduled cron jobs.

## 🚀 Key Features
* **WebSocket Server**: Powered by Socket.io, broadcasting real-time task updates (`task_created`, `task_updated`, `task_deleted`) to connected clients.
* **Scoped Room Broadcasting**: Channels events into team-specific rooms (`team_{team_id}`) so clients only receive events for scoped teams.
* **Cron Job Engine**: Periodically executes background reminders (deadline notices, daily digests, etc.).
* **Data Streams**: Streams CSV/PDF exports out to the frontend client.

## Requirements
- Node.js v18+
- npm or yarn

## Local Setup Instructions

1. **Clone the repository**
   ```bash
   git clone https://github.com/your-username/task-management-node-services.git
   cd task-management-node-services
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

3. **Environment Setup**
   Copy the example env file and fill in your details:
   ```bash
   cp .env.example .env
   ```
   *Make sure `LARAVEL_API_URL` points to your Laravel instance (e.g., `http://localhost:8000` locally).*

4. **Start the Local Server**
   ```bash
   npm run dev
   # or
   npm start
   ```
   The service will run on `http://localhost:3000`.

## Architecture Note
This service purposefully does **not** connect to the database directly. It communicates with the Laravel API via HTTP to fetch data, enforcing a strict separation of concerns where Laravel owns the database schema.

## Deployment Strategy
This service is intended to be deployed as a Web Service on **Render**. Render was chosen for its native Node.js support, robust background process handling (crucial for our Cron Jobs), and seamless networking with the Laravel backend.
