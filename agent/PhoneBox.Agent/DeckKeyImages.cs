using System.Security.Cryptography;
using System.Text;

namespace PhoneBox.Agent;

/// <summary>
/// A picture the user uploads for one OBS deck key (the same idea as a shortcut icon: JPEG, PNG or WEBP, kept beside
/// the settings, served to the phone with its revision in the address). The key is a scene, an input, or record/stream,
/// never a path.
/// </summary>
public sealed class DeckKeyImages(string? dir = null)
{
    public const int MaxBytes = 512 * 1024;

    private readonly string _dir = dir ?? Path.Combine(AppPaths.ConfigDir, "deck-keys");
    private readonly Lock _gate = new();

    /// <summary>scene:&lt;name&gt;, input:&lt;name&gt;, record or stream. No slashes, so it cannot name a path.</summary>
    public static bool ValidKey(string? key) =>
        key is { Length: > 0 and <= 160 }
        && key.IndexOfAny(['/', '\\', '\0']) < 0
        && !key.Contains("..", StringComparison.Ordinal)
        && key.All(c => !char.IsControl(c))
        && (key is "record" or "stream" || key.StartsWith("scene:", StringComparison.Ordinal) || key.StartsWith("input:", StringComparison.Ordinal))
        && key is not ("scene:" or "input:");

    private static string FileId(string key) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(key))).ToLowerInvariant();

    public long? Revision(string key)
    {
        if (!ValidKey(key)) return null;
        lock (_gate)
        {
            if (Read(key) is not { } found) return null;
            return BitConverter.ToInt64(SHA256.HashData(found.Bytes));
        }
    }

    public (byte[] Bytes, string ContentType)? Read(string key)
    {
        if (!ValidKey(key)) return null;
        lock (_gate)
        {
            foreach (var (contentType, ext) in Types)
            {
                var path = Path.Combine(_dir, FileId(key) + ext);
                if (!File.Exists(path)) continue;
                try { return (File.ReadAllBytes(path), contentType); }
                catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { return null; }
            }
            return null;
        }
    }

    /// <summary>Every uploaded key and its revision. The phone puts the revision in the image address.</summary>
    public Dictionary<string, string> Revisions()
    {
        var map = new Dictionary<string, string>(StringComparer.Ordinal);
        if (!Directory.Exists(_dir)) return map;
        foreach (var name in Directory.EnumerateFiles(_dir, "*.key"))
        {
            string key;
            try { key = File.ReadAllText(name).Trim(); }
            catch { continue; }
            if (Revision(key) is { } rev) map[key] = rev.ToString(System.Globalization.CultureInfo.InvariantCulture);
        }
        return map;
    }

    /// <returns>An error message, or null on success.</returns>
    public string? Save(string? key, byte[]? bytes)
    {
        if (!ValidKey(key)) return "Unknown deck key";
        if (bytes is null) return $"The picture is larger than {MaxBytes / 1024} KB";
        if (bytes.Length == 0) return "The file is empty";
        if (Types.Values.FirstOrDefault(ext => WallpaperStore.LooksValid(ext, bytes)) is not { } ext)
            return "Only JPEG, PNG or WEBP pictures are supported";
        Directory.CreateDirectory(_dir);
        var id = FileId(key!);
        var target = Path.Combine(_dir, id + ext);
        var tmp = target + ".tmp";
        lock (_gate)
        {
            try
            {
                File.WriteAllBytes(tmp, bytes);
                File.Move(tmp, target, overwrite: true);
            }
            finally { try { File.Delete(tmp); } catch { } }
            foreach (var other in Types.Values)
            {
                if (other == ext) continue;
                try { File.Delete(Path.Combine(_dir, id + other)); } catch { }
            }
            File.WriteAllText(Path.Combine(_dir, id + ".key"), key);
        }
        return null;
    }

    public string? Remove(string? key)
    {
        if (!ValidKey(key)) return null;
        var id = FileId(key!);
        lock (_gate)
        {
            foreach (var ext in Types.Values)
                try { File.Delete(Path.Combine(_dir, id + ext)); } catch { }
            try { File.Delete(Path.Combine(_dir, id + ".key")); } catch { }
            return Types.Values.Any(ext => File.Exists(Path.Combine(_dir, id + ext)))
                ? "The deck picture is in use and could not be removed. Try again in a moment."
                : null;
        }
    }

    private static readonly Dictionary<string, string> Types = new(StringComparer.OrdinalIgnoreCase)
    {
        ["image/jpeg"] = ".jpg",
        ["image/png"] = ".png",
        ["image/webp"] = ".webp",
    };
}
