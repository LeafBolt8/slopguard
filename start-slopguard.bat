@echo off
cd /d "%~dp0"
npx tsx src/cli/index.ts ui --port 3009
