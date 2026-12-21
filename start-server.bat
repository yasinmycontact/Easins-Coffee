@echo off
cd /d "D:\Project\coffee-shop"
echo Starting Local Coffee Shop server at http://localhost:3000/ ...
start "" http://localhost:3000/
"D:\note js\node.EXE" server.js
pause
