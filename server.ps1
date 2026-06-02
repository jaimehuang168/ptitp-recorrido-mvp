$ErrorActionPreference = "Stop"

$root = $PSScriptRoot
$port = 8766

function Get-MimeType($path) {
  $ext = [System.IO.Path]::GetExtension($path).ToLowerInvariant()
  switch ($ext) {
    ".html" { "text/html; charset=utf-8" }
    ".htm"  { "text/html; charset=utf-8" }
    ".js"   { "application/javascript; charset=utf-8" }
    ".css"  { "text/css; charset=utf-8" }
    ".jpg"  { "image/jpeg" }
    ".jpeg" { "image/jpeg" }
    ".png"  { "image/png" }
    ".svg"  { "image/svg+xml" }
    ".json" { "application/json; charset=utf-8" }
    default { "application/octet-stream" }
  }
}

function Send-Response($client, $status, $mime, $bytes) {
  $stream = $client.GetStream()
  $header = "HTTP/1.1 $status`r`nContent-Type: $mime`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::UTF8.GetBytes($header)
  $stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($bytes.Length -gt 0) {
    $stream.Write($bytes, 0, $bytes.Length)
  }
  $stream.Flush()
  $client.Close()
}

$listener = $null
while ($port -lt 8800 -and -not $listener) {
  try {
    $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Parse("127.0.0.1"), $port)
    $listener.Start()
  } catch {
    $listener = $null
    $port++
  }
}

if (-not $listener) {
  throw "No se pudo iniciar el servidor local entre los puertos 8766 y 8799."
}

$url = "http://127.0.0.1:$port/index.html"
Start-Process $url

Write-Host ""
Write-Host "PTITP - Recorrido Virtual"
Write-Host "Servidor local iniciado en: $url"
Write-Host "Version VR: http://127.0.0.1:$port/vr.html"
Write-Host "Rutas: http://127.0.0.1:$port/rutas.html"
Write-Host "Cerrar esta ventana detiene el recorrido."
Write-Host ""

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()
    try {
      $stream = $client.GetStream()
      $buffer = New-Object byte[] 4096
      $read = $stream.Read($buffer, 0, $buffer.Length)
      if ($read -le 0) {
        $client.Close()
        continue
      }

      $request = [System.Text.Encoding]::ASCII.GetString($buffer, 0, $read)
      $line = ($request -split "`r?`n")[0]
      $parts = $line -split " "
      if ($parts.Count -lt 2) {
        Send-Response $client "400 Bad Request" "text/plain; charset=utf-8" ([System.Text.Encoding]::UTF8.GetBytes("Bad Request"))
        continue
      }

      $rawPath = [System.Uri]::UnescapeDataString(($parts[1] -split "\?")[0])
      if ($rawPath -eq "/") {
        $rawPath = "/index.html"
      }

      $relative = $rawPath.TrimStart("/") -replace "/", "\"
      $fullPath = [System.IO.Path]::GetFullPath((Join-Path $root $relative))
      if (-not $fullPath.StartsWith($root, [System.StringComparison]::OrdinalIgnoreCase)) {
        Send-Response $client "403 Forbidden" "text/plain; charset=utf-8" ([System.Text.Encoding]::UTF8.GetBytes("Forbidden"))
        continue
      }

      if (-not [System.IO.File]::Exists($fullPath)) {
        Send-Response $client "404 Not Found" "text/plain; charset=utf-8" ([System.Text.Encoding]::UTF8.GetBytes("Not Found"))
        continue
      }

      $bytes = [System.IO.File]::ReadAllBytes($fullPath)
      Send-Response $client "200 OK" (Get-MimeType $fullPath) $bytes
    } catch {
      try {
        Send-Response $client "500 Internal Server Error" "text/plain; charset=utf-8" ([System.Text.Encoding]::UTF8.GetBytes("Internal Server Error"))
      } catch {}
    }
  }
} finally {
  if ($listener) {
    $listener.Stop()
  }
}
