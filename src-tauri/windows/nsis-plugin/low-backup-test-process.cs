using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.Principal;
using System.Text;

// Launch only the disposable test helper, without a shell or inherited pipes.
// Starting suspended makes its actual account and integrity level observable.
public static class LowBackupTestProcess
{
    [StructLayout(LayoutKind.Sequential)]
    struct StartupInfo
    {
        public int Size;
        public IntPtr Reserved, Desktop, Title;
        public int X, Y, XSize, YSize, XCountChars, YCountChars, FillAttribute, Flags;
        public short ShowWindow, Reserved2Length;
        public IntPtr Reserved2, StdInput, StdOutput, StdError;
    }

    [StructLayout(LayoutKind.Sequential)]
    struct ProcessInfo
    {
        public IntPtr Process, Thread;
        public int ProcessId, ThreadId;
    }

    [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
    static extern bool CreateProcess(string image, StringBuilder command, IntPtr processAttributes,
        IntPtr threadAttributes, bool inheritHandles, uint flags, IntPtr environment,
        string directory, ref StartupInfo startup, out ProcessInfo process);

    [DllImport("advapi32.dll", SetLastError = true)]
    static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);

    [DllImport("advapi32.dll", SetLastError = true)]
    static extern bool GetTokenInformation(IntPtr token, int informationClass, IntPtr buffer,
        uint size, out uint required);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern uint ResumeThread(IntPtr thread);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern uint WaitForSingleObject(IntPtr handle, uint milliseconds);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool GetExitCodeProcess(IntPtr process, out uint code);

    [DllImport("kernel32.dll")]
    static extern bool TerminateProcess(IntPtr process, uint code);

    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr handle);

    static void Require(bool success, string action)
    {
        if (!success)
        {
            int code = Marshal.GetLastWin32Error();
            throw new Win32Exception(code, action + " returned Win32 " + code);
        }
    }

    static string ReadSid(IntPtr token, int informationClass)
    {
        uint required;
        GetTokenInformation(token, informationClass, IntPtr.Zero, 0, out required);
        Require(required != 0, "Query token information size");
        IntPtr buffer = Marshal.AllocHGlobal(checked((int)required));
        try
        {
            Require(GetTokenInformation(token, informationClass, buffer, required, out required), "Read token information");
            return new SecurityIdentifier(Marshal.ReadIntPtr(buffer)).Value;
        }
        finally
        {
            Marshal.FreeHGlobal(buffer);
        }
    }

    static string[] ReadIdentity(IntPtr process)
    {
        IntPtr token;
        Require(OpenProcessToken(process, 0x0008, out token), "Open test process token");
        try
        {
            return new[] { ReadSid(token, 1), ReadSid(token, 25) };
        }
        finally
        {
            CloseHandle(token);
        }
    }

    static ProcessInfo LaunchSuspended(string image, string arguments)
    {
        const uint createSuspended = 0x00000004;
        const uint createNoWindow = 0x08000000;
        var startup = new StartupInfo { Size = Marshal.SizeOf<StartupInfo>() };
        var command = new StringBuilder("\"" + image + "\" " + arguments);
        ProcessInfo process;
        Require(CreateProcess(image, command, IntPtr.Zero, IntPtr.Zero, false,
            createSuspended | createNoWindow, IntPtr.Zero, null, ref startup, out process), "Launch suspended test process");
        return process;
    }

    // Do not resume the process. This observes the actual token assigned by
    // Windows to a verified installer without invoking installer logic.
    public static string Observe(string image)
    {
        using (var launcher = System.Diagnostics.Process.GetCurrentProcess())
        {
            string[] parent = ReadIdentity(launcher.Handle);
            var process = LaunchSuspended(image, "");
            try
            {
                string[] child = ReadIdentity(process.Process);
                return "Launcher integrity=" + parent[1] + "; installer integrity=" + child[1] +
                    "; same user=" + (parent[0] == child[0]) +
                    "; launcher PID=" + launcher.Id + "; installer PID=" + process.ProcessId;
            }
            finally
            {
                try
                {
                    Require(TerminateProcess(process.Process, 1), "Terminate suspended installer");
                    Require(WaitForSingleObject(process.Process, 5000) == 0, "Wait for suspended installer to stop");
                }
                finally
                {
                    CloseHandle(process.Thread);
                    CloseHandle(process.Process);
                }
            }
        }
    }

    public static int Run(string image, string arguments, string expectedUser)
    {
        ProcessInfo process = LaunchSuspended(image, arguments);
        bool finished = false;
        try
        {
            string[] identity = ReadIdentity(process.Process);
            if (identity[0] != expectedUser || identity[1] != "S-1-16-4096")
                throw new InvalidOperationException("The helper token does not match the fixture user at Low integrity: " + identity[1]);

            Require(ResumeThread(process.Thread) != uint.MaxValue, "Resume Low test helper");
            uint wait = WaitForSingleObject(process.Process, 45000);
            if (wait == 258) throw new TimeoutException("The Low backup helper did not finish in 45 seconds.");
            Require(wait == 0, "Wait for Low test helper");
            finished = true;
            uint code;
            Require(GetExitCodeProcess(process.Process, out code), "Read Low test helper exit code");
            return checked((int)code);
        }
        finally
        {
            if (!finished) TerminateProcess(process.Process, 1);
            CloseHandle(process.Thread);
            CloseHandle(process.Process);
        }
    }
}
