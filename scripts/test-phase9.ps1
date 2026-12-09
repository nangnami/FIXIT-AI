
$baseUrl = "http://localhost:3000/api"
$script:passed = 0
$script:failed = 0

function Test-Endpoint {
    param(
        [string]$Name,
        [string]$Endpoint,
        [int]$Expected,
        [string]$Token = "",
        [string]$Method = "GET",
        $Body = $null
    )

    $headers = @{}

    if ($Token) {
        $headers.Authorization = "Bearer $Token"
    }

    $params = @{
        Uri = "$baseUrl$Endpoint"
        Method = $Method
        Headers = $headers
        ErrorAction = "Stop"
        UseBasicParsing = $true
    }

    if ($null -ne $Body) {
        $params.ContentType = "application/json"
        $params.Body = $Body | ConvertTo-Json -Depth 10
    }

    try {
        $response = Invoke-WebRequest @params
        $actual = [int]$response.StatusCode
    }
    catch {
        if ($_.Exception.Response) {
            $actual = [int]$_.Exception.Response.StatusCode
        }
        else {
            $actual = 0
        }
    }

    if ($actual -eq $Expected) {
        $script:passed++
        Write-Host "PASS: $Name ($actual)" -ForegroundColor Green
    }
    else {
        $script:failed++
        Write-Host "FAIL: $Name - Expected $Expected, Got $actual" -ForegroundColor Red
    }
}

function Get-TestSession {
    param(
        [string]$Email,
        [string]$Role
    )

    Write-Host ""
    Write-Host "Login as $Role" -ForegroundColor Cyan

    $securePassword = Read-Host "Password for $Email" -AsSecureString

    $credential = New-Object System.Management.Automation.PSCredential(
        $Email, $securePassword
    )

    try {
        $body = @{
            email = $Email
            password = $credential.GetNetworkCredential().Password
        } | ConvertTo-Json

        $response = Invoke-RestMethod `
            -Uri "$baseUrl/auth/login" `
            -Method POST `
            -ContentType "application/json" `
            -Body $body `
            -ErrorAction Stop

        if (
            -not $response.session.access_token -or
            $response.user.role -ne $Role
        ) {
            throw "Invalid session or unexpected user role."
        }

        Write-Host "Login successful: $Role" -ForegroundColor Green

        return $response.session.access_token
    }
    finally {
        $body = $null
        $credential = $null
        $securePassword = $null
    }
}

Write-Host "========================================"
Write-Host "FIXIT AI - PHASE 9 API TESTING"
Write-Host "========================================"

# Unauthenticated requests
Test-Endpoint "Anonymous All Reports" "/reports/all" 401
Test-Endpoint "Anonymous Categories" "/reports/categories" 401
Test-Endpoint "Anonymous My Reports" "/reports/my" 401

# Login using existing test accounts
$adminToken = Get-TestSession "admin@fixit.ai" "Admin"
$staffToken = Get-TestSession "staff@fixit.ai" "Maintenance Staff"

$reporterEmail = Read-Host "Enter Reporter email"
$reporterToken = Get-TestSession $reporterEmail "Reporter"

Write-Host ""
Write-Host "ADMIN ACCESS TESTS" -ForegroundColor Cyan

Test-Endpoint "Admin All Reports" "/reports/all" 200 $adminToken
Test-Endpoint "Admin Categories" "/reports/categories" 200 $adminToken
Test-Endpoint "Admin My Reports" "/reports/my" 200 $adminToken

Write-Host ""
Write-Host "MAINTENANCE STAFF ACCESS TESTS" -ForegroundColor Cyan

Test-Endpoint "Staff All Reports" "/reports/all" 200 $staffToken
Test-Endpoint "Staff Categories" "/reports/categories" 200 $staffToken
Test-Endpoint "Staff My Reports" "/reports/my" 200 $staffToken

Write-Host ""
Write-Host "REPORTER ACCESS TESTS" -ForegroundColor Cyan

Test-Endpoint "Reporter All Reports denied" "/reports/all" 403 $reporterToken
Test-Endpoint "Reporter Categories denied" "/reports/categories" 403 $reporterToken
Test-Endpoint "Reporter My Reports" "/reports/my" 200 $reporterToken

Write-Host ""
Write-Host "FILTER AND PAGINATION TESTS" -ForegroundColor Cyan

Test-Endpoint "Pagination" "/reports/all?page=1&limit=5" 200 $adminToken
Test-Endpoint "Pending filter" "/reports/all?status=Pending" 200 $adminToken
Test-Endpoint "In Progress filter" "/reports/all?status=In%20Progress" 200 $adminToken
Test-Endpoint "Resolved filter" "/reports/all?status=Resolved" 200 $adminToken
Test-Endpoint "Unassigned priority" "/reports/all?priority=Unassigned" 200 $adminToken
Test-Endpoint "High priority filter" "/reports/all?priority=High" 200 $adminToken
Test-Endpoint "Category filter" "/reports/all?category=1" 200 $adminToken
Test-Endpoint "Search reports" "/reports/all?search=chair" 200 $adminToken
Test-Endpoint "Newest sorting" "/reports/all?sort=newest" 200 $adminToken
Test-Endpoint "Oldest sorting" "/reports/all?sort=oldest" 200 $adminToken

Write-Host ""
Write-Host "INPUT VALIDATION TESTS" -ForegroundColor Cyan

Test-Endpoint "Invalid status rejected" "/reports/all?status=Invalid" 400 $adminToken
Test-Endpoint "Invalid priority rejected" "/reports/all?priority=Urgent" 400 $adminToken
Test-Endpoint "Invalid category rejected" "/reports/all?category=abc" 400 $adminToken
Test-Endpoint "Invalid sorting rejected" "/reports/all?sort=random" 400 $adminToken

Write-Host ""
Write-Host "REPORT MANAGEMENT SECURITY TESTS" -ForegroundColor Cyan

$fakeId = "00000000-0000-0000-0000-000000000000"

$testBody = @{
    categoryId = 1
    priority = "Low"
    status = "Pending"
}

Test-Endpoint "Reporter management denied" "/reports/$fakeId/manage" 403 $reporterToken "PATCH" $testBody

Test-Endpoint "Anonymous management denied" "/reports/$fakeId/manage" 401 "" "PATCH" $testBody

Test-Endpoint "Nonexistent report rejected" "/reports/$fakeId/manage" 404 $adminToken "PATCH" $testBody

$invalidBody = @{
    categoryId = 1
    priority = "Invalid"
    status = "Pending"
}

Test-Endpoint "Invalid management priority" "/reports/$fakeId/manage" 400 $adminToken "PATCH" $invalidBody

$missingNotes = @{
    categoryId = 1
    priority = "Low"
    status = "Resolved"
    resolutionNotes = ""
}

Test-Endpoint "Missing resolution notes rejected" "/reports/$fakeId/manage" 400 $adminToken "PATCH" $missingNotes

Write-Host ""
Write-Host "========================================"
Write-Host "FINAL TEST RESULTS"
Write-Host "========================================"
Write-Host "Passed: $script:passed" -ForegroundColor Green
Write-Host "Failed: $script:failed" -ForegroundColor Red
Write-Host "Total: $($script:passed + $script:failed)"

if ($script:failed -eq 0) {
    Write-Host "ALL API TESTS PASSED" -ForegroundColor Green
}
else {
    Write-Host "SOME TESTS REQUIRE TROUBLESHOOTING" -ForegroundColor Yellow
}

Remove-Variable adminToken, staffToken, reporterToken -ErrorAction SilentlyContinue
