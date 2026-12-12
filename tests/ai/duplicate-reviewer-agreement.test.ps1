$ErrorActionPreference = "Stop"

$root = (
    Resolve-Path (Join-Path $PSScriptRoot "../..")
).Path

$source = Join-Path $root `
    "docs/ai-development/duplicate-detection/review"

$utility = Join-Path $root `
    "scripts/compare-duplicate-reviews.ps1"

$files = @(
    "duplicate-reviewer-1.csv",
    "duplicate-reviewer-2.csv",
    "duplicate-context-reviewer-1.csv",
    "duplicate-context-reviewer-2.csv",
    "duplicate-original-labels.csv"
)

$before = @{}

Get-ChildItem $source -Filter "*.csv" |
    ForEach-Object {
        $before[$_.FullName] = (
            Get-FileHash $_.FullName -Algorithm SHA256
        ).Hash
    }

$temp = Join-Path ([System.IO.Path]::GetTempPath()) `
    ("fixit-duplicate-review-" + [guid]::NewGuid())

New-Item -ItemType Directory -Path $temp | Out-Null

$script:passed = 0

function Assert-Equal {
    param($Actual, $Expected, [string]$Message)

    if ($Actual -cne $Expected) {
        throw "$Message | Expected: $Expected | Actual: $Actual"
    }
}

function Reset-Worksheets {
    Get-ChildItem $temp -File |
        Remove-Item -Force

    foreach ($name in $files) {
        Copy-Item (Join-Path $source $name) `
            (Join-Path $temp $name)
    }

    foreach ($reviewer in @(1, 2)) {
        $path = Join-Path $temp `
            "duplicate-reviewer-$reviewer.csv"

        $rows = @(Import-Csv $path -Encoding UTF8)

        foreach ($row in $rows) {
            foreach ($field in @(
                "Observed Relationship",
                "Evidence Sufficiency",
                "Location Consistency",
                "Natural Language A",
                "Natural Language B",
                "Reviewer Notes"
            )) {
                $row.$field = ""
            }
        }

        $rows | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8

        $path = Join-Path $temp `
            "duplicate-context-reviewer-$reviewer.csv"

        $rows = @(Import-Csv $path -Encoding UTF8)

        foreach ($row in $rows) {
            $row.'Reviewed Incident Identity' = ""
            $row.'Review Decision' = ""
            $row.'Reviewer Notes' = ""
        }

        $rows | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8
    }
}

function Set-InitialAnswers {
    param(
        [int]$Reviewer,
        [string[]]$Answers
    )

    $path = Join-Path $temp `
        "duplicate-reviewer-$Reviewer.csv"

    $rows = @(Import-Csv $path -Encoding UTF8)

    $ordered = @(
        $rows | Sort-Object -Property "Pair ID"
    )

    for ($i = 0; $i -lt $Answers.Count; $i++) {
        $row = $ordered[$i]

        $row.'Observed Relationship' = $Answers[$i]
        $row.'Evidence Sufficiency' = "Sufficient"
        $row.'Location Consistency' = "Consistent"
        $row.'Natural Language A' = "Yes"
        $row.'Natural Language B' = "Yes"
        $row.'Reviewer Notes' = "Artificial test answer."
    }

    $rows | Export-Csv $path `
        -NoTypeInformation -Encoding UTF8
}

function Invoke-Utility {
    param([bool]$ShouldPass = $true)

    $log = Join-Path $temp "execution.log"

    $process = Start-Process `
        -FilePath "powershell.exe" `
        -ArgumentList @(
            "-NoProfile",
            "-File",
            "`"$utility`"",
            "-ReviewDirectory",
            "`"$temp`""
        ) `
        -RedirectStandardOutput $log `
        -RedirectStandardError (
            Join-Path $temp "errors.log"
        ) `
        -NoNewWindow `
        -Wait `
        -PassThru

    $output = Get-Content $log -Raw

    if ($ShouldPass -and $process.ExitCode -ne 0) {
        Get-Content (Join-Path $temp "errors.log")
        throw "Expected successful execution."
    }

    if (-not $ShouldPass -and $process.ExitCode -eq 0) {
        throw "Expected execution to reject invalid input."
    }

    return [string]$output
}

function Get-RelationshipMetric {
    $result = Get-ChildItem $temp `
        -Filter "agreement-results-*.csv" |
        Select-Object -First 1

    if (-not $result) {
        throw "Agreement result file missing."
    }

    return Import-Csv $result.FullName |
        Where-Object {
            $_.Dataset -eq "Overall" -and
            $_.Field -eq "Observed Relationship"
        }
}

function Run-Test {
    param(
        [string]$Name,
        [scriptblock]$Action
    )

    Reset-Worksheets

    & $Action

    $script:passed++

    Write-Host "PASS: $Name" -ForegroundColor Green
}

try {
    Run-Test "Empty worksheets" {
        $output = Invoke-Utility

        if ($output -notmatch "Agreement cannot be estimated") {
            throw "Expected unavailable agreement."
        }

        Assert-Equal `
            @(Get-ChildItem $temp `
                -Filter "agreement-results-*.csv").Count `
            0 "Unexpected metrics file"
    }

    Run-Test "Only one reviewer completed" {
        Set-InitialAnswers 1 @("Duplicate")

        $output = Invoke-Utility

        if ($output -notmatch "Agreement cannot be estimated") {
            throw "Unexpected paired agreement."
        }
    }

    Run-Test "Perfect balanced agreement" {
        $answers = @(
            "Duplicate", "Non-Duplicate",
            "Duplicate", "Non-Duplicate"
        )

        Set-InitialAnswers 1 $answers
        Set-InitialAnswers 2 $answers

        $null = Invoke-Utility
        $metric = Get-RelationshipMetric

        Assert-Equal $metric.PairedComplete 4 "Paired count"
        Assert-Equal ([double]$metric.Kappa) 1 "Kappa"
    }

    Run-Test "Complete opposite agreement" {
        Set-InitialAnswers 1 @(
            "Duplicate", "Non-Duplicate",
            "Duplicate", "Non-Duplicate"
        )

        Set-InitialAnswers 2 @(
            "Non-Duplicate", "Duplicate",
            "Non-Duplicate", "Duplicate"
        )

        $null = Invoke-Utility
        $metric = Get-RelationshipMetric

        Assert-Equal ([double]$metric.Kappa) -1 "Kappa"
    }

    Run-Test "Perfect single-class agreement" {
        Set-InitialAnswers 1 @("Duplicate", "Duplicate")
        Set-InitialAnswers 2 @("Duplicate", "Duplicate")

        $null = Invoke-Utility
        $metric = Get-RelationshipMetric

        Assert-Equal $metric.Kappa "Undefined" "Kappa"
    }

    Run-Test "Partial agreement" {
        Set-InitialAnswers 1 @(
            "Duplicate", "Duplicate",
            "Non-Duplicate", "Non-Duplicate"
        )

        Set-InitialAnswers 2 @(
            "Duplicate", "Duplicate",
            "Non-Duplicate", "Duplicate"
        )

        $null = Invoke-Utility
        $metric = Get-RelationshipMetric

        Assert-Equal `
            ([double]$metric.ObservedAgreementPercent) `
            75 "Observed agreement"

        Assert-Equal ([double]$metric.Kappa) 0.5 "Kappa"
    }

    Run-Test "Unsure is a valid response" {
        Set-InitialAnswers 1 @("Unsure", "Duplicate")
        Set-InitialAnswers 2 @("Unsure", "Duplicate")

        $null = Invoke-Utility
        $metric = Get-RelationshipMetric

        Assert-Equal $metric.PairedComplete 2 "Paired count"
        Assert-Equal ([double]$metric.Kappa) 1 "Kappa"
    }

    Run-Test "Missing required notes" {
        Set-InitialAnswers 1 @("Unsure")
        Set-InitialAnswers 2 @("Unsure")

        $path = Join-Path $temp "duplicate-reviewer-1.csv"
        $rows = @(Import-Csv $path -Encoding UTF8)

        foreach ($row in $rows) {
            $row.'Reviewer Notes' = ""
        }

        $rows | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8

        $output = Invoke-Utility

        if ($output -notmatch "Agreement cannot be estimated") {
            throw "Incomplete assessment was accepted."
        }
    }

    Run-Test "Invalid reviewer answer" {
        Set-InitialAnswers 1 @("Invalid")

        $null = Invoke-Utility $false
    }

    Run-Test "Duplicate Pair ID" {
        $path = Join-Path $temp "duplicate-reviewer-1.csv"
        $rows = @(Import-Csv $path -Encoding UTF8)

        $rows[1].'Pair ID' = $rows[0].'Pair ID'

        $rows | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8

        $null = Invoke-Utility $false
    }

    Run-Test "Missing report row" {
        $path = Join-Path $temp "duplicate-reviewer-1.csv"
        $rows = @(Import-Csv $path -Encoding UTF8)

        $rows[1..179] | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8

        $null = Invoke-Utility $false
    }

    Run-Test "Identical unauthorized description changes" {
        foreach ($reviewer in @(1, 2)) {
            $path = Join-Path $temp `
                "duplicate-reviewer-$reviewer.csv"

            $rows = @(Import-Csv $path -Encoding UTF8)

            $row = $rows |
                Sort-Object -Property "Pair ID" |
                Select-Object -First 1

            $row.'Report A Description' = "Modified content."

            $rows | Export-Csv $path `
                -NoTypeInformation -Encoding UTF8
        }

        $null = Invoke-Utility $false
    }

    Run-Test "Identical unauthorized context changes" {
        foreach ($reviewer in @(1, 2)) {
            $path = Join-Path $temp `
                "duplicate-context-reviewer-$reviewer.csv"

            $rows = @(Import-Csv $path -Encoding UTF8)

            $row = $rows |
                Sort-Object -Property "Pair ID" |
                Select-Object -First 1

            $row.'Synthetic Incident Context' = "Modified context."

            $rows | Export-Csv $path `
                -NoTypeInformation -Encoding UTF8
        }

        $null = Invoke-Utility $false
    }

    Run-Test "Modified original proposed label" {
        $path = Join-Path $temp `
            "duplicate-original-labels.csv"

        $rows = @(Import-Csv $path -Encoding UTF8)

        if ($rows[0].'Proposed Incident Identity' -eq "Duplicate") {
            $rows[0].'Proposed Incident Identity' = "Non-Duplicate"
        }
        else {
            $rows[0].'Proposed Incident Identity' = "Duplicate"
        }

        $rows | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8

        $null = Invoke-Utility $false
    }

    Run-Test "Stage 2 without Stage 1" {
        foreach ($reviewer in @(1, 2)) {
            $path = Join-Path $temp `
                "duplicate-context-reviewer-$reviewer.csv"

            $rows = @(Import-Csv $path -Encoding UTF8)

            $row = $rows |
                Sort-Object -Property "Pair ID" |
                Select-Object -First 1

            $row.'Reviewed Incident Identity' = "Duplicate"
            $row.'Review Decision' = "Accept"
            $row.'Reviewer Notes' = "Artificial test."

            $rows | Export-Csv $path `
                -NoTypeInformation -Encoding UTF8
        }

        $output = Invoke-Utility

        if ($output -notmatch "Agreement cannot be estimated") {
            throw "Stage 2 incorrectly accepted."
        }
    }

    foreach ($path in $before.Keys) {
        Assert-Equal `
            (Get-FileHash $path -Algorithm SHA256).Hash `
            $before[$path] `
            "Original worksheet changed"
    }

    $script:passed++

    Write-Host "PASS: Original worksheet preservation" `
        -ForegroundColor Green

    Write-Host "`nAUTOMATED TEST SUMMARY"

    [PSCustomObject]@{
        TotalTests = 16
        Passed = $script:passed
        Failed = 16 - $script:passed
        OriginalReviewFilesModified = $false
        ArtificialAnswersOnly = $true
        HumanReviewCompleted = $false
        EvaluationAuthorized = $false
    } | Format-List

    Assert-Equal $script:passed 16 "Total passed tests"

    Write-Host "ALL REVIEWER AGREEMENT TESTS PASSED" `
        -ForegroundColor Green
}
finally {
    Remove-Item -LiteralPath $temp -Recurse -Force
}