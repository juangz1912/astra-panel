namespace PhoneBox.Agent;

/// <summary>The computer's zone, sent with each state so the phone can draw that clock.</summary>
internal static class HostTime
{
    /// <summary>An IANA id when the system already uses one, or the IANA id of a Windows id. Null when neither is known.</summary>
    public static string? Iana(TimeZoneInfo zone)
    {
        if (zone.Id.Contains('/')) return zone.Id;
        return TimeZoneInfo.TryConvertWindowsIdToIanaId(zone.Id, out var iana) ? iana : null;
    }

    /// <summary>Minutes east of UTC, so America/Bogota is −300.</summary>
    public static int OffsetMin(TimeZoneInfo zone, DateTimeOffset utc) =>
        (int)Math.Round(zone.GetUtcOffset(utc).TotalMinutes);
}
