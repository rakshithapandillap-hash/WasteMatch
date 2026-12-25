$ErrorActionPreference = 'Stop'
$adminName = Read-Host 'Administrator full name'
$adminEmail = Read-Host 'Administrator email'
$adminPhone = Read-Host 'Administrator phone'
$secret = Read-Host 'Administrator password (at least 12 characters)' -AsSecureString
$secretPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
  $adminRequest = @{
    fullName = $adminName
    email = $adminEmail
    phone = $adminPhone
    password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($secretPointer)
  }
  $previousOutputEncoding = $OutputEncoding
  try {
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $adminRequest | ConvertTo-Json -Compress | node (Join-Path $PSScriptRoot 'create-admin.js')
    exit $LASTEXITCODE
  } finally {
    $OutputEncoding = $previousOutputEncoding
    $adminRequest.Clear()
  }
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($secretPointer)
  $secret.Dispose()
}
