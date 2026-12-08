# Regenera los iconos de la aplicacion instalable a partir de icono.png.
#
# Uso (Windows PowerShell):
#   powershell -ExecutionPolicy Bypass -File scripts/make-icons.ps1
#
# Genera en frontend/public/icons/:
#   icon-192.png, icon-512.png           iconos normales del manifiesto
#   icon-maskable-192/512.png            version con margen para Android/Chrome
#   apple-touch-icon.png                 iPhone/iPad y Safari
#   favicon-16.png, favicon-32.png       pestana del navegador
#
# El archivo icono.png de la raiz es la fuente; si cambia el logo, vuelve a
# ejecutar este script y sube los archivos generados.

param(
  [string]$Source = (Join-Path $PSScriptRoot "..\icono.png"),
  [string]$Output = (Join-Path $PSScriptRoot "..\frontend\public\icons")
)

Add-Type -AssemblyName System.Drawing

if (-not (Test-Path $Source)) {
  throw "No se encontro el icono de origen: $Source"
}

New-Item -ItemType Directory -Force -Path $Output | Out-Null

$src = [System.Drawing.Image]::FromFile((Resolve-Path $Source))

function New-Icon {
  param(
    [int]$Size,
    [string]$Name,
    [double]$Fill = 1.0,
    [string]$Background = "#ffffff"
  )

  $bitmap = New-Object System.Drawing.Bitmap($Size, $Size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.Clear([System.Drawing.ColorTranslator]::FromHtml($Background))

  $max = $Size * $Fill
  $scale = [Math]::Min($max / $src.Width, $max / $src.Height)
  $width = [int][Math]::Round($src.Width * $scale)
  $height = [int][Math]::Round($src.Height * $scale)
  $x = [int][Math]::Round(($Size - $width) / 2)
  $y = [int][Math]::Round(($Size - $height) / 2)

  $graphics.DrawImage($src, $x, $y, $width, $height)
  $graphics.Dispose()

  $path = Join-Path $Output $Name
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
  $bitmap.Dispose()
  Write-Host "  $Name"
}

Write-Host "Generando iconos en $Output"
New-Icon -Size 192 -Name "icon-192.png"
New-Icon -Size 512 -Name "icon-512.png"
New-Icon -Size 192 -Name "icon-maskable-192.png" -Fill 0.8
New-Icon -Size 512 -Name "icon-maskable-512.png" -Fill 0.8
New-Icon -Size 180 -Name "apple-touch-icon.png" -Fill 0.94
New-Icon -Size 32 -Name "favicon-32.png"
New-Icon -Size 16 -Name "favicon-16.png"

$src.Dispose()
Write-Host "Listo. Sube los cambios a GitHub para que Render los despliegue."
