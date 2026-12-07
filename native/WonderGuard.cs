// Wonder Guard native launcher.
//
// Compiled with the in-box C# 5 compiler:
//   csc.exe /nologo /warnaserror /langversion:5 /target:winexe /out:WonderGuard.exe WonderGuard.cs
//
// C# 5 ceiling: no async/await, no string interpolation, no null-conditional
// operators, no expression-bodied members, no nameof, no tuples. Everything
// below is written for that compiler on purpose.

using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

internal static class WonderGuardLauncher
{
    private const string MutexName = "Local\\WonderGuard_SingleInstance";
    private const string ProductName = "WonderGuard";
    private const string SchemaVersion = "1.0.0";
    private const int ExitOk = 0;
    private const int ExitUsage = 2;
    private const int ExitInternal = 3;
    private const int HealthTimeoutMs = 25000;
    private const int HealthPollMs = 250;
    private const int JobObjectExtendedLimitInformation = 9;
    private const uint JobObjectLimitKillOnJobClose = 0x2000;
    private const string BackendEntryRelative = "node_modules\\next\\dist\\bin\\next";

    private static Mutex heldMutex;
    private static IntPtr jobHandle = IntPtr.Zero;

    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    private static extern IntPtr CreateJobObjectW(IntPtr lpJobAttributes, string lpName);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool SetInformationJobObject(
        IntPtr hJob,
        int infoClass,
        IntPtr lpJobObjectInfo,
        uint cbJobObjectInfoLength);

    [DllImport("kernel32.dll", SetLastError = true)]
    private static extern bool AssignProcessToJobObject(IntPtr hJob, IntPtr hProcess);

    [StructLayout(LayoutKind.Sequential)]
    private struct JobBasicLimitInformation
    {
        public long PerProcessUserTimeLimit;
        public long PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize;
        public UIntPtr MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint PriorityClass;
        public uint SchedulingClass;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct IoCounters
    {
        public ulong ReadOperationCount;
        public ulong WriteOperationCount;
        public ulong OtherOperationCount;
        public ulong ReadTransferCount;
        public ulong WriteTransferCount;
        public ulong OtherTransferCount;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct JobExtendedLimitInformation
    {
        public JobBasicLimitInformation BasicLimitInformation;
        public IoCounters IoInfo;
        public UIntPtr ProcessMemoryLimit;
        public UIntPtr JobMemoryLimit;
        public UIntPtr PeakProcessMemoryUsed;
        public UIntPtr PeakJobMemoryUsed;
    }

    private sealed class LauncherOptions
    {
        public int Port = 0;
        public bool NoOpen = false;
        public bool ShowHelp = false;
        public string AppDir = null;
    }

    private static int Main(string[] args)
    {
        LauncherOptions options = new LauncherOptions();

        if (!ParseArguments(args, options))
        {
            return ExitUsage;
        }

        if (options.ShowHelp)
        {
            PrintHelp();
            return ExitOk;
        }

        bool createdNew = false;

        try
        {
            heldMutex = new Mutex(true, MutexName, out createdNew);
        }
        catch (Exception)
        {
            createdNew = true;
        }

        if (!createdNew)
        {
            return FocusExistingInstance(options.NoOpen);
        }

        try
        {
            return LaunchServer(options);
        }
        catch (Exception error)
        {
            ReportFailure(error);
            return ExitInternal;
        }
        finally
        {
            if (heldMutex != null)
            {
                try
                {
                    heldMutex.ReleaseMutex();
                }
                catch (Exception)
                {
                }

                heldMutex.Dispose();
                heldMutex = null;
            }
        }
    }

    private static bool ParseArguments(string[] args, LauncherOptions options)
    {
        for (int index = 0; index < args.Length; index++)
        {
            string argument = args[index];

            if (argument == "--no-open")
            {
                options.NoOpen = true;
                continue;
            }

            if (argument == "--help" || argument == "-h")
            {
                options.ShowHelp = true;
                continue;
            }

            if (argument == "--port")
            {
                if (index + 1 >= args.Length)
                {
                    Console.Error.WriteLine("Wonder Guard: --port needs a number.");
                    return false;
                }

                int port;

                if (!int.TryParse(args[index + 1], NumberStyles.Integer, CultureInfo.InvariantCulture, out port)
                    || port < 0
                    || port > 65535)
                {
                    Console.Error.WriteLine("Wonder Guard: --port must be a number from 1 to 65535.");
                    return false;
                }

                options.Port = port;
                index = index + 1;
                continue;
            }

            if (argument == "--app-dir")
            {
                if (index + 1 >= args.Length)
                {
                    Console.Error.WriteLine("Wonder Guard: --app-dir needs a folder.");
                    return false;
                }

                options.AppDir = args[index + 1];
                index = index + 1;
                continue;
            }

            Console.Error.WriteLine("Wonder Guard: unknown option " + argument + ".");
            return false;
        }

        return true;
    }

    private static void PrintHelp()
    {
        Console.WriteLine(ProductName + " launcher");
        Console.WriteLine(string.Empty);
        Console.WriteLine("  WonderGuard.exe [--port <n>] [--no-open] [--app-dir <path>]");
        Console.WriteLine(string.Empty);
        Console.WriteLine("  --port <n>        Loopback port (default: one Windows picks for us)");
        Console.WriteLine("  --no-open         Do not open the dashboard in a browser");
        Console.WriteLine("  --app-dir <path>  Folder that contains package.json and the built dashboard");
        Console.WriteLine("  --help            Show this help");
    }

    private static int FocusExistingInstance(bool noOpen)
    {
        string home = ResolveHome();
        string statePath = Path.Combine(home, "runtime-state.json");
        int port = ReadRecordedPort(statePath);

        if (port > 0 && !noOpen)
        {
            OpenBrowser("http://127.0.0.1:" + port.ToString(CultureInfo.InvariantCulture) + "/");
        }

        return ExitOk;
    }

    private static int ReadRecordedPort(string statePath)
    {
        try
        {
            if (!File.Exists(statePath))
            {
                return 0;
            }

            string text = File.ReadAllText(statePath, Encoding.UTF8);
            string marker = "\"port\":";
            int start = text.IndexOf(marker, StringComparison.Ordinal);

            if (start < 0)
            {
                return 0;
            }

            start = start + marker.Length;
            int end = start;

            while (end < text.Length && char.IsDigit(text[end]))
            {
                end = end + 1;
            }

            int port;

            if (int.TryParse(text.Substring(start, end - start), NumberStyles.Integer, CultureInfo.InvariantCulture, out port))
            {
                return port;
            }

            return 0;
        }
        catch (Exception)
        {
            return 0;
        }
    }

    private static int LaunchServer(LauncherOptions options)
    {
        string appDir = ResolveAppDir(options.AppDir);
        string nodePath = ResolveNodePath();
        string nextEntry = Path.Combine(appDir, BackendEntryRelative);

        if (!File.Exists(nextEntry))
        {
            throw new FileNotFoundException(
                "The dashboard build is missing. Run \"npm run build\" in " + appDir + ", then start Wonder Guard again.");
        }

        int port = options.Port > 0 ? options.Port : FindFreeLoopbackPort();
        string token = CreateRandomHex(32);
        string nonce = CreateRandomHex(16);
        string tokenHash = Sha256Hex(token);
        string startedAt = UtcNow();

        IntPtr job = CreateKillOnCloseJob();
        Process child = StartNodeServer(nodePath, nextEntry, appDir, port, token);

        if (!AssignProcessToJobObject(job, child.Handle))
        {
            int assignError = Marshal.GetLastWin32Error();
            child.Kill();

            throw new InvalidOperationException(
                "Windows would not keep the local server inside Wonder Guard's job (error "
                + assignError.ToString(CultureInfo.InvariantCulture)
                + "). Windows Smart App Control or another security product may be blocking the helper. "
                + "Check Windows Security, then start Wonder Guard again.");
        }

        string home = ResolveHome();
        string statePath = Path.Combine(home, "runtime-state.json");

        WriteRuntimeState(statePath, child.Id, port, tokenHash, startedAt, startedAt);

        try
        {
            WaitForHealth(child, port, nonce);
        }
        catch (Exception)
        {
            try
            {
                if (!child.HasExited)
                {
                    child.Kill();
                }
            }
            catch (Exception)
            {
            }

            throw;
        }

        WriteRuntimeState(statePath, child.Id, port, tokenHash, startedAt, UtcNow());

        if (!options.NoOpen)
        {
            OpenBrowser(
                "http://127.0.0.1:"
                + port.ToString(CultureInfo.InvariantCulture)
                + "/?t="
                + Uri.EscapeDataString(token));
        }

        child.WaitForExit();

        return child.ExitCode;
    }

    private static IntPtr CreateKillOnCloseJob()
    {
        IntPtr job = CreateJobObjectW(IntPtr.Zero, null);

        if (job == IntPtr.Zero)
        {
            throw new InvalidOperationException(
                "Windows would not create Wonder Guard's job object (error "
                + Marshal.GetLastWin32Error().ToString(CultureInfo.InvariantCulture)
                + ").");
        }

        JobExtendedLimitInformation information = new JobExtendedLimitInformation();
        information.BasicLimitInformation.LimitFlags = JobObjectLimitKillOnJobClose;

        int length = Marshal.SizeOf(typeof(JobExtendedLimitInformation));
        IntPtr buffer = Marshal.AllocHGlobal(length);

        try
        {
            Marshal.StructureToPtr(information, buffer, false);

            if (!SetInformationJobObject(job, JobObjectExtendedLimitInformation, buffer, (uint)length))
            {
                throw new InvalidOperationException(
                    "Windows would not configure Wonder Guard's job object (error "
                    + Marshal.GetLastWin32Error().ToString(CultureInfo.InvariantCulture)
                    + ").");
            }
        }
        finally
        {
            Marshal.FreeHGlobal(buffer);
        }

        jobHandle = job;

        return job;
    }

    private static Process StartNodeServer(string nodePath, string nextEntry, string appDir, int port, string token)
    {
        ProcessStartInfo startInfo = new ProcessStartInfo();
        startInfo.FileName = nodePath;
        startInfo.Arguments =
            Quote(nextEntry)
            + " start -H 127.0.0.1 -p "
            + port.ToString(CultureInfo.InvariantCulture);
        startInfo.WorkingDirectory = appDir;
        startInfo.UseShellExecute = false;
        startInfo.CreateNoWindow = true;
        startInfo.EnvironmentVariables["NODE_ENV"] = "production";
        startInfo.EnvironmentVariables["WONDERGUARD_SESSION_TOKEN"] = token;

        try
        {
            Process child = Process.Start(startInfo);

            if (child == null)
            {
                throw new InvalidOperationException("The local server did not start.");
            }

            return child;
        }
        catch (Exception error)
        {
            throw new InvalidOperationException(
                "The local server could not start. Windows Smart App Control, antivirus, or a missing Node.js install "
                + "may be blocking it. " + error.Message, error);
        }
    }

    private static void WaitForHealth(Process child, int port, string nonce)
    {
        string url =
            "http://127.0.0.1:"
            + port.ToString(CultureInfo.InvariantCulture)
            + "/api/health?nonce="
            + Uri.EscapeDataString(nonce);
        DateTime deadline = DateTime.UtcNow.AddMilliseconds(HealthTimeoutMs);

        while (DateTime.UtcNow < deadline)
        {
            if (child.HasExited)
            {
                throw new InvalidOperationException(
                    "The local server stopped before it was ready (exit code "
                    + child.ExitCode.ToString(CultureInfo.InvariantCulture)
                    + "). Check that \"npm run build\" has been run and that port "
                    + port.ToString(CultureInfo.InvariantCulture)
                    + " is free.");
            }

            try
            {
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create(url);
                request.Proxy = null;
                request.Timeout = 2000;
                request.ReadWriteTimeout = 2000;

                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                using (Stream stream = response.GetResponseStream())
                using (StreamReader reader = new StreamReader(stream, Encoding.UTF8))
                {
                    string body = reader.ReadToEnd();

                    if (body.IndexOf("\"ok\":true", StringComparison.Ordinal) >= 0
                        && body.IndexOf(nonce, StringComparison.Ordinal) >= 0)
                    {
                        return;
                    }
                }
            }
            catch (WebException)
            {
            }
            catch (IOException)
            {
            }

            Thread.Sleep(HealthPollMs);
        }

        throw new TimeoutException(
            "The dashboard did not answer within 25 seconds. Check that the build is current and that Windows "
            + "Smart App Control is not blocking the local server.");
    }

    private static void WriteRuntimeState(
        string statePath,
        int pid,
        int port,
        string tokenHash,
        string startedAt,
        string heartbeatAt)
    {
        string json =
            "{\"schemaVersion\":\"" + SchemaVersion + "\","
            + "\"pid\":" + pid.ToString(CultureInfo.InvariantCulture) + ","
            + "\"port\":" + port.ToString(CultureInfo.InvariantCulture) + ","
            + "\"sessionTokenHash\":\"" + tokenHash + "\","
            + "\"startedAt\":\"" + startedAt + "\","
            + "\"heartbeatAt\":\"" + heartbeatAt + "\","
            + "\"moduleStates\":{\"slop\":\"not_checked_yet\",\"clip\":\"not_checked_yet\","
            + "\"host\":\"not_checked_yet\",\"mail\":\"not_checked_yet\",\"drop\":\"not_checked_yet\"}}";

        string directory = Path.GetDirectoryName(statePath);
        Directory.CreateDirectory(directory);

        string temporary =
            statePath
            + ".tmp."
            + Process.GetCurrentProcess().Id.ToString(CultureInfo.InvariantCulture)
            + "."
            + Guid.NewGuid().ToString("N");

        File.WriteAllText(temporary, json, new UTF8Encoding(false));
        MoveWithRetry(temporary, statePath);
    }

    private static void MoveWithRetry(string source, string destination)
    {
        int[] backoff = new int[] { 10, 25, 60, 150 };
        int attempt = 0;

        while (true)
        {
            try
            {
                if (File.Exists(destination))
                {
                    File.Replace(source, destination, null);
                }
                else
                {
                    File.Move(source, destination);
                }

                return;
            }
            catch (IOException)
            {
                if (attempt >= backoff.Length)
                {
                    TryDelete(source);
                    throw;
                }
            }
            catch (UnauthorizedAccessException)
            {
                if (attempt >= backoff.Length)
                {
                    TryDelete(source);
                    throw;
                }
            }

            Thread.Sleep(backoff[attempt]);
            attempt = attempt + 1;
        }
    }

    private static void TryDelete(string path)
    {
        try
        {
            if (File.Exists(path))
            {
                File.Delete(path);
            }
        }
        catch (Exception)
        {
        }
    }

    private static string ResolveHome()
    {
        string overrideHome = Environment.GetEnvironmentVariable("WONDERGUARD_HOME");

        if (!string.IsNullOrEmpty(overrideHome))
        {
            return overrideHome;
        }

        string localAppData = Environment.GetEnvironmentVariable("LOCALAPPDATA");

        if (!string.IsNullOrEmpty(localAppData))
        {
            return Path.Combine(localAppData, ProductName);
        }

        return Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            ProductName);
    }

    private static string ResolveAppDir(string explicitDir)
    {
        if (!string.IsNullOrEmpty(explicitDir))
        {
            string full = Path.GetFullPath(explicitDir);

            if (IsAppDirectory(full))
            {
                return full;
            }

            throw new DirectoryNotFoundException(
                "The folder " + full + " does not contain package.json and a built dashboard ("
                + BackendEntryRelative + ").");
        }

        string[] candidates = new string[]
        {
            AppDomain.CurrentDomain.BaseDirectory,
            Directory.GetCurrentDirectory(),
            Path.Combine(AppDomain.CurrentDomain.BaseDirectory, ".."),
            Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "..", ".."),
            Path.Combine(Directory.GetCurrentDirectory(), ".."),
            Path.Combine(Directory.GetCurrentDirectory(), "..", ".."),
        };

        for (int index = 0; index < candidates.Length; index++)
        {
            string candidate;

            try
            {
                candidate = Path.GetFullPath(candidates[index]);
            }
            catch (Exception)
            {
                continue;
            }

            if (IsAppDirectory(candidate))
            {
                return candidate;
            }
        }

        throw new DirectoryNotFoundException(
            "Wonder Guard could not find the dashboard folder. Pass --app-dir <path> where package.json and "
            + BackendEntryRelative + " exist.");
    }

    private static bool IsAppDirectory(string directory)
    {
        try
        {
            return File.Exists(Path.Combine(directory, "package.json"))
                && File.Exists(Path.Combine(directory, BackendEntryRelative));
        }
        catch (Exception)
        {
            return false;
        }
    }

    private static string ResolveNodePath()
    {
        string configured = Environment.GetEnvironmentVariable("WONDERGUARD_NODE_PATH");

        if (!string.IsNullOrEmpty(configured) && File.Exists(configured))
        {
            return configured;
        }

        string programFiles = Environment.GetEnvironmentVariable("ProgramFiles");
        string standard = Path.Combine(
            string.IsNullOrEmpty(programFiles) ? "C:\\Program Files" : programFiles,
            "nodejs",
            "node.exe");

        if (File.Exists(standard))
        {
            return standard;
        }

        string pathVariable = Environment.GetEnvironmentVariable("PATH");

        if (!string.IsNullOrEmpty(pathVariable))
        {
            string[] parts = pathVariable.Split(new char[] { ';' }, StringSplitOptions.RemoveEmptyEntries);

            for (int index = 0; index < parts.Length; index++)
            {
                string candidate;

                try
                {
                    candidate = Path.Combine(parts[index].Trim(), "node.exe");
                }
                catch (Exception)
                {
                    continue;
                }

                if (File.Exists(candidate))
                {
                    return candidate;
                }
            }
        }

        throw new FileNotFoundException(
            "Node.js was not found. Install Node.js 22 or newer, then start Wonder Guard again.");
    }

    private static int FindFreeLoopbackPort()
    {
        TcpListener listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();

        try
        {
            return ((IPEndPoint)listener.LocalEndpoint).Port;
        }
        finally
        {
            listener.Stop();
        }
    }

    private static string CreateRandomHex(int byteCount)
    {
        byte[] bytes = new byte[byteCount];

        using (RNGCryptoServiceProvider random = new RNGCryptoServiceProvider())
        {
            random.GetBytes(bytes);
        }

        return ToHex(bytes);
    }

    private static string Sha256Hex(string value)
    {
        using (SHA256 sha = SHA256.Create())
        {
            return ToHex(sha.ComputeHash(Encoding.UTF8.GetBytes(value)));
        }
    }

    private static string ToHex(byte[] bytes)
    {
        StringBuilder builder = new StringBuilder(bytes.Length * 2);

        for (int index = 0; index < bytes.Length; index++)
        {
            builder.Append(bytes[index].ToString("x2", CultureInfo.InvariantCulture));
        }

        return builder.ToString();
    }

    private static string UtcNow()
    {
        return DateTime.UtcNow.ToString("yyyy-MM-ddTHH:mm:ss.fffZ", CultureInfo.InvariantCulture);
    }

    private static string Quote(string value)
    {
        if (value.IndexOf('"') >= 0)
        {
            throw new InvalidOperationException("A path contained a quote character.");
        }

        return "\"" + value + "\"";
    }

    private static void OpenBrowser(string url)
    {
        try
        {
            ProcessStartInfo startInfo = new ProcessStartInfo(url);
            startInfo.UseShellExecute = true;
            Process.Start(startInfo);
        }
        catch (Exception)
        {
        }
    }

    private static void ReportFailure(Exception error)
    {
        string message =
            "Wonder Guard could not start. " + error.Message
            + " If Windows Smart App Control is on, it may be blocking the local server; check Windows Security, "
            + "then try again.";

        try
        {
            Console.Error.WriteLine(message);
        }
        catch (Exception)
        {
        }

        try
        {
            string home = ResolveHome();
            Directory.CreateDirectory(home);
            File.AppendAllText(
                Path.Combine(home, "launcher-error.log"),
                UtcNow() + " " + message + Environment.NewLine + error.ToString() + Environment.NewLine,
                new UTF8Encoding(false));
        }
        catch (Exception)
        {
        }
    }
}
