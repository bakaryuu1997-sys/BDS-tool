@echo off
rem BDS Tools — may chu du phong tren may Long (http://localhost:8787)
rem Bam dup file nay de bat. Dong cua so = tat may chu.
cd /d "%~dp0"
title BDS Tools - may chu local (http://localhost:8787)
node --no-warnings server.mjs
pause
