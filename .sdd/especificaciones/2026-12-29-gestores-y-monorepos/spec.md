# Especificación: las dependencias que se prueban son las del proyecto

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Relacionada con: `2026-10-03-ciclo-verificado` (aislamiento), `2026-12-04-verificar-rojo-verde`, límite C-13 de `docs/PROBLEMAS-CONOCIDOS.md`
> Origen: comparación y brechas del 2026-12-29, brecha 3 de programadores

## 1. Contexto y motivación

El entorno aislado instalaba las dependencias sin mirar más que un archivo de bloqueo. En los demás proyectos instalaba
otras versiones sin decirlo, y podía dar un cambio por demostrado con dependencias que el equipo no usa. Un repositorio
con varios paquetes no se podía comprobar.

## 2. Objetivo

Que lo que se prueba lleve las versiones que el proyecto tiene bloqueadas o, si no es posible, que se diga y no se
afirme nada. Que un repositorio con varios paquetes se compruebe paquete a paquete.

## 3. Requisitos y criterios de aceptación

### Requisito 001: ningún bloqueo se ignora en silencio

- **CA-001-01** Sin archivo de bloqueo no hay aviso; con uno que se respeta, tampoco.
- **CA-001-02** Un archivo de bloqueo que no se puede respetar se nombra, con el motivo, antes de ejecutar nada.
- **CA-001-03** Con varios archivos de bloqueo se usa el del gestor que declara el proyecto y se dice cuáles no se usan.
- **CA-001-04** Sin las versiones bloqueadas, un cambio no sale «demostrado»: el código es distinto de cero y el motivo tiene su propio código.
- **CA-001-05** Un proyecto cuyo bloqueo ya se respetaba da el mismo resultado que antes.

### Requisito 002: instalar con el bloqueo de cada gestor

- **CA-002-01** Un proyecto con bloqueo de cada gestor admitido prueba con las versiones bloqueadas, aunque existan otras más nuevas que también valdrían: un cambio bueno se demuestra y uno malo no.
- **CA-002-02** Cambiar el archivo de bloqueo obliga a preparar de nuevo las dependencias.
- **CA-002-03** Un bloqueo que no concuerda con lo que el proyecto declara no se completa por su cuenta: se detiene o se avisa.

### Requisito 003: preparar no ejecuta nada del proyecto

- **CA-003-01** La configuración del gestor que trae el proyecto (credenciales, programas propios, complementos, forma de construir) no entra en la preparación.
- **CA-003-02** Ningún guion de instalación, del proyecto o de una dependencia, se ejecuta.
- **CA-003-03** Los programas que Fragua añade llevan la versión fija y su huella comprobada antes de usarse.
- **CA-003-04** Las pruebas se siguen ejecutando sin red y con los mismos límites.

### Requisito 004: repositorios con varios paquetes

- **CA-004-01** Cada archivo cambiado se comprueba con las pruebas de su paquete más cercano, con las dependencias de ese paquete y el código actual de los demás.
- **CA-004-02** Si cambian varios paquetes, solo sale «demostrado» si lo están todos; el resultado dice cuál falla.
- **CA-004-03** Un paquete sin pruebas propias se comprueba con las de la raíz.
- **CA-004-04** Se dice qué pruebas no se ejecutaron.
- **CA-004-05** La orden se puede lanzar también desde la carpeta de un paquete.

## 4. Fuera de alcance

- Repositorios con varios paquetes de Python o de Go.
- Compilar los paquetes antes de probarlos.
- Índices y registros privados.

## 5. Límites declarados

- Las dependencias que vienen de git, de una carpeta o con parches propios no se instalan con su bloqueo: se avisa.
- Lo que un paquete solo puede ofrecer compilado (guiones de instalación, código nativo sin binario publicado) no se construye.
