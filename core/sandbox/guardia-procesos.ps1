# Limita cuantos procesos crean las pruebas y los cierra todos, tambien si Fragua muere de golpe. Lo lanza guardia-procesos.js.
# Un objeto de trabajo de Windows por tanda. Al cerrarse la entrada este programa termina y Windows cierra lo que quede dentro.
# Ordenes por la entrada: "A <tanda> <pid> <tope>" (meter) y "C <tanda>" (cerrar). Responde "<tanda> si" o "<tanda> no".
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class FraguaTrabajo {
  [StructLayout(LayoutKind.Sequential)] struct Basico { public long A; public long B; public uint Marcas; public UIntPtr Min; public UIntPtr Max; public uint Procesos; public UIntPtr Afinidad; public uint Prioridad; public uint Clase; }
  [StructLayout(LayoutKind.Sequential)] struct Es { public ulong A, B, C, D, E, F; }
  [StructLayout(LayoutKind.Sequential)] struct Extendido { public Basico Basico; public Es Es; public UIntPtr P, J, PP, PJ; }
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObject(IntPtr s, string n);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool SetInformationJobObject(IntPtr j, int c, ref Extendido i, uint t);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool AssignProcessToJobObject(IntPtr j, IntPtr p);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool TerminateJobObject(IntPtr j, uint c);
  [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(uint a, bool h, uint p);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  static readonly Dictionary<string, IntPtr> Tandas = new Dictionary<string, IntPtr>();
  public static bool Meter(string tanda, uint pid, uint tope) {
    IntPtr j = CreateJobObject(IntPtr.Zero, null);
    if (j == IntPtr.Zero) return false;
    var i = new Extendido(); i.Basico.Marcas = 0x2000 | 0x8; i.Basico.Procesos = tope;
    IntPtr p = OpenProcess(0x0101, false, pid);
    bool bien = p != IntPtr.Zero && SetInformationJobObject(j, 9, ref i, (uint)Marshal.SizeOf(i)) && AssignProcessToJobObject(j, p);
    if (p != IntPtr.Zero) CloseHandle(p);
    if (bien) Tandas[tanda] = j; else CloseHandle(j);
    return bien;
  }
  public static bool Cerrar(string tanda) {
    IntPtr j;
    if (!Tandas.TryGetValue(tanda, out j)) return false;
    Tandas.Remove(tanda); TerminateJobObject(j, 1); CloseHandle(j); return true;
  }
}
'@
[Console]::Out.WriteLine('listo')
while ($null -ne ($linea = [Console]::In.ReadLine())) {
  $p = $linea.Split(' ')
  $bien = $false
  try { if ($p[0] -eq 'A') { $bien = [FraguaTrabajo]::Meter($p[1], [uint32]$p[2], [uint32]$p[3]) } elseif ($p[0] -eq 'C') { $bien = [FraguaTrabajo]::Cerrar($p[1]) } } catch { $bien = $false }
  [Console]::Out.WriteLine($p[1] + $(if ($bien) { ' si' } else { ' no' }))
}
