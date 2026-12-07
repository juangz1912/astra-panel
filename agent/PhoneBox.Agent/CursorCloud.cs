using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace PhoneBox.Agent;

/// <summary>
/// The owner's Cursor cloud agents, read from the documented Cloud Agents API
/// (<c>https://api.cursor.com/v1/agents</c> and each agent's latest run) and cached for a minute.
/// The API key stays in <c>config.json</c> on this computer. Nothing here is sent to the phone except the
/// names, repositories, statuses, branches and links below, and the key is never written to the log.
/// </summary>
public sealed class CursorCloud
{
    public const string Host = "https://api.cursor.com";
    public static readonly TimeSpan CacheFor = TimeSpan.FromSeconds(60);
    public const int ListLimit = 20;
    /// <summary>How many of the newest agents get a detail read (the agent record and its latest run).</summary>
    public const int DetailLimit = 8;

    private readonly ConfigStore _cfg;
    private readonly ILogger<CursorCloud> _log;
    private readonly Func<string, string, CancellationToken, Task<(int Status, string Body)>> _get;
    private readonly object _gate = new();
    private string? _cacheHash;
    private long _cacheAt;
    private CursorCloudView? _cache;

    public CursorCloud(ConfigStore cfg, ILogger<CursorCloud> log)
        : this(cfg, log, null) { }

    internal CursorCloud(ConfigStore cfg, ILogger<CursorCloud> log, Func<string, string, CancellationToken, Task<(int Status, string Body)>>? get)
    {
        _cfg = cfg;
        _log = log;
        _get = get ?? HttpGet();
    }

    /// <summary>What the phone may see. <paramref name="now"/> is for tests.</summary>
    public async Task<CursorCloudView> SnapshotAsync(CancellationToken ct, long? now = null)
    {
        var key = _cfg.Get().CursorCloud?.ApiKey;
        if (string.IsNullOrWhiteSpace(key)) return CursorCloudView.Missing();
        var hash = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(key)))[..16];
        var at = now ?? Environment.TickCount64;
        lock (_gate)
        {
            if (_cache is { } hit && _cacheHash == hash && at - _cacheAt < CacheFor.TotalMilliseconds && at >= _cacheAt)
                return hit;
        }
        CursorCloudView view;
        try { view = await LoadAsync(key, ct); }
        catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
        catch (Exception ex)
        {
            _log.LogInformation("Cursor cloud agents could not be read ({Reason})", ex.GetType().Name);
            view = new CursorCloudView(true, "unreachable", []);
        }
        lock (_gate) { _cache = view; _cacheHash = hash; _cacheAt = at; }
        return view;
    }

    private async Task<CursorCloudView> LoadAsync(string key, CancellationToken ct)
    {
        var list = await _get($"/v1/agents?limit={ListLimit}&includeArchived=false", key, ct);
        if (list.Status == 401) return new CursorCloudView(true, "unauthorized", []);
        if (list.Status != 200) return new CursorCloudView(true, "unreachable", []);
        var heads = Heads(list.Body).Take(DetailLimit).ToArray();
        var details = new Dictionary<string, (string? Agent, string? Run)>(StringComparer.Ordinal);
        await Task.WhenAll(heads.Select(async head =>
        {
            var agent = await _get("/v1/agents/" + Uri.EscapeDataString(head.Id), key, ct);
            string? runBody = null;
            if (head.RunId is not null)
            {
                var run = await _get("/v1/agents/" + Uri.EscapeDataString(head.Id) + "/runs/" + Uri.EscapeDataString(head.RunId), key, ct);
                if (run.Status == 200) runBody = run.Body;
            }
            lock (details) details[head.Id] = (agent.Status == 200 ? agent.Body : null, runBody);
        }));
        return new CursorCloudView(true, null, Merge(list.Body, details).ToArray());
    }

    private static Func<string, string, CancellationToken, Task<(int Status, string Body)>> HttpGet()
    {
        var http = new HttpClient(new HttpClientHandler { AllowAutoRedirect = false }) { Timeout = TimeSpan.FromSeconds(12) };
        return async (path, key, ct) =>
        {
            using var req = new HttpRequestMessage(HttpMethod.Get, Host + path);
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", key);
            req.Headers.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));
            using var res = await http.SendAsync(req, ct);
            var body = res.Content is null ? "" : await res.Content.ReadAsStringAsync(ct);
            if (body.Length > 1_000_000) body = body[..1_000_000];
            return ((int)res.StatusCode, body);
        };
    }

    /// <summary>The list response's agents, in order, without a detail read.</summary>
    internal static IEnumerable<(string Id, string? RunId)> Heads(string json)
    {
        using var doc = JsonDocument.Parse(json);
        if (!doc.RootElement.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array) yield break;
        foreach (var item in items.EnumerateArray())
        {
            var id = Text(item, "id");
            if (string.IsNullOrWhiteSpace(id)) continue;
            yield return (id, Text(item, "latestRunId"));
        }
    }

    /// <summary>List rows plus whatever the agent record and the latest run added. Unknown JSON is an empty list.</summary>
    internal static IEnumerable<CursorCloudAgent> Merge(string listJson, IReadOnlyDictionary<string, (string? Agent, string? Run)> details)
    {
        using var doc = JsonDocument.Parse(listJson);
        if (!doc.RootElement.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array) yield break;
        foreach (var item in items.EnumerateArray())
        {
            var id = Text(item, "id");
            if (string.IsNullOrWhiteSpace(id)) continue;
            details.TryGetValue(id, out var extra);
            JsonDocument? agentDoc = null, runDoc = null;
            try
            {
                if (extra.Agent is not null) agentDoc = JsonDocument.Parse(extra.Agent);
                if (extra.Run is not null) runDoc = JsonDocument.Parse(extra.Run);
                var agent = agentDoc?.RootElement ?? item;
                var run = runDoc?.RootElement;
                var runStatus = run is { } r ? Text(r, "status") : null;
                string? repo = null, branch = null, pr = null;
                if (run is { } git && git.TryGetProperty("git", out var g) && g.TryGetProperty("branches", out var branches) && branches.ValueKind == JsonValueKind.Array)
                {
                    foreach (var b in branches.EnumerateArray())
                    {
                        repo ??= RepoLabel(Text(b, "repoUrl"));
                        branch ??= Text(b, "branch");
                        pr ??= Text(b, "prUrl");
                    }
                }
                if (repo is null && agent.TryGetProperty("repos", out var repos) && repos.ValueKind == JsonValueKind.Array)
                    foreach (var repoEl in repos.EnumerateArray()) { repo = RepoLabel(Text(repoEl, "url")); if (repo is not null) break; }
                yield return new CursorCloudAgent(id, Text(item, "name") ?? id, PhoneStatus(Text(item, "status"), runStatus),
                    repo, branch, pr, Text(item, "url") ?? Text(agent, "url"), Text(item, "updatedAt"));
            }
            finally { agentDoc?.Dispose(); runDoc?.Dispose(); }
        }
    }

    /// <summary>running, finished or error, from the agent lifecycle and, when known, the latest run.</summary>
    public static string PhoneStatus(string? agentStatus, string? runStatus)
    {
        if (string.Equals(runStatus, "ERROR", StringComparison.OrdinalIgnoreCase)) return "error";
        if (runStatus is not null && (runStatus.Equals("CREATING", StringComparison.OrdinalIgnoreCase)
            || runStatus.Equals("RUNNING", StringComparison.OrdinalIgnoreCase)
            || runStatus.Equals("WAITING_FOR_BACKGROUND_WORK", StringComparison.OrdinalIgnoreCase))) return "running";
        if (string.Equals(agentStatus, "ACTIVE", StringComparison.OrdinalIgnoreCase) && runStatus is null) return "running";
        return "finished";
    }

    /// <summary><c>github.com/org/repo</c> or an https URL becomes <c>org/repo</c>.</summary>
    public static string? RepoLabel(string? url)
    {
        if (string.IsNullOrWhiteSpace(url)) return null;
        var s = url.Trim();
        if (s.StartsWith("https://", StringComparison.OrdinalIgnoreCase)) s = s[8..];
        else if (s.StartsWith("http://", StringComparison.OrdinalIgnoreCase)) s = s[7..];
        var slash = s.IndexOf('/');
        if (slash < 0 || slash == s.Length - 1) return null;
        return s[(slash + 1)..].TrimEnd('/');
    }

    private static string? Text(JsonElement el, string name) =>
        el.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
}

/// <summary>The phone's copy of the cloud-agent list. <c>error</c> is <c>unauthorized</c> or <c>unreachable</c>, or null.</summary>
public sealed record CursorCloudView(bool Configured, string? Error, CursorCloudAgent[] Agents)
{
    public static CursorCloudView Missing() => new(false, null, []);
}

public sealed record CursorCloudAgent(string Id, string Name, string Status, string? Repo, string? Branch, string? PrUrl, string? Url, string? UpdatedAt);
