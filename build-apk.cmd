@echo off
rem Builds QuizNightLive.apk (Google TV app) from the android\ project + web\ game files.
setlocal
set "JAVA_HOME=C:\Program Files\Microsoft\jdk-17.0.21.21-hotspot"
set "PATH=%JAVA_HOME%\bin;%PATH%"
cd /d "%~dp0android"
call "%LOCALAPPDATA%\Android\gradle-8.9\bin\gradle.bat" assembleRelease --no-daemon -q || (echo BUILD FAILED & exit /b 1)
copy /y "app\build\outputs\apk\release\app-release.apk" "%~dp0QuizNightLive.apk" >nul
echo Built %~dp0QuizNightLive.apk
