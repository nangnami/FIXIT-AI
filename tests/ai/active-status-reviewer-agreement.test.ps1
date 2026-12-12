$ErrorActionPreference = "Stop"

$root = (
    Resolve-Path (
        Join-Path $PSScriptRoot "../.."
    )
).Path

$review = Join-Path $root `
    "docs/ai-development/duplicate-detection/review/active-status"

$utility = Join-Path $root `
    "scripts/compare-active-status-reviews.ps1"

$verifier = Join-Path $root `
    "scripts/verify-active-status-review-content.js"

$stage1a = "active-status-reviewer-1.csv"
$stage1b = "active-status-reviewer-2.csv"
$stage2a = "active-status-context-reviewer-1.csv"
$stage2b = "active-status-context-reviewer-2.csv"
$labels = "active-status-original-labels.csv"

$protected = @(
    Get-ChildItem (
        Join-Path $root "tests/fixtures/duplicates"
    ) -File

    Get-ChildItem (
        Join-Path $root "docs/ai-development"
    ) -File -Recurse

    Get-ChildItem (
        Join-Path $root "scripts"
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
    "fixit-active-review-tests-" +
    [Guid]::NewGuid().ToString("N")
)

$null = New-Item `
    -ItemType Directory `
    -Path $tempRoot

$script:passed = 0
$script:failed = 0

function Assert-Equal {
    param(
        $Actual,
        $Expected,
        [string]$Message
    )

    if ($Actual -cne $Expected) {
        throw (
            "$Message - Expected: $Expected; " +
            "Actual: $Actual"
        )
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

    Copy-Item `
        (Join-Path $review "*") `
        $directory `
        -Recurse

    try {
        & $Body $directory

        $script:passed++

        Write-Host "PASS: $Name" `
            -ForegroundColor Green
    }
    catch {
        $script:failed++

        Write-Host "FAIL: $Name" `
            -ForegroundColor Red

        Write-Host $_.Exception.Message
    }
    finally {
        Remove-Item `
            $directory `
            -Recurse -Force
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

    & $Editor $rows

    $rows |
        Export-Csv $file `
            -NoTypeInformation `
            -Encoding UTF8
}

function Set-Stage1 {
    param(
        [string]$Directory,
        [string]$Filename,
        [string[]]$Answers
    )

    Edit-Rows $Directory $Filename {
        param($rows)

        $ordered = @(
            $rows | Sort-Object "Pair ID"
        )

        for ($i = 0; $i -lt $Answers.Count; $i++) {

            $row = $ordered[$i]

            $row."Observed Relationship" = $Answers[$i]
            $row."Evidence Sufficiency" = "Sufficient"
            $row."Location Consistency" = "Consistent"
            $row."Natural Language A" = "Yes"
            $row."Natural Language B" = "Yes"
            $row."Reviewer Notes" = "Artificial test data."
        }
    }
}

function Set-Stage2 {
    param(
        [string]$Directory,
        [string]$Filename,
        [string[]]$Answers
    )

    Edit-Rows $Directory $Filename {
        param($rows)

        $ordered = @(
            $rows | Sort-Object "Pair ID"
        )

        for ($i = 0; $i -lt $Answers.Count; $i++) {

            $row = $ordered[$i]

            $row."Reviewed Incident Identity" = $Answers[$i]
            $row."Review Decision" = "Accept"
            $row."Reviewer Notes" = "Artificial test data."
        }
    }
}

function Read-Agreement {
    param([string]$Directory)

    $json = @(
        & $utility `
            -ReviewDirectory $Directory `
            -AsJson
    )

    return (
        ConvertFrom-Json -InputObject (
            $json -join "`n"
        )
    )
}

function Get-Metric {
    param(
        $Result,
        [string]$Field
    )

    $matches = @(
        $Result.Agreement |
            Where-Object {
                $_.Field -ceq $Field
            }
    )

    Assert-Equal $matches.Count 1 `
        "Unique agreement metric"

    return $matches[0]
}

function Assert-VerifierPass {
    param([string]$Directory)

    $output = @(node $verifier $Directory)

    if ($LASTEXITCODE -ne 0) {
        throw "Expected verifier success."
    }

    if (
        ($output -join "`n") -notmatch
        "ACTIVE-STATUS REVIEW CONTENT VERIFIED"
    ) {
        throw "Verifier success marker missing."
    }
}

function Assert-VerifierReject {
    param(
        [string]$Directory,
        [string]$ExpectedReason
    )

    $previous = $ErrorActionPreference

    try {
        $ErrorActionPreference = "Continue"

        $output = @(
            node $verifier $Directory 2>&1
        )

        $exitCode = $LASTEXITCODE
    }
    finally {
        $ErrorActionPreference = $previous
    }

    if ($exitCode -eq 0) {
        throw "Verifier accepted invalid content."
    }

    $message = $output -join "`n"

    if ($message -notmatch $ExpectedReason) {
        throw "Unexpected rejection reason: $message"
    }
}

function Assert-AgreementReject {
    param(
        [string]$Directory,
        [string]$ExpectedReason
    )

    $rejected = $false

    try {
        $null = Read-Agreement $Directory
    }
    catch {
        if (
            $_.Exception.Message -notmatch
            $ExpectedReason
        ) {
            throw
        }

        $rejected = $true
    }

    if (-not $rejected) {
        throw "Agreement utility accepted invalid answers."
    }
}

try {

    Write-Host "`nGROUP 1: BLANK BASELINE"

    Invoke-Test "01 - Blank baseline" {
        param($d)

        $r = Read-Agreement $d

        Assert-Equal $r.Summary.BlankReviewRecords 120 `
            "Blank records"

        Assert-Equal $r.Summary.AgreementMeasurements 7 `
            "Measurement count"

        foreach ($metric in $r.Agreement) {
            Assert-Equal $metric.Kappa "N/A" `
                "Blank kappa"
        }
    }

    Write-Host "`nGROUP 2: AUTHORIZED CHANGES"

    Invoke-Test "02 - Authorized reviewer answers" {
        param($d)

        Set-Stage1 $d $stage1a @("Duplicate")

        Assert-VerifierPass $d
    }

    Invoke-Test "03 - Reordered worksheet rows" {
        param($d)

        $file = Join-Path $d $stage1a

        $rows = @(Import-Csv $file -Encoding UTF8)

        Assert-Equal $rows.Count 30 "Rows before reordering"

        $reordered = @(
            $rows | Sort-Object "Pair ID" -Descending
        )

        $reordered |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        $written = @(Import-Csv $file -Encoding UTF8)

        Assert-Equal $written.Count 30 "Rows after reordering"

        Assert-Equal $written[0]."Pair ID" `
            "DUP-AS-030" "First reordered pair"

        Assert-Equal $written[29]."Pair ID" `
            "DUP-AS-001" "Last reordered pair"

        Assert-VerifierPass $d
    }

    Invoke-Test "04 - Multiline and quoted reviewer notes" {
        param($d)

        Edit-Rows $d $stage1a {
            param($rows)

            $rows[0]."Reviewer Notes" =
                "First line`r`nSecond line, `"quoted`"."
        }

        Assert-VerifierPass $d
    }

    Write-Host "`nGROUP 3: IMMUTABLE CONTENT"

    Invoke-Test "05 - Modified report title" {
        param($d)

        Edit-Rows $d $stage1a {
            param($rows)

            $rows[0]."Report A Title" = "Changed title"
        }

        Assert-VerifierReject $d `
            "Immutable field mismatch"
    }

    Invoke-Test "06 - Modified description" {
        param($d)

        Edit-Rows $d $stage1a {
            param($rows)

            $rows[0]."Report B Description" =
                "Changed description"
        }

        Assert-VerifierReject $d `
            "Immutable field mismatch"
    }

    Invoke-Test "07 - Modified location" {
        param($d)

        Edit-Rows $d $stage1a {
            param($rows)

            $rows[0]."Report A Building" =
                "Different building"
        }

        Assert-VerifierReject $d `
            "Immutable field mismatch"
    }

    Invoke-Test "08 - Modified report status" {
        param($d)

        Edit-Rows $d $stage1a {
            param($rows)

            $rows[0]."Report B Status" = "Resolved"
        }

        Assert-VerifierReject $d `
            "Immutable field mismatch"
    }

    Invoke-Test "09 - Modified synthetic context" {
        param($d)

        Edit-Rows $d $stage2a {
            param($rows)

            $rows[0]."Synthetic Incident Context" =
                "Changed context"
        }

        Assert-VerifierReject $d `
            "Immutable field mismatch"
    }

    Invoke-Test "10 - Modified proposed label" {
        param($d)

        Edit-Rows $d $labels {
            param($rows)

            $rows[0]."Proposed Incident Identity" =
                "Changed label"
        }

        Assert-VerifierReject $d `
            "Immutable field mismatch"
    }

    Invoke-Test "11 - Duplicate pair ID" {
        param($d)

        Edit-Rows $d $stage1a {
            param($rows)

            $rows[1]."Pair ID" = $rows[0]."Pair ID"
        }

        Assert-VerifierReject $d `
            "Duplicate pair ID"
    }

    Invoke-Test "12 - Incorrect pair ID capitalization" {
        param($d)

        Edit-Rows $d $stage1a {
            param($rows)

            $rows[0]."Pair ID" =
                $rows[0]."Pair ID".ToLowerInvariant()
        }

        Assert-VerifierReject $d `
            "Unknown pair ID"
    }

    Invoke-Test "13 - Missing worksheet row" {
        param($d)

        $file = Join-Path $d $stage1a

        $rows = @(Import-Csv $file -Encoding UTF8)

        $rows[0..28] |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        Assert-VerifierReject $d `
            "Incorrect row count"
    }

    Invoke-Test "14 - Unexpected extra header" {
        param($d)

        $file = Join-Path $d $stage1a

        $rows = @(Import-Csv $file -Encoding UTF8)

        Assert-Equal $rows.Count 30 "Rows before header mutation"

        $modified = @(
            $rows |
                Select-Object *, @{
                    Name = "Unexpected"
                    Expression = { "" }
                }
        )

        $modified |
            Export-Csv $file `
                -NoTypeInformation `
                -Encoding UTF8

        $written = @(Import-Csv $file -Encoding UTF8)

        Assert-Equal $written.Count 30 "Rows after header mutation"

        Assert-Equal `
            @($written[0].PSObject.Properties.Name).Count `
            26 `
            "Mutated header count"

        Assert-Equal `
            ($written[0].PSObject.Properties.Name -contains "Unexpected") `
            $true `
            "Unexpected header present"

        Assert-VerifierReject $d `
            "Exact header mismatch"
    }

    Invoke-Test "15 - Case-insensitive duplicate header" {
        param($d)

        $file = Join-Path $d $stage1a

        $text = [System.IO.File]::ReadAllText($file)

        $text = $text.Replace(
            '"Report A ID"',
            '"pair id"'
        )

        [System.IO.File]::WriteAllText(
            $file,
            $text,
            [System.Text.UTF8Encoding]::new($true)
        )

        Assert-VerifierReject $d `
            "Duplicate CSV headers"
    }

    Invoke-Test "16 - Invalid UTF-8 encoding" {
        param($d)

        $file = Join-Path $d $stage1a

        [System.IO.File]::WriteAllBytes(
            $file,
            [byte[]]@(255, 254, 255)
        )

        Assert-VerifierReject $d `
            "UTF-8|utf-8|encoded data"
    }

    Write-Host "`nGROUP 4: ANSWER VALIDATION"

    Invoke-Test "17 - Invalid categorical answer" {
        param($d)

        Set-Stage1 $d $stage1a @("Invalid")

        Assert-AgreementReject $d `
            "Invalid answer"
    }

    Invoke-Test "18 - Incorrect answer capitalization" {
        param($d)

        Set-Stage1 $d $stage1a @("duplicate")

        Assert-AgreementReject $d `
            "Invalid answer"
    }

    Invoke-Test "19 - Incomplete Stage 1 answers" {
        param($d)

        Edit-Rows $d $stage1a {
            param($rows)

            $rows[0]."Observed Relationship" =
                "Duplicate"
        }

        $r = Read-Agreement $d

        Assert-Equal `
            $r.Summary.IncompleteReviewRecords 1 `
            "Incomplete record count"

        Assert-Equal `
            $r.Summary.Reviewer1Stage1Complete 0 `
            "Completed record count"
    }

    Invoke-Test "20 - Missing required reviewer notes" {
        param($d)

        Set-Stage1 $d $stage1a @("Unsure")

        Edit-Rows $d $stage1a {
            param($rows)

            $row = $rows |
                Where-Object {
                    $_."Pair ID" -eq "DUP-AS-001"
                }

            $row."Reviewer Notes" = ""
        }

        $r = Read-Agreement $d

        Assert-Equal `
            $r.Summary.IncompleteReviewRecords 1 `
            "Missing notes must prevent completion"
    }

    Invoke-Test "21 - Stage 2 without Stage 1" {
        param($d)

        Set-Stage2 $d $stage2a @("Duplicate")

        Assert-AgreementReject $d `
            "Stage 2 started before Stage 1"
    }

    Write-Host "`nGROUP 5: AGREEMENT CALCULATIONS"

    Invoke-Test "22 - Perfect balanced agreement" {
        param($d)

        $answers = @(
            "Duplicate", "Non-Duplicate",
            "Duplicate", "Non-Duplicate"
        )

        Set-Stage1 $d $stage1a $answers
        Set-Stage1 $d $stage1b $answers

        $r = Read-Agreement $d

        $m = Get-Metric $r "Observed Relationship"

        Assert-Equal $m.PairedComplete 4 "Paired count"
        Assert-Equal $m.ObservedAgreementPercent 100 "Agreement"
        Assert-Equal $m.ExpectedAgreementPercent 50 "Expected"
        Assert-Equal $m.Kappa 1 "Kappa"
    }

    Invoke-Test "23 - Complete balanced disagreement" {
        param($d)

        Set-Stage1 $d $stage1a @(
            "Duplicate", "Non-Duplicate",
            "Duplicate", "Non-Duplicate"
        )

        Set-Stage1 $d $stage1b @(
            "Non-Duplicate", "Duplicate",
            "Non-Duplicate", "Duplicate"
        )

        $r = Read-Agreement $d

        $m = Get-Metric $r "Observed Relationship"

        Assert-Equal $m.ObservedAgreementPercent 0 "Agreement"
        Assert-Equal $m.ExpectedAgreementPercent 50 "Expected"
        Assert-Equal $m.Kappa -1 "Kappa"
    }

    Invoke-Test "24 - Partial agreement" {
        param($d)

        Set-Stage1 $d $stage1a @(
            "Duplicate", "Duplicate",
            "Non-Duplicate", "Non-Duplicate"
        )

        Set-Stage1 $d $stage1b @(
            "Duplicate", "Non-Duplicate",
            "Non-Duplicate", "Non-Duplicate"
        )

        $r = Read-Agreement $d

        $m = Get-Metric $r "Observed Relationship"

        Assert-Equal $m.ObservedAgreementPercent 75 "Agreement"
        Assert-Equal $m.ExpectedAgreementPercent 50 "Expected"
        Assert-Equal $m.Kappa 0.5 "Kappa"
    }

    Invoke-Test "25 - Undefined single-category kappa" {
        param($d)

        $answers = @("Duplicate", "Duplicate")

        Set-Stage1 $d $stage1a $answers
        Set-Stage1 $d $stage1b $answers

        $r = Read-Agreement $d

        $m = Get-Metric $r "Observed Relationship"

        Assert-Equal $m.ObservedAgreementPercent 100 "Agreement"
        Assert-Equal $m.ExpectedAgreementPercent 100 "Expected"
        Assert-Equal $m.Kappa "Undefined" "Kappa"
    }

    Invoke-Test "26 - Unpaired reviews excluded" {
        param($d)

        Set-Stage1 $d $stage1a @(
            "Duplicate", "Non-Duplicate"
        )

        Set-Stage1 $d $stage1b @("Duplicate")

        $r = Read-Agreement $d

        $m = Get-Metric $r "Observed Relationship"

        Assert-Equal $m.PairedComplete 1 "Paired count"
        Assert-Equal $m.UnpairedOrIncomplete 29 "Excluded count"
    }

    Write-Host "`nGROUP 6: COMPLETION AND REPORTING"

    Invoke-Test "27 - Unanimous quality concern recorded" {
        param($d)

        Set-Stage1 $d $stage1a @("Duplicate")
        Set-Stage1 $d $stage1b @("Duplicate")

        foreach ($file in @($stage1a, $stage1b)) {

            Edit-Rows $d $file {
                param($rows)

                $row = $rows |
                    Where-Object {
                        $_."Pair ID" -eq "DUP-AS-001"
                    }

                $row."Natural Language A" = "No"
            }
        }

        $r = Read-Agreement $d

        $issues = @(
            $r.Issues |
                Where-Object {
                    $_.Field -eq "Natural Language A"
                }
        )

        Assert-Equal $issues.Count 1 `
            "Unanimous concern count"

        Assert-Equal $issues[0].Reviewer1 "No" `
            "Reviewer 1 concern"

        Assert-Equal $issues[0].Reviewer2 "No" `
            "Reviewer 2 concern"
    }

    Invoke-Test "28 - Valid Stage 2 paired review" {
        param($d)

        $answers = @("Duplicate", "Non-Duplicate")

        Set-Stage1 $d $stage1a $answers
        Set-Stage1 $d $stage1b $answers

        Set-Stage2 $d $stage2a $answers
        Set-Stage2 $d $stage2b $answers

        $r = Read-Agreement $d

        $m = Get-Metric $r "Reviewed Incident Identity"

        Assert-Equal $m.PairedComplete 2 "Stage 2 pairs"
        Assert-Equal $m.Kappa 1 "Stage 2 kappa"

        Assert-Equal `
            $r.Summary.OriginalLabelComparisonPerformed `
            $false `
            "Proposed labels withheld"
    }

    Invoke-Test "29 - Complete artificial review" {
        param($d)

        $answers = @(
            Import-Csv (
                Join-Path $d $labels
            ) -Encoding UTF8 |
                Sort-Object "Pair ID" |
                ForEach-Object {
                    $_."Proposed Incident Identity"
                }
        )

        Set-Stage1 $d $stage1a $answers
        Set-Stage1 $d $stage1b $answers

        Set-Stage2 $d $stage2a $answers
        Set-Stage2 $d $stage2b $answers

        $r = Read-Agreement $d

        Assert-Equal `
            $r.Summary.PairedStage1Complete 30 `
            "Stage 1 completion"

        Assert-Equal `
            $r.Summary.PairedStage2Complete 30 `
            "Stage 2 completion"

        Assert-Equal `
            $r.Summary.AllWithinPairReviewsComplete `
            $true `
            "All reviews complete"

        Assert-Equal `
            $r.Summary.OriginalLabelComparisonPerformed `
            $true `
            "Label comparison enabled"

        Assert-Equal `
            $r.Summary.OriginalLabelDifferences 0 `
            "Label differences"

        Assert-Equal `
            $r.Summary.EvaluationAuthorized `
            $false `
            "Evaluation authorization"
    }

    Invoke-Test "30 - Report export outside worksheets" {
        param($d)

        $destination = Join-Path $tempRoot (
            "export-" + [Guid]::NewGuid().ToString("N")
        )

        $null = New-Item `
            -ItemType Directory `
            -Path $destination

        try {

            $null = & $utility `
                -ReviewDirectory $d `
                -OutputDirectory $destination `
                -AsJson

            $files = @(
                Get-ChildItem $destination `
                    -Filter "*.csv" -File
            )

            Assert-Equal $files.Count 2 `
                "Blank baseline report exports"

            $agreement = @(
                $files |
                    Where-Object {
                        $_.Name -like "active-status-agreement-*"
                    }
            )

            $completion = @(
                $files |
                    Where-Object {
                        $_.Name -like "active-status-completion-*"
                    }
            )

            Assert-Equal $agreement.Count 1 `
                "Agreement export count"

            Assert-Equal $completion.Count 1 `
                "Completion export count"

            Assert-Equal @(
                Import-Csv $agreement[0].FullName
            ).Count 7 "Agreement export rows"

            Assert-Equal @(
                Import-Csv $completion[0].FullName
            ).Count 120 "Completion export rows"

        }
        finally {
            Remove-Item $destination -Recurse -Force
        }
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

Write-Host "`nACTIVE-STATUS REGRESSION TEST SUMMARY"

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
    ThresholdEvaluationPerformed = $false
    EvaluationAuthorized = $false
} | Format-List

if (
    $script:passed -ne 30 -or
    $script:failed -ne 0
) {
    throw "Active-status regression tests failed."
}

Write-Host "`nALL 30 ACTIVE-STATUS REGRESSION TESTS PASSED" `
    -ForegroundColor Green
