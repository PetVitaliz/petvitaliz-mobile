import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { IconMC } from './AppIcon';
import { theme } from '../theme/privateTheme';
import { getMinimumPlan, PLAN_NAMES, type ServiceId } from '../data/planCoverage';
import { t } from '../i18n';
import { irPara, type Atalho } from '../navigation/atalhos';
import { cor, criarEstilos } from '../preferencias/tema';

/* =========================================================
   Vitalino, o dog robô da PetVitaliz (o mesmo assistente do site).
   Responde por palavras-chave, sem IA e sem back-end, e só fala da PetVitaliz.
   Para mudar ou incluir uma resposta, edite a lista INTENCOES.
   ========================================================= */

type Link = { texto: string; atalho?: Atalho; url?: string };
type Mensagem = { de: 'bot' | 'eu'; texto: string; links?: Link[] };
type Intencao = { id: string; palavras: string[]; responder: (logado: boolean) => Omit<Mensagem, 'de'> };

const WHATSAPP = 'https://wa.me/551140028922';
const TELEFONE = 'tel:+551140028922';

function planoMinimo(servico: ServiceId): string {
  const p = getMinimumPlan(servico);
  return p ? PLAN_NAMES[p] : 'um plano';
}

const INTENCOES: Intencao[] = [
  {
    id: 'emergencia',
    palavras: ['emergencia', 'urgencia', 'urgente', 'socorro', 'sangr', 'envenen', 'atropel', 'convuls', 'nao respira', 'desmai'],
    responder: () => ({
      texto: 'Au! Se for emergência, ligue agora para (11) 4002-8922. O atendimento de urgência funciona 24h e está incluso em todos os planos. 🚨',
      links: [{ texto: 'Ligar agora', url: TELEFONE }],
    }),
  },
  {
    id: 'sobre',
    palavras: ['petvitaliz', 'quem sao voces', 'o que voces fazem', 'servicos', 'o que oferecem'],
    responder: () => ({
      texto: 'A PetVitaliz é uma clínica veterinária com planos de saúde para pets. Oferecemos consultas, vacinação, exames, banho e tosa, leva e busca, emergência 24h e adoção. 🐾',
      links: [{ texto: 'Ver serviços', atalho: 'servicos' }],
    }),
  },
  {
    id: 'saudacao',
    palavras: ['oi', 'ola', 'bom dia', 'boa tarde', 'boa noite', 'eai', 'opa', 'hey'],
    responder: () => ({ texto: 'Oi, oi! 🐾 Em que posso te ajudar hoje? Escolha uma opção abaixo ou escreva sua dúvida.' }),
  },
  {
    id: 'agendar',
    palavras: ['agendar', 'agenda', 'marcar', 'horario', 'consulta', 'veterinario', 'vet'],
    responder: (logado) =>
      logado
        ? {
            texto: 'Para agendar, escolha o pet, o serviço e o horário. As consultas que você já marcou ficam em "Consultas".',
            links: [{ texto: 'Agendar consulta', atalho: 'consultas' }],
          }
        : {
            texto: `Para agendar, entre na sua conta. A consulta está inclusa a partir do ${planoMinimo('consulta')}.`,
            links: [{ texto: 'Entrar', atalho: 'entrar' }, { texto: 'Criar conta', atalho: 'cadastro' }],
          },
  },
  {
    id: 'planos',
    palavras: ['plano', 'planos', 'preco', 'valor', 'quanto custa', 'mensalidade', 'assinatura', 'bronze', 'prata', 'ouro', 'diamante', 'cobertura'],
    responder: () => ({
      texto: 'Temos 4 planos: Bronze, Prata, Ouro e Diamante. Todos incluem emergência 24h. Do Prata em diante entra a vacinação, e Ouro e Diamante têm consultas ilimitadas, exames e leva e busca. No plano anual você economiza.',
      links: [{ texto: 'Ver planos', atalho: 'planos' }],
    }),
  },
  {
    id: 'vacina',
    palavras: ['vacina', 'vacinacao', 'vermifugo', 'raiva', 'v10', 'v8', 'v4', 'v5'],
    responder: () => ({
      texto: `Vacinas anuais e reforços estão inclusos a partir do ${planoMinimo('vacinacao')}. O histórico fica salvo na carteirinha digital do pet. 💉`,
    }),
  },
  {
    id: 'banho',
    palavras: ['banho', 'tosa', 'higiene', 'unha', 'cheiroso'],
    responder: () => ({
      texto: `Banho e tosa está em todos os planos, a partir do ${planoMinimo('banho_tosa')}. Sem plano, o banho para porte pequeno (até 9 kg) sai a partir de R$ 40. 🛁`,
      links: [{ texto: 'Ver serviços', atalho: 'servicos' }],
    }),
  },
  {
    id: 'exames',
    palavras: ['exame', 'exames', 'check-up', 'checkup', 'laboratorio'],
    responder: () => ({ texto: `Exames de rotina e laboratoriais estão inclusos a partir do ${planoMinimo('exames')}. 🔬` }),
  },
  {
    id: 'leva_busca',
    palavras: ['leva e busca', 'leva e traz', 'transporte do pet', 'buscar meu pet', 'buscar o pet', 'taxi pet'],
    responder: () => ({ texto: `O leva e busca do pet está incluso a partir do ${planoMinimo('leva_busca')}. 🚐` }),
  },
  {
    id: 'pets',
    palavras: ['meu pet', 'meus pets', 'cadastrar pet', 'cadastrar meu', 'carteirinha', 'prontuario'],
    responder: (logado) =>
      logado
        ? { texto: 'Seus pets, o prontuário e a carteirinha ficam em "Meus pets". Por lá você também cadastra um pet novo.', links: [{ texto: 'Meus pets', atalho: 'pets' }] }
        : { texto: 'Para cadastrar seu pet, crie uma conta. É grátis!', links: [{ texto: 'Criar conta', atalho: 'cadastro' }] },
  },
  {
    id: 'adocao',
    palavras: ['adotar', 'adocao', 'adote', 'abrigo', 'filhote'],
    responder: () => ({
      texto: 'Que lindo! 🥹 Temos cães e gatos esperando um lar. Dá uma olhada no site:',
      links: [{ texto: 'Ver pets para adoção', url: 'https://petvitaliz.vercel.app/#adocao' }],
    }),
  },
  {
    id: 'horario',
    palavras: ['horario de funcionamento', 'que horas abre', 'que horas fecha', 'aberto hoje', 'aberta hoje', 'endereco', 'onde fica', 'onde voces ficam', 'localizacao'],
    responder: () => ({
      texto: 'Ficamos na Av. Paulista, 1000, Bela Vista, São Paulo. Funcionamos de segunda a sexta, das 8h às 20h, e aos sábados e domingos, das 9h às 20h. A emergência é 24h.',
    }),
  },
  {
    id: 'senha',
    palavras: ['senha', 'esqueci', 'login', 'entrar', 'acessar'],
    responder: () => ({
      texto: 'Se esqueceu a senha, posso te levar para a tela de recuperação:',
      links: [{ texto: 'Recuperar senha', atalho: 'senha' }, { texto: 'Entrar', atalho: 'entrar' }],
    }),
  },
  {
    id: 'contato',
    palavras: ['contato', 'telefone', 'whatsapp', 'email', 'atendente', 'atendimento humano', 'falar com'],
    responder: () => ({
      texto: 'Você fala com a equipe pelo WhatsApp ou pelo telefone (11) 4002-8922. O e-mail é equipepetvitaliz@gmail.com.',
      links: [{ texto: 'Abrir WhatsApp', url: WHATSAPP }],
    }),
  },
  {
    id: 'obrigado',
    palavras: ['obrigad', 'valeu', 'brigad'],
    responder: () => ({ texto: 'Imagina! Abanando o rabo aqui. 🐶 Precisando, é só chamar.' }),
  },
];

const SUGESTOES = ['Agendar consulta', 'Planos', 'Banho e tosa', 'Emergência', 'Falar com atendente'];

const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function responder(texto: string, logado: boolean): Omit<Mensagem, 'de'> {
  const n = ` ${normalizar(texto)} `;
  let melhor: Intencao | null = null;
  let pontos = 0;
  for (const i of INTENCOES) {
    const p = i.palavras.filter((w) => n.includes(w.length <= 3 ? ` ${w} ` : w)).length;
    if (p > 0 && i.id === 'emergencia') return i.responder(logado);
    if (p > pontos) {
      melhor = i;
      pontos = p;
    }
  }
  if (melhor) return melhor.responder(logado);
  return {
    texto: 'Desculpe, não tenho a resposta para isso. 🐕‍🦺 Eu só respondo dúvidas sobre a PetVitaliz e o que ela oferece: planos, consultas, vacinação, exames, banho e tosa, leva e busca, emergência, adoção e a sua conta.',
  };
}

const BOAS_VINDAS: Mensagem = {
  de: 'bot',
  texto: 'Au au! Eu sou o Vitalino, o dog robô da PetVitaliz. 🤖🐾 Posso te ajudar com planos, agendamentos, serviços e mais.',
};

/** Botão flutuante + chat. `logado` muda os atalhos das respostas. */
export default function Vitalino({ logado, acimaDaBarra = true }: { logado: boolean; acimaDaBarra?: boolean }) {
  const [aberto, setAberto] = useState(false);
  const [mensagens, setMensagens] = useState<Mensagem[]>([BOAS_VINDAS]);
  const [texto, setTexto] = useState('');
  const [digitando, setDigitando] = useState(false);
  const lista = useRef<any>(null);

  useEffect(() => {
    const id = setTimeout(() => lista.current?.scrollToEnd?.({ animated: true }), 80);
    return () => clearTimeout(id);
  }, [mensagens, digitando, aberto]);

  const enviar = (livre?: string) => {
    const tx = (livre ?? texto).trim();
    if (!tx || digitando) return;
    setMensagens((m) => [...m, { de: 'eu', texto: tx }]);
    setTexto('');
    setDigitando(true);
    const resposta = responder(tx, logado);
    setTimeout(() => {
      setDigitando(false);
      setMensagens((m) => [...m, { de: 'bot', ...resposta }]);
    }, 600 + Math.min(resposta.texto.length * 8, 900));
  };

  const abrirLink = (l: Link) => {
    if (l.url) {
      void Linking.openURL(l.url);
      return;
    }
    if (l.atalho) {
      setAberto(false);
      irPara(l.atalho);
    }
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.botao, { bottom: acimaDaBarra ? 108 : 28 }]}
        onPress={() => setAberto(true)}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={t('Falar com o Vitalino')}
      >
        <IconMC name="robot-happy-outline" size={28} color="#183B72" />
      </TouchableOpacity>

      <Modal visible={aberto} animationType="slide" transparent onRequestClose={() => setAberto(false)}>
        <KeyboardAvoidingView style={styles.fundo} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.chat}>
            <View style={styles.topo}>
              <View style={styles.avatar}>
                <IconMC name="robot-happy-outline" size={24} color="#183B72" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.nome}>Vitalino</Text>
                <Text style={styles.status}>{t('Dog robô da PetVitaliz · online')}</Text>
              </View>
              <TouchableOpacity onPress={() => setAberto(false)} style={styles.fechar} accessibilityLabel={t('Fechar')}>
                <Feather name="x" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView ref={lista} style={styles.lista} contentContainerStyle={styles.listaConteudo}>
              {mensagens.map((m, i) => (
                <View key={i} style={[styles.msg, m.de === 'eu' && styles.msgEu]}>
                  <View style={[styles.bolha, m.de === 'eu' ? styles.bolhaEu : styles.bolhaBot]}>
                    <Text style={m.de === 'eu' ? styles.textoEu : styles.textoBot}>{t(m.texto)}</Text>
                  </View>
                  {!!m.links?.length && (
                    <View style={styles.links}>
                      {m.links.map((l) => (
                        <TouchableOpacity key={l.texto} style={styles.link} onPress={() => abrirLink(l)} activeOpacity={0.8}>
                          <Text style={styles.linkTexto}>{t(l.texto)}</Text>
                          <Feather name={l.url ? 'external-link' : 'arrow-right'} size={13} color={cor('#183C98')} />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              ))}
              {digitando && (
                <View style={styles.msg}>
                  <View style={[styles.bolha, styles.bolhaBot]}>
                    <Text style={styles.textoBot}>{t('Vitalino está digitando…')}</Text>
                  </View>
                </View>
              )}
            </ScrollView>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.sugestoes} contentContainerStyle={styles.sugestoesConteudo}>
              {SUGESTOES.map((s) => (
                <TouchableOpacity key={s} style={styles.sugestao} onPress={() => enviar(s)} activeOpacity={0.8}>
                  <Text style={styles.sugestaoTexto}>{t(s)}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.form}>
              <TextInput
                style={styles.campo}
                value={texto}
                onChangeText={setTexto}
                placeholder={t('Escreva sua dúvida...')}
                placeholderTextColor={cor('#8A93A3')}
                onSubmitEditing={() => enviar()}
                returnKeyType="send"
              />
              <TouchableOpacity style={styles.enviar} onPress={() => enviar()} accessibilityLabel={t('Enviar')}>
                <Feather name="send" size={18} color="#183B72" />
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const F = theme.fonts;

const styles = criarEstilos(
  {
    botao: {
      position: 'absolute',
      right: 18,
      width: 58,
      height: 58,
      borderRadius: 29,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: '#FECA3E',
      shadowColor: '#000',
      shadowOpacity: 0.2,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
      elevation: 6,
    },
    fundo: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(11, 22, 40, 0.45)' },
    chat: { height: '82%', borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden', backgroundColor: '#F6F8FC' },
    topo: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, backgroundColor: '#183C98' },
    avatar: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FECA3E' },
    nome: { fontSize: 16, fontFamily: F.bold, color: '#FFFFFF' },
    status: { fontSize: 12, fontFamily: F.medium, color: '#C9D6EE' },
    fechar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 255, 255, 0.15)' },
    lista: { flex: 1 },
    listaConteudo: { padding: 14, gap: 10 },
    msg: { alignItems: 'flex-start' },
    msgEu: { alignItems: 'flex-end' },
    bolha: { maxWidth: '85%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 16 },
    bolhaBot: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 4, borderWidth: 1, borderColor: '#E8EDF5' },
    bolhaEu: { backgroundColor: '#183C98', borderTopRightRadius: 4 },
    textoBot: { fontSize: 14, lineHeight: 20, fontFamily: F.regular, color: '#1F2A44' },
    textoEu: { fontSize: 14, lineHeight: 20, fontFamily: F.regular, color: '#FFFFFF' },
    links: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
    link: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: 999,
      borderWidth: 1.5,
      borderColor: '#183C98',
      backgroundColor: '#FFFFFF',
    },
    linkTexto: { fontSize: 13, fontFamily: F.semibold, color: '#183C98' },
    sugestoes: { flexGrow: 0, borderTopWidth: 1, borderTopColor: '#E8EDF5', backgroundColor: '#FFFFFF' },
    sugestoesConteudo: { gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
    sugestao: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#EEF2FA' },
    sugestaoTexto: { fontSize: 13, fontFamily: F.semibold, color: '#183B72' },
    form: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, paddingBottom: 22, backgroundColor: '#FFFFFF' },
    campo: {
      flex: 1,
      minHeight: 44,
      paddingHorizontal: 14,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: '#E1E6F0',
      backgroundColor: '#F6F8FC',
      fontSize: 14,
      fontFamily: F.regular,
      color: '#1F2A44',
    },
    enviar: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FECA3E' },
  },
  []
);
