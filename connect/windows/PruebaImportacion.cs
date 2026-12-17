using System;
using System.IO;

// Solo se compila fuera del paquete. Las carpetas contienen datos ficticios.
internal static class PruebaImportacion {
    static int Main(string[] args) {
        if (args.Length != 2) return 5;
        var origen = Path.GetFullPath(args[0]);
        var destino = Path.GetFullPath(args[1]);
        var perfil = Path.GetDirectoryName(destino);
        if (Directory.Exists(destino) || !perfil.StartsWith(Path.GetFullPath(Path.GetTempPath()) + "capora-msix-", StringComparison.OrdinalIgnoreCase)
            || destino != Path.Combine(perfil, "Capora Connect") || origen != Path.Combine(perfil, "anterior", "Capora Connect")) return 5;
        var rechazo = Path.Combine(destino, "rechazo");
        Tienda.ImportarAccesos(origen, rechazo, () => false);
        if (Directory.GetFiles(rechazo).Length != 1 || !File.Exists(Path.Combine(rechazo, "migracion-lan"))) return 1;
        File.Delete(Path.Combine(rechazo, "migracion-lan"));
        Directory.Delete(rechazo);
        int preguntas = 0;
        Tienda.ImportarAccesos(origen, destino, () => ++preguntas == 1);
        if (preguntas != 1 || Directory.GetFiles(destino).Length != 3) return 2;
        string mini = Path.Combine(destino, "N1.lan");
        string combo = Path.Combine(destino, "N2S.lan");
        if (!File.Exists(mini) || !File.Exists(combo)) return 3;
        File.Delete(combo);
        Tienda.ImportarAccesos(origen, destino, () => { throw new Exception("Segundo consentimiento inesperado"); });
        if (File.Exists(combo)) return 4;
        File.Copy(Path.Combine(origen, "N2S.lan"), combo);
        return 0;
    }
}
