param([string]$Sitio='http://127.0.0.1:3275')
# Arma una distribución por usuario sin credenciales ni certificados privados.
$ErrorActionPreference = 'Stop'
$uri = [Uri]$Sitio
if (!$uri.IsAbsoluteUri -or $uri.UserInfo -or $uri.PathAndQuery -ne '/' -or $uri.Fragment -or
    ($uri.Scheme -ne 'https' -and $Sitio -ne 'http://127.0.0.1:3275')) {throw 'Se requiere un origen HTTPS o la preview local.'}
if ((node -p "process.arch") -ne 'x64') { throw 'Se requiere Node x64.' }
$compiler = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Drawing
$raiz = (Resolve-Path "$PSScriptRoot\..").Path
$salida = Join-Path $raiz 'build'
$paquete = Join-Path $salida ('paquete-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$paquete\connect","$paquete\app\src\app","$paquete\app\src\lib" | Out-Null
Copy-Item -LiteralPath "$raiz\..\app\src\lib\avisos-bambu.mjs" -Destination "$paquete\app\src\lib"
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
$ver = node -p "process.version"
$licencia = Join-Path (Split-Path $node) 'LICENSE'
if(!(Test-Path $licencia)){ $licencia = Join-Path $salida "LICENSE-$ver.txt" }
if(!(Test-Path $licencia)){throw "Falta la licencia de Node $ver en $licencia"}
Copy-Item -LiteralPath $licencia -Destination "$paquete\connect\NODE-LICENSE.txt"
[IO.File]::WriteAllText("$paquete\connect\destino.txt",$uri.GetLeftPart([UriPartial]::Authority))

# Recrear el icono de la aplicación a partir de los rectángulos de icon.svg.
[xml]$svg = Get-Content -LiteralPath "$raiz\..\app\src\app\icon.svg" -Raw -Encoding UTF8
$bmp = New-Object System.Drawing.Bitmap(48,48)
$g = [Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.Clear([Drawing.ColorTranslator]::FromHtml('#121019'))
foreach($rect in $svg.svg.rect) {
  if($rect.fill -notlike '#*'){continue}
  $pincel=New-Object Drawing.SolidBrush([Drawing.ColorTranslator]::FromHtml($rect.fill))
  $g.FillRectangle($pincel,[single]$rect.x,[single]$rect.y,[single]$rect.width,[single]$rect.height)
  $pincel.Dispose()
}
$ico = Join-Path $salida 'Capora.ico'
$stream=[IO.File]::Create($ico)
try { [Drawing.Icon]::FromHandle($bmp.GetHicon()).Save($stream) }
finally { $stream.Dispose(); $g.Dispose(); $bmp.Dispose() }
$opciones=@('/nologo','/target:winexe','/codepage:65001','/platform:x64','/optimize+',"/win32icon:$ico")
& $compiler @opciones "/out:$paquete\CaporaConnect.exe" "$PSScriptRoot\Monitor.cs"
if($LASTEXITCODE){throw 'No se pudo compilar el monitor.'}
$zip="$paquete.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($paquete,$zip)
$exe=Join-Path $salida 'Capora-Connect.exe'
& $compiler @opciones "/out:$exe" "/resource:$zip,programa.zip" '/r:System.IO.Compression.dll' '/r:System.IO.Compression.FileSystem.dll' '/main:Instalador' "$PSScriptRoot\Monitor.cs" "$PSScriptRoot\Instalador.cs"
if($LASTEXITCODE){throw 'No se pudo compilar el instalador.'}
$publica=Join-Path $raiz '..\app\public\descargas'
if($uri.Scheme -eq 'http'){
  New-Item -ItemType Directory -Force -Path $publica | Out-Null
  Copy-Item -LiteralPath $exe -Destination $publica -Force
}
Get-FileHash $exe -Algorithm SHA256
