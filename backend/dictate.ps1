# Build the optional offline recognizer from the included local C# source.
$ErrorActionPreference='Stop'
$lib=(Get-ChildItem "$env:WINDIR/Microsoft.NET/assembly/GAC_MSIL/System.Speech/*/System.Speech.dll" | Select-Object -First 1).FullName
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo "/reference:$lib" "/out:$PSScriptRoot\Dictate.exe" "$PSScriptRoot\Dictate.cs"
if($LASTEXITCODE -ne 0){throw 'Speech recognizer build failed'}
