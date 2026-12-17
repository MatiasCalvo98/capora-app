using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading;
using System.Windows.Forms;

[assembly: System.Reflection.AssemblyTitle("Capora Connect")]
#if !TIENDA
[assembly: System.Reflection.AssemblyVersion("0.5.3.0")]
#endif

internal static class MonitorCapora {
    static string Url(bool prueba) { return "http://127.0.0.1:" + (prueba ? 3266 : 3260) + "/"; }

    internal static bool Ocupado(bool prueba) {
        try {
            using (var tcp = new TcpClient()) { tcp.Connect(IPAddress.Loopback, prueba ? 3266 : 3260); }
            return true;
        } catch (SocketException) { return false; }
    }

    static void Abrir() { Process.Start(new ProcessStartInfo(Url(false)) { UseShellExecute = true }); }

    static bool Responde(bool prueba) {
        try {
            var req = (HttpWebRequest)WebRequest.Create(Url(prueba) + "estado");
            req.Proxy = null;
            req.Timeout = 800;
            req.AllowAutoRedirect = false;
            req.Headers.Add("X-Capora", "local");
            using (var res = req.GetResponse())
            using (var lector = new StreamReader(res.GetResponseStream())) {
                string estado = lector.ReadToEnd();
#if TIENDA
                if (!prueba && res.Headers["X-Capora-Canal"] != "Store")
                    throw new IOException("Ya hay otra versión de Connect abierta. Cuando termine la impresión, salí de esa versión desde la bandeja y desactivá su inicio automático antes de abrir la de la Store.");
#endif
                return estado.Contains("\"enlace\"") && estado.Contains("\"N2S\"") && estado.Contains("\"N1\"");
            }
        } catch (WebException) { return false; }
    }

    static void Supervisar(Process proceso, bool segundoPlano) {
        using (var menu = new ContextMenuStrip())
        using (var bandeja = new NotifyIcon())
        using (var timer = new System.Windows.Forms.Timer()) {
            menu.Items.Add("Abrir Capora Connect", null, delegate { Abrir(); });
#if TIENDA
            Tienda.AgregarInicio(menu);
#endif
            menu.Items.Add("Salir de Connect", null, delegate { Application.Exit(); });
            bandeja.Text = "Capora Connect";
            bandeja.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            bandeja.ContextMenuStrip = menu;
            bandeja.DoubleClick += delegate { Abrir(); };
            bandeja.Visible = true;
            timer.Interval = 3000;
            timer.Tick += delegate {
                if (!proceso.HasExited) return;
                timer.Stop();
                MessageBox.Show("El monitor se detuvo. Volvé a abrir Capora Connect desde Inicio.", "Capora Connect");
                Application.Exit();
            };
            timer.Start();
            if (!segundoPlano) Abrir();
            Application.Run();
            bandeja.Visible = false;
        }
    }

    [STAThread]
    internal static int Main(string[] args) {
        bool prueba = Array.IndexOf(args, "--prueba") >= 0;
        bool oculto = Array.IndexOf(args, "--inicio") >= 0;
#if TIENDA
        Environment.SetEnvironmentVariable("CAPORA_TIENDA","1");
        oculto |= string.Equals(Path.GetFileName(Application.ExecutablePath), "CaporaInicio.exe", StringComparison.OrdinalIgnoreCase);
#endif
        string temporal = null;
        try {
            if (Ocupado(prueba)) {
                if (!prueba && Responde(false)) { if (!oculto) Abrir(); return 0; }
                throw new IOException("El puerto del monitor está ocupado. Cerrá el monitor anterior cuando no estés imprimiendo.");
            }
            var dir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "connect");
            var info = new ProcessStartInfo(Path.Combine(dir, "node.exe"), "server.js" + (prueba ? " --prueba-local" : "")) {
                WorkingDirectory = dir, UseShellExecute = false, CreateNoWindow = true
            };
            if (prueba) {
                temporal = Path.Combine(Path.GetTempPath(), "Capora-monitor-" + Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(temporal);
                info.EnvironmentVariables["LOCALAPPDATA"] = temporal;
            }
#if TIENDA
            else {
                Tienda.Preparar(info, oculto);
            }
#endif
            using (var proceso = Process.Start(info)) {
                try {
                    for (int i=0; i<50 && !proceso.HasExited; i++) {
                        if (Responde(prueba) && !proceso.HasExited) {
                            if (!prueba) Supervisar(proceso, oculto);
                            return 0;
                        }
                        Thread.Sleep(180);
                    }
                    throw new IOException("No se pudo iniciar el monitor. Revisá la instalación de Bambu Studio y que el puerto local esté libre.");
                } finally {
                    if (!proceso.HasExited) { proceso.Kill(); proceso.WaitForExit(5000); }
                }
            }
        } catch(Exception e) {
            if (!prueba && !oculto) MessageBox.Show(e.Message, "Capora Connect");
            return 1;
        } finally {
            if (temporal != null && Directory.Exists(temporal)) Directory.Delete(temporal, true);
        }
    }
}
