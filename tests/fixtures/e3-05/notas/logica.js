/** Promedio con un decimal. */
export const definitiva = (notas) => Math.round((notas.reduce((a, b) => a + b, 0) / notas.length) * 10) / 10;
