@echo off
rem Abre o Adota Ai no emulador Android: sobe a API, liga o emulador, instala o APK e abre o app.
rem Precisa do Android SDK em %LOCALAPPDATA%\Android\Sdk (o mesmo do Android Studio) e de um aparelho virtual.
setlocal
cd /d "%~dp0"
set "SDK=%LOCALAPPDATA%\Android\Sdk"
set "EMU=%SDK%\emulator\emulator.exe"
set "ADB=%SDK%\platform-tools\adb.exe"

if not exist "%EMU%" (
  echo Emulador nao encontrado em %SDK%
  echo Instale o Android Studio e crie um aparelho virtual em Device Manager.
  pause
  exit /b 1
)

rem Aparelho virtual: usa o Adota_Ai se existir, senao o primeiro da lista.
set "AVD="
set "PRIMEIRO="
for /f "delims=" %%a in ('"%EMU%" -list-avds') do (
  if "%%a"=="Adota_Ai" set "AVD=Adota_Ai"
  if not defined PRIMEIRO set "PRIMEIRO=%%a"
)
if not defined AVD set "AVD=%PRIMEIRO%"
if not defined AVD (
  echo Nenhum aparelho virtual criado. Crie um no Android Studio, em Device Manager.
  pause
  exit /b 1
)

rem API numa janela separada, se ainda nao estiver rodando na porta 3333.
netstat -ano | findstr /r /c:":3333 .*LISTENING" >nul || start "API Adota Ai" cmd /k npm run api

rem Emulador, se ainda nao estiver ligado.
"%ADB%" get-state >nul 2>&1 || (
  echo Ligando o emulador %AVD%...
  start "" "%EMU%" -avd %AVD% -camera-back emulated -camera-front emulated
)
"%ADB%" wait-for-device
echo Esperando o Android terminar de iniciar...
:espera
"%ADB%" shell getprop sys.boot_completed 2>nul | findstr "1" >nul || (timeout /t 3 >nul & goto espera)

echo Instalando o app...
"%ADB%" install -r "Adota-Ai.apk"
"%ADB%" shell monkey -p br.com.adotaai.app -c android.intent.category.LAUNCHER 1 >nul 2>&1
echo.
echo Pronto. O app usa a API em http://10.0.2.2:3333 (o computador, visto do emulador).
echo Pode fechar esta janela. Para desligar a API, feche a janela "API Adota Ai".
timeout /t 10
