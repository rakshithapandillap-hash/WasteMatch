$ErrorActionPreference = 'Stop'
$currentEmail = Read-Host 'Current administrator email'
$current = Read-Host 'Current administrator password' -AsSecureString
$new = Read-Host 'New administrator password (at least 12 characters)' -AsSecureString
$confirm = Read-Host 'Confirm the new administrator password' -AsSecureString
$pointers = @()
try {
  foreach ($value in @($current, $new, $confirm)) {
    $pointers += [Runtime.InteropServices.Marshal]::SecureStringToBSTR($value)
  }
  $payload = @{
    currentEmail = $currentEmail
    currentPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointers[0])
    newPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointers[1])
  }
  if ($payload.newPassword -cne [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointers[2])) {
    throw 'Passwords do not match. No account was changed.'
  }
  $previousOutputEncoding = $OutputEncoding
  try {
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $payload | ConvertTo-Json -Compress | node (Join-Path $PSScriptRoot 'rotate-admin.js')
    exit $LASTEXITCODE
  } finally {
    $OutputEncoding = $previousOutputEncoding
    $payload.Clear()
  }
} finally {
  foreach ($pointer in $pointers) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
  }
  $current.Dispose()
  $new.Dispose()
  $confirm.Dispose()
}
