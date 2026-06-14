param(
  [string]$Source = ".\assets\countdowns\mol-30-to-0.wav",
  [string]$OutputDir = ".\assets\countdowns"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Read-WaveInfo {
  param([byte[]]$Bytes)

  if ($Bytes.Length -lt 44) {
    throw "Invalid WAV: file too small."
  }

  $riff = [System.Text.Encoding]::ASCII.GetString($Bytes, 0, 4)
  $wave = [System.Text.Encoding]::ASCII.GetString($Bytes, 8, 4)

  if ($riff -ne 'RIFF' -or $wave -ne 'WAVE') {
    throw "Invalid WAV: expected RIFF/WAVE."
  }

  $offset = 12
  $fmtOffset = -1
  $fmtSize = -1
  $dataOffset = -1
  $dataSize = -1

  while ($offset + 8 -le $Bytes.Length) {
    $chunkId = [System.Text.Encoding]::ASCII.GetString($Bytes, $offset, 4)
    $chunkSize = [BitConverter]::ToUInt32($Bytes, $offset + 4)
    $chunkDataOffset = $offset + 8

    if ($chunkId -eq 'fmt ') {
      $fmtOffset = $chunkDataOffset
      $fmtSize = $chunkSize
    }

    if ($chunkId -eq 'data') {
      $dataOffset = $chunkDataOffset
      $dataSize = $chunkSize
      break
    }

    $offset = $chunkDataOffset + $chunkSize
    if (($chunkSize % 2) -eq 1) {
      $offset += 1
    }
  }

  if ($fmtOffset -lt 0 -or $dataOffset -lt 0) {
    throw "Invalid WAV: missing fmt or data chunk."
  }

  $audioFormat = [BitConverter]::ToUInt16($Bytes, $fmtOffset + 0)
  $channelCount = [BitConverter]::ToUInt16($Bytes, $fmtOffset + 2)
  $sampleRate = [BitConverter]::ToUInt32($Bytes, $fmtOffset + 4)
  $byteRate = [BitConverter]::ToUInt32($Bytes, $fmtOffset + 8)
  $blockAlign = [BitConverter]::ToUInt16($Bytes, $fmtOffset + 12)
  $bitsPerSample = [BitConverter]::ToUInt16($Bytes, $fmtOffset + 14)

  [pscustomobject]@{
    FmtOffset = $fmtOffset
    FmtSize = $fmtSize
    DataOffset = $dataOffset
    DataSize = $dataSize
    AudioFormat = $audioFormat
    ChannelCount = $channelCount
    SampleRate = $sampleRate
    ByteRate = $byteRate
    BlockAlign = $blockAlign
    BitsPerSample = $bitsPerSample
  }
}

function Write-WaveFile {
  param(
    [string]$Path,
    [byte[]]$FmtChunkData,
    [byte[]]$DataChunkData,
    [int]$ChannelCount,
    [int]$SampleRate,
    [int]$BitsPerSample
  )

  $directory = Split-Path -Parent $Path
  if (-not (Test-Path $directory)) {
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
  }

  $blockAlign = [int16]($ChannelCount * ($BitsPerSample / 8))
  $byteRate = $SampleRate * $blockAlign
  $riffSize = 4 + (8 + $FmtChunkData.Length) + (8 + $DataChunkData.Length)

  $stream = [System.IO.File]::Open($Path, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write)
  $writer = New-Object System.IO.BinaryWriter($stream)

  try {
    $writer.Write([System.Text.Encoding]::ASCII.GetBytes('RIFF'))
    $writer.Write([int]$riffSize)
    $writer.Write([System.Text.Encoding]::ASCII.GetBytes('WAVE'))

    $writer.Write([System.Text.Encoding]::ASCII.GetBytes('fmt '))
    $writer.Write([int]$FmtChunkData.Length)
    $writer.Write($FmtChunkData)

    if (($FmtChunkData.Length % 2) -eq 1) {
      $writer.Write([byte]0)
    }

    $writer.Write([System.Text.Encoding]::ASCII.GetBytes('data'))
    $writer.Write([int]$DataChunkData.Length)
    $writer.Write($DataChunkData)

    if (($DataChunkData.Length % 2) -eq 1) {
      $writer.Write([byte]0)
    }
  }
  finally {
    $writer.Dispose()
    $stream.Dispose()
  }
}

if (-not (Test-Path $Source)) {
  throw "Source file not found: $Source"
}

$bytes = [System.IO.File]::ReadAllBytes((Resolve-Path $Source))
$info = Read-WaveInfo -Bytes $bytes

if ($info.AudioFormat -ne 1) {
  throw "Unsupported WAV: only PCM is supported."
}

if ($info.BitsPerSample -ne 16) {
  throw "Unsupported WAV: expected 16-bit PCM."
}

if ($info.SampleRate -ne 48000) {
  throw "Unsupported WAV: expected 48000 Hz."
}

$fmtChunkData = New-Object byte[] $info.FmtSize
[Array]::Copy($bytes, $info.FmtOffset, $fmtChunkData, 0, $info.FmtSize)

$targets = @(
  @{ Start = 25; OffsetSeconds = 5  }
  @{ Start = 20; OffsetSeconds = 10 }
  @{ Start = 15; OffsetSeconds = 15 }
  @{ Start = 10; OffsetSeconds = 20 }
)

foreach ($target in $targets) {
  $startByte = $target.OffsetSeconds * $info.ByteRate

  if ($startByte -ge $info.DataSize) {
    throw "Offset $($target.OffsetSeconds)s is beyond the audio data."
  }

  $remainingLength = $info.DataSize - $startByte
  $dataChunkData = New-Object byte[] $remainingLength
  [Array]::Copy($bytes, $info.DataOffset + $startByte, $dataChunkData, 0, $remainingLength)

  $outputPath = Join-Path $OutputDir ("{0}-to-0.wav" -f $target.Start)
  Write-WaveFile `
    -Path $outputPath `
    -FmtChunkData $fmtChunkData `
    -DataChunkData $dataChunkData `
    -ChannelCount $info.ChannelCount `
    -SampleRate $info.SampleRate `
    -BitsPerSample $info.BitsPerSample

  Write-Host "Created $outputPath"
}

Write-Host "Done."