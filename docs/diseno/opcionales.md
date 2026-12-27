# Herramientas de diseño opcionales

> Tipo: Guía

Fragua no instala ni ejecuta nada de esto. Son herramientas de terceros que puedes añadir tú si te sirven, con su propia licencia.

| Herramienta | Para qué | A tener en cuenta |
|---|---|---|
| [Modern Web Guidance](https://github.com/GoogleChrome/modern-web-guidance) | Guías de desarrollo web más amplias que `web-moderna` | Se instala aparte; su instalación usa el gestor de paquetes de Node (necesita Node 22) y descarga de internet |
| [excalidraw-mcp](https://github.com/excalidraw/excalidraw-mcp) | Dibujar diagramas a mano alzada desde el asistente | Los flujos de Fragua son texto Mermaid y no lo necesitan |
| [gitleaks](https://github.com/gitleaks/gitleaks) | Buscar secretos en el historial | La revisión sin modelo solo mira los archivos que se le dan |
| [osv-scanner](https://github.com/google/osv-scanner) | Dependencias con fallos conocidos | Sin una herramienta así, las dependencias quedan «no comprobado» |
