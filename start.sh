#!/bin/bash
# Start both backend and frontend for the Budget Tracker

echo "Starting Budget Tracker..."
echo ""

# Start backend in background
echo "Starting backend (Spring Boot on port 8080)..."
cd "$(dirname "$0")"
./mvnw spring-boot:run > /tmp/budget-backend.log 2>&1 &
BACKEND_PID=$!
echo "Backend PID: $BACKEND_PID"

# Wait for backend to be ready
echo "Waiting for backend to start..."
for i in {1..30}; do
  if curl -s http://localhost:8080/api/auth/login > /dev/null 2>&1; then
    echo "Backend is ready!"
    break
  fi
  sleep 1
done

# Start frontend in background
echo "Starting frontend (Vite on port 5173)..."
cd frontend
PATH="/opt/homebrew/bin:$PATH" npm run dev > /tmp/budget-frontend.log 2>&1 &
FRONTEND_PID=$!
echo "Frontend PID: $FRONTEND_PID"

# Save PIDs so we can stop them later
echo "$BACKEND_PID" > /tmp/budget-tracker.pids
echo "$FRONTEND_PID" >> /tmp/budget-tracker.pids

echo ""
echo "Budget Tracker is running!"
echo "  Frontend: http://localhost:5173"
echo "  Backend:  http://localhost:8080"
echo ""
echo "Logs:"
echo "  Backend:  tail -f /tmp/budget-backend.log"
echo "  Frontend: tail -f /tmp/budget-frontend.log"
echo ""
echo "To stop: ./stop.sh"
