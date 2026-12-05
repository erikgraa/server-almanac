function Find-AlmanacIssue {
    [CmdletBinding()]
    param(
        [Parameter(Mandatory, Position = 0)]
        [ValidatePattern('\S')]
        [string] $Query,
        [int] $Release,
        [uri] $BaseUri = 'https://almanac.graa.dev/'
    )

    $root = [uri]($BaseUri.AbsoluteUri.TrimEnd('/') + '/')
    $catalog = Invoke-RestMethod -Uri ([uri]::new($root, 'api/v1/kb.json')) -ErrorAction Stop
    if ($null -eq $catalog.items -or $null -eq $catalog.fixes) {
        throw "Invalid Almanac KB index at $root (expected items and fixes)."
    }

    $words = @([regex]::Matches($Query.ToLowerInvariant(), '[\p{L}\d]+(?:\.\d+)*') |
        ForEach-Object Value | Where-Object { $_ -notin ('a','an','the','in','on','after','for','to','of','me','my','is','are','gets') })
    if (!$words.Count) { throw 'Enter a symptom, error code, KB number or build.' }

    $matchesFound = foreach ($issue in $catalog.items) {
        foreach ($r in $issue.releases) {
            if ($PSBoundParameters.ContainsKey('Release') -and $Release -ne $r.version) { continue }
            $fix = if ($r.fix) { $catalog.fixes.PSObject.Properties[$r.fix].Value }
            $hotpatch = if ($r.hotpatch) { $catalog.fixes.PSObject.Properties[$r.hotpatch].Value }
            $ids = @($r.origin, $r.reportedIn, $r.build, $r.guidance, $r.fix, $fix.build, $r.hotpatch, $hotpatch.build)
            $text = (@($issue.title, $issue.symptoms, $issue.action, $issue.status, $issue.firstSeen, $issue.resolution, $r.version) + $ids) -join ' '
            $aliases = $issue.searchAliases -join ' '
            $score = 0
            foreach ($word in $words) {
                $pattern = [regex]::Escape($word)
                if ($word -match '^(?:kb\d+|0x[\da-f]+|\d{5}\.\d+)$') {
                    if ($word -in $ids) { $score += 100 }
                    elseif ("$text $aliases" -match "(?<![\w.])$pattern(?![\w.])") { $score += 50 }
                    else { $score = 0; break }
                } elseif ($issue.title -match $pattern) { $score += 10 }
                elseif ($text -match $pattern) { $score += 5 }
                elseif ($aliases -match $pattern) { $score++ }
                else { $score = 0; break }
            }
            if ($score) {
                [pscustomobject]@{
                    Score = $score; Title = $issue.title; Release = $r.version; Status = $issue.status
                    FirstSeen = if ($r.build) { $r.build } else { $issue.firstSeen }
                    FixKB = $r.fix; FixBuild = $fix.build; FixType = $fix.type
                    HotpatchKB = $r.hotpatch; HotpatchBuild = $hotpatch.build
                    Resolution = $issue.resolution; NextStep = $issue.action; Source = $issue.source
                    Url = [uri]::new($root, "kb.html?release=$($r.version)#$($issue.id)").AbsoluteUri
                }
            }
        }
    }
    $matchesFound | Where-Object { $null -ne $_ } | Sort-Object @{Expression='Score';Descending=$true},Title,Release |
        Select-Object -Property * -ExcludeProperty Score
}

Export-ModuleMember -Function Find-AlmanacIssue
