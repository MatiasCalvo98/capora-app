using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using Windows.ApplicationModel;
using Windows.Storage;

internal static class Tienda {
    internal static void AgregarInicio(ContextMenuStrip menu) {
        var opcion = new ToolStripMenuItem("Iniciar con Windows");
        menu.Items.Add(opcion);
        StartupTask inicio = null;
        opcion.Enabled = false;
        menu.Opening += async delegate {
            try {
                inicio = await StartupTask.GetAsync("CaporaAlIniciar");
                opcion.Checked = inicio.State == StartupTaskState.Enabled || inicio.State == StartupTaskState.EnabledByPolicy;
            } catch (Exception) { inicio = null; }
            opcion.Enabled = true;
        };
        opcion.Click += async delegate {
            try {
                if (inicio != null && inicio.State == StartupTaskState.Enabled) {
                    inicio.Disable();
                } else if (inicio == null || inicio.State != StartupTaskState.Disabled ||
                           await inicio.RequestEnableAsync() != StartupTaskState.Enabled) {
                    Process.Start(new ProcessStartInfo("ms-settings:startupapps") { UseShellExecute = true });
                }
            } catch (Exception) {
                MessageBox.Show("Revisá Capora Connect en Configuración → Aplicaciones → Inicio.", "Capora Connect");
            }
        };
    }

    internal static void Preparar(ProcessStartInfo info, bool oculto) {
        var ca = Environment.GetEnvironmentVariable("CAPORA_CA") ??
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                         "Bambu Studio", "resources", "cert", "printer.cer");
        if (!File.Exists(ca))
            throw new IOException("Para verificar tus impresoras necesitás Bambu Studio. Instalalo desde Bambu Lab y volvé a abrir Capora Connect.");
        var local = ApplicationData.Current.LocalFolder.Path;
        info.EnvironmentVariables["LOCALAPPDATA"] = local;
        var anterior = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Capora Connect");
        var destino = Path.Combine(local, "Capora Connect");
        if (!oculto) ImportarAccesos(anterior, destino, () => MessageBox.Show(
            "¿Querés copiar los códigos LAN cifrados de la instalación anterior? Los vínculos con el taller se crean de nuevo. La versión anterior conserva sus datos.",
            "Capora Connect", MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes);
    }

    internal static void ImportarAccesos(string anterior, string destino, Func<bool> confirmar) {
        var marca = Path.Combine(destino, "migracion-lan");
        if (File.Exists(marca)) return;
        Directory.CreateDirectory(destino);
        bool? permiso = null;
        foreach (string nombre in new[] { "N1.lan", "N2S.lan" }) {
            var archivo = new FileInfo(Path.Combine(anterior, nombre));
            var nuevo = Path.Combine(destino, nombre);
            if (File.Exists(nuevo) || !archivo.Exists || archivo.Length == 0 || archivo.Length > 8192 ||
                (archivo.Attributes & System.IO.FileAttributes.ReparsePoint) != 0) continue;
            if (!permiso.HasValue) permiso = confirmar();
            if (permiso.Value) archivo.CopyTo(nuevo, false);
        }
        File.WriteAllText(marca, "1");
    }
}
