import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { theme } from '../theme/privateTheme';
import PetAvatar from './PetAvatar';
import {
  ROTULO_OCORRENCIA,
  baixarProntuarioPdf,
  dataBR,
  dataHoraBR,
  listarProntuarios,
  temRegistro,
  type DadosPdfPet,
  type Prontuario,
} from '../services/prontuario';

/* =========================================================
   Prontuário do pet (igual ao "Ver prontuário completo" do site).
   - Com petId: todas as consultas do pet, em linha do tempo.
   - Com consultaId: só aquela consulta (histórico de Consultas).
   Botão "Baixar PDF" gera o arquivo e abre o compartilhar do celular.
   ========================================================= */

type Props = {
  visible: boolean;
  onClose: () => void;
  pet: DadosPdfPet & { id?: string; avatar?: string | null };
  consultaId?: string; // mostra só esta consulta
};

const C = theme.colors;
const F = theme.fonts;

const CORES_OCORRENCIA = {
  antecipada: { borda: '#5D6ED3', fundo: '#EEF1FF' },
  reagendada: { borda: '#6B46C1', fundo: '#F4EFFD' },
  cancelada: { borda: '#D64545', fundo: '#FDEEEE' },
} as const;

export default function ProntuarioModal({ visible, onClose, pet, consultaId }: Props) {
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [lista, setLista] = useState<Prontuario[]>([]);
  const [gerandoPdf, setGerandoPdf] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let ativo = true;
    setCarregando(true);
    setErro('');
    listarProntuarios()
      .then((todos) => {
        if (!ativo) return;
        const nome = pet.nome.trim().toLowerCase();
        const filtrados = todos.filter((p) => {
          if (!temRegistro(p)) return false;
          if (consultaId) return String(p.idConsulta) === consultaId;
          if (pet.id && p.idPet != null) return String(p.idPet) === pet.id;
          return p.pet.trim().toLowerCase() === nome;
        });
        setLista(filtrados);
      })
      .catch((e: any) => ativo && setErro(e?.message || 'Não foi possível carregar o prontuário.'))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [visible, consultaId, pet.id, pet.nome]);

  const baixarPdf = async () => {
    if (!lista.length || gerandoPdf) return;
    setGerandoPdf(true);
    try {
      await baixarProntuarioPdf(pet, lista);
    } catch (e: any) {
      Alert.alert('Não foi possível gerar o PDF', e?.message || 'Tente novamente.');
    } finally {
      setGerandoPdf(false);
    }
  };

  const subtitulo = [pet.especie, pet.sexo, pet.idade, pet.peso].filter(Boolean).join(' · ');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.tela, Platform.OS === 'android' && styles.telaAndroid]}>
        {/* Topo */}
        <View style={styles.topo}>
          <PetAvatar species={pet.especie} avatar={pet.avatar} size={46} />
          <View style={{ flex: 1 }}>
            <Text style={styles.titulo} numberOfLines={1}>
              {consultaId ? 'Prontuário da consulta' : `Prontuário de ${pet.nome}`}
            </Text>
            {!!subtitulo && <Text style={styles.subtitulo} numberOfLines={1}>{consultaId ? pet.nome : subtitulo}</Text>}
          </View>
          <TouchableOpacity style={styles.fechar} onPress={onClose} accessibilityLabel="Fechar" activeOpacity={0.7}>
            <Feather name="x" size={20} color={C.navy} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.conteudo} showsVerticalScrollIndicator={false}>
          {carregando ? (
            <View style={styles.centro}>
              <ActivityIndicator color={C.primary} />
              <Text style={styles.textoSuave}>Carregando prontuário…</Text>
            </View>
          ) : erro ? (
            <View style={styles.vazio}>
              <Feather name="alert-circle" size={30} color={C.danger} />
              <Text style={styles.vazioTitulo}>Algo deu errado</Text>
              <Text style={styles.vazioTexto}>{erro}</Text>
            </View>
          ) : lista.length === 0 ? (
            <View style={styles.vazio}>
              <View style={styles.vazioIcone}>
                <Feather name="file-text" size={26} color={C.primary} />
              </View>
              <Text style={styles.vazioTitulo}>Nenhum registro ainda</Text>
              <Text style={styles.vazioTexto}>
                {consultaId
                  ? 'O veterinário ainda não registrou anotações nesta consulta.'
                  : 'Depois de cada consulta, as anotações do veterinário aparecem aqui.'}
              </Text>
            </View>
          ) : (
            <View style={styles.linhaTempo}>
              <View style={styles.linhaVertical} />
              {lista.map((p) => (
                <View key={p.idConsulta} style={styles.item}>
                  <View style={styles.ponto} />
                  <View style={styles.card}>
                    <View style={styles.cardTopo}>
                      <Text style={styles.cardData}>{dataBR(p.data)}{p.hora ? ` · ${p.hora}` : ''}</Text>
                      {!!p.veterinario && <Text style={styles.cardVet} numberOfLines={1}>{p.veterinario}</Text>}
                    </View>
                    <Resumo p={p} />
                  </View>
                </View>
              ))}
            </View>
          )}
        </ScrollView>

        {/* Rodapé */}
        <View style={styles.rodape}>
          <TouchableOpacity style={styles.botaoSecundario} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.botaoSecundarioTexto}>Fechar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.botaoPrimario, (!lista.length || gerandoPdf) && styles.botaoDesativado]}
            onPress={baixarPdf}
            disabled={!lista.length || gerandoPdf}
            activeOpacity={0.85}
          >
            {gerandoPdf ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Feather name="download" size={17} color="#FFFFFF" />}
            <Text style={styles.botaoPrimarioTexto}>Baixar PDF</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

/** Anotações de uma consulta (sem o exame físico, que é anotação técnica da equipe). */
function Resumo({ p }: { p: Prontuario }) {
  const campos: [string, string][] = [
    ['Queixa principal', p.queixa],
    ['Diagnóstico', p.diagnostico],
    ['Procedimentos realizados', p.procedimentos],
    ['Prescrição e orientações', p.prescricao],
    ['Observações / retorno', p.observacoes],
  ];
  return (
    <View style={{ gap: 10 }}>
      {p.ocorrencias.map((o, i) => {
        const cor = CORES_OCORRENCIA[o.tipo] ?? CORES_OCORRENCIA.antecipada;
        return (
          <View key={`${o.em}-${i}`} style={[styles.ocorrencia, { borderLeftColor: cor.borda, backgroundColor: cor.fundo }]}>
            <Text style={styles.ocTopo}>
              <Text style={styles.ocTipo}>{ROTULO_OCORRENCIA[o.tipo] ?? o.tipo}</Text>
              {' · '}{dataHoraBR(o.em)}{o.por ? ` · ${o.por}` : ''}
            </Text>
            {!!o.detalhe && <Text style={styles.ocDetalhe}>{o.detalhe}</Text>}
            <Text style={styles.ocMotivo}>“{o.motivo}”</Text>
          </View>
        );
      })}

      {(!!p.peso || !!p.temperatura) && (
        <View style={styles.sinais}>
          {!!p.peso && <Text style={styles.sinal}>Peso: <Text style={styles.sinalValor}>{p.peso} kg</Text></Text>}
          {!!p.temperatura && <Text style={styles.sinal}>Temperatura: <Text style={styles.sinalValor}>{p.temperatura} °C</Text></Text>}
        </View>
      )}

      {campos.filter(([, t]) => !!t).map(([rotulo, t]) => (
        <View key={rotulo}>
          <Text style={styles.campoRotulo}>{rotulo}</Text>
          <Text style={styles.campoTexto}>{t}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: C.background },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: C.card,
    borderBottomWidth: 1,
    borderBottomColor: C.divider,
  },
  titulo: { fontSize: 18, fontFamily: F.bold, color: C.navy },
  subtitulo: { marginTop: 2, fontSize: 13, fontFamily: F.medium, color: C.muted },
  fechar: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primarySoft,
  },
  conteudo: { padding: 18, paddingBottom: 30 },
  centro: { alignItems: 'center', gap: 10, paddingVertical: 50 },
  textoSuave: { fontSize: 13, fontFamily: F.medium, color: C.muted },

  vazio: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 36,
    paddingHorizontal: 20,
    borderRadius: theme.radius.bigCard,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  vazioIcone: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.primarySoft,
    marginBottom: 6,
  },
  vazioTitulo: { fontSize: 16, fontFamily: F.bold, color: C.navy },
  vazioTexto: { fontSize: 13.5, lineHeight: 20, fontFamily: F.regular, color: C.textSecondary, textAlign: 'center' },

  linhaTempo: { paddingLeft: 20 },
  linhaVertical: { position: 'absolute', left: 6, top: 10, bottom: 10, width: 2, borderRadius: 1, backgroundColor: C.border },
  item: { marginBottom: 14 },
  ponto: {
    position: 'absolute',
    left: -20,
    top: 16,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: C.primary,
    borderWidth: 3,
    borderColor: '#FFFFFF',
  },
  card: {
    padding: 14,
    borderRadius: theme.radius.card,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  cardTopo: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.divider,
  },
  cardData: { fontSize: 15, fontFamily: F.bold, color: C.navy },
  cardVet: { flexShrink: 1, fontSize: 12.5, fontFamily: F.medium, color: C.muted },

  ocorrencia: { paddingVertical: 8, paddingHorizontal: 12, borderLeftWidth: 3, borderRadius: 10 },
  ocTopo: { fontSize: 12, fontFamily: F.medium, color: C.textSecondary },
  ocTipo: { fontFamily: F.bold, color: C.navy },
  ocDetalhe: { marginTop: 2, fontSize: 12, fontFamily: F.regular, color: C.textSecondary },
  ocMotivo: { marginTop: 3, fontSize: 13, fontFamily: F.medium, fontStyle: 'italic', color: C.text },

  sinais: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  sinal: { fontSize: 13, fontFamily: F.regular, color: C.textSecondary },
  sinalValor: { fontFamily: F.bold, color: C.text },
  campoRotulo: { fontSize: 10.5, letterSpacing: 0.5, textTransform: 'uppercase', fontFamily: F.bold, color: C.muted },
  campoTexto: { marginTop: 2, fontSize: 14, lineHeight: 20, fontFamily: F.regular, color: C.text },

  telaAndroid: {
    paddingTop: StatusBar.currentHeight || 24,
    paddingBottom: 24,
  },
  rodape: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 18,
    backgroundColor: C.card,
    borderTopWidth: 1,
    borderTopColor: C.divider,
  },
  botaoSecundario: {
    flex: 1,
    height: 48,
    borderRadius: theme.radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  botaoSecundarioTexto: { fontSize: 15, fontFamily: F.bold, color: C.navy },
  botaoPrimario: {
    flex: 1.4,
    height: 48,
    borderRadius: theme.radius.button,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.primary,
  },
  botaoDesativado: { opacity: 0.45 },
  botaoPrimarioTexto: { fontSize: 15, fontFamily: F.bold, color: '#FFFFFF' },
});
