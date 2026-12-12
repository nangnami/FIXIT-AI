$ErrorActionPreference = "Stop"

$root = Split-Path $PSScriptRoot -Parent

$directory = Join-Path $root "docs/ai-development/review"

$reviewer1 = @(
    Import-Csv (Join-Path $directory "validation-reviewer-1.csv")
)

$reviewer2 = @(
    Import-Csv (Join-Path $directory "validation-reviewer-2.csv")
)

$original = @(
    Import-Csv (Join-Path $directory "validation-original-labels.csv")
)

$reference = @(
    Import-Csv (Join-Path $directory "semantic-review-reference.csv")
)

$categories = @(
    "Electrical",
    "Plumbing",
    "Furniture",
    "Structural",
    "Others"
)

$priorities = @(
    "Low",
    "Medium",
    "High"
)

$referenceMap = @{}

foreach ($row in $reference) {
    $referenceMap[$row.'Report ID'] = $row
}

$originalIDs = @{}

foreach ($row in $original) {
    $id = $row.'Report ID'

    if ($originalIDs.ContainsKey($id)) {
        throw "Duplicate original ID: $id"
    }

    $originalIDs[$id] = $true
}

if ($originalIDs.Count -ne 150) {
    throw "Expected 150 original validation IDs."
}

function Get-ReviewMap {
    param(
        [array]$Rows,
        [string]$Reviewer
    )

    if ($Rows.Count -ne 150) {
        throw "$Reviewer must contain exactly 150 reports."
    }

    $map = @{}

    foreach ($row in $Rows) {
        $id = $row.'Report ID'

        if ([string]::IsNullOrWhiteSpace($id)) {
            throw "$Reviewer contains an empty report ID."
        }

        if ($map.ContainsKey($id)) {
            throw "$Reviewer contains duplicate ID: $id"
        }

        if (-not $originalIDs.ContainsKey($id)) {
            throw "$Reviewer contains unknown ID: $id"
        }

        $expected = $referenceMap[$id]

        if (
            $row.Description -cne $expected.Description -or
            $row.Language -cne $expected.Language
        ) {
            throw "$Reviewer modified the source report: $id"
        }

        $map[$id] = $row
    }

    return $map
}

function Test-ReviewComplete {
    param($Row)

    if ($Row.'Reviewed Category' -notin $categories) {
        return $false
    }

    if ($Row.'Reviewed Priority' -notin $priorities) {
        return $false
    }

    if ($Row.'Semantic Duplicate' -notin @("Yes", "No", "Unsure")) {
        return $false
    }

    if ($Row.'Natural Language' -notin @("Yes", "No", "Unsure")) {
        return $false
    }

    if ($Row.Decision -notin @("Accept", "Revise", "Reject", "Unsure")) {
        return $false
    }

    if ($Row.'Semantic Duplicate' -eq "Yes") {
        $similarID = $Row.'Similar Report ID'

        if (
            [string]::IsNullOrWhiteSpace($similarID) -or
            $similarID -eq $Row.'Report ID' -or
            -not $referenceMap.ContainsKey($similarID)
        ) {
            return $false
        }
    }

    if (
        $Row.Decision -ne "Accept" -or
        $Row.'Semantic Duplicate' -ne "No" -or
        $Row.'Natural Language' -ne "Yes"
    ) {
        if ([string]::IsNullOrWhiteSpace($Row.'Reviewer Notes')) {
            return $false
        }
    }

    return $true
}

function Get-Agreement {
    param(
        [array]$Pairs,
        [string]$Field,
        [array]$Labels
    )

    $n = $Pairs.Count

    if ($n -eq 0) {
        return [PSCustomObject]@{
            Field = $Field
            Samples = 0
            Agreement = "N/A"
            Kappa = "N/A"
        }
    }

    $matches = @(
        $Pairs | Where-Object {
            $_.Reviewer1.$Field -eq $_.Reviewer2.$Field
        }
    ).Count

    $observed = $matches / $n
    $expected = 0.0

    foreach ($label in $Labels) {
        $count1 = @(
            $Pairs | Where-Object {
                $_.Reviewer1.$Field -eq $label
            }
        ).Count

        $count2 = @(
            $Pairs | Where-Object {
                $_.Reviewer2.$Field -eq $label
            }
        ).Count

        $expected += ($count1 / $n) * ($count2 / $n)
    }

    $kappa = "Undefined"

    if ([Math]::Abs(1 - $expected) -gt 0.000000001) {
        $kappa = [Math]::Round(
            ($observed - $expected) / (1 - $expected),
            4
        )
    }

    return [PSCustomObject]@{
        Field = $Field
        Samples = $n
        Agreement = "{0:P2}" -f $observed
        Kappa = $kappa
    }
}

$map1 = Get-ReviewMap $reviewer1 "Reviewer 1"
$map2 = Get-ReviewMap $reviewer2 "Reviewer 2"

$completed1 = 0
$completed2 = 0

$pairs = @()
$issues = @()

foreach ($id in ($originalIDs.Keys | Sort-Object)) {
    $a = $map1[$id]
    $b = $map2[$id]

    $complete1 = Test-ReviewComplete $a
    $complete2 = Test-ReviewComplete $b

    if ($complete1) {
        $completed1++
    }

    if ($complete2) {
        $completed2++
    }

    if (-not ($complete1 -and $complete2)) {
        continue
    }

    $pairs += [PSCustomObject]@{
        ID = $id
        Reviewer1 = $a
        Reviewer2 = $b
    }

    $reasons = @()

    if ($a.'Reviewed Category' -ne $b.'Reviewed Category') {
        $reasons += "Category disagreement"
    }

    if ($a.'Reviewed Priority' -ne $b.'Reviewed Priority') {
        $reasons += "Priority disagreement"
    }

    if (
        $a.'Semantic Duplicate' -ne "No" -or
        $b.'Semantic Duplicate' -ne "No"
    ) {
        $reasons += "Semantic duplicate review"
    }

    if (
        $a.'Natural Language' -ne "Yes" -or
        $b.'Natural Language' -ne "Yes"
    ) {
        $reasons += "Language quality review"
    }

    if (
        $a.Decision -ne "Accept" -or
        $b.Decision -ne "Accept"
    ) {
        $reasons += "Decision requires resolution"
    }

    if ($reasons.Count -gt 0) {
        $issues += [PSCustomObject]@{
            ReportID = $id
            Description = $a.Description
            Category1 = $a.'Reviewed Category'
            Category2 = $b.'Reviewed Category'
            Priority1 = $a.'Reviewed Priority'
            Priority2 = $b.'Reviewed Priority'
            Duplicate1 = $a.'Semantic Duplicate'
            Duplicate2 = $b.'Semantic Duplicate'
            SimilarID1 = $a.'Similar Report ID'
            SimilarID2 = $b.'Similar Report ID'
            Decision1 = $a.Decision
            Decision2 = $b.Decision
            Notes1 = $a.'Reviewer Notes'
            Notes2 = $b.'Reviewer Notes'
            Issues = $reasons -join "; "
        }
    }
}

Write-Host "`nREVIEW COMPLETION" -ForegroundColor Cyan

@(
    [PSCustomObject]@{
        Reviewer = "Reviewer 1"
        Completed = $completed1
        Remaining = 150 - $completed1
    }

    [PSCustomObject]@{
        Reviewer = "Reviewer 2"
        Completed = $completed2
        Remaining = 150 - $completed2
    }
) | Format-Table -AutoSize

Write-Host "`nREVIEWER AGREEMENT" -ForegroundColor Cyan

@(
    Get-Agreement $pairs "Reviewed Category" $categories
    Get-Agreement $pairs "Reviewed Priority" $priorities
) | Format-Table -AutoSize

Write-Host "`nREVIEW SUMMARY" -ForegroundColor Cyan

[PSCustomObject]@{
    TotalReports = 150
    CompletedReviewer1 = $completed1
    CompletedReviewer2 = $completed2
    PairedCompletedReports = $pairs.Count
    ReportsRequiringResolution = $issues.Count
    EvaluationAuthorized = $false
} | Format-List

if ($issues.Count -gt 0) {
    $timestamp = Get-Date -Format "yyyyMMdd-HHmmss-fff"

    $destination = Join-Path $directory `
        "review-disagreements-$timestamp.csv"

    $issues | Export-Csv `
        -Path $destination `
        -NoTypeInformation `
        -Encoding UTF8

    Write-Host "ISSUE REPORT: $destination"
}

if ($pairs.Count -lt 150) {
    Write-Host "HUMAN REVIEW INCOMPLETE" -ForegroundColor Yellow
} elseif ($issues.Count -gt 0) {
    Write-Host "REVIEW RESOLUTION REQUIRED" -ForegroundColor Yellow
} else {
    Write-Host "READY FOR FINAL REVIEW SIGN-OFF" -ForegroundColor Green
}

Write-Host "REVIEW ANALYSIS COMPLETED" -ForegroundColor Green