import { preferencias, type Idioma } from '../preferencias';
import { DICIONARIO } from './dicionario';

/* =========================================================
   Tradução do app (pt, en, es), igual à do site.

   A CHAVE é o próprio texto em português: t('Meus pets').
   Texto sem tradução continua em português (nada quebra).
   Nomes de pessoas e pets não estão no dicionário, então aparecem iguais.
   ========================================================= */

export const IDIOMAS: { valor: Idioma; rotulo: string; locale: string }[] = [
  { valor: 'pt', rotulo: 'Português', locale: 'pt-BR' },
  { valor: 'en', rotulo: 'English', locale: 'en-US' },
  { valor: 'es', rotulo: 'Español', locale: 'es-ES' },
];

const cache = new Map<string, string>();
let modelos: { re: RegExp; chave: string }[] | null = null;

function listaModelos() {
  if (!modelos) {
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    modelos = Object.keys(DICIONARIO)
      .filter((k) => /\{\d\}/.test(k))
      .map((chave) => ({ chave, re: new RegExp('^' + chave.split(/\{\d\}/).map(esc).join('(.+?)') + '$', 's') }));
  }
  return modelos;
}

function buscar(texto: string, idioma: 'en' | 'es'): string | null {
  const exato = DICIONARIO[texto];
  if (exato) return exato[idioma];
  if (!/\d|\s/.test(texto) && texto.length < 3) return null;
  for (const { re, chave } of listaModelos()) {
    const m = re.exec(texto);
    if (m) {
      let saida = DICIONARIO[chave][idioma];
      m.slice(1).forEach((v, i) => {
        saida = saida.split(`{${i}}`).join(t(v));
      });
      return saida;
    }
  }
  return null;
}

function traduzir(texto: string, idioma: 'en' | 'es'): string {
  const ck = idioma + '\u0000' + texto;
  const pronto = cache.get(ck);
  if (pronto !== undefined) return pronto;
  let r = buscar(texto, idioma);
  if (r === null) {
    const m = /^([\s·•:,.()\-–—]*)(.*?)([\s·•:,.()\-–—!?]*)$/s.exec(texto);
    if (m && m[2] && m[2] !== texto) {
      const meio = buscar(m[2], idioma);
      if (meio !== null) r = m[1] + meio + m[3];
    }
  }
  const final = r ?? texto;
  if (cache.size > 5000) cache.clear();
  cache.set(ck, final);
  return final;
}

/**
 * Traduz um texto em português para o idioma escolhido.
 * Aceita qualquer valor: o que não for texto volta igual (útil em {t(item.nome)}).
 * Parâmetros: t('Olá, {nome}', { nome }).
 */
export function t<T>(texto: T, params?: Record<string, string | number>): T {
  if (typeof texto !== 'string') return texto;
  const idioma = preferencias().idioma;
  let saida: string = idioma === 'pt' || !texto.trim() ? texto : traduzir(texto, idioma);
  if (params) {
    for (const [k, v] of Object.entries(params)) saida = saida.split(`{${k}}`).join(String(v));
  }
  return saida as unknown as T;
}

/** Locale para datas e números (toLocaleDateString etc.). */
export function locale(): string {
  return IDIOMAS.find((i) => i.valor === preferencias().idioma)?.locale || 'pt-BR';
}
