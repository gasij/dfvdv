#!/bin/bash

# Crypto Analyzer Scheduler Installation Script

echo "Installing Crypto Analyzer Scheduler..."

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    echo "Please run as root (use sudo)"
    exit 1
fi

# Get the current directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_FILE="$SCRIPT_DIR/crypto-analyzer-scheduler.service"

# Check if service file exists
if [ ! -f "$SERVICE_FILE" ]; then
    echo "Error: Service file not found at $SERVICE_FILE"
    exit 1
fi

# Copy service file to systemd directory
echo "Copying service file to /etc/systemd/system/"
cp "$SERVICE_FILE" /etc/systemd/system/

# Update the WorkingDirectory in the service file
sed -i "s|WorkingDirectory=.*|WorkingDirectory=$SCRIPT_DIR|g" /etc/systemd/system/crypto-analyzer-scheduler.service

# Reload systemd
echo "Reloading systemd daemon..."
systemctl daemon-reload

# Enable the service
echo "Enabling crypto-analyzer-scheduler service..."
systemctl enable crypto-analyzer-scheduler

# Start the service
echo "Starting crypto-analyzer-scheduler service..."
systemctl start crypto-analyzer-scheduler

# Check status
echo "Checking service status..."
systemctl status crypto-analyzer-scheduler --no-pager

echo ""
echo "Installation complete!"
echo ""
echo "Useful commands:"
echo "  sudo systemctl status crypto-analyzer-scheduler    # Check status"
echo "  sudo systemctl start crypto-analyzer-scheduler     # Start service"
echo "  sudo systemctl stop crypto-analyzer-scheduler      # Stop service"
echo "  sudo systemctl restart crypto-analyzer-scheduler   # Restart service"
echo "  sudo journalctl -u crypto-analyzer-scheduler -f    # View logs"
echo "  sudo systemctl disable crypto-analyzer-scheduler   # Disable auto-start"
