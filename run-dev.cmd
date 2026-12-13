@echo off
rem Runs the game server on this PC for testing. TV screen: http://localhost:8080/tv/
setlocal
set "JAVA=C:\Program Files\Microsoft\jdk-17.0.21.21-hotspot\bin"
cd /d "%~dp0"
if not exist dev\build mkdir dev\build
"%JAVA%\javac.exe" -d dev\build android\app\src\main\java\live\quiznight\tv\GameServer.java dev\DevServer.java || exit /b 1
"%JAVA%\java.exe" -cp dev\build DevServer web 8080
