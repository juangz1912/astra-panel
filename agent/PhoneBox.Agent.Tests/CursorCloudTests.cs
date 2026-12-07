using System.Text.Json;
using PhoneBox.Agent;
using Xunit;

public class CursorCloudTests
{
    private const string List = """
    {"items":[
      {"id":"bc-1","name":"Add a README","status":"ACTIVE","url":"https://cursor.com/agents/bc-1","updatedAt":"2026-12-06T21:22:00Z","latestRunId":"run-1"},
      {"id":"bc-2","name":"Fix the clock","status":"IDLE","url":"https://cursor.com/agents/bc-2","updatedAt":"2026-12-06T18:00:00Z","latestRunId":"run-2"}
    ]}
    """;

    private const string Agent = """
    {"id":"bc-1","status":"ACTIVE","repos":[{"url":"https://github.com/juangz1912/astra-panel","startingRef":"main"}]}
    """;

    private const string Run = """
    {"id":"run-1","status":"RUNNING","git":{"branches":[{"repoUrl":"github.com/juangz1912/astra-panel","branch":"cursor/readme","prUrl":"https://github.com/juangz1912/astra-panel/pull/9"}]}}
    """;

    private const string ErrorRun = """
    {"id":"run-2","status":"ERROR"}
    """;

    [Fact]
    public void ARunAddsTheRepoBranchAndPullRequest()
    {
        var rows = CursorCloud.Merge(List, new Dictionary<string, (string? Agent, string? Run)>
        {
            ["bc-1"] = (Agent, Run),
            ["bc-2"] = (null, ErrorRun),
        }).ToArray();
        Assert.Equal(2, rows.Length);
        Assert.Equal(("Add a README", "running", "juangz1912/astra-panel", "cursor/readme", "https://github.com/juangz1912/astra-panel/pull/9"),
            (rows[0].Name, rows[0].Status, rows[0].Repo, rows[0].Branch, rows[0].PrUrl));
        Assert.Equal("error", rows[1].Status);
    }

    [Theory]
    [InlineData("ACTIVE", null, "running")]
    [InlineData("IDLE", "FINISHED", "finished")]
    [InlineData("IDLE", "ERROR", "error")]
    [InlineData("ACTIVE", "WAITING_FOR_BACKGROUND_WORK", "running")]
    [InlineData("ARCHIVED", "CANCELLED", "finished")]
    public void StatusFollowsTheRunWhenThereIsOne(string agent, string? run, string phone) =>
        Assert.Equal(phone, CursorCloud.PhoneStatus(agent, run));

    [Theory]
    [InlineData("https://github.com/juangz1912/astra-panel", "juangz1912/astra-panel")]
    [InlineData("github.com/juangz1912/astra-panel", "juangz1912/astra-panel")]
    [InlineData("", null)]
    public void ARepositoryUrlBecomesOwnerAndName(string url, string? label) =>
        Assert.Equal(label, CursorCloud.RepoLabel(url));

    [Fact]
    public void ThePhoneNeverReceivesTheApiKey()
    {
        var cfg = new AgentConfig { CursorCloud = new CursorCloudConfig { ApiKey = "crsr_secret" } };
        var json = JsonSerializer.Serialize(cfg.ToPublic(), ConfigStore.WriteOpts);
        Assert.DoesNotContain("crsr_secret", json);
        Assert.DoesNotContain("apiKey", json, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void SettingsRedactTheKeyAndASaveWithoutOneKeepsIt()
    {
        var node = JsonSerializer.SerializeToNode(new AgentConfig { CursorCloud = new CursorCloudConfig { ApiKey = "crsr_secret" } }, ConfigStore.WriteOpts)!.AsObject();
        CursorCloudConfig.Redact(node);
        Assert.False(node["cursorCloud"]!["apiKey"] is not null && node["cursorCloud"]!["apiKey"]!.ToString().Length > 0);
        Assert.True(node["cursorCloud"]!["apiKeySet"]!.GetValue<bool>());
        var proposed = new AgentConfig { CursorCloud = new() };
        Assert.True(CursorCloudConfig.KeepApiKey(proposed, new CursorCloudConfig { ApiKey = "crsr_secret" }));
        Assert.Equal("crsr_secret", proposed.CursorCloud.ApiKey);
        proposed.CursorCloud.ApiKey = "";
        Assert.False(CursorCloudConfig.KeepApiKey(proposed, new CursorCloudConfig { ApiKey = "crsr_secret" }));
    }

    [Fact]
    public void ThePhoneCanReadTheEndpointOverWiFi() =>
        Assert.True(Lan.AllowedOverLan(new Microsoft.AspNetCore.Http.PathString("/api/cursor-cloud")));

    [Fact]
    public async Task NoKeyMeansNoRequest()
    {
        var dir = Path.Combine(Path.GetTempPath(), "phonebox-cursor-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(dir);
        try
        {
            var path = Path.Combine(dir, "config.json");
            File.WriteAllText(path, "{}");
            var called = 0;
            var cloud = new CursorCloud(new ConfigStore(path), Microsoft.Extensions.Logging.Abstractions.NullLogger<CursorCloud>.Instance,
                (_, _, _) => { called++; return Task.FromResult((200, List)); });
            var view = await cloud.SnapshotAsync(CancellationToken.None);
            Assert.False(view.Configured);
            Assert.Empty(view.Agents);
            Assert.Equal(0, called);
        }
        finally { try { Directory.Delete(dir, true); } catch { } }
    }
}
