# Package just this module. Windows PowerShell 5.1 or PowerShell 7+.
# No extraction or writes outside the task directory. No file is overwritten.
[CmdletBinding()]
param([ValidatePattern('^[a-zA-Z0-9_-]{1,80}$')][string]$Name='20261226-fifth-render')
Set-StrictMode -Version Latest
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root=[System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$prefix=$root+[System.IO.Path]::DirectorySeparatorChar
$archive=Join-Path $root ($Name+'.zip')
if (Test-Path -LiteralPath $archive) {throw 'Choose another -Name. The archive already exists.'}

function Get-RenderPackageInput {
    param([System.IO.FileSystemInfo]$Item)
    if (($Item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -or
        !$Item.FullName.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) {
        throw ('Unexpected path '+$Item.FullName)
    }
    if ($Item.PSIsContainer) {
        foreach ($child in Get-ChildItem -LiteralPath $Item.FullName) {
            Get-RenderPackageInput -Item $child
        }
    } else {
        $Item
    }
}
$files=@{}
foreach ($object in @('README.md','renderer.js','renderer.d.ts','THE_FIFTH_POSTULATE.html',
        'index.html','assets.html','demo','docs','src','tools','tests')) {
    $item=Get-Item -LiteralPath (Join-Path $root $object)
    foreach ($file in Get-RenderPackageInput -Item $item) {
        $rel=$file.FullName.Substring($prefix.Length).Replace('\','/')
        $key='20261226-fifth-render/'+$rel
        $files.Add($key,$file)
    }
}
$zip=[System.IO.Compression.ZipFile]::Open($archive,[System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($key in ($files.Keys | Sort-Object)) {
        $null=[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip,$files[$key].FullName,$key,[System.IO.Compression.CompressionLevel]::Optimal)
    }
} finally { $zip.Dispose() }

$zip=[System.IO.Compression.ZipFile]::OpenRead($archive)
try {
    foreach ($entry in $zip.Entries) {
        $key=$entry.FullName
        if (!$files.ContainsKey($key)) { throw ('Unexpected or duplicate entry '+$key) }
        $content=$entry.Open()
        try { $actual=(Get-FileHash -InputStream $content -Algorithm SHA256).Hash }
        finally { $content.Dispose() }
        $expected=(Get-FileHash -LiteralPath $files[$key].FullName -Algorithm SHA256).Hash
        if ($actual -ne $expected) { throw ('Content mismatch '+$key) }
        $files.Remove($key)
    }
    if ($files.Count) {throw ('Missing files '+$files.Count)}
    Write-Output ('Verified '+$zip.Entries.Count+' files using SHA-256.')
} finally { $zip.Dispose() }
Write-Output ($archive+' ('+(Get-Item -LiteralPath $archive).Length+' bytes)')
Write-Output (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
