@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" goto fail
if not exist "node_modules\.bin\electron-builder.cmd" goto fail
if not exist "models\random_forest.joblib" goto fail
if not exist "node_modules\three\build\three.module.js" goto fail
.venv\Scripts\python.exe -m pip install pyinstaller
if errorlevel 1 goto fail
.venv\Scripts\python.exe -c "from machine_learning.inference import metrics,predict; m=metrics(); print(predict({'source':'simulation','features':dict(zip(m['features'],[0]*len(m['features'])))}))"
if errorlevel 1 goto fail
.venv\Scripts\python.exe -m PyInstaller --noconfirm --clean --onedir --name MotorGuardBackend --paths . --distpath backend-dist --workpath backend-build --add-data "models:models" --add-data "evaluation:evaluation" --collect-submodules sklearn --hidden-import serial.tools.list_ports --hidden-import machine_learning.inference backend\server.py
if errorlevel 1 goto fail
call node_modules\.bin\electron-builder.cmd --config team-builder.json --win nsis --x64
if errorlevel 1 goto fail
echo Build completed. Test the installer in dist-team before sharing.
exit /b 0
:fail
echo Build failed. Review the first error above; do not distribute a partial build.
exit /b 1
