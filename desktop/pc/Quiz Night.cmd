@echo off
rem Starts Quiz Night. Keep this file in the same folder as "runtime" and "web".
start "" "%~dp0runtime\bin\javaw.exe" -Xmx256m -jar "%~dp0quiznight.jar"
