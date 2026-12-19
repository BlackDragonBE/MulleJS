$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$sha = [Security.Cryptography.SHA256]::Create()
$bytes = $sha.ComputeHash([IO.File]::ReadAllBytes((Join-Path $root 'site\bundle.js')))
$hash = ([BitConverter]::ToString($bytes) -replace '-', '').Substring(0, 10).ToLower()
$path = Join-Path $root 'site\index.html'
$html = [IO.File]::ReadAllText($path)
$re = 'bundle\.js(\?v=[^"'']*)?'
if ($html -notmatch $re) { throw 'bundle.js reference not found in index.html' }
$tag = "bundle.js?v=$hash"
$html = [regex]::Replace($html, $re, $tag)
[IO.File]::WriteAllText($path, $html, (New-Object Text.UTF8Encoding($false)))
Write-Host $tag
