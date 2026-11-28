@echo off
setlocal
cd /d "%~dp0"
title Subir CT Manager DEMO para o GitHub
set "REPO=https://github.com/nillira/CT-Manager-Demo.git"

echo.
echo ===============================================
echo   CT Manager DEMO - enviar para o GitHub
echo   Repositorio: %REPO%
echo ===============================================
echo.

where git >nul 2>nul
if errorlevel 1 goto sem_git

if exist ".git" goto tem_repo
echo Iniciando o repositorio nesta pasta...
git init
if errorlevel 1 goto erro
:tem_repo
git branch -M main

git remote get-url origin >nul 2>nul
if errorlevel 1 goto add_remoto
git remote set-url origin %REPO%
goto remoto_ok
:add_remoto
git remote add origin %REPO%
:remoto_ok

git config user.name >nul 2>nul
if not errorlevel 1 goto tem_nome
set /p NOME=Seu nome para o historico do Git: 
git config user.name "%NOME%"
:tem_nome
git config user.email >nul 2>nul
if not errorlevel 1 goto tem_email
set /p EMAIL=Seu e-mail do GitHub: 
git config user.email "%EMAIL%"
:tem_email

git add -A

rem --- seguranca: o banco de dados dos alunos e senhas NUNCA podem subir ---
git diff --cached --name-only | findstr /i /r "\.db$ \.db-wal$ \.db-shm$ \.sqlite$ ^\.env$" >nul
if errorlevel 1 goto seguro
echo.
echo ATENCAO: arquivos do banco de dados ou .env estavam na lista de envio.
echo Cancelei para proteger os dados dos alunos. Nada foi enviado.
git reset >nul 2>nul
goto fim_erro
:seguro

git diff --cached --quiet
if not errorlevel 1 goto sem_mudancas
set "MSG="
set /p MSG=Descreva a atualizacao (Enter para usar a data): 
if "%MSG%"=="" set "MSG=Atualizacao %date% %time:~0,5%"
git commit -m "%MSG%"
if errorlevel 1 goto erro
goto enviar
:sem_mudancas
echo Nenhuma alteracao nova para salvar. Vou apenas tentar enviar.

:enviar
echo.
echo Enviando para o GitHub... se abrir uma janela do navegador, entre na sua conta.
git push -u origin main
if errorlevel 1 goto falha_push

echo.
echo ===============================================
echo   PRONTO! Codigo enviado para o GitHub.
echo   Se o Railway estiver ligado a este repositorio,
echo   ele atualiza o site sozinho em alguns minutos.
echo ===============================================
echo.
pause
exit /b 0

:sem_git
echo O Git nao esta instalado neste computador.
echo Vou abrir a pagina de download. Instale (so clicar em Next) e rode este arquivo de novo.
start https://git-scm.com/download/win
goto fim_erro

:falha_push
echo.
echo NAO FOI POSSIVEL ENVIAR. Causas mais comuns:
echo  - Login do GitHub nao concluido: rode de novo e entre na conta na janela que abrir.
echo    Se pedir senha, use um Personal Access Token (GitHub - Settings - Developer settings).
echo  - O repositorio no GitHub ja tem arquivos que voce nao tem aqui (ex.: um README criado la).
echo    Nesse caso me chame para ajudar, nao use push forcado para nao perder nada.
goto fim_erro

:erro
echo.
echo Ocorreu um erro. Leia a mensagem acima.

:fim_erro
echo.
pause
exit /b 1
