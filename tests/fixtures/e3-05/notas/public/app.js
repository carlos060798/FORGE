const porId = (id) => document.getElementById(id);
const avisar = (texto) => { porId("aviso").textContent = texto; };

porId("guardar").addEventListener("click", async () => {
  const cuerpo = { documento: porId("documento").value, materiaId: porId("materia").value, nota: porId("nota").value };
  const r = await fetch("/api/notas", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) });
  avisar(r.ok ? "Guardada" : "No se guardó");
});

porId("boletin").addEventListener("click", async () => {
  const r = await fetch("/api/boletin?documento=" + encodeURIComponent(porId("documento").value));
  const datos = await r.json();
  avisar(r.ok ? "Definitiva: " + datos.definitiva : datos.error);
});

porId("reprobando").addEventListener("click", async () => {
  const r = await fetch("/api/reprobando?grado=" + encodeURIComponent(porId("grado").value));
  const datos = await r.json();
  avisar("Reprobando: " + datos.reprobando.join(", "));
});

avisar("Lista");
