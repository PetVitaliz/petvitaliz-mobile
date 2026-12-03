/* Atalhos de navegação usados pela barra inferior e pelas abas de "Meus pets".
   O AppNavigator registra o que cada atalho faz. */

export type Atalho =
  | 'pets'
  | 'beneficios'
  | 'consultas'
  | 'planos'
  | 'servicos'
  | 'entrar'
  | 'cadastro'
  | 'senha';

const destinos: Partial<Record<Atalho, () => void>> = {};

export function registrarAtalho(atalho: Atalho, acao: () => void): void {
  destinos[atalho] = acao;
}

export function irPara(atalho: Atalho): void {
  destinos[atalho]?.();
}
