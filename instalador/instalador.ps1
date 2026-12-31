# Fragua: instalador para Windows que se abre con doble clic.
#
# No lo abras directamente: abre «Instalar Fragua.cmd» o «Desinstalar Fragua.cmd», que están en esta misma carpeta.
#
# Qué hace: comprueba Node.js, instala Fragua para este usuario (sin permisos de administrador), prepara una carpeta y
# deja un acceso en el escritorio. Qué NO hace: cambiar el PATH, el registro, la política de ejecución ni la seguridad del
# equipo, ni instalar nada que no se haya comprobado antes con su huella.
#
# Con qué termina: 0 bien · 10 lo dejó la persona · 11 falta Node.js · 12 no se pudo descargar · 13 la huella no coincide
# 14 no se pudo instalar o quitar · 15 la carpeta no vale · 16 no se pudo preparar la carpeta · 19 fallo inesperado
# (1 queda para «Windows no dejó abrir este guion», que lo explica el .cmd)

param(
    [switch]$Desinstalar,
    [string]$Proyecto = "",     # carpeta del proyecto, sin preguntarla
    [string]$Escritorio = ""    # dónde dejar el acceso (por defecto, el escritorio del usuario)
)

$ErrorActionPreference = "Stop"
$NODE_MINIMO = 20
$PAGINA_NODE = "https://nodejs.org/es/download"
# Aparte de %LOCALAPPDATA%\fragua, donde Fragua guarda la clave de las aprobaciones
$DATOS = Join-Path $env:LOCALAPPDATA "Fragua-instalador"
$LISTA = Join-Path $DATOS "proyectos.txt"
$REGISTRO = Join-Path $DATOS "ultimo-fallo.txt"
$SIN_BOM = New-Object Text.UTF8Encoding $false
$script:Trabajo = $null
$script:Node = $null
$script:NpmCli = $null

# ── Hablar con la persona ────────────────────────────────────────────────

function Escribir([string]$Texto = "", [string]$Color = "") {
    if ($Color) { Write-Host "  $Texto" -ForegroundColor $Color } else { Write-Host "  $Texto" }
}
function Paso([string]$Texto) { Write-Host ""; Escribir $Texto "Cyan" }
function Bien([string]$Texto) { Escribir "[bien] $Texto" "Green" }

# $null si no hay nadie que conteste (entrada cerrada)
function Leer([string]$Texto) {
    Write-Host "  $Texto " -NoNewline
    $r = [Console]::In.ReadLine()
    if ($null -eq $r) { Write-Host ""; return $null }
    return $r.Trim()
}

# Solo un sí escrito es un sí: Intro sin más vuelve a preguntar y nadie delante es un no
function Confirmar([string]$Pregunta) {
    while ($true) {
        $r = Leer "$Pregunta Escribe S (sí) o N (no) y pulsa Intro:"
        if ($null -eq $r) { return $false }
        if ($r -match "^(s|si|sí|y|yes)$") { return $true }
        if ($r -match "^(n|no)$") { return $false }
    }
}

function Terminar([int]$Codigo, [string]$Titulo, [string[]]$Lineas = @()) {
    Write-Host ""
    if ($Codigo -eq 0) { Escribir $Titulo "Green" } else { Escribir $Titulo "Yellow" }
    foreach ($l in $Lineas) { Escribir $l }
    Limpiar
    exit $Codigo
}

function Limpiar {
    if ($script:Trabajo -and (Test-Path -LiteralPath $script:Trabajo)) {
        Set-Location -LiteralPath $env:SystemRoot
        try { Remove-Item -LiteralPath $script:Trabajo -Recurse -Force -Confirm:$false } catch { }
    }
}

# ── Node.js ──────────────────────────────────────────────────────────────

function Buscar-Orden([string]$Nombre) {
    Get-Command $Nombre -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
}

# { Version; Ruta } del Node que se encuentra, o $null
function Leer-Node {
    $orden = Buscar-Orden "node"
    if (-not $orden) { return $null }
    $antes = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try { $r = & $orden.Source -p "[process.versions.node,process.execPath].join()" 2>$null } catch { $r = $null } finally { $ErrorActionPreference = $antes }
    if ("$r" -notmatch "^(\d+)\.[^,]*,(.+)$") { return $null }
    return [pscustomobject]@{ Mayor = [int]$Matches[1]; Version = "$r".Split(",")[0]; Ruta = $Matches[2] }
}

function Pagina-De-Node {
    Escribir ""
    Escribir "Node.js se descarga de su página oficial: $PAGINA_NODE"
    Escribir "  1. Descarga el instalador para Windows (.msi) de la versión marcada LTS."
    Escribir "  2. Ábrelo y acepta lo que viene marcado. No hace falta marcar nada más."
    Escribir "  3. Vuelve a abrir «Instalar Fragua»."
    if (Confirmar "¿Abro la página en tu navegador?") {
        try { Start-Process $PAGINA_NODE } catch { Escribir "No se pudo abrir el navegador. Copia la dirección de arriba." }
    }
}

function Asegurar-Node {
    Paso "1 de 4. Node.js, el programa que Fragua necesita para funcionar"
    $n = Leer-Node
    if ($n -and $n.Mayor -ge $NODE_MINIMO) { Bien "Tienes Node.js $($n.Version)."; return $n }

    if ($n) { Escribir "Tienes Node.js $($n.Version), y Fragua necesita la versión $NODE_MINIMO o una más nueva." }
    else { Escribir "No está instalado en este equipo." }

    $winget = Buscar-Orden "winget"
    if ($winget) {
        Escribir ""
        Escribir "Windows trae un instalador de programas (winget) que puede ponerlo. Si aceptas:"
        Escribir "  - Se instalará Node.js LTS, gratuito, desde nodejs.org (paquete OpenJS.NodeJS.LTS)."
        Escribir "  - Se abrirá el asistente de Node.js: acepta lo que viene marcado."
        Escribir "  - Windows pedirá permiso de administrador: lo pide Node.js, no Fragua."
        if ($n) { Escribir "  - Sustituirá a la versión que tienes. Si otro programa tuyo la necesita, responde N." }
        if (Confirmar "¿Instalo Node.js?") {
            # En esta misma ventana: winget puede preguntar, y su salida no se mezcla con lo que devuelve esta función
            $codigo = (Start-Process -FilePath $winget.Source -ArgumentList "install --id OpenJS.NodeJS.LTS --exact --source winget --interactive" -NoNewWindow -Wait -PassThru).ExitCode
            # Esta ventana se abrió antes de instalarlo: se lee dónde ha quedado, sin cambiar nada
            $env:Path = (@($env:Path, [Environment]::GetEnvironmentVariable("Path", "Machine"), [Environment]::GetEnvironmentVariable("Path", "User")) | Where-Object { $_ }) -join ";"
            $n = Leer-Node
            if ($n -and $n.Mayor -ge $NODE_MINIMO) { Bien "Node.js $($n.Version) instalado."; return $n }
            Escribir ""
            if ($codigo -eq 0) { Escribir "El asistente terminó, pero esta ventana todavía no encuentra un Node.js válido. Cierra la ventana y abre otra vez «Instalar Fragua»." "Yellow" }
            else { Escribir "Node.js no se instaló (winget respondió $codigo). Puedes ponerlo a mano:" "Yellow" }
        }
    }
    Pagina-De-Node
    Terminar 11 "Fragua no se ha instalado: falta Node.js." @("No se ha cambiado nada de Fragua en tu equipo. Cuando tengas Node.js, abre otra vez «Instalar Fragua».")
}

# ── npm ──────────────────────────────────────────────────────────────────

# npm se llama como programa de Node: así no depende de npm.ps1, que Windows puede bloquear
function Buscar-Npm {
    $sitios = @(Join-Path (Split-Path $script:Node.Ruta) "node_modules\npm\bin\npm-cli.js")
    $orden = Buscar-Orden "npm.cmd"
    if ($orden) { $sitios += Join-Path (Split-Path $orden.Source) "node_modules\npm\bin\npm-cli.js" }
    foreach ($s in $sitios) { if (Test-Path -LiteralPath $s) { return $s } }
    Terminar 11 "A tu Node.js le falta npm, la parte que instala programas." @("Qué hacer: reinstala Node.js desde $PAGINA_NODE y abre otra vez «Instalar Fragua».")
}

# { Codigo; Texto; Salida }
function Ejecutar-Npm([string[]]$Argumentos) {
    $errores = Join-Path $script:Trabajo "npm-errores.txt"
    $antes = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try {
        $salida = (& $script:Node.Ruta $script:NpmCli @Argumentos 2>$errores | Out-String).Trim()
        $codigo = $LASTEXITCODE
    } finally { $ErrorActionPreference = $antes }
    $error2 = if (Test-Path -LiteralPath $errores) { (Get-Content -LiteralPath $errores -Raw) } else { "" }
    return [pscustomobject]@{ Codigo = $codigo; Salida = $salida; Texto = "$salida`r`n$error2" }
}

# Termina explicando un fallo de npm por su código de error; el detalle técnico queda en un archivo
function Explicar-Fallo($Resultado, [int]$CodigoSiNoEsRed, [string]$Que) {
    $texto = $Resultado.Texto -replace "://[^/\s@]+@", "://***@"
    New-Item -ItemType Directory -Force -Path $DATOS | Out-Null
    [IO.File]::WriteAllText($REGISTRO, $texto, $SIN_BOM)
    $detalle = "Detalle técnico, para quien te ayude: $REGISTRO"
    $codigo = ""
    if ($texto -match '"code":\s*"([A-Z0-9_]+)"') { $codigo = $Matches[1] }
    elseif ($texto -match "npm (?:error|ERR!) code ([A-Z0-9_]+)") { $codigo = $Matches[1] }
    $entendido = "No se ha instalado nada a medias. Puedes repetirlo cuando quieras."

    switch -Regex ($codigo) {
        "^(ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNREFUSED|ECONNRESET|EHOSTUNREACH|ENETUNREACH|ERR_SOCKET_TIMEOUT|FETCH_ERROR|EIDLETIMEOUT)$" {
            Terminar 12 "No se pudo conectar con el sitio de donde se descarga Fragua (registry.npmjs.org)." @(
                "Qué hacer:", "  1. Comprueba que tienes internet abriendo una página cualquiera.",
                "  2. Si tienes internet y estás en un trabajo o centro de estudios, su red puede pasar por un intermediario (proxy).",
                "     Pide a quien la administra que configure npm para usarlo.", "  3. Abre otra vez «Instalar Fragua».", $entendido, $detalle)
        }
        "^E(407|403|401)$" {
            Terminar 12 "La red en la que estás no ha dejado descargar Fragua." @(
                "Hay un intermediario (proxy) que pide usuario o lo prohíbe.",
                "Qué hacer: pide a quien administra la red que configure npm, o prueba desde otra red.", $entendido, $detalle)
        }
        "CERT|SSL|ISSUER|SIGNATURE" {
            Terminar 12 "La conexión segura no se pudo comprobar, y por eso no se ha descargado nada." @(
                "Suele pasar en redes de empresa que inspeccionan el tráfico, o si la fecha del equipo está mal.",
                "Qué hacer: revisa la fecha y la hora. Si están bien, pide ayuda a quien administra la red. No desactives la comprobación.", $entendido, $detalle)
        }
        "^(E404|ETARGET|ENOVERSIONS)$" {
            Terminar 12 "La versión de Fragua que pide este instalador no está disponible para descargar." @(
                "Qué hacer: busca un instalador más nuevo en https://github.com/carlos060798/FORGE", $entendido, $detalle)
        }
        "^E5\d\d$" {
            Terminar 12 "El sitio de donde se descarga Fragua está fallando ahora mismo." @("Qué hacer: espera unos minutos y abre otra vez «Instalar Fragua».", $entendido, $detalle)
        }
        "^(EPERM|EACCES|EBUSY)$" {
            Terminar $CodigoSiNoEsRed "$Que Windows no ha dejado escribir en la carpeta." @(
                "Suele ser porque Fragua o tu asistente están abiertos.",
                "Qué hacer: ciérralos, espera un minuto y repite. No hace falta abrirlo como administrador.", $detalle)
        }
        "^ENOSPC$" { Terminar $CodigoSiNoEsRed "$Que No queda espacio en el disco." @("Qué hacer: libera espacio y repite.", $detalle) }
        default { Terminar $CodigoSiNoEsRed $Que @("Qué hacer: repite una vez. Si vuelve a pasar, enseña el detalle a quien te ayude o cuéntalo en https://github.com/carlos060798/FORGE/issues", $detalle) }
    }
}

# La carpeta donde npm deja las órdenes de este usuario. Si la configurada pide administrador, la habitual del usuario
function Buscar-Prefijo {
    $r = Ejecutar-Npm @("prefix", "-g")
    $prefijo = $r.Salida
    if ($r.Codigo -eq 0 -and $prefijo -and (Puede-Escribir $prefijo)) { return $prefijo }
    $propio = Join-Path $env:APPDATA "npm"
    if (Puede-Escribir $propio) { return $propio }
    Terminar 14 "No hay ninguna carpeta de tu usuario donde instalar Fragua." @("Se probó: $prefijo", "         $propio", "Qué hacer: enseña esto a quien administra el equipo.")
}

function Puede-Escribir([string]$Carpeta) {
    try {
        New-Item -ItemType Directory -Force -Path $Carpeta | Out-Null
        $prueba = Join-Path $Carpeta (".fragua-" + [guid]::NewGuid().ToString("N"))
        [IO.File]::WriteAllText($prueba, "")
        [IO.File]::Delete($prueba)
        return $true
    } catch { return $false }
}

# ── Fragua ───────────────────────────────────────────────────────────────

function Leer-Instalada([string]$Prefijo) {
    $manifiesto = Join-Path $Prefijo "node_modules\fragua\package.json"
    if (-not (Test-Path -LiteralPath $manifiesto)) { return $null }
    try { return (Get-Content -LiteralPath $manifiesto -Raw -Encoding UTF8 | ConvertFrom-Json).version } catch { return "0.0.0" }
}

# 5.0.0-beta.3 -> 5.0.0.3 ; 5.0.0 -> 5.0.0.99999 (la definitiva es más nueva que sus betas)
function Convertir-Version([string]$Texto) {
    if ($Texto -notmatch "^(\d+\.\d+\.\d+)(?:-[a-z]+\.(\d+))?$") { return [version]"0.0.0.0" }
    $n = if ($Matches[2]) { $Matches[2] } else { "99999" }
    return [version]"$($Matches[1]).$n"
}

function Calcular-Sha512([string]$Archivo) {
    $flujo = [IO.File]::OpenRead($Archivo)
    try { return "sha512-" + [Convert]::ToBase64String([Security.Cryptography.SHA512]::Create().ComputeHash($flujo)) } finally { $flujo.Dispose() }
}

# Qué se va a instalar: el .tgz que esté al lado (con su huella) o la versión fijada de npm
# Con .NET y no con Get-FileHash: esa orden no aparece si el instalador se abre desde PowerShell 7
function Huella-De([string]$Ruta) {
    $sha = [Security.Cryptography.SHA256]::Create()
    $flujo = [IO.File]::OpenRead($Ruta)
    try { return [BitConverter]::ToString($sha.ComputeHash($flujo)).Replace("-", "") } finally { $flujo.Dispose(); $sha.Dispose() }
}

function Elegir-Origen {
    $locales = @(Get-ChildItem -LiteralPath $PSScriptRoot -Filter "fragua-*.tgz" -File)
    if ($locales.Count -gt 1) {
        Terminar 13 "Hay más de un paquete de Fragua junto al instalador y no elijo por ti." @("Qué hacer: deja solo uno de estos archivos (con su .sha256) y repite:", (($locales | ForEach-Object { $_.Name }) -join ", "))
    }
    if ($locales.Count -eq 1) {
        $tgz = $locales[0]
        $huella = "$($tgz.FullName).sha256"
        if (-not (Test-Path -LiteralPath $huella)) {
            Terminar 13 "Junto a $($tgz.Name) falta su huella, el archivo $($tgz.Name).sha256." @("Sin ella no se puede saber si el paquete llegó entero, así que no se instala.", "Qué hacer: descarga otra vez la carpeta completa.")
        }
        $esperada = ((Get-Content -LiteralPath $huella -Raw).Trim() -split "\s+")[0]
        if ((Huella-De $tgz.FullName) -ne $esperada) { Huella-Distinta $tgz.Name }
        if ($tgz.Name -notmatch "^fragua-(.+)\.tgz$") { Terminar 13 "El nombre del paquete no dice su versión." }
        return [pscustomobject]@{ Version = $Matches[1]; Archivo = $tgz.FullName; Integridad = $null; Paquete = "fragua" }
    }
    $fijada = Get-Content -LiteralPath (Join-Path $PSScriptRoot "version.json") -Raw -Encoding UTF8 | ConvertFrom-Json
    return [pscustomobject]@{ Version = $fijada.version; Archivo = $null; Integridad = $fijada.integridad; Paquete = $fijada.paquete }
}

function Huella-Distinta([string]$Nombre) {
    Terminar 13 "El paquete $Nombre no es el que este instalador espera. No se ha instalado nada." @(
        "Puede haberse estropeado al descargarlo o haberlo cambiado alguien.",
        "Qué hacer: borra esta carpeta y descarga el instalador otra vez desde https://github.com/carlos060798/FORGE", "Si vuelve a pasar, no lo instales y avisa allí.")
}

function Descargar($Origen) {
    Escribir "Descargando Fragua $($Origen.Version)..."
    $r = Ejecutar-Npm @("pack", "$($Origen.Paquete)@$($Origen.Version)", "--pack-destination", $script:Trabajo, "--json", "--ignore-scripts", "--fetch-retries=1", "--fetch-retry-mintimeout=1000", "--fetch-timeout=60000")
    if ($r.Codigo -ne 0) { Explicar-Fallo $r 12 "No se pudo descargar Fragua." }
    $bajado = @(Get-ChildItem -LiteralPath $script:Trabajo -Filter "*.tgz" -File)
    if ($bajado.Count -ne 1) { Explicar-Fallo $r 12 "No se pudo descargar Fragua." }
    if ((Calcular-Sha512 $bajado[0].FullName) -cne $Origen.Integridad) { Huella-Distinta "$($Origen.Paquete) $($Origen.Version)" }
    return $bajado[0].FullName
}

function Instalar-Fragua([string]$Prefijo) {
    Paso "2 de 4. Fragua"
    $origen = Elegir-Origen
    $actual = Leer-Instalada $Prefijo
    if ($actual) {
        $a = Convertir-Version $actual
        $b = Convertir-Version $origen.Version
        if ($a -ge $b) { Bien "Ya tienes Fragua $actual. Se queda como está."; return $actual }
        Escribir "Tienes Fragua $actual y este instalador trae la $($origen.Version), más nueva."
        if (-not (Confirmar "¿La cambio por la nueva?")) { Bien "Se queda Fragua $actual."; return $actual }
    }
    $archivo = if ($origen.Archivo) { $origen.Archivo } else { Descargar $origen }
    Bien "La huella del paquete coincide."
    Escribir "Instalando. Puede tardar unos minutos; no cierres la ventana..."
    $r = Ejecutar-Npm @("install", "--global", "--prefix", $Prefijo, $archivo, "--json", "--ignore-scripts", "--no-audit", "--no-fund", "--fetch-retries=1", "--fetch-retry-mintimeout=1000", "--fetch-timeout=60000")
    if ($r.Codigo -ne 0) { Explicar-Fallo $r 14 "No se pudo instalar Fragua." }
    if ((Leer-Instalada $Prefijo) -ne $origen.Version) { Explicar-Fallo $r 14 "La instalación terminó, pero no encuentro Fragua $($origen.Version)." }
    Bien "Fragua $($origen.Version) instalada en $Prefijo"
    return $origen.Version
}

# Lanza la orden de Fragua en una carpeta. Sin tubería a propósito: con ella Fragua creería que no hay nadie y no preguntaría
function Ejecutar-Fragua([string]$Prefijo, [string]$Carpeta, [string[]]$Argumentos) {
    Push-Location -LiteralPath $Carpeta
    $antes = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    try { & $script:Node.Ruta (Join-Path $Prefijo "node_modules\fragua\cli\index.js") @Argumentos } finally { $ErrorActionPreference = $antes; Pop-Location }
}

# ── La carpeta del proyecto ──────────────────────────────────────────────

# Una misma carpeta puede venir con su nombre corto (NOMBRE~1): se comparan siempre con el largo
function Ruta-Larga([string]$Ruta) {
    if (-not $Ruta) { return "" }
    return [IO.Path]::GetFullPath($Ruta).TrimEnd("\")
}

# Por qué no vale una carpeta, o $null
function Motivo-Carpeta([string]$Ruta) {
    if ($Ruta.StartsWith("\\")) { return "está en otro equipo de la red." }
    $limpia = $Ruta.TrimEnd("\")
    if ($limpia -match "^[A-Za-z]:$") { return "es un disco entero." }
    $limpia = Ruta-Larga $limpia
    $personales = @($env:USERPROFILE, [Environment]::GetFolderPath("Desktop"), [Environment]::GetFolderPath("MyDocuments"), (Join-Path $env:USERPROFILE "Downloads"), (Join-Path $env:USERPROFILE "Fragua"))
    foreach ($p in $personales) { if ($p -and $limpia -eq (Ruta-Larga $p)) { return "guarda muchas cosas tuyas. Usa una carpeta solo para este proyecto." } }
    foreach ($p in @($env:SystemRoot, $env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:ProgramData, $PSScriptRoot)) {
        if ($p -and ("$limpia\").StartsWith((Ruta-Larga $p) + "\", [StringComparison]::OrdinalIgnoreCase)) { return "es de Windows, de un programa o de este instalador." }
    }
    if (Test-Path -LiteralPath $limpia -PathType Leaf) { return "es un archivo, no una carpeta." }
    return $null
}

function Pedir-Nombre {
    while ($true) {
        $nombre = Leer "Nombre de la carpeta (solo Intro = mi-proyecto):"
        if ($null -eq $nombre) { return $null }
        if (-not $nombre) { $nombre = "mi-proyecto" }
        if ($nombre.IndexOfAny([IO.Path]::GetInvalidFileNameChars()) -ge 0 -or $nombre -match "^\.+$|\.$|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)" -or $nombre.Length -gt 40) {
            Escribir "Ese nombre no vale: usa letras, números, espacios o guiones, y menos de 40."
            continue
        }
        return Join-Path $env:USERPROFILE "Fragua\$nombre"
    }
}

function Elegir-Con-Ventana {
    try {
        Add-Type -AssemblyName System.Windows.Forms
        $dialogo = New-Object Windows.Forms.FolderBrowserDialog
        $dialogo.Description = "Elige la carpeta de tu proyecto"
        $delante = New-Object Windows.Forms.Form -Property @{ TopMost = $true }
        try { if ($dialogo.ShowDialog($delante) -eq "OK") { return $dialogo.SelectedPath } } finally { $delante.Dispose(); $dialogo.Dispose() }
        return ""
    } catch { return Leer "Escribe la ruta completa de la carpeta:" }
}

function Elegir-Proyecto {
    Paso "3 de 4. La carpeta de tu proyecto"
    if ($Proyecto) {
        $ruta = [IO.Path]::GetFullPath($Proyecto)
        $motivo = Motivo-Carpeta $ruta
        if ($motivo) { Terminar 15 "Esa carpeta no vale: $motivo" @($ruta) }
        return $ruta
    }
    while ($true) {
        Escribir "  1. Crear una carpeta nueva (recomendado)"
        Escribir "  2. Elegir una carpeta que ya tengo"
        $r = Leer "Escribe 1 o 2 y pulsa Intro:"
        if ($null -eq $r) { Terminar 10 "Fragua está instalada, pero no se ha preparado ninguna carpeta." @("Abre otra vez «Instalar Fragua» cuando quieras hacerlo.") }
        $ruta = if ($r -eq "1") { Pedir-Nombre } elseif ($r -eq "2") { Elegir-Con-Ventana } else { "" }
        if (-not $ruta) { continue }
        $ruta = $ruta.TrimEnd("\")
        $motivo = Motivo-Carpeta $ruta
        if ($motivo) { Escribir "Esa carpeta no vale: $motivo" "Yellow"; continue }
        return $ruta
    }
}

# La lista de carpetas preparadas: una por línea, «estado|acceso|carpeta». «|» no puede estar en una ruta de Windows
function Leer-Lista {
    if (-not (Test-Path -LiteralPath $LISTA)) { return @() }
    return @([IO.File]::ReadAllLines($LISTA) | Where-Object { $_ -match "^(lista|a-medias)\|" } | ForEach-Object {
        $p = $_.Split("|"); [pscustomobject]@{ Estado = $p[0]; Acceso = $p[1]; Carpeta = $p[2] }
    })
}

function Anotar([string]$Estado, [string]$Acceso, [string]$Carpeta) {
    $otras = @(Leer-Lista | Where-Object { $_.Carpeta -ne $Carpeta } | ForEach-Object { "$($_.Estado)|$($_.Acceso)|$($_.Carpeta)" })
    New-Item -ItemType Directory -Force -Path $DATOS | Out-Null
    [IO.File]::WriteAllLines($LISTA, [string[]]($otras + "$Estado|$Acceso|$Carpeta"), $SIN_BOM)
}

function Preparar-Proyecto([string]$Prefijo, [string]$Carpeta) {
    $anotada = Leer-Lista | Where-Object { $_.Carpeta -eq $Carpeta } | Select-Object -First 1
    $aMedias = $anotada -and $anotada.Estado -eq "a-medias"
    if ((Test-Path -LiteralPath (Join-Path $Carpeta ".sdd\sdd.config.yaml")) -and -not $aMedias) {
        Bien "Esta carpeta ya estaba preparada. No se cambia nada en ella."
        Escribir "Si has cambiado de versión, pon al día sus archivos: abre el acceso del escritorio y escribe  fragua update"
        return
    }
    if (Test-Path -LiteralPath $Carpeta) {
        $cosas = @(Get-ChildItem -LiteralPath $Carpeta -Force)
        if ($cosas.Count -gt 0 -and -not $aMedias) {
            Escribir "En $Carpeta ya hay $($cosas.Count) archivos o carpetas."
            Escribir "Fragua añade los suyos y no borra los tuyos. Si ya tienes archivos de configuración de tu asistente"
            Escribir "o de Git, puede añadirles líneas. Si no tienes copia de lo que hay, haz una antes."
            if (-not (Confirmar "¿Preparo esta carpeta?")) { Terminar 10 "No se ha tocado esa carpeta. Fragua sí está instalada." @("Abre otra vez «Instalar Fragua» para elegir otra.") }
        }
    } else {
        try { New-Item -ItemType Directory -Force -Path $Carpeta | Out-Null } catch { Terminar 15 "No se pudo crear la carpeta $Carpeta" @("Qué hacer: abre otra vez «Instalar Fragua» y elige otro sitio.") }
    }
    if ($Carpeta.Length -gt 80) { Escribir "Aviso: la ruta de esta carpeta es larga. Si más adelante algo falla, usa una con menos niveles." "Yellow" }
    Anotar "a-medias" $(if ($anotada) { $anotada.Acceso } else { "" }) $Carpeta
    Escribir "Preparando $Carpeta. Si te pregunta algo, escribe el número y pulsa Intro."
    Ejecutar-Fragua $Prefijo $Carpeta @("init")
    if ($LASTEXITCODE -ne 0) {
        Terminar 16 "La carpeta no quedó preparada del todo." @("Los mensajes de arriba dicen qué faltó.", "Qué hacer: abre otra vez «Instalar Fragua» y elige la misma carpeta; continuará donde se quedó.", "Carpeta: $Carpeta")
    }
}

# ── El acceso del escritorio ─────────────────────────────────────────────

# La carpeta a la que lleva un acceso hecho por este instalador, o $null si no es suyo
function Destino-Del-Acceso($Consola, [string]$Ruta) {
    try {
        $a = $Consola.CreateShortcut($Ruta)
        if ($a.Arguments -like "*abrir-proyecto.cmd*") { return $a.WorkingDirectory }
    } catch { }
    return $null
}

# La ruta del acceso, o $null si no se pudo dejar
function Dejar-Acceso([string]$Prefijo, [string]$Carpeta) {
    $sitio = if ($Escritorio) { $Escritorio } else { [Environment]::GetFolderPath("Desktop") }
    try {
        New-Item -ItemType Directory -Force -Path $DATOS | Out-Null
        $abridor = Join-Path $DATOS "abrir-proyecto.cmd"
        Copy-Item -LiteralPath (Join-Path $PSScriptRoot "abrir-proyecto.cmd") -Destination $abridor -Force
        $consola = New-Object -ComObject WScript.Shell
        $base = "Fragua - " + (Split-Path $Carpeta -Leaf)
        $n = 1
        do {
            $ruta = Join-Path $sitio $(if ($n -eq 1) { "$base.lnk" } else { "$base ($n).lnk" })
            $libre = -not (Test-Path -LiteralPath $ruta) -or ((Destino-Del-Acceso $consola $ruta) -eq $Carpeta)
            $n++
        } until ($libre)
        $acceso = $consola.CreateShortcut($ruta)
        $acceso.TargetPath = Join-Path $env:SystemRoot "System32\cmd.exe"
        $acceso.Arguments = "/k `"`"$abridor`" `"$Prefijo`" `"$Carpeta`"`""
        $acceso.WorkingDirectory = $Carpeta
        $acceso.Description = "Abre la carpeta del proyecto y el siguiente paso de Fragua"
        $acceso.Save()
        # Windows guarda mal algunos alfabetos en un acceso: se vuelve a leer antes de darlo por bueno
        if ((Destino-Del-Acceso $consola $ruta) -ne $Carpeta) { Remove-Item -LiteralPath $ruta -Force -Confirm:$false; return $null }
        return $ruta
    } catch { return $null }
}

# ── Los dos recorridos ───────────────────────────────────────────────────

function Instalar {
    Write-Host ""
    Escribir "INSTALAR FRAGUA" "Cyan"
    Escribir "Fragua es experimental: no la uses con trabajo que no puedas perder."
    Escribir ""
    Escribir "Se hará esto, y podrás parar en cada paso:"
    Escribir "  1. Comprobar que tienes Node.js, el programa que Fragua necesita."
    Escribir "  2. Instalar Fragua solo para tu usuario, sin permisos de administrador."
    Escribir "  3. Preparar una carpeta para tu proyecto."
    Escribir "  4. Dejar un acceso en el escritorio para abrirla."
    Escribir "No cambia la seguridad de tu equipo."
    Escribir ""
    if (-not (Confirmar "¿Empezamos?")) { Terminar 10 "No se ha hecho nada." }

    $script:Node = Asegurar-Node
    $script:NpmCli = Buscar-Npm
    $prefijo = Buscar-Prefijo
    $enElPath = @($env:Path -split ";" | Where-Object { $_.TrimEnd("\") -eq $prefijo.TrimEnd("\") }).Count -gt 0
    $version = Instalar-Fragua $prefijo
    # Solo para lo que se lance desde esta ventana
    $env:Path = "$prefijo;$env:Path"

    $carpeta = Elegir-Proyecto
    Preparar-Proyecto $prefijo $carpeta

    Paso "4 de 4. El acceso del escritorio"
    $acceso = Dejar-Acceso $prefijo $carpeta
    Anotar "lista" "$acceso" $carpeta
    $lineas = @("Tu carpeta: $carpeta")
    if ($acceso) {
        Bien "Hecho: $acceso"
        $lineas += "Para seguir: doble clic en «$([IO.Path]::GetFileNameWithoutExtension($acceso))», en tu escritorio. Abre la carpeta y te dice el siguiente paso."
    } else {
        Escribir "No se pudo dejar el acceso. No impide usar Fragua." "Yellow"
        $orden = if ($enElPath) { 'fragua' } else { '"' + $prefijo + '\fragua.cmd"' }
        $lineas += "Para seguir: abre esa carpeta en el Explorador, escribe  cmd  en la barra de direcciones, pulsa Intro y escribe  $orden"
    }
    if (-not (Buscar-Orden "claude") -and -not (Buscar-Orden "codex")) {
        $lineas += "Te falta un asistente de código, que es con quien hablarás: Claude Code o Codex, con tu cuenta. No los encuentro en este equipo; si usas uno desde un editor, ya lo tienes."
    }
    if (-not $enElPath) {
        $lineas += "Aviso: Windows no encuentra la orden  fragua  fuera de ese acceso, y tu asistente puede necesitarla."
        $lineas += "  Quien te ayude puede añadir esta carpeta al PATH de tu usuario: $prefijo"
    }
    $lineas += "Para quitarla algún día: «Desinstalar Fragua», en la carpeta de este instalador."
    Terminar 0 "Listo. Fragua $version está instalada." $lineas
}

function Desinstalar-Todo {
    Write-Host ""
    Escribir "QUITAR FRAGUA" "Cyan"
    Escribir "Se quita Fragua de tu usuario. Tus proyectos y tus archivos no se borran."
    Escribir "Node.js se queda, porque otros programas pueden usarlo. Si no lo quieres: Configuración > Aplicaciones."
    Escribir ""
    if (-not (Confirmar "¿Empezamos?")) { Terminar 10 "No se ha quitado nada." }
    $script:Node = Leer-Node
    if (-not $script:Node) { Terminar 11 "No encuentro Node.js, que hace falta para quitar Fragua bien." @("Qué hacer: instálalo desde $PAGINA_NODE y repite.") }
    $script:NpmCli = Buscar-Npm
    $prefijo = Buscar-Prefijo
    $instalada = Leer-Instalada $prefijo
    $proyectos = @(Leer-Lista)

    if ($instalada) {
        foreach ($p in $proyectos) {
            if (-not (Test-Path -LiteralPath $p.Carpeta)) { continue }
            Paso "Carpeta $($p.Carpeta)"
            Escribir "Fragua puso aquí archivos para tu asistente. Se pueden quitar; lo tuyo y la carpeta .sdd se quedan."
            if (Confirmar "¿Los quito de esta carpeta?") {
                Ejecutar-Fragua $prefijo $p.Carpeta @("desinstalar", "--confirmar")
                if ($LASTEXITCODE -ne 0) { Escribir "No se quitaron. La carpeta se queda como estaba o como dicen los mensajes de arriba." "Yellow" }
            }
        }
        if (-not (Confirmar "Último paso. ¿Quito Fragua $instalada de tu usuario?")) { Terminar 10 "Fragua sigue instalada." }
        $r = Ejecutar-Npm @("uninstall", "--global", "--prefix", $prefijo, "fragua", "--json", "--no-audit", "--no-fund")
        if ($r.Codigo -ne 0 -or (Leer-Instalada $prefijo)) { Explicar-Fallo $r 14 "No se pudo quitar Fragua." }
    }

    # Solo los accesos que dejó este instalador y siguen siendo suyos
    if ($proyectos.Count) {
        $consola = New-Object -ComObject WScript.Shell
        foreach ($p in $proyectos) {
            if ($p.Acceso -and (Test-Path -LiteralPath $p.Acceso) -and (Destino-Del-Acceso $consola $p.Acceso)) { Remove-Item -LiteralPath $p.Acceso -Force -Confirm:$false }
        }
    }
    foreach ($a in @($LISTA, $REGISTRO, (Join-Path $DATOS "abrir-proyecto.cmd"))) { if (Test-Path -LiteralPath $a) { Remove-Item -LiteralPath $a -Force -Confirm:$false } }
    if ((Test-Path -LiteralPath $DATOS) -and -not @(Get-ChildItem -LiteralPath $DATOS -Force).Count) { Remove-Item -LiteralPath $DATOS -Force -Confirm:$false }

    if (-not $instalada) { Terminar 0 "Fragua no estaba instalada en este usuario." }
    $lineas = @()
    if ($proyectos.Count) { $lineas = @("Tus carpetas siguen aquí:") + @($proyectos | ForEach-Object { "  $($_.Carpeta)" }) }
    Terminar 0 "Fragua se ha quitado de tu usuario." $lineas
}

# ── Principio ────────────────────────────────────────────────────────────

$salidaAnterior = [Console]::OutputEncoding
try {
    # Tildes: Node y npm escriben en UTF-8. Solo afecta a esta ventana
    [Console]::OutputEncoding = $SIN_BOM
    # Carpeta de trabajo vacía: npm no lee la configuración de donde se descargó el instalador
    $script:Trabajo = Join-Path ([IO.Path]::GetTempPath()) ("fragua-instalar-" + [guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $script:Trabajo | Out-Null
    Set-Location -LiteralPath $script:Trabajo
    if ($Desinstalar) { Desinstalar-Todo } else { Instalar }
} catch {
    Terminar 19 "Algo ha fallado y el instalador se ha parado." @("Detalle: $($_.Exception.Message) (línea $($_.InvocationInfo.ScriptLineNumber))", "Qué hacer: repite una vez. Si vuelve a pasar, cuéntalo en https://github.com/carlos060798/FORGE/issues")
} finally {
    Limpiar
    [Console]::OutputEncoding = $salidaAnterior
}
