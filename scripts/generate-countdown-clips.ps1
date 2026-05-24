param(
  [string]$OutputDir = (Join-Path $PSScriptRoot '..\assets\countdowns')
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Speech

$sampleRate = 48000
$trimThreshold = 16
$clipStarts = @(10, 15, 20, 25, 30, 35, 40)

$audioFormat = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(
  $sampleRate,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
  [System.Speech.AudioFormat.AudioChannel]::Mono
)

$synth = New-Object System.Speech.Synthesis.SpeechSynthesizer
$synth.Rate = 0
$synth.Volume = 100

function Get-TrimmedSamples {
  param(
    [int]$Number,
    [hashtable]$Cache
  )

  if ($Cache.ContainsKey($Number)) {
    return $Cache[$Number]
  }

  $stream = New-Object System.IO.MemoryStream

  try {
    $synth.SetOutputToAudioStream($stream, $audioFormat)
    $synth.Speak([string]$Number)
    $synth.SetOutputToNull()

    $bytes = $stream.ToArray()
    $samples = New-Object 'System.Int16[]' ($bytes.Length / 2)
    [System.Buffer]::BlockCopy($bytes, 0, $samples, 0, $bytes.Length)

    $first = 0
    while ($first -lt $samples.Length -and [Math]::Abs([int]$samples[$first]) -le $trimThreshold) {
      $first += 1
    }

    $last = $samples.Length - 1
    while ($last -ge $first -and [Math]::Abs([int]$samples[$last]) -le $trimThreshold) {
      $last -= 1
    }

    if ($last -lt $first) {
      throw "Unable to synthesize non-silent speech for number $Number."
    }

    $trimmed = New-Object 'System.Int16[]' ($last - $first + 1)
    [Array]::Copy($samples, $first, $trimmed, 0, $trimmed.Length)
    $Cache[$Number] = $trimmed
    return $trimmed
  }
  finally {
    $stream.Dispose()
  }
}

function Write-WaveFile {
  param(
    [string]$Path,
    [int16[]]$Samples
  )

  $directory = Split-Path -Parent $Path
  if (-not (Test-Path $directory)) {
    New-Item -ItemType Directory -Path $directory -Force | Out-Null
  }

  $dataLength = $Samples.Length * 2
  $fileStream = [System.IO.File]::Open($Path, [System.IO.FileMode]::Create, [System.IO.FileAccess]::Write)
  $writer = New-Object System.IO.BinaryWriter($fileStream)

  try {
    $writer.Write([System.Text.Encoding]::ASCII.GetBytes('RIFF'))
    $writer.Write([int](36 + $dataLength))
    $writer.Write([System.Text.Encoding]::ASCII.GetBytes('WAVE'))
    $writer.Write([System.Text.Encoding]::ASCII.GetBytes('fmt '))
    $writer.Write([int]16)
    $writer.Write([int16]1)
    $writer.Write([int16]1)
    $writer.Write([int]$sampleRate)
    $writer.Write([int]($sampleRate * 2))
    $writer.Write([int16]2)
    $writer.Write([int16]16)
    $writer.Write([System.Text.Encoding]::ASCII.GetBytes('data'))
    $writer.Write([int]$dataLength)

    $bytes = New-Object byte[] $dataLength
    [System.Buffer]::BlockCopy($Samples, 0, $bytes, 0, $dataLength)
    $writer.Write($bytes)
  }
  finally {
    $writer.Dispose()
    $fileStream.Dispose()
  }
}

$spokenCache = @{}

foreach ($clipStart in $clipStarts) {
  $countdownSamples = New-Object 'System.Int16[]' (($clipStart + 1) * $sampleRate)

  for ($number = $clipStart; $number -ge 0; $number -= 1) {
    $spoken = Get-TrimmedSamples -Number $number -Cache $spokenCache
    $slotStart = ($clipStart - $number) * $sampleRate
    $writeLength = [Math]::Min($spoken.Length, $countdownSamples.Length - $slotStart)

    if ($writeLength -gt 0) {
      [Array]::Copy($spoken, 0, $countdownSamples, $slotStart, $writeLength)
    }
  }

  $targetPath = Join-Path $OutputDir ("{0}-to-0.wav" -f $clipStart)
  Write-WaveFile -Path $targetPath -Samples $countdownSamples
  Write-Output "Generated $targetPath"
}