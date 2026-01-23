#!/bin/bash -e
# Build the OCR service as a standalone binary using PyInstaller.
# The resulting binary can be distributed and run without Python installed.
#
# Prerequisites:
#   pip install pyinstaller
#   pip install -r requirements.txt
#
# Output: dist/ocr-service (single-file executable)

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR"

echo "Building OCR service standalone binary..."

# Ensure PyInstaller is installed
if ! command -v pyinstaller &> /dev/null; then
    echo "Installing PyInstaller..."
    pip install pyinstaller
fi

# Clean previous builds
rm -rf build dist

# Build using the spec file
pyinstaller build-standalone.spec --clean

# Verify output
if [ -f "dist/ocr-service" ]; then
    echo ""
    echo "Build successful!"
    echo "Binary: $SCRIPT_DIR/dist/ocr-service"
    echo "Size: $(du -h dist/ocr-service | cut -f1)"
    echo ""
    echo "To test:"
    echo "  PORT=5015 ./dist/ocr-service"
    echo "  curl http://localhost:5015/health"
else
    echo "Build failed - binary not found" >&2
    exit 1
fi
