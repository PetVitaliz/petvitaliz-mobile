import { corDoTema } from '../preferencias/tema';

const coresClaras = { primary: '#32489F', primaryDark: '#253779', background: '#F5F7FC', white: '#FFFFFF', text: '#242B3A', muted: '#707583', border: '#DDE2ED', paleBlue: '#EAF0FF', green: '#2E8B70', orange: '#F2B45D' };

// Fundos usam a conversão de fundo no tema escuro; o resto, a de texto/ícone.
const FUNDOS = new Set(['background', 'white', 'border', 'paleBlue']);

/** Cada cor devolve a versão do tema atual (claro ou escuro). */
export const colors = {} as typeof coresClaras;
(Object.keys(coresClaras) as (keyof typeof coresClaras)[]).forEach((k) => {
  Object.defineProperty(colors, k, { enumerable: true, get: () => corDoTema(coresClaras[k], !FUNDOS.has(k)) });
});
