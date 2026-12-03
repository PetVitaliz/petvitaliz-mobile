import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  SafeAreaView,
  ScrollView,
  StatusBar,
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
  dataHoraBR,
  listarProntuarios,
  temRegistro,
  tituloProntuario,
  type DadosPdfPet,
  type Prontuario,
} from '../services/prontuario';
import { locale, t } from '../i18n';
import { criarEstilos, cor } from '../preferencias/tema';

/* =========================================================
   Prontuário do pet para o tutor (mesmo formato que o veterinário vê no site).
   - Lista compacta: data em formato de calendário, título e veterinário.
   - Tocando num registro, ele abre como documento: paciente, responsável,
     seções S/O/A/P, ocorrências, adendos e assinatura.
   - PDF: de um atendimento (dentro do documento) ou do prontuário completo (rodapé).
   ========================================================= */

type Props = {
  visible: boolean;
  onClose: () => void;
  pet: DadosPdfPet & { id?: string; avatar?: string | null };
  consultaId?: string; // mostra só esta consulta (já aberta)
};

const C = theme.colors;
const F = theme.fonts;

const CORES_OCORRENCIA = {
  antecipada: { borda: '#5D6ED3', fundo: '#EEF1FF' },
  reagendada: { borda: '#6B46C1', fundo: '#F4EFFD' },
  cancelada: { borda: '#D64545', fundo: '#FDEEEE' },
} as const;

function partesData(iso: string) {
  const [a, m, d] = (iso || '').slice(0, 10).split('-').map(Number);
  if (!a) return { dia: '--', mes: '', ano: '' };
  const data = new Date(a, m - 1, d);
  const mes = data.toLocaleDateString(locale(), { month: 'short' }).replace('.', '').toUpperCase();
  return { dia: String(d).padStart(2, '0'), mes, ano: String(a) };
}

export default function ProntuarioModal({ visible, onClose, pet, consultaId }: Props) {
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [lista, setLista] = useState<Prontuario[]>([]);
  const [aberto, setAberto] = useState<number | null>(null);
  const [gerando, setGerando] = useState<number | 'todos' | null>(null);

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
        setAberto(consultaId && filtrados[0] ? filtrados[0].idConsulta : null);
      })
      .catch((e: any) => ativo && setErro(e?.message || 'Não foi possível carregar o prontuário.'))
      .finally(() => ativo && setCarregando(false));
    return () => {
      ativo = false;
    };
  }, [visible, consultaId, pet.id, pet.nome]);

  const baixar = async (registros: Prontuario[], chave: number | 'todos') => {
    if (!registros.length || gerando !== null) return;
    setGerando(chave);
    try {
      await baixarProntuarioPdf(pet, registros);
    } catch (e: any) {
      Alert.alert(t('Não foi possível gerar o PDF'), t(e?.message || 'Tente novamente.'));
    } finally {
      setGerando(null);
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
              {t(consultaId ? 'Prontuário da consulta' : 'Prontuário de {0}', { 0: pet.nome })}
            </Text>
            {!!subtitulo && <Text style={styles.subtitulo} numberOfLines={1}>{t(subtitulo)}</Text>}
          </View>
          <TouchableOpacity style={styles.fechar} onPress={onClose} accessibilityLabel={t('Fechar')} activeOpacity={0.7}>
            <Feather name="x" size={20} color={cor(C.navy)} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.conteudo} showsVerticalScrollIndicator={false}>
          {carregando ? (
            <View style={styles.centro}>
              <ActivityIndicator color={cor(C.primary)} />
              <Text style={styles.textoSuave}>{t('Carregando prontuário…')}</Text>
            </View>
          ) : erro ? (
            <View style={styles.vazio}>
              <Feather name="alert-circle" size={30} color={cor(C.danger)} />
              <Text style={styles.vazioTitulo}>{t('Algo deu errado')}</Text>
              <Text style={styles.vazioTexto}>{t(erro)}</Text>
            </View>
          ) : lista.length === 0 ? (
            <View style={styles.vazio}>
              <View style={styles.vazioIcone}>
                <Feather name="file-text" size={26} color={cor(C.primary)} />
              </View>
              <Text style={styles.vazioTitulo}>{t('Nenhum registro ainda')}</Text>
              <Text style={styles.vazioTexto}>
                {t(consultaId
                  ? 'O veterinário ainda não registrou anotações nesta consulta.'
                  : 'Depois de cada consulta, as anotações do veterinário aparecem aqui.')}
              </Text>
            </View>
          ) : (
            <>
              {!consultaId && (
                <Text style={styles.contagem}>
                  {t(lista.length === 1 ? '1 atendimento' : '{0} atendimentos', { 0: lista.length })} · {t('Toque para ver completo')}
                </Text>
              )}
              {lista.map((p) => {
                const d = partesData(p.data);
                const estaAberto = aberto === p.idConsulta;
                const cancelada = p.ocorrencias[p.ocorrencias.length - 1]?.tipo === 'cancelada';
                return (
                  <View key={p.idConsulta} style={[styles.registro, estaAberto && styles.registroAberto]}>
                    <TouchableOpacity
                      style={styles.linha}
                      onPress={() => setAberto(estaAberto ? null : p.idConsulta)}
                      activeOpacity={0.75}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: estaAberto }}
                    >
                      <View style={styles.calendario}>
                        <Text style={styles.calMes}>{d.mes}</Text>
                        <Text style={styles.calDia}>{d.dia}</Text>
                        <Text style={styles.calAno}>{d.ano}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.linhaTitulo} numberOfLines={1}>{t(tituloProntuario(p))}</Text>
                        <Text style={styles.linhaInfo} numberOfLines={1}>
                          {p.hora ? `${p.hora} · ` : ''}{p.veterinario || t('Veterinário(a)')}
                        </Text>
                        <View style={styles.selos}>
                          {cancelada ? (
                            <Text style={[styles.selo, styles.seloCancelado]}>{t('Cancelada')}</Text>
                          ) : p.finalizadoEm ? (
                            <Text style={[styles.selo, styles.seloAssinado]}>{t('Assinado')}</Text>
                          ) : null}
                          {p.adendos.length > 0 && <Text style={styles.selo}>{t('{0} adendo(s)', { 0: p.adendos.length })}</Text>}
                        </View>
                      </View>
                      <Feather name={estaAberto ? 'chevron-up' : 'chevron-down'} size={20} color={cor('#71809A')} />
                    </TouchableOpacity>

                    {estaAberto && (
                      <Documento
                        p={p}
                        pet={pet}
                        gerando={gerando === p.idConsulta}
                        onPdf={() => baixar([p], p.idConsulta)}
                      />
                    )}
                  </View>
                );
              })}
            </>
          )}
        </ScrollView>

        {/* Rodapé */}
        <View style={styles.rodape}>
          <TouchableOpacity style={styles.botaoSecundario} onPress={onClose} activeOpacity={0.8}>
            <Text style={styles.botaoSecundarioTexto}>{t('Fechar')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.botaoPrimario, (!lista.length || gerando !== null) && styles.botaoDesativado]}
            onPress={() => baixar(lista, 'todos')}
            disabled={!lista.length || gerando !== null}
            activeOpacity={0.85}
          >
            {gerando === 'todos' ? <ActivityIndicator color="#FFFFFF" size="small" /> : <Feather name="download" size={17} color="#FFFFFF" />}
            <Text style={styles.botaoPrimarioTexto}>{t(consultaId ? 'Baixar PDF' : 'Baixar prontuário completo')}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

/** Um atendimento aberto, no formato de documento (igual ao que o veterinário vê). */
function Documento({
  p,
  pet,
  gerando,
  onPdf,
}: {
  p: Prontuario;
  pet: DadosPdfPet;
  gerando: boolean;
  onPdf: () => void;
}) {
  return (
    <View style={styles.doc}>
      {/* Cabeçalho do documento */}
      <View style={styles.docTopo}>
        <Text style={styles.docMarca}>PetVitaliz</Text>
        <Text style={styles.docTipo}>{t('Registro de atendimento')}</Text>
      </View>
      <View style={styles.docGrade}>
        <Campo rotulo="Paciente" valor={[pet.nome, pet.especie].filter(Boolean).join(' · ')} />
        <Campo rotulo="Tutor" valor={pet.tutor} />
        <Campo rotulo="Data e hora" valor={`${p.data.split('-').reverse().join('/')}${p.hora ? ' · ' + p.hora : ''}`} />
        <Campo rotulo="Responsável" valor={[p.veterinario, p.crmv && `CRMV ${p.crmv}`].filter(Boolean).join(' · ')} />
      </View>

      {/* Ocorrências (antecipada, reagendada, cancelada) */}
      {p.ocorrencias.map((o, i) => {
        const tom = CORES_OCORRENCIA[o.tipo] ?? CORES_OCORRENCIA.antecipada;
        return (
          <View key={`${o.em}-${i}`} style={[styles.ocorrencia, { borderLeftColor: tom.borda, backgroundColor: cor(tom.fundo, false) }]}>
            <Text style={styles.ocTipo}>
              {t('Consulta {0}', { 0: t(ROTULO_OCORRENCIA[o.tipo] ?? o.tipo).toLowerCase() })}
              <Text style={styles.ocQuando}>  {dataHoraBR(o.em)}{o.por ? ` · ${o.por}` : ''}</Text>
            </Text>
            {!!o.detalhe && <Text style={styles.ocTexto}>{o.detalhe}</Text>}
            <Text style={styles.ocTexto}>{t('Motivo')}: {o.motivo}</Text>
          </View>
        );
      })}

      {/* S, O, A, P */}
      {p.secoes.map((sec) => (
        <View key={sec.letra} style={styles.secao}>
          <View style={styles.secaoTopo}>
            <Text style={styles.secaoLetra}>{sec.letra}</Text>
            <Text style={styles.secaoTitulo}>{t(sec.titulo)}</Text>
          </View>
          {sec.itens.map((item) => (
            <View key={item.rotulo} style={styles.item}>
              <Text style={styles.itemRotulo}>{t(item.rotulo)}</Text>
              <Text style={styles.itemTexto}>{item.texto}</Text>
            </View>
          ))}
        </View>
      ))}

      {/* Adendos */}
      {p.adendos.map((a, i) => (
        <View key={`ad-${i}`} style={[styles.ocorrencia, styles.adendo]}>
          <Text style={styles.ocTipo}>
            {t('Adendo')}
            <Text style={styles.ocQuando}>  {dataHoraBR(a.em)}{a.por ? ` · ${a.por}` : ''}</Text>
          </Text>
          <Text style={styles.ocTexto}>{a.texto}</Text>
          <Text style={styles.ocTexto}>{t('Motivo')}: {a.motivo}</Text>
        </View>
      ))}

      {/* Assinatura */}
      <View style={styles.assinatura}>
        <Feather name={p.finalizadoEm ? 'check-circle' : 'info'} size={15} color={p.finalizadoEm ? '#16865B' : cor('#71809A')} />
        <Text style={styles.assinaturaTexto}>
          {p.finalizadoEm
            ? `${t('Assinado eletronicamente por')} ${p.veterinario}${p.crmv ? ` · CRMV ${p.crmv}` : ''} · ${dataHoraBR(p.finalizadoEm)}`
            : t('Registro feito pela clínica PetVitaliz.')}
        </Text>
      </View>

      <TouchableOpacity style={styles.docPdf} onPress={onPdf} disabled={gerando} activeOpacity={0.8}>
        {gerando ? <ActivityIndicator color={cor(C.primary)} size="small" /> : <Feather name="download" size={16} color={cor(C.primary)} />}
        <Text style={styles.docPdfTexto}>{t('Baixar este atendimento em PDF')}</Text>
      </TouchableOpacity>
    </View>
  );
}

function Campo({ rotulo, valor }: { rotulo: string; valor?: string }) {
  if (!valor) return null;
  return (
    <View style={styles.campo}>
      <Text style={styles.campoRotulo}>{t(rotulo)}</Text>
      <Text style={styles.campoValor}>{valor}</Text>
    </View>
  );
}

const styles = criarEstilos({
  tela: { flex: 1, backgroundColor: C.background },
  // Android: o modal cobre a barra de status, então o conteúdo desce um pouco
  telaAndroid: { paddingTop: StatusBar.currentHeight || 24, paddingBottom: 24 },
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
  fechar: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.primarySoft },
  conteudo: { padding: 16, paddingBottom: 30 },
  contagem: { marginBottom: 10, fontSize: 12.5, fontFamily: F.medium, color: C.muted },
  centro: { alignItems: 'center', gap: 10, paddingVertical: 50 },
  textoSuave: { fontSize: 13, fontFamily: F.medium, color: C.muted },
  vazio: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 36,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
  },
  vazioIcone: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: C.primarySoft, marginBottom: 6 },
  vazioTitulo: { fontSize: 16, fontFamily: F.bold, color: C.navy },
  vazioTexto: { fontSize: 13.5, lineHeight: 20, fontFamily: F.regular, color: C.textSecondary, textAlign: 'center' },

  // Lista compacta
  registro: { marginBottom: 10, borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, overflow: 'hidden' },
  registroAberto: { borderColor: '#C9D6EE' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  calendario: { width: 54, borderRadius: 12, overflow: 'hidden', alignItems: 'center', backgroundColor: '#EEF2FA', paddingBottom: 4 },
  calMes: { alignSelf: 'stretch', textAlign: 'center', paddingVertical: 2, fontSize: 10, fontFamily: F.bold, color: '#FFFFFF', backgroundColor: '#183C98', letterSpacing: 0.5 },
  calDia: { fontSize: 20, fontFamily: F.bold, color: '#183B72', lineHeight: 24, marginTop: 2 },
  calAno: { fontSize: 10, fontFamily: F.medium, color: '#71809A' },
  linhaTitulo: { fontSize: 15, fontFamily: F.bold, color: C.navy },
  linhaInfo: { marginTop: 2, fontSize: 12.5, fontFamily: F.medium, color: C.muted },
  selos: { flexDirection: 'row', gap: 6, marginTop: 6 },
  selo: { overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, fontSize: 11, fontFamily: F.semibold, color: '#52627D', backgroundColor: '#EEF2FA' },
  seloAssinado: { color: '#16865B', backgroundColor: '#E7F6EF' },
  seloCancelado: { color: '#B3261E', backgroundColor: '#FCEBEB' },

  // Documento
  doc: { marginHorizontal: 12, marginBottom: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: '#E1E6F0', backgroundColor: '#FFFFFF', gap: 12 },
  docTopo: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 10, borderBottomWidth: 2, borderBottomColor: '#183C98' },
  docMarca: { fontSize: 16, fontFamily: F.bold, color: '#183C98' },
  docTipo: { fontSize: 11, fontFamily: F.semibold, color: '#71809A', textTransform: 'uppercase', letterSpacing: 0.5 },
  docGrade: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10, padding: 12, borderRadius: 10, backgroundColor: '#F6F8FC' },
  campo: { width: '50%', paddingRight: 8 },
  campoRotulo: { fontSize: 10.5, fontFamily: F.semibold, color: '#71809A', textTransform: 'uppercase', letterSpacing: 0.4 },
  campoValor: { marginTop: 2, fontSize: 13, fontFamily: F.semibold, color: '#183B72' },
  secao: { gap: 8 },
  secaoTopo: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: '#EEF1F6' },
  secaoLetra: {
    width: 24, height: 24, borderRadius: 7, overflow: 'hidden', textAlign: 'center', lineHeight: 24,
    fontSize: 13, fontFamily: F.bold, color: '#FFFFFF', backgroundColor: '#183C98',
  },
  secaoTitulo: { fontSize: 14.5, fontFamily: F.bold, color: '#183B72' },
  item: { paddingLeft: 32 },
  itemRotulo: { fontSize: 11, fontFamily: F.semibold, color: '#71809A', textTransform: 'uppercase', letterSpacing: 0.4 },
  itemTexto: { marginTop: 2, fontSize: 14, lineHeight: 20, fontFamily: F.regular, color: '#1F2A44' },
  ocorrencia: { padding: 10, borderLeftWidth: 3, borderRadius: 8, gap: 2 },
  adendo: { borderLeftColor: '#B45309', backgroundColor: '#FFF7E6' },
  ocTipo: { fontSize: 13, fontFamily: F.bold, color: '#183B72' },
  ocQuando: { fontSize: 12, fontFamily: F.regular, color: '#71809A' },
  ocTexto: { fontSize: 13, lineHeight: 19, fontFamily: F.regular, color: '#1F2A44' },
  assinatura: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF1F6', borderStyle: 'dashed' },
  assinaturaTexto: { flex: 1, fontSize: 12, lineHeight: 17, fontFamily: F.medium, color: '#52627D' },
  docPdf: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#183C98',
  },
  docPdfTexto: { fontSize: 14, fontFamily: F.bold, color: '#183C98' },

  // Rodapé
  rodape: { flexDirection: 'row', gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: C.divider, backgroundColor: C.card },
  botaoSecundario: {
    flex: 1,
    minHeight: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: C.border,
    backgroundColor: C.card,
  },
  botaoSecundarioTexto: { fontSize: 15, fontFamily: F.bold, color: C.navy },
  botaoPrimario: {
    flex: 1.6,
    minHeight: 50,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#183C98',
  },
  botaoDesativado: { opacity: 0.5 },
  botaoPrimarioTexto: { fontSize: 14.5, fontFamily: F.bold, color: '#FFFFFF' },
});
