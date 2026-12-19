@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo   نظام الاستصلاح الزراعي - تشغيل محلي
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [خطأ] Node.js غير مثبت على هذا الجهاز.
  echo حمّله من: https://nodejs.org
  echo.
  if exist "index.html" (
    echo سيتم فتح index.html إن وُجد...
    start "" "index.html"
  )
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo جاري تثبيت الاعتماديات لأول مرة...
  call npm install
  if errorlevel 1 (
    echo فشل تثبيت الاعتماديات.
    pause
    exit /b 1
  )
)

echo جاري تجهيز النسخة المحلية (بدون سيرفر)...
call npm run build:local
if errorlevel 1 (
  echo فشل تجهيز النسخة المحلية.
  pause
  exit /b 1
)

echo.
echo تم التجهيز. سيتم فتح الملف الرئيسي الآن...
start "" "%~dp0index.html"
echo.
echo يمكنك لاحقاً فتح الملف مباشرة:
echo   index.html
echo.
pause
