import React, { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme/privateTheme';
import { IDIOMAS, t } from '../i18n';
import {
  definirPreferencias,
  preferencias,
  registrarJanelaPreferencias,
  usePreferencias,
  URL_SITE,
  type Tema,
  type TamanhoTexto,
} from '../preferencias';
import { cor, criarEstilos } from '../preferencias/tema';

const C = theme.colors;
const F = theme.fonts;

const TEMAS: { valor: Tema; rotulo: string; icone: React.ComponentProps<typeof Feather>['name'] }[] = [
  { valor: 'claro', rotulo: 'Claro', icone: 'sun' },
  { valor: 'escuro', rotulo: 'Escuro', icone: 'moon' },
];

const TEXTOS: { valor: TamanhoTexto; rotulo: string }[] = [
  { valor: 'normal', rotulo: 'Normal' },
  { valor: 'grande', rotulo: 'Grande' },
  { valor: 'maior', rotulo: 'Maior' },
];

export function abrirSite(): void {
  void Linking.openURL(URL_SITE);
}

/** Idioma, tema e acessibilidade. Fica fora das telas para não fechar ao trocar o tema. */
export default function PreferenciasModal() {
  usePreferencias();
  const [aberto, setAberto] = useState(false);
  const p = preferencias();

  useEffect(() => {
    registrarJanelaPreferencias(() => setAberto(true));
    return () => registrarJanelaPreferencias(null);
  }, []);

  const Opcao = ({ ativo, rotulo, onPress, icone }: { ativo: boolean; rotulo: string; onPress: () => void; icone?: React.ComponentProps<typeof Feather>['name'] }) => (
    <TouchableOpacity
      style={[styles.opcao, ativo && styles.opcaoAtiva]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="radio"
      accessibilityState={{ selected: ativo }}
    >
      {icone && <Feather name={icone} size={15} color={ativo ? '#FFFFFF' : cor('#183B72')} />}
      <Text style={[styles.opcaoTexto, ativo && styles.opcaoTextoAtivo]}>{rotulo}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={aberto} transparent animationType="slide" onRequestClose={() => setAberto(false)}>
      <Pressable style={styles.fundo} onPress={() => setAberto(false)} accessibilityLabel={t('Fechar')} />
      <View style={styles.janela}>
        <View style={styles.topo}>
          <Text style={styles.titulo} accessibilityRole="header">{t('Preferências')}</Text>
          <TouchableOpacity onPress={() => setAberto(false)} style={styles.fechar} accessibilityLabel={t('Fechar')}>
            <Feather name="x" size={20} color={cor('#183B72')} />
          </TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={styles.conteudo} showsVerticalScrollIndicator={false}>
          <Text style={styles.secao}>{t('Idioma')}</Text>
          <View style={styles.linha}>
            {IDIOMAS.map((i) => (
              <Opcao key={i.valor} ativo={p.idioma === i.valor} rotulo={i.rotulo} onPress={() => definirPreferencias({ idioma: i.valor })} />
            ))}
          </View>

          <Text style={styles.secao}>{t('Tema')}</Text>
          <View style={styles.linha}>
            {TEMAS.map((x) => (
              <Opcao key={x.valor} ativo={p.tema === x.valor} rotulo={t(x.rotulo)} icone={x.icone} onPress={() => definirPreferencias({ tema: x.valor })} />
            ))}
          </View>

          <Text style={styles.secao}>{t('Tamanho do texto')}</Text>
          <View style={styles.linha}>
            {TEXTOS.map((x) => (
              <Opcao key={x.valor} ativo={p.texto === x.valor} rotulo={t(x.rotulo)} onPress={() => definirPreferencias({ texto: x.valor })} />
            ))}
          </View>

          <Text style={styles.secao}>{t('Acessibilidade')}</Text>
          <View style={styles.cartao}>
            <View style={styles.chave}>
              <View style={{ flex: 1 }}>
                <Text style={styles.chaveTitulo}>{t('Alto contraste')}</Text>
                <Text style={styles.chaveTexto}>{t('Textos mais fortes para ler melhor.')}</Text>
              </View>
              <Switch
                value={p.altoContraste}
                onValueChange={(v) => definirPreferencias({ altoContraste: v })}
                trackColor={{ false: '#CBD5E1', true: '#21479B' }}
                thumbColor="#FFFFFF"
                accessibilityLabel={t('Alto contraste')}
              />
            </View>
            <View style={[styles.chave, styles.divisor]}>
              <View style={{ flex: 1 }}>
                <Text style={styles.chaveTitulo}>{t('Reduzir animações')}</Text>
                <Text style={styles.chaveTexto}>{t('Menos movimento na tela.')}</Text>
              </View>
              <Switch
                value={p.reduzirMovimento}
                onValueChange={(v) => definirPreferencias({ reduzirMovimento: v })}
                trackColor={{ false: '#CBD5E1', true: '#21479B' }}
                thumbColor="#FFFFFF"
                accessibilityLabel={t('Reduzir animações')}
              />
            </View>
          </View>

          <TouchableOpacity style={styles.site} onPress={abrirSite} activeOpacity={0.85} accessibilityRole="link">
            <Feather name="globe" size={18} color="#183B72" />
            <Text style={styles.siteTexto}>{t('Abrir o site PetVitaliz')}</Text>
            <Feather name="external-link" size={16} color="#183B72" />
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = criarEstilos({
  fundo: { flex: 1, backgroundColor: 'rgba(11, 22, 40, 0.45)' },
  janela: {
    maxHeight: '85%',
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 16,
  },
  topo: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 4 },
  titulo: { flex: 1, fontSize: 20, fontFamily: F.bold, color: '#183B72' },
  fechar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2FA' },
  conteudo: { paddingHorizontal: 20, paddingBottom: 36 },
  secao: { marginTop: 18, marginBottom: 8, fontSize: 13, fontFamily: F.bold, color: '#52627D', textTransform: 'uppercase', letterSpacing: 0.5 },
  linha: { flexDirection: 'row', gap: 8 },
  opcao: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E1E6F0',
    backgroundColor: '#F6F8FC',
  },
  opcaoAtiva: { backgroundColor: '#21479B', borderColor: '#21479B' },
  opcaoTexto: { fontSize: 14, fontFamily: F.semibold, color: '#183B72' },
  opcaoTextoAtivo: { color: '#FFFFFF' },
  cartao: { borderRadius: 16, borderWidth: 1, borderColor: '#E8EDF5', backgroundColor: '#FFFFFF' },
  chave: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  divisor: { borderTopWidth: 1, borderTopColor: '#EEF1F6' },
  chaveTitulo: { fontSize: 15, fontFamily: F.semibold, color: '#183B72' },
  chaveTexto: { fontSize: 12.5, fontFamily: F.regular, color: '#71809A', marginTop: 2 },
  site: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 22,
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: '#FECA3E',
  },
  siteTexto: { flex: 1, fontSize: 15, fontFamily: F.bold, color: '#183B72' },
}, ['siteTexto']);

/** Botão rápido de tema (lua/sol). Fica no topo das telas. */
export function BotaoTema({ tamanho = 40 }: { tamanho?: number }) {
  usePreferencias();
  const escuro = preferencias().tema === 'escuro';
  return (
    <TouchableOpacity
      onPress={() => definirPreferencias({ tema: escuro ? 'claro' : 'escuro' })}
      style={[estilosBotao.botao, { width: tamanho, height: tamanho, borderRadius: tamanho / 2 }]}
      activeOpacity={0.75}
      accessibilityRole="switch"
      accessibilityState={{ checked: escuro }}
      accessibilityLabel={t(escuro ? 'Usar tema claro' : 'Usar tema escuro')}
    >
      <Feather name={escuro ? 'sun' : 'moon'} size={19} color={escuro ? '#FECA3E' : '#183B72'} />
    </TouchableOpacity>
  );
}

const estilosBotao = criarEstilos({
  botao: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2FA' },
});
