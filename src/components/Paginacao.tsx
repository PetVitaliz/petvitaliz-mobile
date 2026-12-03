import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme/privateTheme';
import { t } from '../i18n';
import { cor, criarEstilos } from '../preferencias/tema';

export const ITENS_POR_PAGINA = 6;

/** Divide uma lista em páginas de 6. Volta para a página 1 quando a lista muda de tamanho. */
export function usePaginacao<T>(lista: T[], porPagina = ITENS_POR_PAGINA) {
  const [pagina, setPagina] = useState(1);
  const total = Math.max(1, Math.ceil(lista.length / porPagina));
  useEffect(() => {
    if (pagina > total) setPagina(1);
  }, [total]);
  const atual = Math.min(pagina, total);
  return {
    itens: lista.slice((atual - 1) * porPagina, atual * porPagina),
    pagina: atual,
    total,
    setPagina,
  };
}

type Props = { pagina: number; total: number; onChange: (p: number) => void };

/** Anterior · Página X de Y · Próxima. Some quando só há uma página. */
export default function Paginacao({ pagina, total, onChange }: Props) {
  if (total <= 1) return null;
  const Botao = ({ dir, desativado }: { dir: -1 | 1; desativado: boolean }) => (
    <TouchableOpacity
      style={[styles.botao, desativado && styles.desativado]}
      onPress={() => !desativado && onChange(pagina + dir)}
      disabled={desativado}
      accessibilityRole="button"
      accessibilityLabel={t(dir < 0 ? 'Página anterior' : 'Próxima página')}
      activeOpacity={0.75}
    >
      <Feather name={dir < 0 ? 'chevron-left' : 'chevron-right'} size={18} color={cor(theme.colors.navy)} />
    </TouchableOpacity>
  );
  return (
    <View style={styles.barra}>
      <Botao dir={-1} desativado={pagina <= 1} />
      <Text style={styles.texto}>{t('Página {0} de {1}', { 0: pagina, 1: total })}</Text>
      <Botao dir={1} desativado={pagina >= total} />
    </View>
  );
}

const styles = criarEstilos({
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginTop: 6, marginBottom: 10 },
  botao: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E8EDF5',
  },
  desativado: { opacity: 0.4 },
  texto: { fontSize: 14, fontFamily: theme.fonts.semibold, color: '#52627D' },
});
