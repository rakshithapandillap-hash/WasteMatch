param([Parameter(Mandatory=$true)][string]$Slug)
$ErrorActionPreference = 'Stop'
$secret = Read-Host 'New demo password (at least 12 characters)' -AsSecureString
$pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
$request = $null
$previousEncoding = $OutputEncoding
try {
  $OutputEncoding = [Text.UTF8Encoding]::new($false)
  $request = @{ password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
  $request | ConvertTo-Json -Compress | node (Join-Path $PSScriptRoot 'run.js') access --development $Slug
  exit $LASTEXITCODE
} finally {
  if ($request) { $request.Clear() }
  $OutputEncoding = $previousEncoding
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  $secret.Dispose()
}
