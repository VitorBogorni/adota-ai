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

rem Emulador, se ainda nao estiver ligado. Antes, calcula o tamanho da janela pela altura
rem da tela: sozinho, o emulador abre a janela cortada em notebook com zoom do Windows.
set "AVDDIR=%USERPROFILE%\.android\avd\%AVD%.avd"
"%ADB%" get-state >nul 2>&1 || (
  echo Ligando o emulador %AVD%...
  if exist "%AVDDIR%\config.ini" powershell -NoProfile -Command "$d=$env:AVDDIR; $c=Get-Content (Join-Path $d 'config.ini'); $w=[int](($c -match '^hw\.lcd\.width')[0] -split '=')[1]; $h=[int](($c -match '^hw\.lcd\.height')[0] -split '=')[1]; Add-Type -AssemblyName System.Windows.Forms; $a=[System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea; $e=[math]::Min(1.0, ($a.Height - 100) / $h); $x=[int](($a.Width - $w * $e) / 2); $f=Join-Path $d 'emulator-user.ini'; $r=@(); if (Test-Path $f) { $r=@(Get-Content $f | Where-Object { $_ -notmatch '^window\.' }) }; $s=$e.ToString('0.000', [Globalization.CultureInfo]::InvariantCulture); Set-Content $f (@(('window.x = ' + $x), 'window.y = 20', ('window.scale = ' + $s)) + $r)"
  start "" "%EMU%" -avd %AVD% -no-boot-anim -no-audio -camera-back emulated
)
"%ADB%" wait-for-device
echo Esperando o Android terminar de iniciar (a primeira vez demora uns minutos)...
:espera
"%ADB%" shell getprop sys.boot_completed 2>nul | findstr "1" >nul || (ping -n 4 127.0.0.1 >nul & goto espera)

echo Instalando o app...
"%ADB%" install -r "Adota-Ai.apk"
"%ADB%" shell monkey -p br.com.adotaai.app -c android.intent.category.LAUNCHER 1 >nul 2>&1
echo.
echo Pronto. O app usa a API do build (VITE_API_URL); sem ela, http://10.0.2.2:3333, o computador visto do emulador.
echo Pode fechar esta janela. Para desligar a API, feche a janela "API Adota Ai".
pause
