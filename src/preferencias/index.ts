import { useEffect, useState } from 'react';
import { Appearance } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

/* =========================================================
   Preferências do app: idioma, tema e acessibilidade.
   Fica salvo no aparelho (AsyncStorage) e vale para todas as telas.
   ========================================================= */

export type Idioma = 'pt' | 'en' | 'es';
export type Tema = 'sistema' | 'claro' | 'escuro';
export type TamanhoTexto = 'normal' | 'grande' | 'maior';

export type Preferencias = {
  idioma: Idioma;
  tema: Tema;
  texto: TamanhoTexto;
  altoContraste: boolean;
  reduzirMovimento: boolean;
};

const CHAVE = 'petvitaliz.preferencias';

export const ESCALA_TEXTO: Record<TamanhoTexto, number> = { normal: 1, grande: 1.15, maior: 1.3 };

let atual: Preferencias = {
  idioma: 'pt',
  tema: 'claro',
  texto: 'normal',
  altoContraste: false,
  reduzirMovimento: false,
};
let sistemaEscuro = Appearance.getColorScheme() === 'dark';
/** Muda a cada alteração: as telas usam isso para se redesenhar. */
let versao = 0;
const ouvintes = new Set<() => void>();

function avisar() {
  versao++;
  ouvintes.forEach((f) => f());
}

Appearance.addChangeListener(({ colorScheme }) => {
  sistemaEscuro = colorScheme === 'dark';
  if (atual.tema === 'sistema') avisar();
});

export function preferencias(): Preferencias {
  return atual;
}

export function versaoPreferencias(): number {
  return versao;
}

export function temaEscuro(): boolean {
  return atual.tema === 'escuro' || (atual.tema === 'sistema' && sistemaEscuro);
}

export function escalaTexto(): number {
  return ESCALA_TEXTO[atual.texto] ?? 1;
}

export function definirPreferencias(mudancas: Partial<Preferencias>): void {
  atual = { ...atual, ...mudancas };
  avisar();
  AsyncStorage.setItem(CHAVE, JSON.stringify(atual)).catch(() => {});
}

/** Lê o que ficou salvo. Chamar uma vez ao abrir o app. */
export async function carregarPreferencias(): Promise<void> {
  try {
    const salvo = await AsyncStorage.getItem(CHAVE);
    if (salvo) {
      atual = { ...atual, ...JSON.parse(salvo) };
      if (atual.tema !== 'escuro') atual.tema = 'claro'; // só claro ou escuro
      avisar();
    }
  } catch {
    // sem preferências salvas: fica o padrão
  }
}

/** Faz o componente redesenhar quando idioma, tema ou texto mudarem. Devolve a versão atual. */
export function usePreferencias(): number {
  const [, setV] = useState(versao);
  useEffect(() => {
    const f = () => setV(versao);
    ouvintes.add(f);
    return () => {
      ouvintes.delete(f);
    };
  }, []);
  return versao;
}

// ---------- Janela de preferências (aberta de qualquer tela) ----------

let abrirJanela: (() => void) | null = null;

export function registrarJanelaPreferencias(f: (() => void) | null): void {
  abrirJanela = f;
}

export function abrirPreferencias(): void {
  abrirJanela?.();
}

export const URL_SITE = 'https://petvitaliz.vercel.app';
