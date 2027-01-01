@echo off
rem Starts Loupe and opens its window. Closing the window stops Loupe.
rem Needs a built app first: npm run build -w apps/loupe-web (run from the repo root).
cd /d "%~dp0"
node scripts\launch.mjs
