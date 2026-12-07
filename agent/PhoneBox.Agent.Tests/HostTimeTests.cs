using PhoneBox.Agent;
using Xunit;

public class HostTimeTests
{
    [Fact]
    public void BogotaStaysAnIanaIdAndIsFiveHoursBehindUtc()
    {
        var zone = TimeZoneInfo.FindSystemTimeZoneById("America/Bogota");
        Assert.Equal("America/Bogota", HostTime.Iana(zone));
        Assert.Equal(-300, HostTime.OffsetMin(zone, DateTimeOffset.Parse("2026-12-06T21:22:00Z")));
    }

    [Fact]
    public void AWindowsPacificIdBecomesBogotaWhenTheSystemCanMapIt()
    {
        if (!TimeZoneInfo.TryConvertWindowsIdToIanaId("SA Pacific Standard Time", out _)) return;
        var zone = TimeZoneInfo.FindSystemTimeZoneById("SA Pacific Standard Time");
        Assert.Equal("America/Bogota", HostTime.Iana(zone));
    }
}
