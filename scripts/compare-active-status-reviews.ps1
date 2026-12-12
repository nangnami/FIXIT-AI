param(
    [string]$ReviewDirectory = (
        Join-Path $PSScriptRoot `
            "../docs/ai-development/duplicate-detection/review/active-status"
    ),

    [string]$OutputDirectory = "",

    [switch]$AsJson
)

$ErrorActionPreference = "Stop"

$ReviewDirectory = (
    Resolve-Path $ReviewDirectory
).Path

$verifier = Join-Path $PSScriptRoot `
    "verify-active-status-review-content.js"

$verification = @(
    node $verifier $ReviewDirectory
)

if ($LASTEXITCODE -ne 0) {
    throw "Immutable-content verification failed."
}

if (-not $AsJson) {
    $verification | Write-Host
}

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

function Read-Worksheet {
    param([string]$Name)

    $file = Join-Path $ReviewDirectory $Name

    if (-not (Test-Path $file -PathType Leaf)) {
        throw "Missing worksheet: $Name"
    }

    $rows = @(
        Import-Csv $file -Encoding UTF8
    )

    if ($rows.Count -ne 30) {
        throw "Incorrect row count: $Name"
    }

    $index = @{}

    foreach ($row in $rows) {

        $id = [string]$row."Pair ID"

        if ([string]::IsNullOrWhiteSpace($id)) {
            throw "Blank pair ID: $Name"
        }

        if ($index.ContainsKey($id)) {
            throw "Duplicate pair ID: $Name / $id"
        }

        $index[$id] = $row
    }

    return $index
}

$r1 = Read-Worksheet `
    "active-status-reviewer-1.csv"

$r2 = Read-Worksheet `
    "active-status-reviewer-2.csv"

$c1 = Read-Worksheet `
    "active-status-context-reviewer-1.csv"

$c2 = Read-Worksheet `
    "active-status-context-reviewer-2.csv"

$original = Read-Worksheet `
    "active-status-original-labels.csv"

$ids = @(
    $original.Keys | Sort-Object
)

if ($ids.Count -ne 30) {
    throw "Incorrect original label count."
}

function Get-Answer {
    param(
        $Row,
        [string]$Field
    )

    return ([string]$Row.$Field).Trim()
}

function Get-ReviewState {
    param(
        $Row,
        $Fields,
        [int]$Stage,
        $InitialRow,
        [bool]$InitialComplete,
        [string]$Reviewer
    )

    $id = [string]$Row."Pair ID"

    $answered = 0
    $missing = @()
    $notesRequired = $false

    $concerns = @(
        "Unsure",
        "Insufficient",
        "Conflict",
        "Incomplete",
        "No",
        "Revise",
        "Reject"
    )

    foreach ($field in $Fields.Keys) {

        $value = Get-Answer $Row $field

        if ($value -ceq "") {

            $missing += $field

        } else {

            if ($Fields[$field] -cnotcontains $value) {
                throw (
                    "Invalid answer: $Reviewer / " +
                    "$id / $field / $value"
                )
            }

            $answered++

            if ($concerns -ccontains $value) {
                $notesRequired = $true
            }
        }
    }

    $notes = Get-Answer $Row "Reviewer Notes"

    $started = (
        $answered -gt 0 -or
        $notes -cne ""
    )

    if (-not $started) {

        return [PSCustomObject]@{
            State = "Blank"
            Complete = $false
            MissingFields = @($missing)
            NotesRequired = $false
            NotesMissing = $false
        }
    }

    if ($Stage -eq 2) {

        if (-not $InitialComplete) {
            throw (
                "Stage 2 started before Stage 1 " +
                "completion: $Reviewer / $id"
            )
        }

        $observed = Get-Answer `
            $InitialRow "Observed Relationship"

        $reviewed = Get-Answer `
            $Row "Reviewed Incident Identity"

        if (
            $reviewed -cne "" -and
            $observed -cne $reviewed
        ) {
            $notesRequired = $true
        }
    }

    $notesMissing = (
        $notesRequired -and
        $notes -ceq ""
    )

    if ($notesMissing) {
        $missing += "Reviewer Notes"
    }

    $complete = (
        $missing.Count -eq 0
    )

    $state = "Incomplete"

    if ($complete) {
        $state = "Complete"
    }

    return [PSCustomObject]@{
        State = $state
        Complete = $complete
        MissingFields = @($missing)
        NotesRequired = $notesRequired
        NotesMissing = $notesMissing
    }
}

$s1r1 = @{}
$s1r2 = @{}
$s2r1 = @{}
$s2r2 = @{}

$completion = @()
$issues = @()

foreach ($id in $ids) {

    foreach ($index in @($r1, $r2, $c1, $c2)) {

        if (-not $index.ContainsKey($id)) {
            throw "Missing pair ID: $id"
        }
    }

    $s1r1[$id] = Get-ReviewState `
        $r1[$id] $stage1Fields 1 `
        $null $false "Reviewer 1"

    $s1r2[$id] = Get-ReviewState `
        $r2[$id] $stage1Fields 1 `
        $null $false "Reviewer 2"

    $s2r1[$id] = Get-ReviewState `
        $c1[$id] $stage2Fields 2 `
        $r1[$id] $s1r1[$id].Complete `
        "Reviewer 1"

    $s2r2[$id] = Get-ReviewState `
        $c2[$id] $stage2Fields 2 `
        $r2[$id] $s1r2[$id].Complete `
        "Reviewer 2"
}

foreach ($spec in @(
    @{
        Reviewer = "Reviewer 1"
        Stage = 1
        States = $s1r1
    }
    @{
        Reviewer = "Reviewer 2"
        Stage = 1
        States = $s1r2
    }
    @{
        Reviewer = "Reviewer 1"
        Stage = 2
        States = $s2r1
    }
    @{
        Reviewer = "Reviewer 2"
        Stage = 2
        States = $s2r2
    }
)) {

    foreach ($id in $ids) {

        $state = $spec.States[$id]

        $completion += [PSCustomObject][ordered]@{
            PairID = $id
            Reviewer = $spec.Reviewer
            Stage = $spec.Stage
            State = $state.State
            MissingFields = (
                $state.MissingFields -join "; "
            )
            NotesRequired = $state.NotesRequired
            NotesMissing = $state.NotesMissing
        }
    }
}

function Get-Agreement {
    param(
        [int]$Stage,
        [string]$Field,
        [string[]]$Allowed,
        $First,
        $Second,
        $FirstStates,
        $SecondStates
    )

    $paired = @(
        $ids | Where-Object {
            $FirstStates[$_].Complete -and
            $SecondStates[$_].Complete
        }
    )

    $n = $paired.Count
    $agreements = 0

    $counts1 = @{}
    $counts2 = @{}

    foreach ($value in $Allowed) {
        $counts1[$value] = 0
        $counts2[$value] = 0
    }

    foreach ($id in $paired) {

        $a = Get-Answer $First[$id] $Field
        $b = Get-Answer $Second[$id] $Field

        $counts1[$a]++
        $counts2[$b]++

        if ($a -ceq $b) {
            $agreements++
        }
    }

    $observed = "N/A"
    $expected = "N/A"
    $kappa = "N/A"

    if ($n -gt 0) {

        $po = $agreements / [double]$n
        $pe = 0.0

        foreach ($value in $Allowed) {

            $pe += (
                ($counts1[$value] / [double]$n) *
                ($counts2[$value] / [double]$n)
            )
        }

        $observed = [Math]::Round(
            $po * 100, 4
        )

        $expected = [Math]::Round(
            $pe * 100, 4
        )

        if ([Math]::Abs(1.0 - $pe) -lt 1e-12) {

            $kappa = "Undefined"

        } else {

            $kappa = [Math]::Round(
                ($po - $pe) / (1.0 - $pe),
                4
            )
        }
    }

    return [PSCustomObject][ordered]@{
        Dataset = "duplicate-active-status-v0.1"
        Stage = $Stage
        Field = $Field
        TotalPairs = 30
        PairedComplete = $n
        UnpairedOrIncomplete = 30 - $n
        Agreements = $agreements
        Disagreements = $n - $agreements
        ObservedAgreementPercent = $observed
        ExpectedAgreementPercent = $expected
        Kappa = $kappa
    }
}

$metrics = @()

foreach ($field in $stage1Fields.Keys) {

    $metrics += Get-Agreement `
        1 $field $stage1Fields[$field] `
        $r1 $r2 $s1r1 $s1r2
}

foreach ($field in $stage2Fields.Keys) {

    $metrics += Get-Agreement `
        2 $field $stage2Fields[$field] `
        $c1 $c2 $s2r1 $s2r2
}

$qualityValues = @(
    "Unsure",
    "Insufficient",
    "Conflict",
    "Incomplete",
    "No",
    "Revise",
    "Reject"
)

foreach ($id in $ids) {

    foreach ($stage in @(1, 2)) {

        if ($stage -eq 1) {

            $first = $r1
            $second = $r2
            $firstStates = $s1r1
            $secondStates = $s1r2
            $fields = $stage1Fields

        } else {

            $first = $c1
            $second = $c2
            $firstStates = $s2r1
            $secondStates = $s2r2
            $fields = $stage2Fields
        }

        if (
            -not $firstStates[$id].Complete -or
            -not $secondStates[$id].Complete
        ) {
            continue
        }

        foreach ($field in $fields.Keys) {

            $a = Get-Answer $first[$id] $field
            $b = Get-Answer $second[$id] $field

            $reasons = @()

            if ($a -cne $b) {
                $reasons += "Reviewer disagreement"
            }

            if (
                $qualityValues -ccontains $a -or
                $qualityValues -ccontains $b
            ) {
                $reasons += "Quality or evidence observation"
            }

            if ($reasons.Count -gt 0) {

                $issues += [PSCustomObject][ordered]@{
                    PairID = $id
                    Stage = $stage
                    Field = $field
                    Reviewer1 = $a
                    Reviewer2 = $b
                    Issue = ($reasons -join "; ")
                    Resolution = ""
                    ResolutionNotes = ""
                }
            }
        }
    }
}

$stage1Paired = @(
    $ids | Where-Object {
        $s1r1[$_].Complete -and
        $s1r2[$_].Complete
    }
).Count

$stage2Paired = @(
    $ids | Where-Object {
        $s2r1[$_].Complete -and
        $s2r2[$_].Complete
    }
).Count

$allComplete = (
    $stage1Paired -eq 30 -and
    $stage2Paired -eq 30
)

$labelDifferences = @()

# Do not expose proposed labels before both reviewers
# finish both stages.

if ($allComplete) {

    foreach ($id in $ids) {

        $proposed = Get-Answer `
            $original[$id] "Proposed Incident Identity"

        $a = Get-Answer `
            $c1[$id] "Reviewed Incident Identity"

        $b = Get-Answer `
            $c2[$id] "Reviewed Incident Identity"

        if (
            $a -cne $proposed -or
            $b -cne $proposed
        ) {

            $labelDifferences += [PSCustomObject][ordered]@{
                PairID = $id
                ProposedIdentity = $proposed
                Reviewer1 = $a
                Reviewer2 = $b
                Resolution = ""
                ResolutionNotes = ""
            }
        }
    }
}

$summary = [PSCustomObject][ordered]@{
    DatasetVersion = "duplicate-active-status-v0.1"
    TotalPairs = 30
    ImmutableContentVerified = $true

    Reviewer1Stage1Complete = @(
        $s1r1.Values | Where-Object { $_.Complete }
    ).Count

    Reviewer2Stage1Complete = @(
        $s1r2.Values | Where-Object { $_.Complete }
    ).Count

    Reviewer1Stage2Complete = @(
        $s2r1.Values | Where-Object { $_.Complete }
    ).Count

    Reviewer2Stage2Complete = @(
        $s2r2.Values | Where-Object { $_.Complete }
    ).Count

    PairedStage1Complete = $stage1Paired
    PairedStage2Complete = $stage2Paired
    AgreementMeasurements = $metrics.Count
    CompletionRecords = $completion.Count

    BlankReviewRecords = @(
        $completion | Where-Object {
            $_.State -eq "Blank"
        }
    ).Count

    IncompleteReviewRecords = @(
        $completion | Where-Object {
            $_.State -eq "Incomplete"
        }
    ).Count

    FlaggedObservations = $issues.Count
    OriginalLabelComparisonPerformed = $allComplete
    OriginalLabelDifferences = $labelDifferences.Count
    AllWithinPairReviewsComplete = $allComplete
    OverlapResolutionAssessed = $false
    ReconciliationCompleted = $false
    EvaluationAuthorized = $false
}

$result = [PSCustomObject]@{
    Summary = $summary
    Agreement = @($metrics)
    Completion = @($completion)
    Issues = @($issues)
    LabelDifferences = @($labelDifferences)
}

if ($OutputDirectory -ne "") {

    $destination = (
        Resolve-Path $OutputDirectory
    ).Path

    $reviewPath = [System.IO.Path]::GetFullPath(
        $ReviewDirectory
    ).TrimEnd('\', '/')

    $destinationPath = [System.IO.Path]::GetFullPath(
        $destination
    ).TrimEnd('\', '/')

    if (
        $destinationPath -ieq $reviewPath -or
        $destinationPath.StartsWith(
            $reviewPath + [System.IO.Path]::DirectorySeparatorChar,
            [System.StringComparison]::OrdinalIgnoreCase
        )
    ) {
        throw "Use an output directory outside the source worksheets."
    }

    $stamp = (
        Get-Date -Format "yyyyMMdd-HHmmss"
    ) + "-" + (
        [Guid]::NewGuid().ToString("N").Substring(0, 8)
    )

    $exports = @(
        @{
            Name = "agreement"
            Rows = @($metrics)
        }
        @{
            Name = "completion"
            Rows = @($completion)
        }
        @{
            Name = "observations"
            Rows = @($issues)
        }
        @{
            Name = "label-differences"
            Rows = @($labelDifferences)
        }
    )

    foreach ($export in $exports) {

        if ($export.Rows.Count -eq 0) {
            continue
        }

        $filename = Join-Path $destination (
            "active-status-" +
            $export.Name +
            "-" + $stamp + ".csv"
        )

        $export.Rows |
            Export-Csv $filename `
                -NoTypeInformation `
                -Encoding UTF8 `
                -NoClobber
    }
}

if ($AsJson) {

    $result | ConvertTo-Json -Depth 8

} else {

    Write-Host "`nACTIVE-STATUS AGREEMENT RESULTS"

    $metrics |
        Format-Table `
            Stage, Field, PairedComplete, `
            Agreements, Disagreements, `
            ObservedAgreementPercent, Kappa `
            -AutoSize

    Write-Host "`nREVIEW COMPLETION SUMMARY"

    $summary | Format-List

    Write-Host "`nACTIVE-STATUS AGREEMENT CHECK COMPLETED"
}
