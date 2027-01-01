@echo off
rem Makes QuizNightPC.zip: the Windows version for other people's computers. It carries its own small Java, so nothing
rem has to be installed: unzip the folder and open "Quiz Night.cmd". (build-exe.cmd installs it on this laptop instead.)
setlocal
set "JAVA=C:\Program Files\Microsoft\jdk-17.0.21.21-hotspot\bin"
set "SRC=%~dp0"
set "OUT=%TEMP%\QuizNightZip"
set "APP=%OUT%\Quiz Night"

if exist "%OUT%" rmdir /s /q "%OUT%"
mkdir "%OUT%\classes" "%APP%"
"%JAVA%\javac.exe" -d "%OUT%\classes" "%SRC%server\RelayServer.java" "%SRC%desktop\QuizNightDesktop.java" || exit /b 1
"%JAVA%\jar.exe" --create --file "%APP%\quiznight.jar" --main-class QuizNightDesktop -C "%OUT%\classes" . || exit /b 1
"%JAVA%\jlink.exe" --add-modules java.desktop,java.net.http,jdk.httpserver,jdk.crypto.ec,jdk.crypto.mscapi --strip-debug --no-header-files --no-man-pages --compress=2 --output "%APP%\runtime" || exit /b 1
rem jlink's copies of the programs are unsigned; the same files in the JDK carry Microsoft's signature, which Windows trusts more
robocopy "%JAVA%" "%APP%\runtime\bin" *.exe *.dll /S /XL /IS /IT /NFL /NDL /NJH /NJS /NP >nul
robocopy "%SRC%web" "%APP%\web" /E /NFL /NDL /NJH /NJS /NP /XD update >nul
copy /y "%SRC%desktop\pc\*" "%APP%\" >nul || exit /b 1
if exist "%SRC%QuizNightPC.zip" del "%SRC%QuizNightPC.zip"
"%JAVA%\jar.exe" --create --no-manifest --file "%SRC%QuizNightPC.zip" -C "%OUT%" "Quiz Night" || exit /b 1
rmdir /s /q "%OUT%\classes"
echo Built "%SRC%QuizNightPC.zip"
