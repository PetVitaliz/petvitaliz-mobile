import React from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme/privateTheme';
import { IconMC } from './AppIcon';
import { t } from '../i18n';
import { irPara } from '../navigation/atalhos';
import { cor, criarEstilos } from '../preferencias/tema';

/** Abas no topo de "Meus pets": a lista de pets e os benefícios do plano. */
export default function AbasMeusPets({ atual }: { atual: 'pets' | 'beneficios' }) {
  const abas: { id: 'pets' | 'beneficios'; rotulo: string; icone: React.ComponentProps<typeof Feather>['name'] }[] = [
    { id: 'pets', rotulo: 'Meus pets', icone: 'heart' }, // ícone trocado pela pata abaixo
    { id: 'beneficios', rotulo: 'Benefícios', icone: 'gift' },
  ];
  return (
    <View style={styles.abas} accessibilityRole="tablist">
      {abas.map((aba) => {
        const ativa = aba.id === atual;
        return (
          <TouchableOpacity
            key={aba.id}
            style={[styles.aba, ativa && styles.abaAtiva]}
            onPress={() => !ativa && irPara(aba.id)}
            activeOpacity={0.8}
            accessibilityRole="tab"
            accessibilityState={{ selected: ativa }}
          >
            {aba.id === 'pets' ? (
              <IconMC name={ativa ? 'paw' : 'paw-outline'} size={17} color={ativa ? '#FFFFFF' : cor(theme.colors.muted)} />
            ) : (
              <Feather name={aba.icone} size={15} color={ativa ? '#FFFFFF' : cor(theme.colors.muted)} />
            )}
            <Text style={[styles.abaTexto, ativa && styles.abaTextoAtiva]}>{t(aba.rotulo)}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = criarEstilos({
  abas: {
    flexDirection: 'row',
    gap: 6,
    marginHorizontal: 18,
    marginTop: 12,
    marginBottom: 4,
    padding: 4,
    borderRadius: 14,
    backgroundColor: theme.colors.divider,
  },
  aba: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    borderRadius: 11,
  },
  abaAtiva: { backgroundColor: '#183C98' },
  abaTexto: { fontSize: 14, fontFamily: theme.fonts.semibold, color: theme.colors.muted },
  abaTextoAtiva: { color: '#FFFFFF', fontFamily: theme.fonts.bold },
});
