# Run with PowerShell 7. The password is requested without echoing it.
$secret = Read-Host 'Password baru (minimal 15 karakter)' -AsSecureString
if ($secret.Length -lt 15 -or $secret.Length -gt 128) {
    $secret.Dispose()
    throw 'Panjang password harus 15 sampai 128 karakter.'
}
$buffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secret)
try {
    $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($buffer)
    $salt = [Security.Cryptography.RandomNumberGenerator]::GetBytes(16)
    $derived = [Security.Cryptography.Rfc2898DeriveBytes]::Pbkdf2(
        $password, $salt, 600000, [Security.Cryptography.HashAlgorithmName]::SHA256, 32
    )
    $proof = [Convert]::ToHexString($derived).ToLowerInvariant()
    $hash = [Security.Cryptography.SHA256]::HashData([Text.Encoding]::UTF8.GetBytes($proof))
    [Convert]::ToHexString($salt).ToLowerInvariant() + "`t" + [Convert]::ToHexString($hash).ToLowerInvariant()
} finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($buffer)
    $secret.Dispose()
}
