param([switch]$SoloPrueba)
$ErrorActionPreference = 'Stop'
$destino=Join-Path $env:LOCALAPPDATA 'Capora Connect\Programa'
if ($SoloPrueba) { $destino=Join-Path $env:TEMP ('Capora-qa-'+[guid]::NewGuid().ToString('N')) }
if (!(Test-Path "$env:ProgramFiles\Bambu Studio\resources\cert\printer.cer") -and !$env:CAPORA_CA) { throw 'Instala Bambu Studio antes de iniciar.' }
New-Item -ItemType Directory -Force -Path $destino | Out-Null
foreach($nombre in 'app','connect','Abrir.cmd','Abrir.ps1','Detener.cmd','Detener.ps1'){
  Copy-Item -LiteralPath "$PSScriptRoot\$nombre" -Recurse -Force -Destination $destino
}
if ($SoloPrueba) {
  Push-Location "$destino\connect"
  try {
    & '.\node.exe' --input-type=module -e "import './lector.js';import './enlace.js';import {certificados} from './red.js';if(!certificados().length)process.exit(1)"
    if($LASTEXITCODE -ne 0){throw 'Paquete incompleto'}
    Write-Output 'Paquete verificado sin instalar ni configurar el inicio.'
  } finally {Pop-Location}
  return
}
$menu=Join-Path ([Environment]::GetFolderPath('Programs')) 'Capora Connect'
New-Item -ItemType Directory -Force -Path $menu | Out-Null
function CrearAccesoCapora($ruta,$accion,$parametro) {
  $acceso=(New-Object -ComObject WScript.Shell).CreateShortcut($ruta)
  $acceso.TargetPath="$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe"
  $acceso.Arguments="-NoProfile -WindowStyle Hidden -File ""$destino\$accion.ps1"" $parametro"
  $acceso.WorkingDirectory=$destino
  $acceso.Save()
}
CrearAccesoCapora "$menu\Abrir Capora Connect.lnk" 'Abrir' ''
CrearAccesoCapora "$menu\Detener Capora Connect.lnk" 'Detener' ''
if((Read-Host 'Iniciar al entrar en Windows? [s/N]') -eq 's') {
  CrearAccesoCapora (Join-Path ([Environment]::GetFolderPath('Startup')) 'Capora Connect.lnk') 'Abrir' '-SegundoPlano'
}
& "$destino\Abrir.ps1"
