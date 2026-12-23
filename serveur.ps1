# Petit serveur statique pour ouvrir le site Moneo en local (aucune installation requise).
# Lancer :  powershell -ExecutionPolicy Bypass -File .\serveur.ps1
# Puis ouvrir http://localhost:8765/ dans le navigateur. Ctrl+C pour arrêter.
param([int]$Port = 8765)
$root = $PSScriptRoot
$mime = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='text/javascript; charset=utf-8'; '.svg'='image/svg+xml'; '.png'='image/png'; '.jpg'='image/jpeg'; '.ico'='image/x-icon'; '.json'='application/json'; '.xml'='application/xml; charset=utf-8'; '.txt'='text/plain; charset=utf-8'; '.woff2'='font/woff2' }
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()
Write-Host "Moneo : http://localhost:$Port/  (dossier $root)"
while ($true) {
  $client = $listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $reader = [System.IO.StreamReader]::new($stream)
    $line = $reader.ReadLine()
    while ($reader.ReadLine()) { }   # ignorer les en-têtes
    if (-not $line) { $client.Close(); continue }
    $path = ($line -split ' ')[1]
    $path = [uri]::UnescapeDataString(($path -split '\?')[0])
    if ($path -eq '/') { $path = '/index.html' }
    $file = Join-Path $root ($path.TrimStart('/') -replace '/', '\')
    # Comme en ligne : /blog/ ouvre blog/index.html et /blog/un-article ouvre blog/un-article.html
    if (Test-Path $file -PathType Container) { $file = Join-Path $file 'index.html' }
    elseif (-not (Test-Path $file -PathType Leaf) -and (Test-Path "$file.html" -PathType Leaf)) { $file = "$file.html" }
    if ((Test-Path $file -PathType Leaf) -and ([IO.Path]::GetFullPath($file).StartsWith($root))) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $ext = [IO.Path]::GetExtension($file).ToLower()
      $type = if ($mime[$ext]) { $mime[$ext] } else { 'application/octet-stream' }
      $head = "HTTP/1.0 200 OK`r`nContent-Type: $type`r`nContent-Length: $($bytes.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`n`r`n"
    } else {
      $bytes = [Text.Encoding]::UTF8.GetBytes("Introuvable : $path")
      $head = "HTTP/1.0 404 Not Found`r`nContent-Type: text/plain; charset=utf-8`r`nContent-Length: $($bytes.Length)`r`nConnection: close`r`n`r`n"
    }
    $hb = [Text.Encoding]::ASCII.GetBytes($head)
    $stream.Write($hb, 0, $hb.Length); $stream.Write($bytes, 0, $bytes.Length); $stream.Flush()
  } catch { } finally { $client.Close() }
}
