# Invocado por Empaquetar.ps1 -Msix sobre una carpeta de compilacion nueva.
param([string]$Carpeta, [string]$Compilador, [string[]]$Opciones, [version]$Version,
      [string]$Identidad, [string]$Editor, [string]$NombreEditor, [string]$Origen)
$ErrorActionPreference = 'Stop'
$sdk = "${env:ProgramFiles(x86)}\Windows Kits\10"
$make = Get-ChildItem "$sdk\bin\*\x64\makeappx.exe" | Sort-Object FullName -Descending | Select-Object -First 1
if (!$make) { throw 'Instala MakeAppx del Windows SDK x64.' }
$meta = "$sdk\UnionMetadata\$($make.Directory.Parent.Name)\Windows.winmd"
$referencias = @("/r:$meta", '/r:System.Runtime.dll', '/r:System.Runtime.WindowsRuntime.dll', '/r:System.Runtime.InteropServices.WindowsRuntime.dll')
$rutaVersion = "$Carpeta.version.cs"
Set-Content -LiteralPath $rutaVersion -Value ('[assembly: System.Reflection.AssemblyVersion("' + $Version + '")]') -Encoding ascii
& $Compilador @Opciones @referencias /define:TIENDA "/out:$Carpeta\CaporaConnect.exe" "$PSScriptRoot\Monitor.cs" "$PSScriptRoot\Tienda.cs" $rutaVersion
if ($LASTEXITCODE) { throw 'Fallo la compilacion del monitor MSIX.' }
Copy-Item -LiteralPath "$Carpeta\CaporaConnect.exe" -Destination "$Carpeta\CaporaInicio.exe"
& $Compilador /nologo /platform:x64 /codepage:65001 /target:exe /optimize+ /r:System.Security.dll "/out:$Carpeta\connect\CaporaProteccion.exe" "$PSScriptRoot\Proteccion.cs" $rutaVersion
if ($LASTEXITCODE) { throw 'Fallo la compilacion de la proteccion de Windows.' }

[xml]$manifiesto = Get-Content "$PSScriptRoot\AppxManifest.xml" -Encoding UTF8 -Raw
$manifiesto.Package.Identity.Version = $Version.ToString()
$canal = 'msix-prueba'
if ($Identidad) {
  $manifiesto.Package.Identity.Name = $Identidad
  $manifiesto.Package.Identity.Publisher = $Editor
  $manifiesto.Package.Properties.PublisherDisplayName = $NombreEditor
  $canal = 'msix-tienda'
}
$manifiesto.Save("$Carpeta\AppxManifest.xml")
New-Item -ItemType Directory -Path "$Carpeta\Assets" | Out-Null
Push-Location "$PSScriptRoot\..\..\app"
try {
  # Renderizar el mismo SVG de Capora en los tres tamanos del manifiesto.
  node -e "const sharp=require('sharp'); for(const [f,n] of [['Icono',44],['StoreLogo',50],['Mosaico',150]]) sharp('src/app/icon.svg',{density:300}).resize(n,n).png().toFile(process.argv[1]+'/'+f+'.png')" "$Carpeta\Assets"
  if ($LASTEXITCODE) { throw 'No se pudieron generar los iconos.' }
} finally { Pop-Location }

$archivo = "$Carpeta.msix"
& $make.FullName pack /d $Carpeta /p $archivo /o 2>&1 | Tee-Object -FilePath "$Carpeta.pack.log" | Select-Object -Last 6
if ($LASTEXITCODE) { throw 'MakeAppx no pudo validar el paquete.' }
$extraido = "$Carpeta.extraido"
& $make.FullName unpack /p $archivo /d $extraido /o | Select-Object -Last 3
if ($LASTEXITCODE) { throw 'No se pudo extraer el MSIX.' }
if ((Get-Content "$extraido\connect\destino.txt" -Raw) -cne $Origen) { throw 'Origen inesperado.' }
foreach ($f in Get-ChildItem -LiteralPath $Carpeta -Recurse -File -Force) {
  $ruta = $f.FullName.Substring($Carpeta.Length + 1)
  if ($f.Name -match '^(\.env.*|N1\.json|N2S\.json|\.npmrc|.*\.(lan|pfx|pem))$') { throw "Archivo no permitido: $ruta" }
  if ((Get-FileHash -LiteralPath $f.FullName).Hash -ne (Get-FileHash -LiteralPath "$extraido\$ruta").Hash) { throw "Contenido distinto: $ruta" }
}
& $Compilador /nologo /platform:x64 /codepage:65001 /target:exe @referencias "/out:$Carpeta.prueba.exe" "$PSScriptRoot\Tienda.cs" "$PSScriptRoot\PruebaImportacion.cs"
if ($LASTEXITCODE) { throw 'Fallo la compilacion de la prueba de importacion.' }
& "$extraido\connect\node.exe" "$PSScriptRoot\ValidarTienda.mjs" "$Carpeta.prueba.exe"
if ($LASTEXITCODE) { throw 'Fallo la prueba aislada de los accesos cifrados.' }
foreach ($programa in 'CaporaConnect.exe','CaporaInicio.exe') {
  $test = Start-Process -FilePath "$extraido\$programa" -ArgumentList '--prueba' -WindowStyle Hidden -Wait -PassThru
  if ($test.ExitCode) { throw "No se pudo iniciar $programa en modo de prueba." }
}
$destino = Join-Path (Split-Path $Carpeta) $canal
New-Item -ItemType Directory -Force -Path $destino | Out-Null
$nombre = "Capora-Connect-$Version-x64.msix"
Copy-Item -LiteralPath $archivo -Destination "$destino\$nombre" -Force
$hash = Get-FileHash -LiteralPath "$destino\$nombre"
Set-Content -LiteralPath "$destino\$nombre.sha256" -Value "$($hash.Hash)  $nombre" -Encoding ascii
$hash
