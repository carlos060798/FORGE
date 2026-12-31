// Anota cada acceso a un `.sdd` que esté dentro de una copia de trabajo (tests/copia-de-trabajo.test.js). Se carga con --require.
const fs = require("node:fs");
const { syncBuiltinESMExports } = require("node:module");
const destino = process.env.ESPIA_SDD;
const anotar = fs.appendFileSync;
for (const nombre of ["readFileSync", "openSync", "readdirSync", "writeFileSync", "mkdirSync"]) {
  const original = fs[nombre];
  fs[nombre] = function espiada(ruta, ...resto) {
    const r = String(ruta).replaceAll("\\", "/");
    // Las versiones de `fragua volver` de la copia son suyas; staging es la copia de las pruebas, dentro del proyecto
    if (destino && /\/copias\/[0-9a-f]{8}\/c\/(?:.*\/)?\.sdd(?:\/|$)/.test(r) && !/\/\.sdd\/versiones(?:\/|$)/.test(r)) anotar(destino, `${nombre} ${r}\n`);
    return original.call(this, ruta, ...resto);
  };
}
syncBuiltinESMExports();
