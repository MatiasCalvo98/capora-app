$archivo=Join-Path $PSScriptRoot 'monitor.pid'
if(Test-Path $archivo) {
  $proceso=Get-Process -Id ([int](Get-Content -LiteralPath $archivo)) -ErrorAction SilentlyContinue
  if($proceso -and $proceso.Path -eq "$PSScriptRoot\connect\node.exe"){ Stop-Process -Id $proceso.Id }
}
