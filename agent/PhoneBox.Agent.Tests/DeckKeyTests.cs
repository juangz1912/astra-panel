using PhoneBox.Agent;
using Xunit;

namespace PhoneBox.Agent.Tests;

public sealed class DeckKeyTests : IDisposable
{
    private readonly string _dir = Directory.CreateTempSubdirectory("phonebox-deck-keys-").FullName;
    public void Dispose() { try { Directory.Delete(_dir, true); } catch { } }

    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, (byte)'J', (byte)'F', (byte)'I', (byte)'F', 0];

    [Fact]
    public void AKeyPictureIsSavedAndAPathIsRefused()
    {
        var store = new DeckKeyImages(_dir);
        Assert.Null(store.Save("scene:Juego", Jpeg));
        Assert.Equal("image/jpeg", store.Read("scene:Juego")!.Value.ContentType);
        Assert.NotNull(store.Revision("scene:Juego"));
        Assert.Equal(store.Revision("scene:Juego")!.Value.ToString(System.Globalization.CultureInfo.InvariantCulture), store.Revisions()["scene:Juego"]);
        Assert.Contains("Unknown", store.Save("scene:../secret", Jpeg));
        Assert.Contains("Unknown", store.Save("nope", Jpeg));
        Assert.Null(store.Read("scene:../secret"));
        Assert.Null(store.Remove("scene:Juego"));
        Assert.Null(store.Read("scene:Juego"));
    }

    [Fact]
    public void AShotIsAJpegAndNothingElse()
    {
        Assert.Null(ObsMonitor.DecodeShot(null));
        Assert.Null(ObsMonitor.DecodeShot("not base64"));
        Assert.Equal(Jpeg, ObsMonitor.DecodeShot(Convert.ToBase64String(Jpeg)));
        Assert.Equal(Jpeg, ObsMonitor.DecodeShot("data:image/jpeg;base64," + Convert.ToBase64String(Jpeg)));
        Assert.Null(ObsMonitor.DecodeShot(Convert.ToBase64String(new byte[] { 1, 2, 3, 4 })));
    }
}
