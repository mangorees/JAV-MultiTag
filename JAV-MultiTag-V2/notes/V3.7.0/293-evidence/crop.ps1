param([string]$src,[string]$out,[int]$x,[int]$y,[int]$w,[int]$h,[double]$scale=2.0)
Add-Type -AssemblyName System.Drawing
$img=[System.Drawing.Image]::FromFile((Resolve-Path $src).Path)
$crop=New-Object System.Drawing.Rectangle($x,$y,$w,$h)
$ow=[int]($w*$scale); $oh=[int]($h*$scale)
$bmp=New-Object System.Drawing.Bitmap($ow,$oh)
$g=[System.Drawing.Graphics]::FromImage($bmp)
$g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$dst=New-Object System.Drawing.Rectangle(0,0,$ow,$oh)
$g.DrawImage($img,$dst,$crop,[System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
$bmp.Save($out,[System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose()
$img.Dispose()
"ok $out $ow x $oh"
