#!/bin/bash
# Stop both backend and frontend for the Budget Tracker

echo "Stopping Budget Tracker..."

# Kill by PIDs if we saved them
if [ -f /tmp/budget-tracker.pids ]; then
  while read pid; do
    kill "$pid" 2>/dev/null && echo "Stopped process $pid"
  done < /tmp/budget-tracker.pids
  rm /tmp/budget-tracker.pids
fi

# Fallback: kill by port
lsof -ti:8080 | xargs kill -9 2>/dev/null && echo "Stopped backend (port 8080)"
lsof -ti:5173 | xargs kill -9 2>/dev/null && echo "Stopped frontend (port 5173)"

echo "Budget Tracker stopped."
