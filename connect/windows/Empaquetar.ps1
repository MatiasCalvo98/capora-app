# Arma una distribución local sin credenciales ni certificados privados.
$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path "$PSScriptRoot\..").Path
$salida = Join-Path $raiz 'build'
$paquete = Join-Path $salida ('paquete-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$paquete\connect","$paquete\app\src\app" | Out-Null
Copy-Item -LiteralPath "$raiz\..\app\src\app\globals.css" -Destination "$paquete\app\src\app"
foreach($archivo in 'server.js','registro.js','enlace.js','red.js','estado.js','lector.js','index.html','panel.js','estilos.css','package.json','package-lock.json','README.md') {
  Copy-Item -LiteralPath "$raiz\$archivo" -Destination "$paquete\connect"
}
Push-Location "$paquete\connect"
try {
  npm.cmd ci --ignore-scripts --omit=dev --no-fund --no-audit --offline
  if($LASTEXITCODE -ne 0){ throw 'Primero ejecuta npm ci --ignore-scripts en connect.' }
} finally { Pop-Location }
$node = (Get-Command node.exe).Source
Copy-Item -LiteralPath $node -Destination "$paquete\connect"
$licencia = Join-Path (Split-Path $node) 'LICENSE'
if(Test-Path $licencia){ Copy-Item -LiteralPath $licencia -Destination "$paquete\connect\NODE-LICENSE.txt" }
foreach($archivo in 'Instalar.cmd','Instalar.ps1','Abrir.cmd','Detener.cmd','Detener.ps1','Abrir.ps1'){
  Copy-Item -LiteralPath "$PSScriptRoot\$archivo" -Destination $paquete
}
$zip=Join-Path $salida 'Capora-Connect-Windows.zip'
tar.exe -a -cf $zip -C $paquete .
if($LASTEXITCODE -ne 0){throw 'No se pudo armar el ZIP'}
Get-Item $zip | Select-Object FullName,Length
