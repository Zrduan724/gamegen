#!/bin/bash

echo ""
echo "╔══════════════════════════════════════════════════════════╗"
echo "�?        AI Game Generator Platform                       �?
echo "╚══════════════════════════════════════════════════════════╝"
echo ""

# Check if node_modules exists
if [ ! -d "node_modules" ]; then
    echo "Installing dependencies..."
    npm install
    if [ $? -ne 0 ]; then
        echo "Failed to install dependencies!"
        exit 1
    fi
fi

echo "Starting servers..."
echo ""
echo "Backend will be available at: http://localhost:3000"
echo "Frontend will be available at: http://localhost:5173"
echo ""

# Start both servers
npm run dev
