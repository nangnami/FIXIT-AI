param(
    [string]$ReviewDirectory = (
        Join-Path $PSScriptRoot `
            "../docs/ai-development/duplicate-detection/review"
    )
)

$ErrorActionPreference = "Stop"

$verifierPath = Join-Path $PSScriptRoot `
    "verify-duplicate-review-content.js"

if (-not (Test-Path $verifierPath -PathType Leaf)) {
    throw "Original dataset content verifier missing."
}

& node $verifierPath $ReviewDirectory

if ($LASTEXITCODE -ne 0) {
    throw "Original dataset content verification failed."
}

Write-Host "PASS: Original dataset content integrity."


$stage1Fields = [ordered]@{
    "Observed Relationship" = @(
        "Duplicate", "Non-Duplicate", "Unsure"
    )

    "Evidence Sufficiency" = @(
        "Sufficient", "Insufficient", "Unsure"
    )

    "Location Consistency" = @(
        "Consistent", "Conflict", "Incomplete", "Unsure"
    )

    "Natural Language A" = @(
        "Yes", "No", "Unsure"
    )

    "Natural Language B" = @(
        "Yes", "No", "Unsure"
    )
}

$stage2Fields = [ordered]@{
    "Reviewed Incident Identity" = @(
        "Duplicate", "Non-Duplicate", "Unsure"
    )

    "Review Decision" = @(
        "Accept", "Revise", "Reject", "Unsure"
    )
}

function Read-ReviewFile {
    param(
        [string]$Name,
        [string[]]$RequiredColumns
    )

    $path = Join-Path $ReviewDirectory $Name

    if (-not (Test-Path $path -PathType Leaf)) {
        throw "Missing review file: $Name"
    }

    $rows = @(Import-Csv $path -Encoding UTF8)

    if ($rows.Count -ne 180) {
        throw "Expected 180 rows in $Name."
    }

    $headers = @(
        $rows[0].PSObject.Properties.Name
    )

    foreach ($column in $RequiredColumns) {
        if ($headers -cnotcontains $column) {
            throw "Missing column '$column' in $Name."
        }
    }

    $index = @{}

    foreach ($row in $rows) {
        $id = [string]$row.'Pair ID'

        if ([string]::IsNullOrWhiteSpace($id)) {
            throw "Empty Pair ID in $Name."
        }

        if ($index.ContainsKey($id)) {
            throw "Duplicate Pair ID $id in $Name."
        }

        $index[$id] = $row
    }

    return $index
}

$reportColumns = @("Pair ID")

foreach ($side in @("A", "B")) {
    foreach ($field in @(
        "ID",
        "Title",
        "Description",
        "Building",
        "Floor",
        "Room",
        "Category",
        "AI Category",
        "Status"
    )) {
        $reportColumns += "Report $side $field"
    }
}

$initialColumns = $reportColumns +
    @($stage1Fields.Keys) +
    @("Reviewer Notes")

$contextColumns = @(
    "Pair ID",
    "Synthetic Incident Context"
) + @($stage2Fields.Keys) +
    @("Reviewer Notes")

$original = Read-ReviewFile `
    "duplicate-original-labels.csv" `
    @(
        "Pair ID",
        "Dataset",
        "Proposed Incident Identity"
    )

$r1 = Read-ReviewFile `
    "duplicate-reviewer-1.csv" `
    $initialColumns

$r2 = Read-ReviewFile `
    "duplicate-reviewer-2.csv" `
    $initialColumns

$c1 = Read-ReviewFile `
    "duplicate-context-reviewer-1.csv" `
    $contextColumns

$c2 = Read-ReviewFile `
    "duplicate-context-reviewer-2.csv" `
    $contextColumns

$ids = @($original.Keys | Sort-Object)

foreach ($index in @($r1, $r2, $c1, $c2)) {
    foreach ($id in $ids) {
        if (-not $index.ContainsKey($id)) {
            throw "Missing or unexpected Pair ID: $id"
        }
    }
}

$mainIDs = @(
    $ids | Where-Object {
        $original[$_].Dataset -ceq `
            "duplicate-development-v0.2"
    }
)

$challengeIDs = @(
    $ids | Where-Object {
        $original[$_].Dataset -ceq `
            "duplicate-challenge-v0.1"
    }
)

if (
    $mainIDs.Count -ne 150 -or
    $challengeIDs.Count -ne 30
) {
    throw "Invalid dataset distribution."
}

foreach ($id in $ids) {
    foreach ($column in $reportColumns) {
        if (
            [string]$r1[$id].$column -cne
            [string]$r2[$id].$column
        ) {
            throw "Report content mismatch: $id / $column"
        }
    }

    if (
        [string]$c1[$id].'Synthetic Incident Context' -cne
        [string]$c2[$id].'Synthetic Incident Context'
    ) {
        throw "Synthetic context mismatch: $id"
    }

    if (
        @("Duplicate", "Non-Duplicate") -cnotcontains
        $original[$id].'Proposed Incident Identity'
    ) {
        throw "Invalid original label: $id"
    }
}

function Test-ReviewRow {
    param(
        $Row,
        $Fields,
        [int]$Stage,
        $InitialRow,
        [string]$Reviewer
    )

    $id = $Row.'Pair ID'
    $answers = @()

    foreach ($field in $Fields.Keys) {
        $value = ([string]$Row.$field).Trim()

        if (
            $value -ne "" -and
            $Fields[$field] -cnotcontains $value
        ) {
            throw "Invalid answer: $Reviewer / $id / $field / $value"
        }

        $answers += $value
    }

    $filled = @(
        $answers | Where-Object { $_ -ne "" }
    ).Count

    if ($filled -eq 0) {
        return $false
    }

    $notes = ([string]$Row.'Reviewer Notes').Trim()

    if ($Stage -eq 1) {
        $requiresNotes = (
            $answers -contains "Unsure" -or
            $answers -contains "Insufficient" -or
            $answers -contains "Conflict" -or
            $answers -contains "Incomplete" -or
            $answers -contains "No"
        )
    }
    else {
        $requiresNotes = (
            $answers -contains "Unsure" -or
            $answers -contains "Revise" -or
            $answers -contains "Reject"
        )

        $identity = (
            [string]$Row.'Reviewed Incident Identity'
        ).Trim()

        $observed = (
            [string]$InitialRow.'Observed Relationship'
        ).Trim()

        if (
            $identity -ne "" -and
            $identity -cne $observed
        ) {
            $requiresNotes = $true
        }
    }

    if ($filled -ne $Fields.Count) {
        return $false
    }

    if ($requiresNotes -and $notes -eq "") {
        return $false
    }

    return $true
}

$complete1 = @{}
$complete2 = @{}
$contextComplete1 = @{}
$contextComplete2 = @{}

foreach ($id in $ids) {
    $complete1[$id] = Test-ReviewRow `
        $r1[$id] $stage1Fields 1 $null "Reviewer 1"

    $complete2[$id] = Test-ReviewRow `
        $r2[$id] $stage1Fields 1 $null "Reviewer 2"

    $validContext1 = Test-ReviewRow `
        $c1[$id] $stage2Fields 2 $r1[$id] "Reviewer 1"

    $validContext2 = Test-ReviewRow `
        $c2[$id] $stage2Fields 2 $r2[$id] "Reviewer 2"

    $contextComplete1[$id] = (
        $complete1[$id] -and $validContext1
    )

    $contextComplete2[$id] = (
        $complete2[$id] -and $validContext2
    )
}

function Get-Agreement {
    param(
        [string]$Group,
        [string]$Field,
        [string[]]$AllowedValues,
        [string[]]$GroupIDs,
        $First,
        $Second,
        $FirstComplete,
        $SecondComplete
    )

    $paired = @(
        $GroupIDs | Where-Object {
            $FirstComplete[$_] -and
            $SecondComplete[$_]
        }
    )

    $n = $paired.Count

    $firstCounts = @{}
    $secondCounts = @{}

    foreach ($value in $AllowedValues) {
        $firstCounts[$value] = 0
        $secondCounts[$value] = 0
    }

    $matches = 0

    foreach ($id in $paired) {
        $a = ([string]$First[$id].$Field).Trim()
        $b = ([string]$Second[$id].$Field).Trim()

        $firstCounts[$a]++
        $secondCounts[$b]++

        if ($a -ceq $b) {
            $matches++
        }
    }

    $observed = "N/A"
    $expected = "N/A"
    $kappa = "N/A"

    if ($n -gt 0) {
        $po = $matches / [double]$n
        $pe = 0.0

        foreach ($value in $AllowedValues) {
            $pe += (
                ($firstCounts[$value] / [double]$n) *
                ($secondCounts[$value] / [double]$n)
            )
        }

        $observed = [math]::Round($po * 100, 4)
        $expected = [math]::Round($pe * 100, 4)

        if ([math]::Abs(1 - $pe) -lt 1e-12) {
            $kappa = "Undefined"
        }
        else {
            $kappa = [math]::Round(
                ($po - $pe) / (1 - $pe),
                4
            )
        }
    }

    [PSCustomObject]@{
        Dataset = $Group
        Field = $Field
        TotalPairs = $GroupIDs.Count
        PairedComplete = $n
        UnpairedOrIncomplete = $GroupIDs.Count - $n
        Agreements = $matches
        Disagreements = $n - $matches
        ObservedAgreementPercent = $observed
        ExpectedAgreementPercent = $expected
        Kappa = $kappa
    }
}

$groups = [ordered]@{
    "Overall" = $ids
    "Main" = $mainIDs
    "Challenge" = $challengeIDs
}

$metrics = @(
    foreach ($group in $groups.Keys) {
        foreach ($field in $stage1Fields.Keys) {
            Get-Agreement `
                $group `
                $field `
                $stage1Fields[$field] `
                $groups[$group] `
                $r1 $r2 $complete1 $complete2
        }

        foreach ($field in $stage2Fields.Keys) {
            Get-Agreement `
                $group `
                $field `
                $stage2Fields[$field] `
                $groups[$group] `
                $c1 $c2 `
                $contextComplete1 `
                $contextComplete2
        }
    }
)

$issues = @(
    foreach ($id in $ids) {
        if ($complete1[$id] -and $complete2[$id]) {
            foreach ($field in $stage1Fields.Keys) {
                $a = ([string]$r1[$id].$field).Trim()
                $b = ([string]$r2[$id].$field).Trim()

                if (
                    $a -cne $b -or
                    $a -eq "Unsure" -or
                    $b -eq "Unsure"
                ) {
                    [PSCustomObject]@{
                        PairID = $id
                        Stage = 1
                        Field = $field
                        Reviewer1 = $a
                        Reviewer2 = $b
                        OriginalLabel = ""
                        Issue = "Disagreement or uncertainty"
                        Resolution = ""
                        ResolutionNotes = ""
                    }
                }
            }
        }

        if (
            $contextComplete1[$id] -and
            $contextComplete2[$id]
        ) {
            $proposed = $original[$id].'Proposed Incident Identity'

            foreach ($field in $stage2Fields.Keys) {
                $a = ([string]$c1[$id].$field).Trim()
                $b = ([string]$c2[$id].$field).Trim()

                $flag = ($a -cne $b)

                if ($field -eq "Reviewed Incident Identity") {
                    $flag = (
                        $flag -or
                        $a -cne $proposed -or
                        $b -cne $proposed
                    )
                }
                else {
                    $flag = (
                        $flag -or
                        $a -ne "Accept" -or
                        $b -ne "Accept"
                    )
                }

                if ($flag) {
                    [PSCustomObject]@{
                        PairID = $id
                        Stage = 2
                        Field = $field
                        Reviewer1 = $a
                        Reviewer2 = $b
                        OriginalLabel = $proposed
                        Issue = "Requires resolution"
                        Resolution = ""
                        ResolutionNotes = ""
                    }
                }
            }
        }
    }
)

Write-Host "`nREVIEWER AGREEMENT RESULTS" `
    -ForegroundColor Cyan

$metrics | Format-Table `
    Dataset, Field, PairedComplete, `
    ObservedAgreementPercent, Kappa -AutoSize

$stage1Paired = @(
    $ids | Where-Object {
        $complete1[$_] -and $complete2[$_]
    }
).Count

$stage2Paired = @(
    $ids | Where-Object {
        $contextComplete1[$_] -and
        $contextComplete2[$_]
    }
).Count

Write-Host "`nREVIEW COMPLETION SUMMARY" `
    -ForegroundColor Cyan

[PSCustomObject]@{
    TotalPairs = $ids.Count
    MainPairs = $mainIDs.Count
    ChallengePairs = $challengeIDs.Count

    Reviewer1Stage1Complete = @(
        $ids | Where-Object { $complete1[$_] }
    ).Count

    Reviewer2Stage1Complete = @(
        $ids | Where-Object { $complete2[$_] }
    ).Count

    Reviewer1Stage2Complete = @(
        $ids | Where-Object { $contextComplete1[$_] }
    ).Count

    Reviewer2Stage2Complete = @(
        $ids | Where-Object { $contextComplete2[$_] }
    ).Count

    PairedStage1Complete = $stage1Paired
    PairedStage2Complete = $stage2Paired
    AgreementMeasurements = $metrics.Count
    FlaggedReviewFields = $issues.Count
    AllWithinPairReviewsComplete = (
        $stage1Paired -eq 180 -and
        $stage2Paired -eq 180
    )
    EvaluationAuthorized = $false
} | Format-List

if ($stage1Paired -gt 0 -or $stage2Paired -gt 0) {
    $stamp = (
        Get-Date -Format "yyyyMMdd-HHmmss"
    ) + "-" + [guid]::NewGuid().ToString("N").Substring(0,8)

    $metricsPath = Join-Path $ReviewDirectory `
        "agreement-results-$stamp.csv"

    $metrics | Export-Csv `
        $metricsPath `
        -NoTypeInformation `
        -Encoding UTF8

    Write-Host "Agreement results saved: $metricsPath"

    if ($issues.Count -gt 0) {
        $issuesPath = Join-Path $ReviewDirectory `
            "review-disagreements-$stamp.csv"

        $issues | Export-Csv `
            $issuesPath `
            -NoTypeInformation `
            -Encoding UTF8

        Write-Host "Resolution worksheet saved: $issuesPath"
    }
}
else {
    Write-Host "No paired completed reviews yet."
    Write-Host "Agreement cannot be estimated."
}

Write-Host "`nREVIEW AGREEMENT CHECK COMPLETED" `
    -ForegroundColor Green