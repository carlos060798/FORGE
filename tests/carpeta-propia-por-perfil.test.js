// @ts-check
/**
 * Spec 2026-12-06-herramienta-solo-como-dato, CA-004-04: las raíces de escritura y la carpeta propia de una herramienta con registro por
 * plantilla salen de su perfil (`global.base`, `copiaDelGuardian`), sin suponer que hay una sola ni que se llama `.claude`.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

import { PERFILES, perfilesQue } from "../core/enrutador/perfiles.js";
import { CARPETAS_GLOBALES_ENLAZABLES, PROYECTO, carpetaPropiaDe, fijarRaices, raices } from "../cli/comandos/comun.js";

const conPlantilla = perfilesQue((p) => p.registro === "plantilla").map((c) => PERFILES[c]);

describe("carpetaPropiaDe: la carpeta donde una herramienta con plantilla concentra lo suyo", () => {
  test("en el proyecto sale de la carpeta de su copia del guardián; en lo global, de su carpeta personal", () => {
    fijarRaices({ global: false });
    for (const p of conPlantilla) {
      assert.equal(carpetaPropiaDe(p, false), join(PROYECTO, ...p.copiaDelGuardian.split("/").slice(0, 1)), p.clave);
      assert.equal(carpetaPropiaDe(p, true), join(homedir(), ...String(p.global.base).replace(/^~\//, "").split("/")), p.clave);
    }
  });
  test("para Claude Code sigue siendo `.claude`", () => {
    fijarRaices({ global: false });
    assert.equal(carpetaPropiaDe(PERFILES.claude, false), join(PROYECTO, ".claude"));
    assert.equal(carpetaPropiaDe(PERFILES.claude, true), join(homedir(), ".claude"));
  });
});

describe("fijarRaices: una raíz personal por cada herramienta con plantilla que admite lo global", () => {
  test("en el proyecto, solo la raíz del proyecto, y devuelve la carpeta propia del proyecto", () => {
    const devuelta = fijarRaices({ global: false });
    assert.equal(raices?.length, 1);
    assert.equal(devuelta, carpetaPropiaDe(conPlantilla[0], false));
  });
  test("con --global añade la carpeta personal de cada una, con las uniones que ya eran suyas", () => {
    const devuelta = fijarRaices({ global: true });
    const esperadas = conPlantilla.filter((p) => p.global.admitido && p.global.base).map((p) => carpetaPropiaDe(p, true));
    assert.deepEqual(raices?.slice(1).map((r) => r.raiz), esperadas);
    for (const r of raices?.slice(1) ?? []) assert.deepEqual(r.enlacesPermitidos, CARPETAS_GLOBALES_ENLAZABLES.map((d) => join(r.raiz, d)));
    assert.equal(resolve(devuelta), resolve(carpetaPropiaDe(conPlantilla[0], true)));
  });
});
