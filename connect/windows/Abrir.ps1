param([switch]$SegundoPlano)
$ErrorActionPreference='Stop'
$dir=Join-Path $PSScriptRoot 'connect'
$exe=Join-Path $dir 'node.exe'
if(!(Get-Process -Name node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe })) {
  $p=Start-Process -WindowStyle Hidden -FilePath $exe -WorkingDirectory $dir -ArgumentList 'server.js' -PassThru
  Set-Content -LiteralPath "$PSScriptRoot\monitor.pid" -Value $p.Id
  Start-Sleep -Seconds 2
}
if(!$SegundoPlano){Start-Process -FilePath 'http://127.0.0.1:3260/' -WindowStyle Hidden}
