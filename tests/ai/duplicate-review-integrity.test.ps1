$ErrorActionPreference = "Stop"

$root = (Resolve-Path (
    Join-Path $PSScriptRoot "../.."
)).Path

$review = Join-Path $root `
    "docs/ai-development/duplicate-detection/review"

$originalVerifier = Join-Path $root `
    "scripts/verify-duplicate-review-content.js"

$overlapVerifier = Join-Path $root `
    "scripts/verify-duplicate-overlap-content.js"

$originalFile = "duplicate-reviewer-1.csv"
$overlapFile = "cross-pair-overlap-review.csv"
$activeFile = "active-status-overlap-review.csv"

$protected = @(
    Get-ChildItem (
        Join-Path $root "docs/ai-development"
    ) -File -Recurse

    Get-ChildItem (
        Join-Path $root "tests/fixtures/duplicates"
    ) -File

    Get-ChildItem (
        Join-Path $root "scripts"
    ) -File

    Get-ChildItem (
        Join-Path $root "tests/ai"
    ) -File
)

$hashes = @{}

foreach ($file in $protected) {
    $hashes[$file.FullName] = (
        Get-FileHash $file.FullName -Algorithm SHA256
    ).Hash
}

$tempRoot = Join-Path (
    [System.IO.Path]::GetTempPath()
) (
    "fixit-review-integrity-" +
    [Guid]::NewGuid().ToString("N")
)

$null = New-Item -ItemType Directory -Path $tempRoot

$script:passed = 0
$script:failed = 0

function Assert-Equal {
    param($Actual, $Expected, [string]$Message)

    if ($Actual -cne $Expected) {
        throw "$Message - Expected: $Expected; Actual: $Actual"
    }
}

function Invoke-Test {
    param(
        [string]$Name,
        [scriptblock]$Body
    )

    $directory = Join-Path $tempRoot (
        [Guid]::NewGuid().ToString("N")
    )

    $null = New-Item `
        -ItemType Directory `
        -Path $directory

    try {
        Copy-Item `
            (Join-Path $review "*.csv") `
            $directory

        & $Body $directory

        $script:passed++

        Write-Host "PASS: $Name" -ForegroundColor Green
    }
    catch {
        $script:failed++

        Write-Host "FAIL: $Name" -ForegroundColor Red
        Write-Host $_.Exception.Message
    }
    finally {
        Remove-Item $directory -Recurse -Force
    }
}

function Invoke-Verifier {
    param(
        [string]$Verifier,
        [string]$Directory
    )

    $previous = $ErrorActionPreference

    try {
        $ErrorActionPreference = "Continue"

        $output = @(node $Verifier $Directory 2>&1)
        $exitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previous
    }

    return [PSCustomObject]@{
        ExitCode = $exitCode
        Output = ($output -join "`n")
    }
}

function Assert-Pass {
    param(
        [string]$Verifier,
        [string]$Directory,
        [string]$ExpectedOutput
    )

    $result = Invoke-Verifier $Verifier $Directory

    if ($result.ExitCode -ne 0) {
        throw $result.Output
    }

    if ($result.Output -notmatch $ExpectedOutput) {
        throw "Expected success marker missing."
    }

    return $result.Output
}

function Assert-Reject {
    param(
        [string]$Verifier,
        [string]$Directory,
        [string]$Reason
    )

    $result = Invoke-Verifier $Verifier $Directory

    if ($result.ExitCode -eq 0) {
        throw "Verifier accepted unauthorized mutation."
    }

    if ($result.Output -notmatch $Reason) {
        throw "Unexpected rejection reason: $($result.Output)"
    }
}

function Edit-Rows {
    param(
        [string]$Directory,
        [string]$Filename,
        [scriptblock]$Editor
    )

    $file = Join-Path $Directory $Filename

    $rows = @(Import-Csv $file -Encoding UTF8)

    if ($rows.Count -eq 0) {
        throw "Empty test worksheet."
    }

    & $Editor $rows

    $rows |
        Export-Csv $file `
            -NoTypeInformation `
            -Encoding UTF8
}

function Replace-Header {
    param(
        [string]$Directory,
        [string]$Filename,
        [string]$Old,
        [string]$New
    )

    $file = Join-Path $Directory $Filename

    $text = [System.IO.File]::ReadAllText($file)

    $end = $text.IndexOf("`n")

    if ($end -lt 0) {
        throw "CSV header line missing."
    }

    $header = $text.Substring(0, $end)
    $body = $text.Substring($end)

    $count = [regex]::Matches(
        $header,
        [regex]::Escape($Old)
    ).Count

    Assert-Equal $count 1 "Header mutation target"

    $header = $header.Replace($Old, $New)

    [System.IO.File]::WriteAllText(
        $file,
        $header + $body,
        [System.Text.UTF8Encoding]::new($true)
    )
}

# Ensure consistent decoding of Node.js output on Windows.
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)

function Assert-SummaryValue {
    param(
        [string]$Output,
        [string]$Field,
        [string]$Value
    )

    $pattern = (
        [regex]::Escape($Field) +
        "\s*[\u2502|]\s*" +
        [regex]::Escape($Value) +
        "\s*[\u2502|]"
    )

    if ($Output -notmatch $pattern) {
        throw "Expected summary value: $Field = $Value"
    }
}

try {
    Write-Host "`nGROUP 1: ORIGINAL VERIFIER HARDENING"

    Invoke-Test "01 - Original baseline" {
        param($d)

        $null = Assert-Pass `
            $originalVerifier $d `
            "ORIGINAL DATASET CONTENT VERIFIED"
    }

    Invoke-Test "02 - Original authorized answers" {
        param($d)

        Edit-Rows $d $originalFile {
            param($rows)

            $rows[0]."Observed Relationship" = "Duplicate"
            $rows[0]."Reviewer Notes" = "Artificial test."
        }

        $null = Assert-Pass `
            $originalVerifier $d `
            "ORIGINAL DATASET CONTENT VERIFIED"
    }

    Invoke-Test "03 - Original row reordering" {
        param($d)

        $file = Join-Path $d $originalFile

        $rows = @(Import-Csv $file -Encoding UTF8)

        $sorted = @(
            $rows | Sort-Object "Pair ID" -Descending
        )

        $sorted |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        Assert-Equal @(
            Import-Csv $file -Encoding UTF8
        ).Count 180 "Reordered rows"

        $null = Assert-Pass `
            $originalVerifier $d `
            "ORIGINAL DATASET CONTENT VERIFIED"
    }

    Invoke-Test "04 - Original extra header" {
        param($d)

        $file = Join-Path $d $originalFile

        $rows = @(Import-Csv $file -Encoding UTF8)

        $modified = @(
            $rows | Select-Object *, @{
                Name = "Unexpected"
                Expression = { "" }
            }
        )

        $modified |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        Assert-Reject `
            $originalVerifier $d `
            "Exact header mismatch"
    }

    Invoke-Test "05 - Original missing header" {
        param($d)

        $file = Join-Path $d $originalFile

        $rows = @(Import-Csv $file -Encoding UTF8)

        $modified = @(
            $rows |
                Select-Object * -ExcludeProperty "Reviewer Notes"
        )

        $modified |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        Assert-Reject `
            $originalVerifier $d `
            "Exact header mismatch"
    }

    Invoke-Test "06 - Original reordered headers" {
        param($d)

        $file = Join-Path $d $originalFile

        $rows = @(Import-Csv $file -Encoding UTF8)

        $headers = @(
            $rows[0].PSObject.Properties.Name
        )

        [array]::Reverse($headers)

        $modified = @(
            $rows | Select-Object -Property $headers
        )

        $modified |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        Assert-Reject `
            $originalVerifier $d `
            "Exact header mismatch"
    }

    Invoke-Test "07 - Original header capitalization" {
        param($d)

        Replace-Header $d $originalFile `
            '"Pair ID"' '"pair id"'

        Assert-Reject `
            $originalVerifier $d `
            "Exact header mismatch"
    }

    Invoke-Test "08 - Original blank header" {
        param($d)

        Replace-Header $d $originalFile `
            '"Reviewer Notes"' '""'

        Assert-Reject `
            $originalVerifier $d `
            "Blank CSV header"
    }

    Invoke-Test "09 - Original duplicate header" {
        param($d)

        Replace-Header $d $originalFile `
            '"Reviewer Notes"' '"pair id"'

        Assert-Reject `
            $originalVerifier $d `
            "Duplicate CSV headers"
    }

    Invoke-Test "10 - Original invalid UTF-8" {
        param($d)

        [System.IO.File]::WriteAllBytes(
            (Join-Path $d $originalFile),
            [byte[]]@(255, 254, 255)
        )

        Assert-Reject `
            $originalVerifier $d `
            "UTF-8|utf-8|encoded data"
    }

    Write-Host "`nGROUP 2: OVERLAP AUTHORIZED EDITS"

    Invoke-Test "11 - Overlap blank baseline" {
        param($d)

        $output = Assert-Pass `
            $overlapVerifier $d `
            "OVERLAP CONTENT VERIFIED"

        Assert-SummaryValue $output "BlankReviewRecords" "22"
        Assert-SummaryValue $output "BlankAnswerFields" "66"
    }

    Invoke-Test "12 - Original overlap row reordering" {
        param($d)

        $file = Join-Path $d $overlapFile

        $rows = @(Import-Csv $file -Encoding UTF8)

        $sorted = @(
            $rows | Sort-Object "Review ID" -Descending
        )

        $sorted |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        $written = @(Import-Csv $file -Encoding UTF8)

        Assert-Equal $written.Count 19 "Reordered records"
        Assert-Equal $written[0]."Review ID" `
            "OVERLAP-019" "First record"

        $null = Assert-Pass `
            $overlapVerifier $d `
            "OVERLAP CONTENT VERIFIED"
    }

    Invoke-Test "13 - Original overlap authorized answers" {
        param($d)

        Edit-Rows $d $overlapFile {
            param($rows)

            $rows[0]."Reviewed Relationship" = "Different Incident"
            $rows[0]."Recommended Action" = "Retain"
            $rows[0]."Reviewer Notes" = "Artificial test."
        }

        $output = Assert-Pass `
            $overlapVerifier $d `
            "OVERLAP CONTENT VERIFIED"

        Assert-SummaryValue $output "CompleteReviewRecords" "1"
        Assert-SummaryValue $output "PopulatedAnswerFields" "3"
    }

    Invoke-Test "14 - Active overlap authorized answers" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Reviewed Relationship" = "Different Incident"
            $rows[0]."Recommended Action" = "Retain"
            $rows[0]."Reviewer Notes" = "Artificial test."
        }

        $output = Assert-Pass `
            $overlapVerifier $d `
            "OVERLAP CONTENT VERIFIED"

        Assert-SummaryValue $output "CompleteReviewRecords" "1"
    }

    Invoke-Test "15 - Multiline quoted notes" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Reviewer Notes" =
                "First line`r`nSecond line, `"quoted`"."
        }

        $output = Assert-Pass `
            $overlapVerifier $d `
            "OVERLAP CONTENT VERIFIED"

        Assert-SummaryValue $output "IncompleteReviewRecords" "1"
    }

    Write-Host "`nGROUP 3: OVERLAP IMMUTABLE CONTENT"

    Invoke-Test "16 - Modified description" {
        param($d)

        Edit-Rows $d $overlapFile {
            param($rows)

            $rows[0]."Description A" = "Modified text."
        }

        Assert-Reject $overlapVerifier $d `
            "Description A modified"
    }

    Invoke-Test "17 - Modified similarity score" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0].Jaccard = "0.01"
        }

        Assert-Reject $overlapVerifier $d `
            "Jaccard modified"
    }

    Invoke-Test "18 - Modified location" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Building A" = "Different building"
        }

        Assert-Reject $overlapVerifier $d `
            "Building A modified"
    }

    Invoke-Test "19 - Modified report status" {
        param($d)

        Edit-Rows $d $overlapFile {
            param($rows)

            $rows[0]."Status A" = "Invalid Status"
        }

        Assert-Reject $overlapVerifier $d `
            "Status A modified"
    }

    Invoke-Test "20 - Modified dataset version" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Dataset A" = "modified-version"
        }

        Assert-Reject $overlapVerifier $d `
            "Dataset A modified"
    }

    Invoke-Test "21 - Duplicate overlap ID" {
        param($d)

        Edit-Rows $d $overlapFile {
            param($rows)

            $rows[1]."Review ID" = $rows[0]."Review ID"
        }

        Assert-Reject $overlapVerifier $d `
            "duplicate Review ID"
    }

    Invoke-Test "22 - Unknown overlap ID" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Review ID" = "as-ov-001"
        }

        Assert-Reject $overlapVerifier $d `
            "unknown Review ID"
    }

    Invoke-Test "23 - Missing overlap row" {
        param($d)

        $file = Join-Path $d $overlapFile

        $rows = @(Import-Csv $file -Encoding UTF8)

        $rows[0..17] |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        Assert-Reject $overlapVerifier $d `
            "incorrect row count"
    }

    Invoke-Test "24 - Modified overlap header" {
        param($d)

        Replace-Header $d $activeFile `
            '"Review ID"' '"review id"'

        Assert-Reject $overlapVerifier $d `
            "incorrect headers"
    }

    Invoke-Test "25 - Overlap invalid UTF-8" {
        param($d)

        [System.IO.File]::WriteAllBytes(
            (Join-Path $d $activeFile),
            [byte[]]@(255, 254, 255)
        )

        Assert-Reject $overlapVerifier $d `
            "UTF-8|utf-8|encoded data"
    }

    Write-Host "`nGROUP 4: OVERLAP ANSWER VALIDATION"

    Invoke-Test "26 - Invalid relationship" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Reviewed Relationship" = "Invalid"
        }

        Assert-Reject $overlapVerifier $d `
            "invalid Reviewed Relationship"
    }

    Invoke-Test "27 - Invalid recommended action" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Recommended Action" = "Invalid"
        }

        Assert-Reject $overlapVerifier $d `
            "invalid Recommended Action"
    }

    Invoke-Test "28 - Missing required notes" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Reviewed Relationship" = "Different Incident"
            $rows[0]."Recommended Action" = "Retain"
            $rows[0]."Reviewer Notes" = ""
        }

        $output = Assert-Pass `
            $overlapVerifier $d `
            "OVERLAP CONTENT VERIFIED"

        Assert-SummaryValue $output "IncompleteReviewRecords" "1"
        Assert-SummaryValue $output "CompleteReviewRecords" "0"
    }

    Invoke-Test "29 - Uncertain relationship requires reconciliation" {
        param($d)

        Edit-Rows $d $activeFile {
            param($rows)

            $rows[0]."Reviewed Relationship" = "Uncertain"
            $rows[0]."Recommended Action" = "Needs Clarification"
            $rows[0]."Reviewer Notes" = "Artificial test."
        }

        $output = Assert-Pass `
            $overlapVerifier $d `
            "OVERLAP CONTENT VERIFIED"

        Assert-SummaryValue $output "CompleteReviewRecords" "1"

        if ($output -notmatch "AS-OV-001[^\r\n]*Complete[^\r\n]*true") {
            throw "Reconciliation flag missing."
        }

        Assert-SummaryValue $output "EvaluationAuthorized" "false"
    }

    Invoke-Test "30 - Complete artificial overlap review" {
        param($d)

        foreach ($filename in @($overlapFile, $activeFile)) {

            Edit-Rows $d $filename {
                param($rows)

                foreach ($row in $rows) {
                    $row."Reviewed Relationship" = "Different Incident"
                    $row."Recommended Action" = "Retain"
                    $row."Reviewer Notes" = "Artificial test only."
                }
            }
        }

        $output = Assert-Pass `
            $overlapVerifier $d `
            "OVERLAP CONTENT VERIFIED"

        Assert-SummaryValue $output "CompleteReviewRecords" "22"
        Assert-SummaryValue $output "PopulatedAnswerFields" "66"
        Assert-SummaryValue $output "BlankAnswerFields" "0"
        Assert-SummaryValue $output "ReconciliationCompleted" "false"
        Assert-SummaryValue $output "EvaluationAuthorized" "false"
    }
}
finally {
    Remove-Item $tempRoot -Recurse -Force

    Write-Host "`nVERIFY PROTECTED FILES"

    foreach ($file in $hashes.Keys) {

        $current = (
            Get-FileHash $file -Algorithm SHA256
        ).Hash

        if ($current -ne $hashes[$file]) {
            throw "Protected file modified: $file"
        }
    }
}

Write-Host "`nREVIEW INTEGRITY REGRESSION SUMMARY"

[PSCustomObject]@{
    TotalTests = $script:passed + $script:failed
    Passed = $script:passed
    Failed = $script:failed
    ProtectedFilesVerified = $hashes.Count
    ProtectedFilesModified = $false
    TemporaryTestDataRemoved = $true
    ActualReviewerAnswersModified = $false
    ArtificialTestDataOnly = $true
    HumanReviewCompleted = $false
    EvaluationAuthorized = $false
} | Format-List

if ($script:passed -ne 30 -or $script:failed -ne 0) {
    throw "Review integrity regression tests failed."
}

Write-Host "`nALL 30 REVIEW INTEGRITY TESTS PASSED" `
    -ForegroundColor Green