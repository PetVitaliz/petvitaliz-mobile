import { escalaTexto, preferencias, temaEscuro, versaoPreferencias } from './index';

/* =========================================================
   Tema escuro com as cores da PetVitaliz, sem reescrever as telas.

   Cada tela continua declarando as cores claras de sempre. Na hora de desenhar,
   criarEstilos() converte:
   - fundos claros  -> azul-marinho da marca
   - textos escuros -> branco azulado
   - cores da marca (amarelo, azul dos botões, verde-água) -> ficam iguais
   e aplica o tamanho de texto escolhido nas preferências.
   ========================================================= */

const MARINHO = 217 / 360; // matiz do azul PetVitaliz (#183B72)

type Rgba = { r: number; g: number; b: number; a: number };

function lerCor(c: string): Rgba | null {
  const s = c.trim().toLowerCase();
  if (s === 'white') return { r: 1, g: 1, b: 1, a: 1 };
  if (s === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  if (s.startsWith('#')) {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((x) => x + x).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    const n = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
    return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) : 1 };
  }
  const m = s.match(/^rgba?\(([^)]+)\)$/);
  if (m) {
    const p = m[1].split(',').map((x) => parseFloat(x));
    if (p.length < 3 || p.some((x) => isNaN(x))) return null;
    return { r: p[0] / 255, g: p[1] / 255, b: p[2] / 255, a: p.length > 3 ? p[3] : 1 };
  }
  return null;
}

function paraHsl({ r, g, b }: Rgba) {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: h / 6, s, l };
}

function deHsl(h: number, s: number, l: number) {
  if (s === 0) return { r: l, g: l, b: l };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return { r: f(h + 1 / 3), g: f(h), b: f(h - 1 / 3) };
}

function escrever(r: number, g: number, b: number, a: number): string {
  const c = (x: number) => Math.max(0, Math.min(255, Math.round(x * 255)));
  if (a >= 0.999) return '#' + [r, g, b].map((x) => c(x).toString(16).padStart(2, '0')).join('');
  return `rgba(${c(r)}, ${c(g)}, ${c(b)}, ${Math.round(a * 1000) / 1000})`;
}

const cache = new Map<string, string>();

/** Converte uma cor do tema claro para o escuro. `texto` = cor de letra/ícone. */
export function corEscura(cor: string, texto: boolean): string {
  const chave = (texto ? 't' : 'f') + cor;
  const pronto = cache.get(chave);
  if (pronto) return pronto;
  const rgba = lerCor(cor);
  let saida = cor;
  if (rgba) {
    const { h, s, l } = paraHsl(rgba);
    let nh = h;
    let ns = s;
    let nl = l;
    let manter = false;
    if (rgba.a < 0.5 && l < 0.3) manter = true; // sombras
    else if (!texto && (l < 0.35 || (l <= 0.68 && s >= 0.3))) manter = true; // fundos escuros ou da marca
    else if (texto && s >= 0.3 && l >= 0.45 && l <= 0.78) manter = true; // texto colorido legível
    else if (texto) {
      if (l > 0.6) manter = true;
      else {
        nh = MARINHO;
        nl = 0.93 - l * 0.35;
        ns = 0.55;
      }
    } else if (l > 0.68) {
      // fundos claros e tons pastéis viram azul-marinho
      const verdeOuVermelho = h < 0.04 || (h > 0.25 && h < 0.45) || h > 0.92;
      if (s < 0.25 || !verdeOuVermelho) {
        nh = MARINHO;
        ns = 0.55;
        nl = 0.09 + (1 - l) * 0.45;
      } else {
        ns = 0.45;
        nl = 0.14;
      }
    } else {
      nh = MARINHO;
      ns = 0.45;
      nl = 0.22 + (0.78 - l) * 0.1;
    }
    if (!manter) {
      const { r, g, b } = deHsl(nh, ns, Math.max(0, Math.min(1, nl)));
      saida = escrever(r, g, b, rgba.a);
    }
  }
  cache.set(chave, saida);
  return saida;
}

// As telas declaram os estilos quando o app carrega. Até o app começar a desenhar,
// as cores do tema devolvem o valor claro original, e criarEstilos converte depois.
let telasProntas = false;

/** Chamado quando o app começa a desenhar (depois de todos os estilos declarados). */
export function liberarTema(): void {
  telasProntas = true;
}

/**
 * Cor do tema (theme.colors.x): sempre a original (clara).
 * Quem converte para o escuro é criarEstilos/ajustarEstilo/cor() na hora de desenhar,
 * assim a cor nunca é convertida duas vezes (nem depois de recarregar uma tela).
 */
export function corDoTema(c: string, _texto: boolean): string {
  return c;
}

/** Cor pronta para usar direto num componente (ex.: <Feather color={cor('#183B72')} />). */
export function cor(c: string, texto = true): string {
  return temaEscuro() ? corEscura(c, texto) : c;
}

const CHAVES_TEXTO = new Set(['color', 'tintColor', 'textDecorationColor', 'placeholderTextColor', 'textShadowColor']);
const CHAVES_FUNDO = new Set([
  'backgroundColor', 'borderColor', 'borderTopColor', 'borderBottomColor', 'borderLeftColor',
  'borderRightColor', 'borderStartColor', 'borderEndColor', 'overlayColor',
]);
const CHAVES_FONTE = new Set(['fontSize', 'lineHeight']);

function fundoDaMarca(bg: unknown): boolean {
  if (typeof bg !== 'string') return false;
  const rgba = lerCor(bg);
  if (!rgba || rgba.a < 0.5) return false;
  const { s, l } = paraHsl(rgba);
  return s >= 0.3 && l >= 0.35 && l <= 0.68; // amarelo, azul dos botões, verde-água
}

/** Ajusta um estilo (objeto) ao tema e ao tamanho de texto atuais. */
export function ajustarEstilo<T>(estilo: T, sobreAmarelo = false): T {
  if (!estilo || typeof estilo !== 'object' || Array.isArray(estilo)) return estilo;
  const escuro = temaEscuro();
  const escala = escalaTexto();
  const contraste = preferencias().altoContraste;
  if (!escuro && escala === 1 && !contraste) return estilo;
  const o = estilo as Record<string, unknown>;
  // Texto em cima de fundo da marca (ex.: botão amarelo) fica com a cor original: azul no amarelo
  const manterTexto = sobreAmarelo || fundoDaMarca(o.backgroundColor);
  const saida: Record<string, unknown> = {};
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'string' && escuro && CHAVES_TEXTO.has(k)) saida[k] = manterTexto ? v : corEscura(v, true);
    else if (typeof v === 'string' && escuro && CHAVES_FUNDO.has(k)) saida[k] = corEscura(v, false);
    else if (typeof v === 'number' && CHAVES_FONTE.has(k) && escala !== 1) saida[k] = Math.round(v * escala);
    else saida[k] = v;
  }
  if (contraste && typeof saida.color === 'string' && !manterTexto) {
    // Alto contraste: textos no extremo (branco no escuro, marinho no claro)
    const rgba = lerCor(saida.color as string);
    if (rgba && paraHsl(rgba).s < 0.5) saida.color = escuro ? '#FFFFFF' : '#0B1F45';
  }
  return saida as T;
}

// Abas, filtros e opções selecionadas (tabActive, pillSelected...): no escuro o fundo claro
// viraria quase igual ao resto. Aqui eles ganham o azul da marca com texto branco.
const ATIVO = /(Active|Selected|Ativ[oa]|Selecionad[oa]|On)$/;
const AZUL_ATIVO = '#21479B';

function destacarAtivo(original: Record<string, unknown>, pronto: any, chave: string) {
  const saida = { ...pronto };
  const bg = original.backgroundColor;
  if (typeof bg === 'string') {
    const rgba = lerCor(bg);
    // fundo claro/neutro no tema claro (branco, cinza, azul bem claro) -> azul da marca
    const hsl = rgba && paraHsl(rgba);
    if (hsl && hsl.l > 0.68 && (hsl.s < 0.25 || (hsl.h > 0.5 && hsl.h < 0.75))) saida.backgroundColor = AZUL_ATIVO;
  }
  if (/Text|Label|Title|Texto|Rotulo/i.test(chave) && typeof original.color === 'string') {
    const rgba = lerCor(original.color);
    if (rgba && paraHsl(rgba).l < 0.6) saida.color = '#FFFFFF';
  }
  return saida;
}

/**
 * Substitui StyleSheet.create: mesma forma de uso (styles.algumaCoisa),
 * mas cada estilo é recalculado quando o tema ou o tamanho do texto mudam.
 * `textosSobreAmarelo`: estilos de texto usados dentro de botões amarelos (mantêm o azul).
 */
export function criarEstilos<T extends Record<string, any>>(estilos: T, textosSobreAmarelo: string[] = []): T {
  const sobreAmarelo = new Set(textosSobreAmarelo);
  let versaoCache = -1;
  let prontos: Record<string, unknown> = {};
  return new Proxy(estilos, {
    get(alvo, chave: string | symbol) {
      const original = (alvo as any)[chave];
      if (typeof chave !== 'string' || !original || typeof original !== 'object') return original;
      const v = versaoPreferencias();
      if (v !== versaoCache) {
        versaoCache = v;
        prontos = {};
      }
      if (!(chave in prontos)) {
        let pronto = ajustarEstilo(original, sobreAmarelo.has(chave));
        if (temaEscuro() && ATIVO.test(chave)) pronto = destacarAtivo(original, pronto, chave);
        prontos[chave] = pronto;
      }
      return prontos[chave];
    },
  }) as T;
}
