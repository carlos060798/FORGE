// @ts-check
/**
 * publicacion/servicios.js — Pasos para publicar en cada servicio, sacados de su documentación oficial y con el enlace
 * (spec 2026-12-29-volver-y-publicar, RF-006). Fragua no los ejecuta: los da la persona. `comprobado` es cuándo se leyó la página.
 */

/** @typedef {{ nombre: string, para: 'pagina'|'programa', enlace: string, comprobado: string, pasos: string[] }} Servicio */

/** @type {Readonly<Record<string, Servicio>>} */
export const SERVICIOS = Object.freeze({
  netlify: {
    nombre: 'Netlify', para: 'pagina', comprobado: '2026-12-29',
    enlace: 'https://docs.netlify.com/deploy/create-deploys/',
    pasos: [
      'Abre https://app.netlify.com/drop en tu navegador. Mejor con tu cuenta iniciada, para poder cambiar la página después.',
      'Arrastra la carpeta entera a la zona de «Deploy».',
      'Abre la dirección que te da y mírala en el móvil.',
      'Para actualizarla: prepara otra vez la carpeta y arrástrala a la página «Deploys» de ese sitio.',
    ],
  },
  cloudflare: {
    nombre: 'Cloudflare Pages', para: 'pagina', comprobado: '2026-12-29',
    enlace: 'https://developers.cloudflare.com/pages/get-started/direct-upload/',
    pasos: [
      'Entra en tu cuenta de Cloudflare, en «Workers & Pages».',
      'Elige «Create application», «Get started» y «Drag and drop your files».',
      'Ponle nombre, arrastra la carpeta y pulsa «Deploy site». Admite 1000 archivos de hasta 25 MB cada uno.',
      'Un proyecto creado así no se puede conectar después a Git: habría que crear otro.',
    ],
  },
  railway: {
    nombre: 'Railway', para: 'programa', comprobado: '2026-12-29',
    enlace: 'https://docs.railway.com/guides/cli',
    pasos: [
      'Instala su programa de terminal (lo explica el enlace) y entra con: railway login',
      'En una terminal abierta en la carpeta preparada: railway init y después railway up',
      'Pon tus claves en el servicio, no en los archivos: railway variable set NOMBRE=valor',
      'Pide una dirección pública con: railway domain',
    ],
  },
  render: {
    nombre: 'Render', para: 'programa', comprobado: '2026-12-29',
    enlace: 'https://render.com/docs/deploy-node-express-app',
    pasos: [
      'Render parte de un repositorio de Git: sube a uno tuyo el contenido de la carpeta preparada.',
      'En su panel elige «New > Web Service» y conecta ese repositorio.',
      'Escribe la orden que prepara tu programa («Build Command») y la que lo arranca («Start Command»). En Node suelen ser npm install y npm start.',
      'Cada vez que subas un cambio a esa rama se publica de nuevo.',
    ],
  },
});
