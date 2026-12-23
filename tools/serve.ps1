# Tiny static file server for site/ (no dependencies, uses the HttpListener class that ships with Windows).
# Usage: powershell -File tools\serve.ps1 [-Port 37465] [-Root site]
param(
  [int]$Port = 37465,
  [string]$Root = (Join-Path (Split-Path -Parent $PSScriptRoot) 'site')
)
$ErrorActionPreference = 'Stop'
$Root = (Resolve-Path $Root).Path

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
try { $listener.Start() } catch {
  Write-Host "Port $Port is already in use. If the game is already running, just open http://127.0.0.1:$Port/"
  Write-Host 'Otherwise stop the program that uses this port, or your save will not be found.'
  exit 1
}

# Each worker handles one request at a time. Several workers let the browser load assets in parallel.
$worker = {
  param($listener, $root)
  $types = @{
    '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'; '.png' = 'image/png'; '.webp' = 'image/webp'; '.jpg' = 'image/jpeg'; '.gif' = 'image/gif'
    '.ogg' = 'audio/ogg'; '.mp3' = 'audio/mpeg'; '.wav' = 'audio/wav'; '.map' = 'application/json'
    '.txt' = 'text/plain; charset=utf-8'; '.ico' = 'image/x-icon'; '.svg' = 'image/svg+xml'; '.webmanifest' = 'application/manifest+json'
  }
  while ($listener.IsListening) {
    try { $ctx = $listener.GetContext() } catch { break }
    $res = $ctx.Response
    try {
      $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
      if ($rel -eq '' -or $rel.EndsWith('/')) { $rel += 'index.html' }
      $file = [IO.Path]::GetFullPath((Join-Path $root $rel))
      if (-not $file.StartsWith($root, [StringComparison]::OrdinalIgnoreCase) -or -not [IO.File]::Exists($file)) {
        $res.StatusCode = 404
      } else {
        $bytes = [IO.File]::ReadAllBytes($file)
        $type = $types[[IO.Path]::GetExtension($file).ToLowerInvariant()]
        $res.ContentType = if ($type) { $type } else { 'application/octet-stream' }
        $res.ContentLength64 = $bytes.Length
        $res.OutputStream.Write($bytes, 0, $bytes.Length)
      }
    } catch { try { $res.StatusCode = 500 } catch {} }
    try { $res.Close() } catch {}
  }
}

$pool = [runspacefactory]::CreateRunspacePool(1, 8)
$pool.Open()
1..8 | ForEach-Object {
  $ps = [powershell]::Create()
  $ps.RunspacePool = $pool
  [void]$ps.AddScript($worker).AddArgument($listener).AddArgument($Root)
  [void]$ps.BeginInvoke()
}

Write-Host "Serving $Root on http://127.0.0.1:$Port/"
Write-Host 'Close this window to stop the game server.'
try { while ($true) { Start-Sleep -Seconds 1 } } finally { $listener.Stop(); $pool.Close() }
