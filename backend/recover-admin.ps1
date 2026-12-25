$ErrorActionPreference = 'Stop'
$cli = Join-Path $PSScriptRoot 'recover-admin.js'
node $cli --list
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$targetEmail = Read-Host 'Enter the email of the active administrator to recover'
$confirmation = Read-Host "Retype the exact email to confirm replacing credentials and revoking sessions for $targetEmail"
if ([string]::IsNullOrWhiteSpace($targetEmail) -or $targetEmail -cne $confirmation) {
    throw 'Administrator confirmation did not match. No account was changed.'
}

$pointers = @()
$new = $null
$confirm = $null
$payload = $null
$previousOutputEncoding = $OutputEncoding
try {
    $new = Read-Host 'New password for admin@wastematch.example (at least 12 characters)' -AsSecureString
    $confirm = Read-Host 'Confirm the new administrator password' -AsSecureString
    foreach ($value in @($new, $confirm)) {
        $pointers += [Runtime.InteropServices.Marshal]::SecureStringToBSTR($value)
    }
    $payload = @{
        targetEmail = $targetEmail
        confirmation = $confirmation
        newPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointers[0])
    }
    if ($payload.newPassword -cne [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointers[1])) {
        throw 'Passwords do not match. No account was changed.'
    }
    $OutputEncoding = [Text.UTF8Encoding]::new($false)
    $payload | ConvertTo-Json -Compress | node $cli --recover
    exit $LASTEXITCODE
} finally {
    $OutputEncoding = $previousOutputEncoding
    if ($null -ne $payload) { $payload.Clear() }
    foreach ($pointer in $pointers) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
    if ($null -ne $new) { $new.Dispose() }
    if ($null -ne $confirm) { $confirm.Dispose() }
}
