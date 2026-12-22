@echo off
rem Installs the "Quiz Night" desktop app (this laptop hosts the game; show it on any TV with HDMI or Windows+K) and
rem puts a "Quiz Night" shortcut on the desktop and in the Start menu. The app goes to %LOCALAPPDATA%\Programs\Quiz Night.
rem The shortcut starts Microsoft's signed javaw.exe (from the JDK), so Windows Smart App Control lets it run; a
rem home-made .exe would be blocked as unsigned.
setlocal
set "JAVA=C:\Program Files\Microsoft\jdk-17.0.21.21-hotspot\bin"
set "SRC=%~dp0"
set "OUT=%LOCALAPPDATA%\QuizNightBuild"
set "APP=%LOCALAPPDATA%\Programs\Quiz Night"

if exist "%OUT%" rmdir /s /q "%OUT%"
mkdir "%OUT%\classes"
"%JAVA%\javac.exe" -d "%OUT%\classes" "%SRC%server\RelayServer.java" "%SRC%desktop\QuizNightDesktop.java" || exit /b 1

if exist "%APP%" rmdir /s /q "%APP%"
mkdir "%APP%"
"%JAVA%\jar.exe" --create --file "%APP%\quiznight.jar" --main-class QuizNightDesktop -C "%OUT%\classes" . || exit /b 1
robocopy "%SRC%web" "%APP%\web" /E /NFL /NDL /NJH /NJS /NP /XD update >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%SRC%desktop\make-icon.ps1" "%SRC%web\img\icon.png" "%APP%\QuizNight.ico" || exit /b 1

powershell -NoProfile -Command "$sh = New-Object -ComObject WScript.Shell; foreach ($dir in [Environment]::GetFolderPath('Desktop'), [Environment]::GetFolderPath('Programs')) { $s = $sh.CreateShortcut($dir + '\Quiz Night.lnk'); $s.TargetPath = '%JAVA%\javaw.exe'; $s.Arguments = '-Xmx256m -jar \"%APP%\quiznight.jar\"'; $s.WorkingDirectory = '%APP%'; $s.IconLocation = '%APP%\QuizNight.ico,0'; $s.Description = 'Play Quiz Night on the TV'; $s.Save() }"
echo Installed "%APP%" and put a "Quiz Night" shortcut on the desktop and in the Start menu.
