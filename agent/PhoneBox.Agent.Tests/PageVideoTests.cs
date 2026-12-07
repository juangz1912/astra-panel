using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.HttpResults;
using PhoneBox.Agent;
using Xunit;

namespace PhoneBox.Agent.Tests;

/// <summary>A page video (and the global wallpaper, the same store): MP4 H.264 and WebM, the 60 MB cap, and
/// /api/page-video.</summary>
public sealed class PageVideoTests : IDisposable
{
    private readonly string _dir = Directory.CreateTempSubdirectory("phonebox-page-video-").FullName;
    public void Dispose() { try { Directory.Delete(_dir, true); } catch { } }

    private string Pictures => Path.Combine(_dir, "page-pictures");

    private static byte[] Mp4() =>
    [
        0, 0, 0, 0x18, (byte)'f', (byte)'t', (byte)'y', (byte)'p', (byte)'i', (byte)'s', (byte)'o', (byte)'m',
        0, 0, 0, 0, (byte)'i', (byte)'s', (byte)'o', (byte)'m', (byte)'a', (byte)'v', (byte)'c', (byte)'1',
    ];

    private static byte[] WebM()
    {
        var head = new byte[] { 0x1A, 0x45, 0xDF, 0xA3 };
        return [.. head, .. Encoding.ASCII.GetBytes("webm"), .. Encoding.ASCII.GetBytes("V_VP9")];
    }

    private static byte[] Hevc() =>
    [
        0, 0, 0, 0x18, (byte)'f', (byte)'t', (byte)'y', (byte)'p', (byte)'i', (byte)'s', (byte)'o', (byte)'m',
        0, 0, 0, 0, (byte)'h', (byte)'v', (byte)'c', (byte)'1',
    ];

    private ConfigStore Config(string json)
    {
        var path = Path.Combine(_dir, "config.json");
        File.WriteAllText(path, json);
        return new ConfigStore(path);
    }

    [Fact]
    public void AVideoIsSavedReadAndReplacesAPicture()
    {
        var store = new WallpaperStore(_dir);
        Assert.Null(store.Save(Mp4()));
        Assert.Equal("video/mp4", store.Read()!.Value.ContentType);
        Assert.Equal("video", store.MediaKind());
        Assert.Equal(store.Revision(), WallpaperStore.ContentRevision(Mp4()));
        Assert.True(File.Exists(Path.Combine(_dir, "wallpaper.mp4")));

        Assert.Null(store.Save(WebM()));
        Assert.Equal("video/webm", store.Read()!.Value.ContentType);
        Assert.False(File.Exists(Path.Combine(_dir, "wallpaper.mp4")));
    }

    [Fact]
    public void APageVideoIsKeptAndAnUnknownSourceIsNot()
    {
        var cfg = Config("""
            {"pages":[
              {"id":"home","title":"Home","widgets":[],"photoBg":{"enabled":true,"dim":200,"blur":9,"source":"video"}},
              {"id":"off","title":"Off","widgets":[],"photoBg":{"enabled":false,"source":"video","dim":10}}
            ]}
            """).Get();
        var home = cfg.Pages.Single(p => p.Id == "home").PhotoBg!;
        Assert.Equal((90, 9, "video"), (home.Dim, home.Blur, home.Source));
        var off = cfg.Pages.Single(p => p.Id == "off").PhotoBg!;
        Assert.Equal((false, "video"), (off.Enabled, off.Source));

        var store = new PagePictures(Pictures);
        Assert.Null(store.Save("home", Mp4()));
        Assert.Equal("video", store.MediaKind("home"));
        var json = JsonSerializer.Serialize(cfg.ToPublic(pagePicture: id => store.Revision(id), pageMedia: store.MediaKind), ConfigStore.WriteOpts);
        using var doc = JsonDocument.Parse(json);
        var pages = doc.RootElement.GetProperty("pages").EnumerateArray().ToDictionary(p => p.GetProperty("id").GetString()!);
        Assert.Equal(store.Revision("home")!.Value.ToString(System.Globalization.CultureInfo.InvariantCulture),
            pages["home"].GetProperty("pictureRev").GetString());
        Assert.False(pages["off"].TryGetProperty("pictureRev", out _));
        Assert.False(new PhotoFrame(Config("""{"pages":[{"id":"home","title":"Home","widgets":[],"photoBg":{"enabled":true,"source":"video"}}]}"""),
            Microsoft.Extensions.Logging.Abstractions.NullLogger<PhotoFrame>.Instance).Shown());
    }

    [Fact]
    public void AStillIsNotServedAsAVideoAndAVideoIs()
    {
        var cfg = Config("""{"pages":[{"id":"home","title":"Home","widgets":[]}]}""");
        var pages = new PagePictures(Pictures);
        var wallpaper = new WallpaperStore(_dir);
        Assert.Null(pages.Save("home", Mp4()));
        var rev = pages.Revision("home")!.Value.ToString(System.Globalization.CultureInfo.InvariantCulture);

        var ctx = new DefaultHttpContext();
        var file = Assert.IsType<FileContentHttpResult>(Program.WallpaperFile(wallpaper, pages, cfg, ctx.Response, rev, "home", videosOnly: true));
        Assert.Equal("video/mp4", file.ContentType);
        Assert.Equal("bytes", ctx.Response.Headers.AcceptRanges.ToString());
        Assert.Equal("private, max-age=31536000, immutable", ctx.Response.Headers.CacheControl.ToString());

        Assert.Null(pages.Save("home", new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0x0D }));
        Assert.IsType<NotFound>(Program.WallpaperFile(wallpaper, pages, cfg, new DefaultHttpContext().Response, null, "home", videosOnly: true));
        Assert.IsType<FileContentHttpResult>(Program.WallpaperFile(wallpaper, pages, cfg, new DefaultHttpContext().Response, null, "home"));

        Assert.True(Lan.AllowedOverLan(new PathString("/api/page-video")));
        Assert.False(Lan.AllowedOverLan(new PathString("/api/settings/wallpaper")));
    }

    [Fact]
    public async Task AVideoRangeIsAPartialResponse()
    {
        var cfg = Config("""{"pages":[{"id":"home","title":"Home","widgets":[]}]}""");
        var pages = new PagePictures(Pictures);
        Assert.Null(pages.Save("home", Mp4()));
        var ctx = new DefaultHttpContext();
        ctx.Response.Body = new MemoryStream();
        ctx.Request.Headers.Range = "bytes=0-3";
        var result = Program.WallpaperFile(new WallpaperStore(_dir), pages, cfg, ctx.Response, null, "home", videosOnly: true);
        await result.ExecuteAsync(ctx);
        Assert.Equal(StatusCodes.Status206PartialContent, ctx.Response.StatusCode);
        Assert.Equal("bytes 0-3/" + Mp4().Length, ctx.Response.Headers.ContentRange.ToString());
        Assert.Equal(4, ctx.Response.Body.Length);
    }

    [Fact]
    public void PicturesStayAtFourMegabytesAndVideosAtSixty()
    {
        var store = new WallpaperStore(_dir);
        var jpeg = new byte[WallpaperStore.MaxBytes + 1];
        jpeg[0] = 0xFF; jpeg[1] = 0xD8; jpeg[2] = 0xFF;
        Assert.Contains("larger than 4 MB", store.Save(jpeg));
        Assert.Null(store.Read());

        var mp4 = new byte[WallpaperStore.MaxBytes + 8];
        Mp4().CopyTo(mp4, 0);
        Assert.Null(store.Save(mp4));
        Assert.Equal("video", store.MediaKind());

        Assert.Contains("larger than 60 MB", store.Save(null, WallpaperStore.MaxVideoBytes));
        Assert.Contains("Only JPEG, PNG or WEBP", store.Save(Hevc()));
        Assert.Contains("Only JPEG, PNG or WEBP", store.Save(Encoding.ASCII.GetBytes("not a video")));
    }

    [Fact]
    public async Task ReadBoundedHonoursTheVideoCap()
    {
        Assert.Null(await WallpaperStore.ReadBounded(new MemoryStream(new byte[WallpaperStore.MaxVideoBytes + 1]), WallpaperStore.MaxVideoBytes));
        Assert.Equal(8, (await WallpaperStore.ReadBounded(new MemoryStream(new byte[8]), WallpaperStore.MaxVideoBytes))!.Length);
    }

    [Fact]
    public async Task AnUploadOverTheVideoCapIsRefusedAndAVideoUploadIsKept()
    {
        var cfg = Config("""{"pages":[{"id":"home","title":"Home","widgets":[]}]}""");
        var pages = new PagePictures(Pictures);
        var wallpaper = new WallpaperStore(_dir);
        var tooBig = new DefaultHttpContext();
        tooBig.Request.Body = new MemoryStream(new byte[WallpaperStore.MaxVideoBytes + 1]);
        tooBig.Request.Headers["X-Config-Version"] = cfg.VersionText;
        var refused = await Program.UploadWallpaperAsync(tooBig.Request, cfg, wallpaper, pages, "home");
        Assert.IsAssignableFrom<IStatusCodeHttpResult>(refused);
        Assert.Equal(StatusCodes.Status400BadRequest, ((IStatusCodeHttpResult)refused).StatusCode);
        Assert.Null(pages.Read("home"));

        var ok = new DefaultHttpContext();
        ok.Request.Body = new MemoryStream(WebM());
        ok.Request.Headers["X-Config-Version"] = cfg.VersionText;
        var saved = await Program.UploadWallpaperAsync(ok.Request, cfg, wallpaper, pages, "home");
        Assert.Equal(StatusCodes.Status200OK, ((IStatusCodeHttpResult)saved).StatusCode);
        Assert.Equal("video/webm", pages.Read("home")!.Value.ContentType);
        Assert.Equal("video", pages.MediaKind("home"));
    }

    [Fact]
    public void TheGlobalWallpaperReportsVideoOnlyWhenItIsOne()
    {
        var store = new WallpaperStore(_dir);
        var cfg = Config("{}").Get();
        var plain = JsonSerializer.Serialize(cfg.ToPublic(wallpaperRev: null, wallpaperKind: store.MediaKind()), ConfigStore.WriteOpts);
        Assert.DoesNotContain("wallpaperKind", plain);
        Assert.Null(store.Save(Mp4()));
        var json = JsonSerializer.Serialize(cfg.ToPublic(wallpaperRev: store.Revision(), wallpaperKind: store.MediaKind()), ConfigStore.WriteOpts);
        using var doc = JsonDocument.Parse(json);
        Assert.Equal("video", doc.RootElement.GetProperty("wallpaperKind").GetString());
    }
}
