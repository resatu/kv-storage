#!/bin/bash

set -e

echo "🚀 Starting KV-Storage in Local Development Mode (No Docker)..."

# Colors for output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Check if pnpm is installed
if ! command -v pnpm &> /dev/null; then
    echo "📦 Installing pnpm..."
    npm install -g pnpm
fi

# Install dependencies if needed
if [ ! -d "node_modules" ] || [ ! -d "backend/node_modules" ] || [ ! -d "frontend/node_modules" ]; then
    echo -e "${YELLOW}📦 Installing dependencies...${NC}"
    pnpm install
fi

# Create data directory
mkdir -p data

# Start services
echo -e "${GREEN}🚀 Starting backend and frontend...${NC}"
pnpm dev

echo ""
echo -e "${GREEN}✅ Services are starting!${NC}"
echo ""
echo "📊 KV-Storage Dashboard: http://localhost:3000"
echo "🔌 Backend API: http://localhost:8080"
echo ""
echo "Press Ctrl+C to stop"