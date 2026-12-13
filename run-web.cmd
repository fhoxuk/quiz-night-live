@echo off
rem Runs the Quiz Night web relay (rooms + online play) on this PC. TV screen: http://localhost:8090/tv/
rem Optional: run-web.cmd <port>
setlocal
set "JAVA=C:\Program Files\Microsoft\jdk-17.0.21.21-hotspot\bin"
set "P=%~1"
if "%P%"=="" set "P=8090"
cd /d "%~dp0"
if not exist server\build mkdir server\build
"%JAVA%\javac.exe" -d server\build server\RelayServer.java || exit /b 1
"%JAVA%\java.exe" -cp server\build RelayServer web %P%
