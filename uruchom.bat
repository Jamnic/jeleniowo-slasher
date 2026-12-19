@echo off
chcp 65001 >nul
title Jeleniowo Slash
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Do gry na komputerze potrzebny jest Node.js: https://nodejs.org  ^(wersja LTS^)
  echo Po instalacji uruchom ten plik jeszcze raz.
  pause
  exit /b
)
node serwer.js %*
pause
