param(
    [Parameter(Mandatory)]
    [ValidatePattern('^v\d+\.\d+\.\d+$')]
    [string]$Tag,

    [Parameter(Mandatory)]
    [string]$NotesFile
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$apk = Get-Item -LiteralPath (Join-Path $root 'exports/ResQLHS-Android-Demo.apk')
$notes = Get-Item -LiteralPath $NotesFile
if ($apk.PSIsContainer -or $apk.Length -eq 0 -or $notes.PSIsContainer) {
    throw 'Provide the verified APK and a release notes file.'
}

Push-Location -LiteralPath $root
try {
    $upstream = git rev-parse --abbrev-ref --symbolic-full-name '@{upstream}'
    if ($LASTEXITCODE -ne 0 -or $upstream -notlike 'origin/*') {
        throw 'Push this branch to origin before publishing a release.'
    }

    git fetch origin
    if ($LASTEXITCODE -ne 0) { throw 'Could not verify the GitHub source commit.' }
    $head = git rev-parse HEAD
    $remoteHead = git rev-parse $upstream
    if ($LASTEXITCODE -ne 0 -or $head -ne $remoteHead) {
        throw 'Push this source commit to GitHub before publishing its APK.'
    }
    if (git status --porcelain -- app shared) {
        throw 'Commit the app and shared changes before publishing their APK.'
    }

    $repo = gh repo view --json nameWithOwner --jq .nameWithOwner
    if ($LASTEXITCODE -ne 0 -or !$repo) { throw 'GitHub repository could not be found.' }

    gh release create $Tag $apk.FullName --repo $repo --target $head --title "ResQLHS Android Demo $Tag" --notes-file $notes.FullName --latest
    if ($LASTEXITCODE -ne 0) { throw "Could not publish $Tag." }
} finally {
    Pop-Location
}
