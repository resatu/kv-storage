#!/bin/bash

echo "🛑 Stopping KV-Storage services..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
NC='\033[0m'

# Detect Docker Compose command
if command -v docker-compose &> /dev/null; then
    DOCKER_COMPOSE="docker-compose"
elif docker compose version &> /dev/null 2>&1; then
    DOCKER_COMPOSE="docker compose"
else
    echo "ℹ️  Docker Compose not found"
    exit 0
fi

# Check if Docker Compose is running
if $DOCKER_COMPOSE ps 2>/dev/null | grep -q "Up"; then
    echo -e "${RED}📦 Stopping containers...${NC}"
    $DOCKER_COMPOSE down
    
    # Optional: Remove volumes (uncomment if needed)
    # $DOCKER_COMPOSE down -v
    
    echo -e "${GREEN}✅ All services stopped${NC}"
else
    echo "ℹ️  No running services found"
fi

# Optional: Clean up data directory (uncomment if needed)
# echo "🧹 Cleaning up data directory..."
# rm -rf data/*

echo "👋 Goodbye!"