param(
  [string]$Sitio='http://127.0.0.1:3275',
  [ValidatePattern('^[a-fA-F0-9]{40}$')][string]$Huella,
  [switch]$Msix,
  [switch]$DescargaDirecta,
  [string]$Identidad,
  [string]$Editor,
  [string]$NombreEditor,
  [version]$VersionTienda='1.0.0.0'
)
# Arma una distribución por usuario sin credenciales ni certificados privados.
$ErrorActionPreference = 'Stop'
$uri = [Uri]$Sitio
if (!$uri.IsAbsoluteUri -or $uri.UserInfo -or $uri.PathAndQuery -ne '/' -or $uri.Fragment -or
    ($uri.Scheme -ne 'https' -and $Sitio -ne 'http://127.0.0.1:3275')) {throw 'Se requiere un origen HTTPS o la preview local.'}
if ((node -p "process.arch") -ne 'x64') { throw 'Se requiere Node x64.' }
$local = $uri.Scheme -eq 'http'
$firmar = $PSBoundParameters.ContainsKey('Huella')
if ($DescargaDirecta -and ($Msix -or $Sitio -cne 'https://capora-app.vercel.app')) {
  throw 'La descarga directa requiere el EXE con el destino HTTPS de Capora.'
}
if ($Msix) {
  if ($firmar -or $local -or $uri.IsLoopback) { throw 'Para la tienda usa -Sitio HTTPS sin -Huella.' }
  if ($VersionTienda.Major -lt 1 -or $VersionTienda.Revision -ne 0 -or
      [Math]::Max($VersionTienda.Major,[Math]::Max($VersionTienda.Minor,$VersionTienda.Build)) -gt 65535) {
    throw 'La version MSIX debe tener cuatro componentes y comenzar en 1 o mas y terminar en 0.'
  }
  if ($Identidad -or $Editor -or $NombreEditor) {
    if ($Identidad -notmatch '^[a-zA-Z0-9.-]{3,50}$' -or $Editor -notmatch '^CN=.+' -or [string]::IsNullOrWhiteSpace($NombreEditor)) {
      throw 'Copia los tres valores de identidad de Partner Center.'
    }
  }
} elseif ($Identidad -or $Editor -or $NombreEditor) { throw 'La identidad de tienda requiere -Msix.' }
if ($firmar) {
  if ($local -or $uri.IsLoopback) { throw 'La firma requiere un origen HTTPS de distribucion.' }
  $cert = Get-ChildItem Cert:\CurrentUser\My -CodeSigningCert | Where-Object {
    $_.Thumbprint -eq $Huella -and $_.HasPrivateKey -and $_.NotBefore -le (Get-Date) -and $_.NotAfter -gt (Get-Date)
  }
  if (!$cert) { throw 'No se encontro un certificado vigente de firma de codigo para esa huella.' }
  $sdk = "${env:ProgramFiles(x86)}\Windows Kits\10\bin"
  $tool = Get-ChildItem "$sdk\*\x64\signtool.exe" | Sort-Object FullName -Descending | Select-Object -First 1
  if (!$tool) { throw 'Falta SignTool del Windows SDK.' }
}

function Firmar-EjecutableCapora([string]$Archivo) {
  # /sha1 selecciona el certificado por huella. Ambos resumenes usan SHA-256.
  & $tool.FullName sign /s My /sha1 $Huella /fd SHA256 /tr http://time.certum.pl /td SHA256 /d 'Capora Connect' $Archivo
  if ($LASTEXITCODE -ne 0) { throw 'Fallo la firma o el sello de tiempo.' }
  & $tool.FullName verify /pa /all /tw $Archivo
  if ($LASTEXITCODE -ne 0) { throw 'SignTool no pudo validar la firma.' }
  $firma = Get-AuthenticodeSignature -LiteralPath $Archivo
  if ($firma.Status -ne 'Valid' -or !$firma.TimeStamperCertificate -or $firma.SignerCertificate.Thumbprint -ne $Huella) {
    throw 'Firma, identidad o sello de tiempo incorrectos.'
  }
}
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
if (!$local -and (Get-AuthenticodeSignature -LiteralPath "$paquete\connect\node.exe").Status -ne 'Valid') {
  throw 'La firma del runtime de Node no es valida.'
}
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
if ($Msix) {
  & "$PSScriptRoot\Tienda.ps1" -Carpeta $paquete -Compilador $compiler -Opciones $opciones -Version $VersionTienda -Identidad $Identidad -Editor $Editor -NombreEditor $NombreEditor -Origen $uri.GetLeftPart([UriPartial]::Authority)
  return
}
& $compiler @opciones "/out:$paquete\CaporaConnect.exe" "$PSScriptRoot\Monitor.cs"
if($LASTEXITCODE){throw 'No se pudo compilar el monitor.'}
if ($firmar) { Firmar-EjecutableCapora "$paquete\CaporaConnect.exe" }
$zip="$paquete.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($paquete,$zip)
$exe="$paquete.exe"
& $compiler @opciones "/out:$exe" "/resource:$zip,programa.zip" '/r:System.IO.Compression.dll' '/r:System.IO.Compression.FileSystem.dll' '/main:Instalador' "$PSScriptRoot\Monitor.cs" "$PSScriptRoot\Instalador.cs"
if($LASTEXITCODE){throw 'No se pudo compilar el instalador.'}
if ($firmar) { Firmar-EjecutableCapora $exe }
$canal = if ($local) { $salida } elseif ($firmar) { Join-Path $salida 'firmado' } else { Join-Path $salida 'candidato' }
if (!$local) {
  $test = Start-Process -FilePath $exe -ArgumentList '--prueba' -WindowStyle Hidden -Wait -PassThru
  if ($test.ExitCode -ne 0) { throw 'Fallo la prueba aislada del instalador.' }
  New-Item -ItemType Directory -Force -Path $canal | Out-Null
}
$final = Join-Path $canal 'Capora-Connect.exe'
Move-Item -LiteralPath $exe -Destination $final -Force
$hash = Get-FileHash -LiteralPath $final -Algorithm SHA256
Set-Content -LiteralPath "$final.sha256" -Value "$($hash.Hash)  Capora-Connect.exe" -Encoding ascii
$publica=Join-Path $raiz '..\app\public\descargas'
if($local){
  New-Item -ItemType Directory -Force -Path $publica | Out-Null
  Copy-Item -LiteralPath $final -Destination $publica -Force
} elseif ($DescargaDirecta) {
  $windows = Join-Path $publica 'windows'
  New-Item -ItemType Directory -Force -Path $windows | Out-Null
  Copy-Item -LiteralPath $final,"$final.sha256" -Destination $windows -Force
  if ((Get-FileHash -LiteralPath "$windows\Capora-Connect.exe").Hash -ne $hash.Hash) {
    throw 'La copia para descargar no coincide con el EXE probado.'
  }
}
$hash
