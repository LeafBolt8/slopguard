// Wonder Guard helper.
//
// Compiled with the in-box C# 5 compiler:
//   csc.exe /nologo /warnaserror /langversion:5 /target:exe /out:wg-helper.exe WgHelper.cs
//
// Read-only Win32 facts for the five shields:
//   streams <file>          NTFS alternate data streams and Mark-of-the-Web
//   verify-trust <file>     Authenticode trust of a file
//   sockets                 active IPv4 TCP listeners and UDP endpoints
//   clipboard-once          one clipboard read, respecting source exclusions
//   clipboard-watch         wait for one clipboard change, same exclusions
//
// C# 5 ceiling: no async/await, no string interpolation, no null-conditional
// operators, no expression-bodied members, no nameof, no tuples, no NuGet.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using Microsoft.Win32.SafeHandles;

internal static class WgHelper
{
    private const int ExitOk = 0;
    private const int ExitFinding = 1;
    private const int ExitUsage = 2;
    private const int ExitInternal = 3;

    private const int CfUnicodeText = 13;
    private const uint WmClipboardUpdate = 0x031D;
    private const uint PmRemove = 1;
    private static readonly IntPtr HwndMessage = new IntPtr(-3);
    private const int MaxClipboardChars = 524288;
    private const int DefaultWatchMs = 5000;

    private const uint ErrorInsufficientBuffer = 122;
    private const uint ErrorHandleEof = 38;
    private const int AfInet = 2;
    private const int TcpTableOwnerPidListener = 3;
    private const int UdpTableOwnerPid = 1;

    private const uint TrustENoSignature = 0x800B0100;
    private const uint TrustEBadDigest = 0x80096010;
    private const uint CertEUntrustedRoot = 0x800B0109;
    private const uint CertEChaining = 0x800B010A;
    private const uint TrustEExplicitDistrust = 0x800B0111;

    private const uint WtdUiNone = 2;
    private const uint WtdRevokeNone = 0;
    private const uint WtdChoiceFile = 1;
    private const uint WtdChoiceCatalog = 2;
    private const uint WtdStateActionVerify = 1;
    private const uint WtdStateActionClose = 2;

    private static readonly Guid GenericVerifyV2 =
        new Guid("00AAC56B-CD44-11d0-8CC2-00C04FC295EE");

    private enum StreamInfoLevels
    {
        FindStreamInfoStandard = 0
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct Win32FindStreamData
    {
        public long StreamSize;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 296)]
        public string StreamName;
    }

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr FindFirstStreamW(
        string fileName,
        StreamInfoLevels infoLevel,
        IntPtr findStreamData,
        uint flags);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern bool FindNextStreamW(IntPtr findStream, IntPtr findStreamData);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool FindClose(IntPtr findFile);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CreateFileW(
        string fileName,
        uint desiredAccess,
        uint shareMode,
        IntPtr securityAttributes,
        uint creationDisposition,
        uint flagsAndAttributes,
        IntPtr templateFile);

    [StructLayout(LayoutKind.Sequential)]
    private struct WintrustFileInfo
    {
        public uint StructSize;
        public IntPtr FilePath;
        public IntPtr FileHandle;
        public IntPtr KnownSubject;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct WintrustData
    {
        public uint StructSize;
        public IntPtr PolicyCallbackData;
        public IntPtr SipClientData;
        public uint UiChoice;
        public uint RevocationChecks;
        public uint UnionChoice;
        public IntPtr FileInfo;
        public uint StateAction;
        public IntPtr StateData;
        public IntPtr UrlReference;
        public uint ProvFlags;
        public uint UiContext;
        public IntPtr SignatureSettings;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct WintrustCatalogInfo
    {
        public uint StructSize;
        public IntPtr CatalogFilePath;
        public IntPtr MemberTag;
        public IntPtr MemberFilePath;
        public IntPtr MemberFile;
        public IntPtr CalculatedFileHash;
        public uint CalculatedFileHashLength;
        public IntPtr CatalogContext;
        public IntPtr CatAdmin;
    }

    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    private struct CatalogInfo
    {
        public uint StructSize;

        [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 260)]
        public string CatalogFile;
    }

    [DllImport("wintrust.dll", PreserveSig = true)]
    private static extern uint WinVerifyTrust(
        IntPtr windowHandle,
        [MarshalAs(UnmanagedType.LPStruct)] Guid actionId,
        IntPtr trustData);

    [DllImport("wintrust.dll", SetLastError = true)]
    private static extern bool CryptCATAdminAcquireContext(
        out IntPtr catAdmin,
        IntPtr subsystem,
        uint flags);

    [DllImport("wintrust.dll", SetLastError = true)]
    private static extern bool CryptCATAdminCalcHashFromFileHandle(
        IntPtr file,
        ref uint hashLength,
        IntPtr hash,
        uint flags);

    [DllImport("wintrust.dll", SetLastError = true)]
    private static extern IntPtr CryptCATAdminEnumCatalogFromHash(
        IntPtr catAdmin,
        IntPtr hash,
        uint hashLength,
        uint flags,
        IntPtr previousCatalog);

    [DllImport("wintrust.dll", SetLastError = true)]
    private static extern bool CryptCATCatalogInfoFromContext(
        IntPtr catalogInfo,
        ref CatalogInfo info,
        uint flags);

    [DllImport("wintrust.dll", SetLastError = true)]
    private static extern bool CryptCATAdminReleaseCatalogContext(
        IntPtr catAdmin,
        IntPtr catalogInfo,
        uint flags);

    [DllImport("wintrust.dll", SetLastError = true)]
    private static extern bool CryptCATAdminReleaseContext(IntPtr catAdmin, uint flags);

    [StructLayout(LayoutKind.Sequential)]
    private struct MibTcpRowOwnerPid
    {
        public uint State;
        public uint LocalAddress;
        public uint LocalPort;
        public uint RemoteAddress;
        public uint RemotePort;
        public uint OwningPid;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MibUdpRowOwnerPid
    {
        public uint LocalAddress;
        public uint LocalPort;
        public uint OwningPid;
    }

    [DllImport("iphlpapi.dll", SetLastError = true)]
    private static extern uint GetExtendedTcpTable(
        IntPtr tcpTable,
        ref int size,
        bool sort,
        int addressFamily,
        int tableClass,
        uint reserved);

    [DllImport("iphlpapi.dll", SetLastError = true)]
    private static extern uint GetExtendedUdpTable(
        IntPtr udpTable,
        ref int size,
        bool sort,
        int addressFamily,
        int tableClass,
        uint reserved);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern bool OpenClipboard(IntPtr newOwner);

    [DllImport("user32.dll")]
    private static extern bool CloseClipboard();

    [DllImport("user32.dll")]
    private static extern bool IsClipboardFormatAvailable(uint format);

    [DllImport("user32.dll")]
    private static extern IntPtr GetClipboardData(uint format);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern uint RegisterClipboardFormatW(string formatName);

    [DllImport("user32.dll")]
    private static extern uint GetClipboardSequenceNumber();

    [DllImport("kernel32.dll")]
    private static extern IntPtr GlobalLock(IntPtr memory);

    [DllImport("kernel32.dll")]
    private static extern bool GlobalUnlock(IntPtr memory);

    [StructLayout(LayoutKind.Sequential)]
    private struct Msg
    {
        public IntPtr Window;
        public uint Message;
        public UIntPtr WParam;
        public IntPtr LParam;
        public uint Time;
        public int PointX;
        public int PointY;
    }

    [DllImport("user32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CreateWindowExW(
        uint exStyle,
        string className,
        string windowName,
        uint style,
        int x,
        int y,
        int width,
        int height,
        IntPtr parent,
        IntPtr menu,
        IntPtr instance,
        IntPtr param);

    [DllImport("user32.dll")]
    private static extern bool DestroyWindow(IntPtr window);

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode)]
    private static extern IntPtr GetModuleHandleW(string moduleName);

    [DllImport("user32.dll")]
    private static extern bool AddClipboardFormatListener(IntPtr window);

    [DllImport("user32.dll")]
    private static extern bool RemoveClipboardFormatListener(IntPtr window);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern bool PeekMessageW(
        out Msg message,
        IntPtr window,
        uint filterMin,
        uint filterMax,
        uint remove);

    private static int Main(string[] args)
    {
        try
        {
            Console.OutputEncoding = new UTF8Encoding(false);
        }
        catch (Exception)
        {
        }

        if (args.Length == 0)
        {
            WriteUsage();
            return ExitUsage;
        }

        string command = args[0].ToLowerInvariant();

        try
        {
            if (command == "--help" || command == "-h" || command == "help")
            {
                WriteUsage();
                return ExitOk;
            }

            if (command == "streams")
            {
                if (args.Length < 2)
                {
                    return UsageError("streams needs a file path.");
                }

                return RunStreams(args[1]);
            }

            if (command == "verify-trust")
            {
                if (args.Length < 2)
                {
                    return UsageError("verify-trust needs a file path.");
                }

                return RunVerifyTrust(args[1]);
            }

            if (command == "sockets")
            {
                return RunSockets();
            }

            if (command == "clipboard-once")
            {
                return RunClipboardOnce();
            }

            if (command == "clipboard-watch")
            {
                return RunClipboardWatch(args);
            }

            return UsageError("unknown command " + args[0] + ".");
        }
        catch (Exception error)
        {
            Console.Out.WriteLine(
                "{\"ok\":false,\"error\":" + JsonString(error.Message) + "}");
            return ExitInternal;
        }
    }

    private static void WriteUsage()
    {
        Console.WriteLine("wg-helper <command>");
        Console.WriteLine(string.Empty);
        Console.WriteLine("  streams <file>                 Alternate streams and Mark-of-the-Web");
        Console.WriteLine("  verify-trust <file>            Whether Windows trusts the file's signature");
        Console.WriteLine("  sockets                        Active IPv4 listeners and UDP endpoints");
        Console.WriteLine("  clipboard-once                 Read the clipboard once, safely");
        Console.WriteLine("  clipboard-watch [--duration-ms <ms>]  Wait for one clipboard change");
    }

    private static int UsageError(string message)
    {
        Console.Out.WriteLine("{\"ok\":false,\"error\":" + JsonString(message) + "}");
        return ExitUsage;
    }

    private static int RunStreams(string path)
    {
        string fullPath = Path.GetFullPath(path);

        if (!File.Exists(fullPath))
        {
            Console.Out.WriteLine("{\"ok\":false,\"error\":" + JsonString("file not found") + "}");
            return ExitInternal;
        }

        List<string> names = new List<string>();
        List<long> sizes = new List<long>();
        ReadStreams(fullPath, names, sizes);

        bool present;
        int zoneId;
        string referrerUrl;
        string hostUrl;
        ReadZoneIdentifier(fullPath, out present, out zoneId, out referrerUrl, out hostUrl);

        StringBuilder json = new StringBuilder();
        json.Append("{\"ok\":true,\"path\":");
        AppendJsonString(json, fullPath);
        json.Append(",\"streams\":[");

        for (int index = 0; index < names.Count; index++)
        {
            if (index > 0)
            {
                json.Append(',');
            }

            json.Append("{\"name\":");
            AppendJsonString(json, names[index]);
            json.Append(",\"size\":");
            json.Append(sizes[index].ToString(CultureInfo.InvariantCulture));
            json.Append('}');
        }

        json.Append("],\"motw\":{\"present\":");
        json.Append(present ? "true" : "false");
        json.Append(",\"zoneId\":");
        json.Append(present ? zoneId.ToString(CultureInfo.InvariantCulture) : "null");
        json.Append(",\"referrerUrl\":");
        json.Append(referrerUrl.Length > 0 ? JsonString(referrerUrl) : "null");
        json.Append(",\"hostUrl\":");
        json.Append(hostUrl.Length > 0 ? JsonString(hostUrl) : "null");
        json.Append("}}");

        Console.Out.WriteLine(json.ToString());

        return ExitOk;
    }

    private static void ReadStreams(string path, List<string> names, List<long> sizes)
    {
        int size = Marshal.SizeOf(typeof(Win32FindStreamData));
        IntPtr buffer = Marshal.AllocHGlobal(size);

        try
        {
            IntPtr find = FindFirstStreamW(
                path,
                StreamInfoLevels.FindStreamInfoStandard,
                buffer,
                0);

            if (find == new IntPtr(-1))
            {
                int error = Marshal.GetLastWin32Error();

                if (error == (int)ErrorHandleEof)
                {
                    return;
                }

                throw new IOException("FindFirstStreamW failed with error " + error.ToString(CultureInfo.InvariantCulture));
            }

            try
            {
                while (true)
                {
                    Win32FindStreamData data =
                        (Win32FindStreamData)Marshal.PtrToStructure(buffer, typeof(Win32FindStreamData));

                    names.Add(data.StreamName);
                    sizes.Add(data.StreamSize);

                    if (!FindNextStreamW(find, buffer))
                    {
                        break;
                    }
                }
            }
            finally
            {
                FindClose(find);
            }
        }
        finally
        {
            Marshal.FreeHGlobal(buffer);
        }
    }

    private static void ReadZoneIdentifier(
        string path,
        out bool present,
        out int zoneId,
        out string referrerUrl,
        out string hostUrl)
    {
        present = false;
        zoneId = 0;
        referrerUrl = string.Empty;
        hostUrl = string.Empty;

        try
        {
            // File.Exists returns false and File.ReadAllLines rejects the colon
            // in an alternate-stream path, so the stream is opened directly.
            string text = ReadAlternateStreamText(path + ":Zone.Identifier");

            if (text == null)
            {
                return;
            }

            present = true;

            string[] lines = text.Split(new string[] { "\r\n", "\n" }, StringSplitOptions.None);

            for (int index = 0; index < lines.Length; index++)
            {
                string line = lines[index];
                int separator = line.IndexOf('=');

                if (separator <= 0)
                {
                    continue;
                }

                string key = line.Substring(0, separator).Trim();
                string value = line.Substring(separator + 1).Trim();

                if (string.Equals(key, "ZoneId", StringComparison.OrdinalIgnoreCase))
                {
                    int parsed;

                    if (int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out parsed))
                    {
                        zoneId = parsed;
                    }
                }
                else if (string.Equals(key, "ReferrerUrl", StringComparison.OrdinalIgnoreCase))
                {
                    referrerUrl = value;
                }
                else if (string.Equals(key, "HostUrl", StringComparison.OrdinalIgnoreCase))
                {
                    hostUrl = value;
                }
            }
        }
        catch (Exception)
        {
            present = false;
        }
    }

    private static string ReadAlternateStreamText(string streamPath)
    {
        IntPtr handle = CreateFileW(streamPath, 0x80000000u, 7u, IntPtr.Zero, 3u, 0x80u, IntPtr.Zero);

        if (handle == new IntPtr(-1))
        {
            return null;
        }

        try
        {
            using (SafeFileHandle safeHandle = new SafeFileHandle(handle, true))
            using (FileStream stream = new FileStream(safeHandle, FileAccess.Read))
            using (StreamReader reader = new StreamReader(stream, Encoding.UTF8))
            {
                return reader.ReadToEnd();
            }
        }
        catch (Exception)
        {
            return null;
        }
    }

    private static int RunVerifyTrust(string path)
    {
        string fullPath = Path.GetFullPath(path);

        if (!File.Exists(fullPath))
        {
            Console.Out.WriteLine("{\"ok\":false,\"error\":" + JsonString("file not found") + "}");
            return ExitInternal;
        }

        uint result = VerifyTrust(fullPath);

        // Many Windows system binaries carry a catalog signature instead of an
        // embedded one. WinVerifyTrust with WTD_CHOICE_FILE reports those as
        // unsigned, so a no-signature answer gets one catalog check.
        if (result == TrustENoSignature)
        {
            uint catalogResult = VerifyCatalogTrust(fullPath);

            if (catalogResult != TrustENoSignature)
            {
                result = catalogResult;
            }
        }

        string status;

        if (result == 0)
        {
            status = "trusted";
        }
        else if (result == TrustENoSignature)
        {
            status = "unsigned";
        }
        else if (result == TrustEBadDigest)
        {
            status = "invalid_signature";
        }
        else
        {
            status = "untrusted";
        }

        StringBuilder json = new StringBuilder();
        json.Append("{\"ok\":true,\"path\":");
        AppendJsonString(json, fullPath);
        json.Append(",\"status\":");
        AppendJsonString(json, status);
        json.Append(",\"win32Status\":");
        json.Append(result.ToString(CultureInfo.InvariantCulture));
        json.Append('}');

        Console.Out.WriteLine(json.ToString());

        return result == 0 ? ExitOk : ExitFinding;
    }

    private static uint VerifyTrust(string path)
    {
        IntPtr fileInfoPointer = IntPtr.Zero;
        IntPtr filePathPointer = IntPtr.Zero;
        IntPtr dataPointer = IntPtr.Zero;

        try
        {
            filePathPointer = Marshal.StringToHGlobalUni(path);

            WintrustFileInfo fileInfo = new WintrustFileInfo();
            fileInfo.StructSize = (uint)Marshal.SizeOf(typeof(WintrustFileInfo));
            fileInfo.FilePath = filePathPointer;

            fileInfoPointer = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(WintrustFileInfo)));
            Marshal.StructureToPtr(fileInfo, fileInfoPointer, false);

            WintrustData data = new WintrustData();
            data.StructSize = (uint)Marshal.SizeOf(typeof(WintrustData));
            data.UiChoice = WtdUiNone;
            data.RevocationChecks = WtdRevokeNone;
            data.UnionChoice = WtdChoiceFile;
            data.FileInfo = fileInfoPointer;
            data.StateAction = WtdStateActionVerify;

            dataPointer = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(WintrustData)));
            Marshal.StructureToPtr(data, dataPointer, false);

            uint result = WinVerifyTrust(IntPtr.Zero, GenericVerifyV2, dataPointer);

            data.StateAction = WtdStateActionClose;
            Marshal.StructureToPtr(data, dataPointer, false);
            WinVerifyTrust(IntPtr.Zero, GenericVerifyV2, dataPointer);

            return result;
        }
        finally
        {
            if (dataPointer != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(dataPointer);
            }

            if (fileInfoPointer != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(fileInfoPointer);
            }

            if (filePathPointer != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(filePathPointer);
            }
        }
    }

    private static uint VerifyCatalogTrust(string path)
    {
        IntPtr admin = IntPtr.Zero;
        IntPtr hash = IntPtr.Zero;
        IntPtr catalogInfo = IntPtr.Zero;
        FileStream stream = null;

        try
        {
            if (!CryptCATAdminAcquireContext(out admin, IntPtr.Zero, 0))
            {
                return TrustENoSignature;
            }

            stream = File.OpenRead(path);
            hash = Marshal.AllocHGlobal(64);

            uint hashLength = 64;
            IntPtr fileHandle = stream.SafeFileHandle.DangerousGetHandle();

            if (!CryptCATAdminCalcHashFromFileHandle(fileHandle, ref hashLength, hash, 0))
            {
                return TrustENoSignature;
            }

            catalogInfo = CryptCATAdminEnumCatalogFromHash(admin, hash, hashLength, 0, IntPtr.Zero);

            if (catalogInfo == IntPtr.Zero)
            {
                return TrustENoSignature;
            }

            CatalogInfo info = new CatalogInfo();
            info.StructSize = (uint)Marshal.SizeOf(typeof(CatalogInfo));

            if (!CryptCATCatalogInfoFromContext(catalogInfo, ref info, 0))
            {
                return TrustENoSignature;
            }

            return VerifyTrustWithCatalog(
                path,
                info.CatalogFile,
                Path.GetFileName(path),
                hash,
                hashLength,
                catalogInfo,
                admin);
        }
        catch (Exception)
        {
            return TrustENoSignature;
        }
        finally
        {
            if (catalogInfo != IntPtr.Zero && admin != IntPtr.Zero)
            {
                CryptCATAdminReleaseCatalogContext(admin, catalogInfo, 0);
            }

            if (admin != IntPtr.Zero)
            {
                CryptCATAdminReleaseContext(admin, 0);
            }

            if (hash != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(hash);
            }

            if (stream != null)
            {
                stream.Dispose();
            }
        }
    }

    private static uint VerifyTrustWithCatalog(
        string filePath,
        string catalogPath,
        string memberTag,
        IntPtr fileHash,
        uint fileHashLength,
        IntPtr catalogContext,
        IntPtr catAdmin)
    {
        IntPtr catalogInfoPointer = IntPtr.Zero;
        IntPtr catalogPathPointer = IntPtr.Zero;
        IntPtr memberTagPointer = IntPtr.Zero;
        IntPtr memberPathPointer = IntPtr.Zero;
        IntPtr dataPointer = IntPtr.Zero;

        try
        {
            catalogPathPointer = Marshal.StringToHGlobalUni(catalogPath);
            memberTagPointer = Marshal.StringToHGlobalUni(memberTag);
            memberPathPointer = Marshal.StringToHGlobalUni(filePath);

            WintrustCatalogInfo catalogInfo = new WintrustCatalogInfo();
            catalogInfo.StructSize = (uint)Marshal.SizeOf(typeof(WintrustCatalogInfo));
            catalogInfo.CatalogFilePath = catalogPathPointer;
            catalogInfo.MemberTag = memberTagPointer;
            catalogInfo.MemberFilePath = memberPathPointer;
            catalogInfo.CalculatedFileHash = fileHash;
            catalogInfo.CalculatedFileHashLength = fileHashLength;
            catalogInfo.CatalogContext = catalogContext;
            catalogInfo.CatAdmin = catAdmin;

            catalogInfoPointer = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(WintrustCatalogInfo)));
            Marshal.StructureToPtr(catalogInfo, catalogInfoPointer, false);

            WintrustData data = new WintrustData();
            data.StructSize = (uint)Marshal.SizeOf(typeof(WintrustData));
            data.UiChoice = WtdUiNone;
            data.RevocationChecks = WtdRevokeNone;
            data.UnionChoice = WtdChoiceCatalog;
            data.FileInfo = catalogInfoPointer;
            data.StateAction = WtdStateActionVerify;

            dataPointer = Marshal.AllocHGlobal(Marshal.SizeOf(typeof(WintrustData)));
            Marshal.StructureToPtr(data, dataPointer, false);

            uint result = WinVerifyTrust(IntPtr.Zero, GenericVerifyV2, dataPointer);

            data.StateAction = WtdStateActionClose;
            Marshal.StructureToPtr(data, dataPointer, false);
            WinVerifyTrust(IntPtr.Zero, GenericVerifyV2, dataPointer);

            return result;
        }
        finally
        {
            if (dataPointer != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(dataPointer);
            }

            if (catalogInfoPointer != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(catalogInfoPointer);
            }

            if (memberPathPointer != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(memberPathPointer);
            }

            if (memberTagPointer != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(memberTagPointer);
            }

            if (catalogPathPointer != IntPtr.Zero)
            {
                Marshal.FreeHGlobal(catalogPathPointer);
            }
        }
    }

    private static int RunSockets()
    {
        List<string> protocols = new List<string>();
        List<string> addresses = new List<string>();
        List<int> ports = new List<int>();
        List<int> pids = new List<int>();

        ReadTcpListeners(protocols, addresses, ports, pids);
        ReadUdpEndpoints(protocols, addresses, ports, pids);

        StringBuilder json = new StringBuilder();
        json.Append("{\"ok\":true,\"listeners\":[");

        for (int index = 0; index < protocols.Count; index++)
        {
            if (index > 0)
            {
                json.Append(',');
            }

            json.Append("{\"protocol\":");
            AppendJsonString(json, protocols[index]);
            json.Append(",\"localAddress\":");
            AppendJsonString(json, addresses[index]);
            json.Append(",\"localPort\":");
            json.Append(ports[index].ToString(CultureInfo.InvariantCulture));
            json.Append(",\"pid\":");
            json.Append(pids[index].ToString(CultureInfo.InvariantCulture));
            json.Append(",\"processName\":");
            AppendJsonString(json, ProcessNameFor(pids[index]));
            json.Append('}');
        }

        json.Append("]}");

        Console.Out.WriteLine(json.ToString());

        return ExitOk;
    }

    private static void ReadTcpListeners(
        List<string> protocols,
        List<string> addresses,
        List<int> ports,
        List<int> pids)
    {
        int size = 0;
        uint result = GetExtendedTcpTable(
            IntPtr.Zero,
            ref size,
            false,
            AfInet,
            TcpTableOwnerPidListener,
            0);

        if (result != ErrorInsufficientBuffer && result != 0)
        {
            throw new IOException("GetExtendedTcpTable failed with error " + result.ToString(CultureInfo.InvariantCulture));
        }

        if (size <= 0)
        {
            return;
        }

        IntPtr buffer = Marshal.AllocHGlobal(size);

        try
        {
            result = GetExtendedTcpTable(buffer, ref size, false, AfInet, TcpTableOwnerPidListener, 0);

            if (result != 0)
            {
                throw new IOException("GetExtendedTcpTable failed with error " + result.ToString(CultureInfo.InvariantCulture));
            }

            int count = Marshal.ReadInt32(buffer);
            int rowSize = Marshal.SizeOf(typeof(MibTcpRowOwnerPid));
            long baseAddress = buffer.ToInt64();

            for (int index = 0; index < count; index++)
            {
                IntPtr rowPointer = new IntPtr(baseAddress + 4 + index * rowSize);
                MibTcpRowOwnerPid row =
                    (MibTcpRowOwnerPid)Marshal.PtrToStructure(rowPointer, typeof(MibTcpRowOwnerPid));

                protocols.Add("tcp");
                addresses.Add(AddressToString(row.LocalAddress));
                ports.Add(NetworkPort(row.LocalPort));
                pids.Add((int)row.OwningPid);
            }
        }
        finally
        {
            Marshal.FreeHGlobal(buffer);
        }
    }

    private static void ReadUdpEndpoints(
        List<string> protocols,
        List<string> addresses,
        List<int> ports,
        List<int> pids)
    {
        int size = 0;
        uint result = GetExtendedUdpTable(
            IntPtr.Zero,
            ref size,
            false,
            AfInet,
            UdpTableOwnerPid,
            0);

        if (result != ErrorInsufficientBuffer && result != 0)
        {
            throw new IOException("GetExtendedUdpTable failed with error " + result.ToString(CultureInfo.InvariantCulture));
        }

        if (size <= 0)
        {
            return;
        }

        IntPtr buffer = Marshal.AllocHGlobal(size);

        try
        {
            result = GetExtendedUdpTable(buffer, ref size, false, AfInet, UdpTableOwnerPid, 0);

            if (result != 0)
            {
                throw new IOException("GetExtendedUdpTable failed with error " + result.ToString(CultureInfo.InvariantCulture));
            }

            int count = Marshal.ReadInt32(buffer);
            int rowSize = Marshal.SizeOf(typeof(MibUdpRowOwnerPid));
            long baseAddress = buffer.ToInt64();

            for (int index = 0; index < count; index++)
            {
                IntPtr rowPointer = new IntPtr(baseAddress + 4 + index * rowSize);
                MibUdpRowOwnerPid row =
                    (MibUdpRowOwnerPid)Marshal.PtrToStructure(rowPointer, typeof(MibUdpRowOwnerPid));

                protocols.Add("udp");
                addresses.Add(AddressToString(row.LocalAddress));
                ports.Add(NetworkPort(row.LocalPort));
                pids.Add((int)row.OwningPid);
            }
        }
        finally
        {
            Marshal.FreeHGlobal(buffer);
        }
    }

    private static string AddressToString(uint networkAddress)
    {
        byte[] bytes = new byte[4];
        bytes[0] = (byte)(networkAddress & 0xFF);
        bytes[1] = (byte)((networkAddress >> 8) & 0xFF);
        bytes[2] = (byte)((networkAddress >> 16) & 0xFF);
        bytes[3] = (byte)((networkAddress >> 24) & 0xFF);

        return new IPAddress(bytes).ToString();
    }

    private static int NetworkPort(uint networkPort)
    {
        return ((int)(networkPort & 0xFF) << 8) | (int)((networkPort >> 8) & 0xFF);
    }

    private static string ProcessNameFor(int pid)
    {
        try
        {
            using (Process process = Process.GetProcessById(pid))
            {
                return process.ProcessName;
            }
        }
        catch (Exception)
        {
            return "unknown";
        }
    }

    private static int RunClipboardOnce()
    {
        Console.Out.WriteLine(ReadClipboardJson());
        return ExitOk;
    }

    private static int RunClipboardWatch(string[] args)
    {
        int durationMs = DefaultWatchMs;

        for (int index = 1; index < args.Length; index++)
        {
            if (args[index] == "--duration-ms" && index + 1 < args.Length)
            {
                int parsed;

                if (!int.TryParse(args[index + 1], NumberStyles.Integer, CultureInfo.InvariantCulture, out parsed)
                    || parsed < 100
                    || parsed > 600000)
                {
                    return UsageError("--duration-ms must be from 100 to 600000.");
                }

                durationMs = parsed;
                index = index + 1;
                continue;
            }

            return UsageError("unknown option " + args[index] + ".");
        }

        IntPtr window = CreateWindowExW(
            0,
            "STATIC",
            "WonderGuardClipboard",
            0,
            0,
            0,
            0,
            0,
            HwndMessage,
            IntPtr.Zero,
            GetModuleHandleW(null),
            IntPtr.Zero);

        if (window == IntPtr.Zero)
        {
            Console.Out.WriteLine(
                "{\"ok\":true,\"skipped\":true,\"reason\":\"clipboard_listener_unavailable\"}");
            return ExitOk;
        }

        try
        {
            if (!AddClipboardFormatListener(window))
            {
                Console.Out.WriteLine(
                    "{\"ok\":true,\"skipped\":true,\"reason\":\"clipboard_listener_unavailable\"}");
                return ExitOk;
            }

            try
            {
                DateTime deadline = DateTime.UtcNow.AddMilliseconds(durationMs);

                while (DateTime.UtcNow < deadline)
                {
                    Msg message;

                    if (PeekMessageW(out message, IntPtr.Zero, 0, 0, PmRemove))
                    {
                        if (message.Message == WmClipboardUpdate)
                        {
                            Console.Out.WriteLine(ReadClipboardJson());
                            return ExitOk;
                        }

                        continue;
                    }

                    Thread.Sleep(50);
                }

                Console.Out.WriteLine(
                    "{\"ok\":true,\"skipped\":true,\"reason\":\"no_clipboard_change\"}");
                return ExitOk;
            }
            finally
            {
                RemoveClipboardFormatListener(window);
            }
        }
        finally
        {
            DestroyWindow(window);
        }
    }

    private static string ReadClipboardJson()
    {
        bool opened = false;

        for (int attempt = 0; attempt < 5; attempt++)
        {
            if (OpenClipboard(IntPtr.Zero))
            {
                opened = true;
                break;
            }

            Thread.Sleep(50);
        }

        if (!opened)
        {
            return "{\"ok\":true,\"skipped\":true,\"reason\":\"clipboard_unavailable\"}";
        }

        try
        {
            uint excludeFormat = RegisterClipboardFormatW("ExcludeClipboardContentFromMonitorProcessing");
            uint historyFormat = RegisterClipboardFormatW("CanIncludeInClipboardHistory");
            uint cloudFormat = RegisterClipboardFormatW("CanUploadToCloudClipboard");

            if ((excludeFormat != 0 && IsClipboardFormatAvailable(excludeFormat))
                || (historyFormat != 0 && IsClipboardFormatAvailable(historyFormat))
                || (cloudFormat != 0 && IsClipboardFormatAvailable(cloudFormat)))
            {
                return "{\"ok\":true,\"skipped\":true,\"reason\":\"excluded_by_source_app\"}";
            }

            if (!IsClipboardFormatAvailable(CfUnicodeText))
            {
                return "{\"ok\":true,\"skipped\":true,\"reason\":\"no_text\"}";
            }

            IntPtr handle = GetClipboardData(CfUnicodeText);

            if (handle == IntPtr.Zero)
            {
                return "{\"ok\":true,\"skipped\":true,\"reason\":\"no_text\"}";
            }

            IntPtr pointer = GlobalLock(handle);

            if (pointer == IntPtr.Zero)
            {
                return "{\"ok\":true,\"skipped\":true,\"reason\":\"no_text\"}";
            }

            try
            {
                StringBuilder text = new StringBuilder();

                for (int index = 0; index < MaxClipboardChars; index++)
                {
                    char character = (char)Marshal.ReadInt16(pointer, index * 2);

                    if (character == '\0')
                    {
                        break;
                    }

                    text.Append(character);
                }

                StringBuilder json = new StringBuilder();
                json.Append("{\"ok\":true,\"skipped\":false,\"sequenceNumber\":");
                json.Append(GetClipboardSequenceNumber().ToString(CultureInfo.InvariantCulture));
                json.Append(",\"text\":");
                AppendJsonString(json, text.ToString());
                json.Append('}');

                return json.ToString();
            }
            finally
            {
                GlobalUnlock(handle);
            }
        }
        finally
        {
            CloseClipboard();
        }
    }

    private static string JsonString(string value)
    {
        StringBuilder builder = new StringBuilder();
        AppendJsonString(builder, value);

        return builder.ToString();
    }

    private static void AppendJsonString(StringBuilder builder, string value)
    {
        builder.Append('"');

        if (value != null)
        {
            for (int index = 0; index < value.Length; index++)
            {
                char character = value[index];

                if (character == '"')
                {
                    builder.Append("\\\"");
                }
                else if (character == '\\')
                {
                    builder.Append("\\\\");
                }
                else if (character == '\b')
                {
                    builder.Append("\\b");
                }
                else if (character == '\f')
                {
                    builder.Append("\\f");
                }
                else if (character == '\n')
                {
                    builder.Append("\\n");
                }
                else if (character == '\r')
                {
                    builder.Append("\\r");
                }
                else if (character == '\t')
                {
                    builder.Append("\\t");
                }
                else if (character < ' ')
                {
                    builder.Append("\\u");
                    builder.Append(((int)character).ToString("x4", CultureInfo.InvariantCulture));
                }
                else
                {
                    builder.Append(character);
                }
            }
        }

        builder.Append('"');
    }
}
