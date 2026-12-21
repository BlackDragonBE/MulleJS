$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
# site2 (miel2) is served on its own, so it keeps its own copy of the bundle and the stylesheet
Copy-Item (Join-Path $root 'site\bundle.js') (Join-Path $root 'site2\bundle.js') -Force
Copy-Item (Join-Path $root 'site\style.css') (Join-Path $root 'site2\style.css') -Force
$sha = [Security.Cryptography.SHA256]::Create()
$bytes = $sha.ComputeHash([IO.File]::ReadAllBytes((Join-Path $root 'site\bundle.js')))
$hash = ([BitConverter]::ToString($bytes) -replace '-', '').Substring(0, 10).ToLower()
$re = 'bundle\.js(\?v=[^"'']*)?'
$tag = "bundle.js?v=$hash"
foreach ($page in 'site\index.html', 'site2\index.html') {
  $path = Join-Path $root $page
  $html = [IO.File]::ReadAllText($path)
  if ($html -notmatch $re) { throw "bundle.js reference not found in $page" }
  $html = [regex]::Replace($html, $re, $tag)
  [IO.File]::WriteAllText($path, $html, (New-Object Text.UTF8Encoding($false)))
}
Write-Host $tag
