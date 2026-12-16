using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;

internal class Instalador : Form {
    const string Nombre = "Capora Connect";
    const string Programa = "CaporaConnect.exe";
    static readonly Color Claro = ColorTranslator.FromHtml("#F4F2FA");
    static readonly Color Fondo = ColorTranslator.FromHtml("#121019");
    static readonly Color Marca = ColorTranslator.FromHtml("#A78BFA");
    static string Carpeta(Environment.SpecialFolder f) { return Environment.GetFolderPath(f); }
    static string Certificado() {
        return Environment.GetEnvironmentVariable("CAPORA_CA") ??
            Path.Combine(Carpeta(Environment.SpecialFolder.ProgramFiles), "Bambu Studio", "resources", "cert", "printer.cer");
    }
    static void Acceso(string ruta, string exe, bool arranque) {
        Directory.CreateDirectory(Path.GetDirectoryName(ruta));
        dynamic shell = Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
        dynamic acceso = shell.CreateShortcut(ruta);
        try {
            acceso.TargetPath = exe;
            acceso.WorkingDirectory = Path.GetDirectoryName(exe);
            acceso.Description = Nombre;
            acceso.Arguments = arranque ? "--inicio" : "";
            acceso.Save();
        } finally {
            Marshal.FinalReleaseComObject(acceso);
            Marshal.FinalReleaseComObject(shell);
        }
    }
    static void Instalar(bool prueba, bool inicio) {
        if (!File.Exists(Certificado())) throw new IOException("Instalá Bambu Studio en la PC para verificar el certificado de tu impresora.");
        if (!prueba && MonitorCapora.Ocupado(false))
            throw new IOException("Ya hay un monitor abierto en el puerto 3260. Cerralo antes de instalar, cuando tus máquinas estén en reposo.");
        string temporal = Path.Combine(Path.GetTempPath(), "Capora-prueba-" + Guid.NewGuid().ToString("N"));
        string raiz = prueba ? temporal : Path.Combine(Carpeta(Environment.SpecialFolder.LocalApplicationData), Nombre);
        string menu = prueba ? Path.Combine(raiz,"Menu") : Path.Combine(Carpeta(Environment.SpecialFolder.Programs), Nombre);
        string automatico = Path.Combine(prueba ? Path.Combine(raiz,"Inicio") : Carpeta(Environment.SpecialFolder.Startup), Nombre + ".lnk");
        string destino = Path.Combine(raiz, "Programa");
        string exe = Path.Combine(destino, Programa);
        string acceso = Path.Combine(menu, Nombre + ".lnk");
        string nuevo = Path.Combine(raiz, "Paquete-" + Guid.NewGuid().ToString("N"));
        string anterior = Path.Combine(raiz, "Anterior-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(nuevo);
        try {
            using (var stream = Assembly.GetExecutingAssembly().GetManifestResourceStream("programa.zip"))
            using (var zip = new ZipArchive(stream, ZipArchiveMode.Read)) {
                zip.ExtractToDirectory(nuevo);
            }
            if (!File.Exists(Path.Combine(nuevo, Programa)) || !File.Exists(Path.Combine(nuevo, "connect","node.exe")))
                throw new IOException("Descarga incompleta. Volvé a descargar el instalador desde Capora.");
            if (Directory.Exists(destino)) Directory.Move(destino, anterior);
            try {
                Directory.Move(nuevo, destino);
                Acceso(acceso, exe, false);
                if (inicio) Acceso(automatico, exe, true);
                if (prueba) {
                    if (!File.Exists(acceso) || (inicio && !File.Exists(automatico))) throw new IOException("Faltan accesos.");
                    using (var p = Process.Start(new ProcessStartInfo(exe,"--prueba") {UseShellExecute=false})) {
                        if (!p.WaitForExit(35000) || p.ExitCode != 0)
                            throw new IOException("No se pudo validar el monitor de prueba en el puerto 3266.");
                    }
                } else {
                    if (!inicio && File.Exists(automatico)) File.Delete(automatico);
                    Process.Start(exe);
                }
            } catch {
                if (Directory.Exists(destino)) Directory.Move(destino, nuevo);
                if (Directory.Exists(anterior)) Directory.Move(anterior, destino);
                throw;
            }
        } finally {
            // Solo la prueba posee un perfil desechable. Nunca se borra el perfil real ni sus datos.
            if (prueba && Directory.Exists(temporal)) Directory.Delete(temporal, true);
        }
    }
    readonly CheckBox inicio = new CheckBox();
    readonly Button instalar = new Button(), probar = new Button();
    readonly Label estado = new Label();
    void Texto(string texto, int y, float tam, Color color, bool negrita) {
        Controls.Add(new Label { Text=texto, Left=32, Top=y, Width=460, Height=52, ForeColor=color,
            Font=new Font("Segoe UI",tam,negrita?FontStyle.Bold:FontStyle.Regular) });
    }
    void Boton(Button boton, string texto, int x, int ancho, Color fondo, Color tinta) {
        boton.Text=texto; boton.Bounds=new Rectangle(x,308,ancho,46);
        boton.BackColor=fondo; boton.ForeColor=tinta; boton.FlatStyle=FlatStyle.Flat;
        boton.FlatAppearance.BorderSize=0; boton.Cursor=Cursors.Hand;
        boton.Font=new Font("Segoe UI",10,FontStyle.Bold); Controls.Add(boton);
    }
    Instalador() {
        Text=Nombre; BackColor=Fondo; ForeColor=Claro;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        FormBorderStyle=FormBorderStyle.FixedDialog; StartPosition=FormStartPosition.CenterScreen;
        MaximizeBox=false; ClientSize=new Size(520,386);
        AutoScaleDimensions=new SizeF(96,96); AutoScaleMode=AutoScaleMode.Dpi;
        Texto("C A P O R A    /    W I N D O W S",28,9,Marca,true);
        Texto("Capora Connect",65,23,Claro,true);
        Texto("Seguí tus impresoras desde Capora. Necesitás Bambu Studio y una PC en la misma red que tus máquinas.",122,10.5f,Claro,false);
        inicio.Text="Iniciar Connect al entrar en Windows";
        inicio.Checked=File.Exists(Path.Combine(Carpeta(Environment.SpecialFolder.Startup),Nombre+".lnk"));
        inicio.Bounds=new Rectangle(32,184,445,34); inicio.Font=new Font("Segoe UI",10);
        Controls.Add(inicio);
        estado.Bounds=new Rectangle(32,232,456,68); estado.ForeColor=Marca; estado.Font=new Font("Segoe UI",10);
        estado.Text="Podés probar el monitor en una carpeta temporal sin cambiar tu configuración.";
        Controls.Add(estado);
        Boton(probar,"Probar sin instalar",32,213,Color.FromArgb(42,36,58),Claro);
        Boton(instalar,"Instalar y abrir",257,231,Marca,Fondo);
        probar.Click+=async delegate { await Ejecutar(true); };
        instalar.Click+=async delegate { await Ejecutar(false); };
        FormClosing+=delegate(object sender, FormClosingEventArgs e) { e.Cancel=!instalar.Enabled; };
    }
    async Task Ejecutar(bool prueba) {
        instalar.Enabled=probar.Enabled=inicio.Enabled=false;
        bool auto=inicio.Checked;
        estado.Text=prueba?"Comprobando archivos, certificado y monitor local…":"Instalando para tu usuario…";
        bool cerrar=false;
        try {
            await Task.Run(()=>Instalar(prueba, auto));
            estado.Text="Prueba completa. El monitor respondió y no se modificó tu configuración.";
            cerrar=!prueba;
        } catch (Exception e) { estado.Text=e.Message; }
        instalar.Enabled=probar.Enabled=inicio.Enabled=true;
        if (cerrar) Close();
    }
    [STAThread]
    static int Main(string[] args) {
        if (Array.IndexOf(args,"--prueba")>=0) {
            try { Instalar(true,true); return 0; }
            catch(Exception e) { Console.Error.WriteLine(e.Message); return 1; }
        }
        Application.EnableVisualStyles();
        Application.Run(new Instalador());
        return 0;
    }
}
