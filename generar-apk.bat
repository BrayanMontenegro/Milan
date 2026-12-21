@echo off
title Generador de APK - Milan IA
cd /d "%~dp0"
echo ====================================================
echo      GENERADOR DE APK - CLINICA MILAN IA
echo ====================================================
echo.
echo Selecciona el modo de compilacion:
echo   [1] En la Nube con Expo EAS (Recomendado - Rapido y sin instalar Android Studio)
echo   [2] Local en tu PC (Requiere Android Studio / SDK y Java instalados)
echo.
set /p opt="Opcion [1 o 2] (Por defecto 1): "
if "%opt%"=="" set opt=1

if "%opt%"=="1" (
    echo.
    echo ====================================================
    echo  Iniciando compilacion en la nube con Expo EAS...
    echo  Al finalizar, EAS te dara el enlace de descarga.
    echo ====================================================
    call npx eas-cli build -p android --profile preview
)

if "%opt%"=="2" (
    echo.
    echo ====================================================
    echo  Iniciando compilacion local (Archivo: Milan_IA.apk)...
    echo ====================================================
    call npx eas-cli build -p android --profile preview --local --output ./Milan_IA.apk
)

echo.
echo Proceso finalizado.
pause
