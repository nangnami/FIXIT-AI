$ErrorActionPreference = "Stop"

$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent

$tempRoot = Join-Path ([System.IO.Path]::GetTempPath()) `
    ("fixit-review-test-" + [guid]::NewGuid().ToString())

$testScripts = Join-Path $tempRoot "scripts"

$testReview = Join-Path $tempRoot `
    "docs/ai-development/review"

$sourceReview = Join-Path $root `
    "docs/ai-development/review"

$passed = 0
$failed = 0

function Assert-True {
    param(
        [bool]$Condition,
        [string]$Message
    )

    if (-not $Condition) {
        throw $Message
    }
}

function Invoke-Test {
    param(
        [string]$Name,
        [scriptblock]$Test
    )

    try {
        & $Test

        $script:passed++

        Write-Host "PASS: $Name" -ForegroundColor Green
    } catch {
        $script:failed++

        Write-Host "FAIL: $Name" -ForegroundColor Red
        Write-Host $_.Exception.Message
    }
}

function Reset-Worksheets {
    foreach ($name in @(
        "validation-reviewer-1.csv",
        "validation-reviewer-2.csv"
    )) {
        Copy-Item `
            (Join-Path $sourceReview $name) `
            (Join-Path $testReview $name) `
            -Force
    }

    foreach ($name in @(
        "validation-reviewer-1.csv",
        "validation-reviewer-2.csv"
    )) {
        $path = Join-Path $testReview $name

        $rows = @(Import-Csv $path)

        foreach ($row in $rows) {
            $row.'Reviewed Category' = ""
            $row.'Reviewed Priority' = ""
            $row.'Semantic Duplicate' = ""
            $row.'Similar Report ID' = ""
            $row.'Natural Language' = ""
            $row.Decision = ""
            $row.'Reviewer Notes' = ""
        }

        $rows | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8
    }

    Get-ChildItem $testReview `
        -Filter "review-disagreements-*.csv" |
        Remove-Item -Force
}

function Set-CompleteReview {
    param(
        [int]$Reviewer,
        [int]$Count = 150,
        [string]$Category = "Electrical",
        [string]$Priority = "Low",
        [switch]$Balanced
    )

    $path = Join-Path $testReview `
        "validation-reviewer-$Reviewer.csv"

    $rows = @(Import-Csv $path)

    $categories = @(
        "Electrical",
        "Plumbing",
        "Furniture",
        "Structural",
        "Others"
    )

    $priorities = @("Low", "Medium", "High")

    for ($i = 0; $i -lt $Count; $i++) {
        $row = $rows[$i]

        if ($Balanced) {
            $row.'Reviewed Category' =
                $categories[$i % 5]

            $row.'Reviewed Priority' =
                $priorities[$i % 3]
        } else {
            $row.'Reviewed Category' = $Category
            $row.'Reviewed Priority' = $Priority
        }

        $row.'Semantic Duplicate' = "No"
        $row.'Similar Report ID' = ""
        $row.'Natural Language' = "Yes"
        $row.Decision = "Accept"
        $row.'Reviewer Notes' = ""
    }

    $rows | Export-Csv $path `
        -NoTypeInformation -Encoding UTF8
}

function Update-FirstRow {
    param(
        [int]$Reviewer,
        [scriptblock]$Update
    )

    $path = Join-Path $testReview `
        "validation-reviewer-$Reviewer.csv"

    $rows = @(Import-Csv $path)

    & $Update $rows[0]

    $rows | Export-Csv $path `
        -NoTypeInformation -Encoding UTF8
}

function Run-Utility {
    $scriptPath = Join-Path $testScripts `
        "compare-validation-reviews.ps1"

    $previousPreference = $ErrorActionPreference

    try {
        $ErrorActionPreference = "Continue"

        $output = powershell.exe `
            -NoProfile `
            -File $scriptPath 2>&1

        $exitCode = $LASTEXITCODE
    } finally {
        $ErrorActionPreference = $previousPreference
    }

    return [PSCustomObject]@{
        ExitCode = $exitCode
        Output = ($output | Out-String)
    }
}

function Assert-Output {
    param(
        $Result,
        [string]$Pattern
    )

    Assert-True `
        ($Result.Output -match $Pattern) `
        "Expected output not found: $Pattern"
}

$protectedFiles = @(
    Get-ChildItem $sourceReview -Filter "*.csv" -File |
        ForEach-Object {
            [PSCustomObject]@{
                Path = $_.FullName
                Hash = (Get-FileHash $_.FullName).Hash
            }
        }
)

try {
    New-Item -ItemType Directory `
        -Path $testScripts -Force | Out-Null

    New-Item -ItemType Directory `
        -Path $testReview -Force | Out-Null

    Copy-Item `
        (Join-Path $root "scripts/compare-validation-reviews.ps1") `
        $testScripts

    Copy-Item `
        (Join-Path $sourceReview "validation-original-labels.csv") `
        $testReview

    Copy-Item `
        (Join-Path $sourceReview "semantic-review-reference.csv") `
        $testReview

    Invoke-Test "Empty worksheets" {
        Reset-Worksheets

        $result = Run-Utility

        Assert-True ($result.ExitCode -eq 0) `
            "Unexpected execution failure."

        Assert-Output $result "PairedCompletedReports\s*:\s*0"
        Assert-Output $result "HUMAN REVIEW INCOMPLETE"
        Assert-Output $result "N/A"
    }

    Invoke-Test "Only one reviewer completed" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Balanced

        $result = Run-Utility

        Assert-Output $result "CompletedReviewer1\s*:\s*150"
        Assert-Output $result "CompletedReviewer2\s*:\s*0"
        Assert-Output $result "PairedCompletedReports\s*:\s*0"
    }

    Invoke-Test "Partial paired completion" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Count 10 -Balanced
        Set-CompleteReview -Reviewer 2 -Count 5 -Balanced

        $result = Run-Utility

        Assert-Output $result "PairedCompletedReports\s*:\s*5"
        Assert-Output $result "HUMAN REVIEW INCOMPLETE"
    }

    Invoke-Test "Perfect balanced agreement" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Balanced
        Set-CompleteReview -Reviewer 2 -Balanced

        $result = Run-Utility

        Assert-Output $result "PairedCompletedReports\s*:\s*150"
        Assert-Output $result "ReportsRequiringResolution\s*:\s*0"
        Assert-Output $result "READY FOR FINAL REVIEW SIGN-OFF"
        Assert-Output $result "EvaluationAuthorized\s*:\s*False"

        $lines = @(
            $result.Output -split "\r?\n" |
                Where-Object {
                    $_ -match "Reviewed (Category|Priority)\s+150"
                }
        )

        Assert-True ($lines.Count -eq 2) `
            "Expected two agreement results."

        foreach ($line in $lines) {
            Assert-True `
                ($line -match "100[.,]00\s*%\s+1([.,]0+)?\s*$") `
                "Expected perfect agreement and Kappa 1."
        }
    }

    Invoke-Test "Single-class Kappa is undefined" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1
        Set-CompleteReview -Reviewer 2

        $result = Run-Utility

        Assert-Output $result "Undefined"
        Assert-Output $result "PairedCompletedReports\s*:\s*150"
    }

    Invoke-Test "Category disagreement" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Balanced
        Set-CompleteReview -Reviewer 2 -Balanced

        Update-FirstRow 2 {
            param($row)

            $row.'Reviewed Category' = "Plumbing"
        }

        $result = Run-Utility

        Assert-Output $result "ReportsRequiringResolution\s*:\s*1"
        Assert-Output $result "REVIEW RESOLUTION REQUIRED"

        $file = Get-ChildItem $testReview `
            -Filter "review-disagreements-*.csv" |
            Select-Object -First 1

        Assert-True ($null -ne $file) `
            "Disagreement report was not created."

        $issues = @(Import-Csv $file.FullName)

        Assert-True ($issues.Count -eq 1) `
            "Expected one disagreement."

        Assert-True `
            ($issues[0].Issues -match "Category disagreement") `
            "Category disagreement was not recorded."
    }

    Invoke-Test "Priority disagreement" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Balanced
        Set-CompleteReview -Reviewer 2 -Balanced

        Update-FirstRow 2 {
            param($row)

            $row.'Reviewed Priority' = "High"
        }

        $result = Run-Utility

        Assert-Output $result "ReportsRequiringResolution\s*:\s*1"

        $file = Get-ChildItem $testReview `
            -Filter "review-disagreements-*.csv" |
            Select-Object -First 1

        $issues = @(Import-Csv $file.FullName)

        Assert-True `
            ($issues[0].Issues -match "Priority disagreement") `
            "Priority disagreement was not recorded."
    }

    Invoke-Test "Invalid category is incomplete" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Count 1

        Update-FirstRow 1 {
            param($row)

            $row.'Reviewed Category' = "Invalid"
        }

        $result = Run-Utility

        Assert-Output $result "CompletedReviewer1\s*:\s*0"
    }

    Invoke-Test "Invalid priority is incomplete" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Count 1

        Update-FirstRow 1 {
            param($row)

            $row.'Reviewed Priority' = "Critical"
        }

        $result = Run-Utility

        Assert-Output $result "CompletedReviewer1\s*:\s*0"
    }

    Invoke-Test "Duplicate flag requires matching ID" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Count 1

        Update-FirstRow 1 {
            param($row)

            $row.'Semantic Duplicate' = "Yes"
            $row.'Similar Report ID' = ""
            $row.'Reviewer Notes' = "Artificial test."
        }

        $result = Run-Utility

        Assert-Output $result "CompletedReviewer1\s*:\s*0"
    }

    Invoke-Test "Self-referencing duplicate is rejected" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Count 1

        Update-FirstRow 1 {
            param($row)

            $row.'Semantic Duplicate' = "Yes"
            $row.'Similar Report ID' = $row.'Report ID'
            $row.'Reviewer Notes' = "Artificial test."
        }

        $result = Run-Utility

        Assert-Output $result "CompletedReviewer1\s*:\s*0"
    }

    Invoke-Test "Unsure decision requires notes" {
        Reset-Worksheets

        Set-CompleteReview -Reviewer 1 -Count 1

        Update-FirstRow 1 {
            param($row)

            $row.Decision = "Unsure"
            $row.'Reviewer Notes' = ""
        }

        $result = Run-Utility

        Assert-Output $result "CompletedReviewer1\s*:\s*0"
    }

    Invoke-Test "Modified description is rejected" {
        Reset-Worksheets

        Update-FirstRow 1 {
            param($row)

            $row.Description = "Modified test description."
        }

        $result = Run-Utility

        Assert-True ($result.ExitCode -ne 0) `
            "Modified source report was accepted."

        Assert-Output $result "modified the source report"
    }

    Invoke-Test "Unknown report ID is rejected" {
        Reset-Worksheets

        Update-FirstRow 1 {
            param($row)

            $row.'Report ID' = "UNKNOWN-TEST-ID"
        }

        $result = Run-Utility

        Assert-True ($result.ExitCode -ne 0) `
            "Unknown report ID was accepted."

        Assert-Output $result "unknown ID"
    }

    Invoke-Test "Duplicate report ID is rejected" {
        Reset-Worksheets

        $path = Join-Path $testReview `
            "validation-reviewer-1.csv"

        $rows = @(Import-Csv $path)

        $rows[0].'Report ID' = $rows[1].'Report ID'

        # Preserve source fields to reach duplicate-ID validation.
        $rows[0].Description = $rows[1].Description
        $rows[0].Language = $rows[1].Language

        $rows | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8

        $result = Run-Utility

        Assert-True ($result.ExitCode -ne 0) `
            "Duplicate report ID was accepted."

        Assert-Output $result "duplicate ID"
    }

    Invoke-Test "Missing report is rejected" {
        Reset-Worksheets

        $path = Join-Path $testReview `
            "validation-reviewer-1.csv"

        $rows = @(Import-Csv $path)

        $rows[0..148] | Export-Csv $path `
            -NoTypeInformation -Encoding UTF8

        $result = Run-Utility

        Assert-True ($result.ExitCode -ne 0) `
            "Incomplete worksheet was accepted."

        Assert-Output $result "exactly 150 reports"
    }

    Invoke-Test "Actual worksheets remain unchanged" {
        foreach ($file in $protectedFiles) {
            Assert-True `
                ((Get-FileHash $file.Path).Hash -eq $file.Hash) `
                "Actual worksheet was modified: $($file.Path)"
        }
    }
} finally {
    if (Test-Path $tempRoot) {
        Remove-Item $tempRoot -Recurse -Force
    }
}

Write-Host "`nREVIEWER AGREEMENT TEST SUMMARY"

[PSCustomObject]@{
    TotalTests = $passed + $failed
    Passed = $passed
    Failed = $failed
    ArtificialTestCases = $true
    HumanReviewCompleted = $false
    EvaluationAuthorized = $false
} | Format-List

if ($failed -gt 0) {
    exit 1
}

Write-Host "ALL REVIEWER AGREEMENT TESTS PASSED" `
    -ForegroundColor Green

exit 0