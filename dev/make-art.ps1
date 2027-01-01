# Builds the app's logo, icons and TV banner from the original artwork in art\
# Run:  powershell -ExecutionPolicy Bypass -File dev\make-art.ps1
Add-Type -AssemblyName System.Drawing
$root = Split-Path -Parent $PSScriptRoot
$art = Join-Path $root 'art'
$logoSrc = Join-Path $art 'Glossy Quiz Night Marquee Logo.png'   # cut-out logo (transparent)
$iconSrc = Join-Path $art 'Quiz Night Glow.png'                  # rounded app icon (black corners)
$stageSrc = Join-Path $art 'Neon Quiz Night Showdown.png'        # logo on a stage background

function New-Canvas($w, $h) {
  $b = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($b)
  $g.InterpolationMode = 'HighQualityBicubic'; $g.SmoothingMode = 'AntiAlias'; $g.PixelOffsetMode = 'HighQuality'; $g.CompositingQuality = 'HighQuality'
  return @($b, $g)
}
function Save-Resized($src, $dst, $size) {
  $img = [System.Drawing.Image]::FromFile($src)
  $b, $g = New-Canvas $size $size
  $g.DrawImage($img, 0, 0, $size, $size)
  $b.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose(); $img.Dispose()
}
function RoundedPath($x, $y, $w, $h, $r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddArc($x, $y, 2 * $r, 2 * $r, 180, 90); $p.AddArc($x + $w - 2 * $r, $y, 2 * $r, 2 * $r, 270, 90)
  $p.AddArc($x + $w - 2 * $r, $y + $h - 2 * $r, 2 * $r, 2 * $r, 0, 90); $p.AddArc($x, $y + $h - 2 * $r, 2 * $r, 2 * $r, 90, 90)
  $p.CloseFigure(); return $p
}
# icon: crop the black margin and round the corners so they are transparent
function Save-Icon($dst, $size) {
  $img = [System.Drawing.Image]::FromFile($iconSrc)
  $b, $g = New-Canvas $size $size
  $inset = [int]($img.Width * 0.022)
  $path = RoundedPath 0 0 $size $size ([int]($size * 0.2))
  $g.SetClip($path)
  $g.DrawImage($img, (New-Object System.Drawing.Rectangle(0, 0, $size, $size)), $inset, $inset, $img.Width - 2 * $inset, $img.Height - 2 * $inset, 'Pixel')
  $b.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose(); $img.Dispose()
}
# TV banner (shown in the Google TV apps row): studio gradient + the cut-out logo
function Save-Banner($dst, $w, $h) {
  $logo = [System.Drawing.Image]::FromFile($logoSrc)
  $b, $g = New-Canvas $w $h
  $br = New-Object System.Drawing.Drawing2D.LinearGradientBrush((New-Object System.Drawing.Point(0, 0)), (New-Object System.Drawing.Point(0, $h)), [System.Drawing.Color]::FromArgb(255, 40, 30, 150), [System.Drawing.Color]::FromArgb(255, 8, 10, 50))
  $g.FillRectangle($br, 0, 0, $w, $h)
  $glow = New-Object System.Drawing.Drawing2D.GraphicsPath; $glow.AddEllipse([int]($w * 0.2), [int](-$h * 0.2), [int]($w * 0.6), [int]($h * 1.4))
  $pb = New-Object System.Drawing.Drawing2D.PathGradientBrush($glow); $pb.CenterColor = [System.Drawing.Color]::FromArgb(150, 120, 90, 255); $pb.SurroundColors = @([System.Drawing.Color]::FromArgb(0, 120, 90, 255))
  $g.FillPath($pb, $glow)
  $s = [int]($h * 0.96); $g.DrawImage($logo, [int](($w - $s) / 2), [int](($h - $s) / 2), $s, $s)
  $b.Save($dst, [System.Drawing.Imaging.ImageFormat]::Png); $g.Dispose(); $b.Dispose(); $logo.Dispose()
}

$img = Join-Path $root 'web\img'
$res = Join-Path $root 'android\app\src\main\res'
# the game uses web/img/logo.webp: this PNG, converted in a browser (canvas.toBlob, image/webp, 0.9) because it is six times smaller
Save-Resized $logoSrc (Join-Path $root 'art/logo-720.png') 720
Save-Icon (Join-Path $img 'icon.png') 192
Save-Icon (Join-Path $res 'mipmap-xhdpi\ic_launcher.png') 96
Save-Icon (Join-Path $res 'mipmap-xxxhdpi\ic_launcher.png') 192
Save-Banner (Join-Path $res 'drawable-xhdpi\banner.png') 320 180
'art done'
