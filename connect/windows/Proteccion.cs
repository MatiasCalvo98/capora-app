using System;
using System.Security.Cryptography;

// Mismo formato DPAPI que la edición de escritorio. Sin archivos ni secretos en argumentos.
internal static class Proteccion {
    static int Main(string[] args) {
        if (args.Length != 1 || (args[0] != "Protect" && args[0] != "Unprotect")) return 1;
        try {
            byte[] datos = Convert.FromBase64String(Console.In.ReadToEnd());
            byte[] resultado = args[0] == "Protect"
                ? ProtectedData.Protect(datos, null, DataProtectionScope.CurrentUser)
                : ProtectedData.Unprotect(datos, null, DataProtectionScope.CurrentUser);
            Console.Write(Convert.ToBase64String(resultado));
            return 0;
        } catch (Exception) { return 1; }
    }
}
