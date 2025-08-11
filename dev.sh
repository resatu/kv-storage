#!/bin/bash

set -e

echo "🚀 Starting KV-Storage Development Environment..."

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed (try both commands)
if command -v docker-compose &> /dev/null; then
    DOCKER_COMPOSE="docker-compose"
elif docker compose version &> /dev/null 2>&1; then
    DOCKER_COMPOSE="docker compose"
else
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# Check if pnpm is installed locally
if ! command -v pnpm &> /dev/null; then
    echo "📦 Installing pnpm..."
    npm install -g pnpm
fi

# Install dependencies if node_modules doesn't exist
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    pnpm install
fi

# Create data directory if it doesn't exist
mkdir -p data

# Stop any existing containers
echo -e "${YELLOW}🛑 Stopping existing containers...${NC}"
./stop.sh 2>/dev/null || true

# Build and start with Docker Compose
echo -e "${GREEN}🏗️  Building Docker images...${NC}"
$DOCKER_COMPOSE build

echo -e "${GREEN}🚀 Starting services...${NC}"
$DOCKER_COMPOSE up -d

# Wait for services to be ready
echo -e "${YELLOW}⏳ Waiting for services to be ready...${NC}"
sleep 5

# Check if services are running
if $DOCKER_COMPOSE ps | grep -q "Up"; then
    echo -e "${GREEN}✅ Services are running!${NC}"
    echo ""
    echo "📊 KV-Storage Dashboard: http://localhost:3000"
    echo "🔌 Backend API: http://localhost:8080"
    echo ""
    echo "📝 View logs: $DOCKER_COMPOSE logs -f"
    echo "🛑 Stop services: ./stop.sh"
else
    echo "❌ Failed to start services. Check logs with: $DOCKER_COMPOSE logs"
    exit 1
fi