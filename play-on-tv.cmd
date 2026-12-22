@echo off
rem Quiz Night on any TV, with this laptop as the host: starts the game server here and opens the TV screen
rem full screen. Show the laptop on the TV with an HDMI cable, or wirelessly with Windows+K (Screen Mirroring).
rem Phones on the same Wi-Fi scan the QR code on screen.
setlocal
cd /d "%~dp0"
set "JAVA=C:\Program Files\Microsoft\jdk-17.0.21.21-hotspot\bin"
set "PORT=8090"

for /f "usebackq delims=" %%i in (`powershell -NoProfile -Command "$r = Get-NetRoute -DestinationPrefix '0.0.0.0/0' | Sort-Object RouteMetric | Select-Object -First 1; (Get-NetIPAddress -InterfaceIndex $r.InterfaceIndex -AddressFamily IPv4).IPAddress"`) do set "IP=%%i"
if "%IP%"=="" ( echo Not connected to a network: join the Wi-Fi first. & pause & exit /b 1 )

for /f "usebackq delims=" %%c in (`powershell -NoProfile -Command "$r = Get-NetRoute -DestinationPrefix '0.0.0.0/0' | Sort-Object RouteMetric | Select-Object -First 1; (Get-NetConnectionProfile -InterfaceIndex $r.InterfaceIndex).NetworkCategory"`) do set "CAT=%%c"
if /i "%CAT%"=="Public" (
  echo.
  echo  ** This Wi-Fi is set to "Public", so Windows blocks the phones. **
  echo     Settings opens now: click the Wi-Fi network, choose "Private network", then come back here.
  echo.
  start ms-settings:network-wifi
  pause
)

if not exist server\build mkdir server\build
"%JAVA%\javac.exe" -d server\build server\RelayServer.java || ( pause & exit /b 1 )
start "Quiz Night server (keep open)" /min "%JAVA%\java.exe" -cp server\build RelayServer web %PORT%

powershell -NoProfile -Command "for ($i = 0; $i -lt 40; $i++) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://localhost:%PORT%/healthz | Out-Null; exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1" || ( echo The game server did not start. & pause & exit /b 1 )

start "" "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe" --app=http://%IP%:%PORT%/tv/?mode=local --start-fullscreen --autoplay-policy=no-user-gesture-required

echo.
echo  Quiz Night is running.  Phones: same Wi-Fi, scan the QR code or open  http://%IP%:%PORT%
echo.
echo  To show it on the TV:  HDMI cable,  or press Windows+K and pick the TV (TV: Source / Screen Mirroring).
echo  Sound plays through the TV when mirroring or over HDMI.  F11 leaves full screen.
echo  To stop: close the game window and the "Quiz Night server" window.
echo.
pause
