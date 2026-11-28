@echo off
chcp 65001 >nul
cd /d "%~dp0"
title CT Manager - DEMONSTRACAO
where node >nul 2>&1
if errorlevel 1 goto sem_node
node -e "process.exit(+process.versions.node.split('.')[0] >= 22 ? 0 : 1)"
if errorlevel 1 goto sem_node
echo.
echo  Abrindo o CT Manager (demonstracao)... em instantes o navegador abre.
echo  Para encerrar, feche esta janela.
echo.
start "" "http://localhost:3000"
node --disable-warning=ExperimentalWarning iniciar-demo.js
pause
exit /b 0
:sem_node
echo.
echo  Instale o Node.js 22 ou superior em https://nodejs.org e execute este arquivo novamente.
echo.
start https://nodejs.org
pause
exit /b 1
