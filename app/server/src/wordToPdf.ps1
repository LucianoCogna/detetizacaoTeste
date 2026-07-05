param(
    [Parameter(Mandatory = $true)]
    [string]$JobFile
)

$ErrorActionPreference = "Stop"

$jobs = Get-Content -Raw -Path $JobFile -Encoding UTF8 | ConvertFrom-Json
$results = @()

$word = New-Object -ComObject Word.Application
$word.Visible = $false
$word.DisplayAlerts = 0

try {
    foreach ($job in $jobs) {
        $result = [ordered]@{
            input   = $job.input
            output  = $job.output
            success = $false
            error   = $null
        }
        try {
            $doc = $word.Documents.Open($job.input, $false, $true, $false)
            $doc.SaveAs($job.output, 17) # wdFormatPDF
            $doc.Close($false)
            $result.success = $true
        }
        catch {
            $result.error = $_.Exception.Message
        }
        $results += New-Object PSObject -Property $result
    }
}
finally {
    $word.Quit()
    [System.Runtime.Interopservices.Marshal]::ReleaseComObject($word) | Out-Null
}

$results | ConvertTo-Json -Depth 3 | Set-Content -Path "$JobFile.result.json" -Encoding UTF8
