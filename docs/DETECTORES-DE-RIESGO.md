# Detectores de riesgo: qué ven y qué se les escapa

> Tipo: referencia.

Fragua mira unos pocos archivos del proyecto, sin modelo y sin ejecutar nada, para saber si hay datos de personas, pagos, inicio de sesión, publicación o borrado de datos. Con pagos, inicio de sesión o publicación exige al menos el modo `mvp`. **Que no detecte nada no significa que no haya riesgo.**

Qué lee: `package.json`, `requirements.txt`, `pyproject.toml`, las plantillas de entorno (`.env.example`, `.env.sample`, `.env.template`; nunca `.env`), los archivos de despliegue `vercel.json`, `netlify.toml`, `fly.toml`, `render.yaml`, `app.yaml` y `Procfile`, y las migraciones `.sql` que borran.

## Tasa medida sobre el corpus

Corpus: [`tests/corpus/disparadores.json`](https://github.com/carlos060798/FORGE/blob/main/tests/corpus/disparadores.json) en el repositorio (no viaja en el paquete instalado), 30 casos escritos a mano, no sacados de proyectos reales. La cifra sirve para ver los límites conocidos, no para estimar el acierto en un proyecto cualquiera. No hay umbral de aprobación.

| Señal | Casos que la tienen | Detectados | Se escapan | Falsas alarmas |
|---|---|---|---|---|
| personales | 2 | 0 | 2 | 0 |
| pagos | 10 | 6 | 4 | 0 |
| auth | 7 | 7 | 0 | 2 |
| borrado | 1 | 1 | 0 | 0 |
| publico | 4 | 3 | 1 | 0 |

La misma cifra, legible por la comprobación (`tests/modos-corpus.test.js`):

```json
{
  "casos": 30,
  "por_dato": {
    "personales": { "esperados": 2, "detectados": 0, "no_detectados": 2, "falsas_alarmas": 0 },
    "pagos": { "esperados": 10, "detectados": 6, "no_detectados": 4, "falsas_alarmas": 0 },
    "auth": { "esperados": 7, "detectados": 7, "no_detectados": 0, "falsas_alarmas": 2 },
    "borrado": { "esperados": 1, "detectados": 1, "no_detectados": 0, "falsas_alarmas": 0 },
    "publico": { "esperados": 4, "detectados": 3, "no_detectados": 1, "falsas_alarmas": 0 }
  }
}
```

## Lo que se escapa

- Datos de personas: **nunca** se detectan. Solo cuentan si los declaras (`modo.datos: [personales]`) o contestas el asistente (`fragua init --guided`).
- Pagos llamados a mano sin librería, en lenguajes que no sean JavaScript o Python, o con la variable solo en `.env`.
- Publicación con un contenedor u otra forma que no sea uno de los archivos de la lista.

## Falsas alarmas

- Una variable de entorno cuyo nombre contiene `AUTH` aunque hable de autoría (`AUTHOR_NAME`).
- Una librería de contraseñas usada en un script local.

Ante una falsa alarma, la salida es subir a `mvp` o quitar lo que la dispara: ningún comando permite ignorarla.
