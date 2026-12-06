[CmdletBinding()]
param(
  [ValidateSet('', 'gemini', 'openai')][string]$Provider = '',
  [string]$Model = '',
  [ValidateRange(1, 65535)][int]$Port = 4181,
  [switch]$Start
)

$ErrorActionPreference = 'Stop'
$configPath = Join-Path $PSScriptRoot '.env'
$configLines = @()
if (Test-Path -LiteralPath $configPath) {
  $configLines = @([System.IO.File]::ReadAllLines($configPath))
}

if (!$Provider) {
  $choice = Read-Host 'Chon AI: 1 = Gemini, 2 = OpenAI (Enter = Gemini)'
  switch ($choice.Trim()) {
    '' { $Provider = 'gemini' }
    '1' { $Provider = 'gemini' }
    '2' { $Provider = 'openai' }
    default { throw 'Lua chon khong hop le. Chay lai voi -Provider gemini hoac -Provider openai.' }
  }
}

$keyName = if ($Provider -eq 'gemini') { 'GEMINI_API_KEY' } else { 'OPENAI_API_KEY' }
$modelName = if ($Provider -eq 'gemini') { 'GEMINI_MODEL' } else { 'OPENAI_MODEL' }
if (!$Model) {
  $defaultModel = if ($Provider -eq 'gemini') { 'gemini-3.1-flash-lite' } else { 'gpt-5.4-mini' }
  $modelLine = $configLines | Where-Object { $_ -match ('^\s*' + $modelName + '\s*=') } | Select-Object -First 1
  if ($modelLine -match '^\s*[A-Z_]+\s*=\s*([A-Za-z0-9][A-Za-z0-9._:-]{0,119})\s*$') {
    $defaultModel = $Matches[1]
  }
  $modelChoice = Read-Host "Ten model (Enter = $defaultModel)"
  $Model = if ($modelChoice.Trim()) { $modelChoice.Trim() } else { $defaultModel }
}
if ($Model -notmatch '^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$') { throw 'Ten model khong hop le.' }

Write-Host 'Nhap khoa tai day; ky tu se duoc an. Khoa chi luu trong .env cua may chu.'
$secureKey = Read-Host $keyName -AsSecureString
$keyBuffer = [IntPtr]::Zero
try {
  $keyBuffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
  $apiKey = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($keyBuffer)
  if (!$apiKey -or $apiKey -match '[\s\x00"\x27]') { throw 'Khoa rong hoac chua ky tu khong hop le.' }
  $updates = [ordered]@{ AI_PROVIDER = $Provider }
  $updates[$keyName] = $apiKey
  $updates[$modelName] = $Model
  foreach ($setting in $updates.Keys) {
    $configLines = @($configLines | Where-Object { $_ -notmatch ('^\s*(?:export\s+)?' + [regex]::Escape($setting) + '\s*=') })
    $configLines += "$setting=$($updates[$setting])"
  }
  [System.IO.File]::WriteAllText($configPath, (($configLines -join [Environment]::NewLine) + [Environment]::NewLine), (New-Object System.Text.UTF8Encoding($false)))
} finally {
  if ($keyBuffer -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($keyBuffer) }
  $apiKey = $null
  $updates = $null
  $configLines = $null
  $secureKey.Dispose()
}

Write-Host "Da luu cau hinh $Provider / $Model. Khoa chua duoc kiem tra voi nha cung cap."
Write-Host "Mo http://127.0.0.1:$Port roi bam Hoi AI sau khi may chu khoi dong."
if ($Start) {
  & node (Join-Path $PSScriptRoot 'server.mjs') --port $Port
  exit $LASTEXITCODE
}
Write-Host "Lenh chay: node server.mjs --port $Port"
