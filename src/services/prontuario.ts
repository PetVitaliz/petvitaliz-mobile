import { Platform } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { ApiError, request } from './http';

/* =========================================================
   Prontuário do pet (anotações do veterinário em cada consulta).
   Mesmo conteúdo que o tutor vê no site.

   A API ainda não tem essa rota. Quando existir, ela deve responder em
   GET /user/prontuarios:
     { "prontuarios": [ { id_consulta, id_pet, pet, data, hora, peso, temperatura,
                          queixa, diagnostico, procedimentos, prescricao, observacoes,
                          veterinario, ocorrencias: [ { tipo, motivo, detalhe, em, por } ] } ] }
   Enquanto não existir (404), o app mostra "nenhum registro".
   ========================================================= */

export type OcorrenciaConsulta = {
  tipo: 'antecipada' | 'reagendada' | 'cancelada';
  motivo: string;
  detalhe: string;
  em: string; // ISO
  por: string;
};

export type Prontuario = {
  idConsulta: number;
  idPet: number | null;
  pet: string;
  data: string; // AAAA-MM-DD
  hora: string;
  peso: string;
  temperatura: string;
  queixa: string;
  diagnostico: string;
  procedimentos: string;
  prescricao: string;
  observacoes: string;
  veterinario: string;
  ocorrencias: OcorrenciaConsulta[];

  // ---- Formato novo (SOAP), quando o veterinário usa o prontuário novo ----
  /** 'rascunho' não aparece para o tutor; sem status = formato antigo */
  status?: 'rascunho' | 'finalizado';
  crmv: string;
  finalizadoEm: string;
  /** Seções S, O, A e P prontas para mostrar */
  secoes: SecaoSoap[];
  adendos: AdendoProntuario[];
  retornoEm: string; // AAAA-MM-DD
  vacinas: { vacina: string; lote: string; proximaDose: string }[];
};

export type SecaoSoap = {
  letra: 'S' | 'O' | 'A' | 'P';
  titulo: string;
  itens: { rotulo: string; texto: string }[];
};

export type AdendoProntuario = { texto: string; motivo: string; em: string; por: string };

const texto = (v: unknown): string => (v == null ? '' : String(v)).trim();

const lista = (v: unknown): any[] => (Array.isArray(v) ? v : []);

/** Monta as seções S/O/A/P a partir do registro novo (mesmo formato do site). */
function secoesSoap(o: any): SecaoSoap[] {
  const s = o?.subjetivo || {};
  const ob = o?.objetivo || {};
  const sv = ob?.sinais || {};
  const a = o?.avaliacao || {};
  const pl = o?.plano || {};
  const sinais = [
    sv.pesoKg && `Peso ${sv.pesoKg} kg`,
    sv.temperaturaC && `Temperatura ${sv.temperaturaC} °C`,
    sv.frequenciaCardiaca && `FC ${sv.frequenciaCardiaca} bpm`,
    sv.frequenciaRespiratoria && `FR ${sv.frequenciaRespiratoria} mpm`,
    sv.tpcSegundos && `TPC ${sv.tpcSegundos} s`,
    sv.mucosas && `Mucosas: ${sv.mucosas}`,
    sv.escoreCorporal && `Escore corporal ${sv.escoreCorporal}/9`,
  ].filter(Boolean).join(' · ');
  const prescricoes = lista(pl.prescricoes)
    .map((x) => [x.medicamento, x.dose, x.via, x.frequencia, x.duracao].map(texto).filter(Boolean).join(' · '))
    .filter(Boolean)
    .join('\n');
  const vacinas = lista(pl.imunizacoes)
    .map((x) => [texto(x.vacina), x.lote ? `lote ${texto(x.lote)}` : '', x.proximaDose ? `próxima dose ${dataBR(x.proximaDose)}` : ''].filter(Boolean).join(' · '))
    .filter(Boolean)
    .join('\n');
  const procedimentos = lista(pl.procedimentos).map((x) => texto(x?.descricao ?? x)).filter(Boolean).join('\n');
  const montar = (letra: SecaoSoap['letra'], titulo: string, itens: [string, unknown][]): SecaoSoap => ({
    letra,
    titulo,
    itens: itens.map(([rotulo, t]) => ({ rotulo, texto: texto(t) })).filter((i) => !!i.texto),
  });
  return [
    montar('S', 'Subjetivo', [['Queixa principal', s.queixaPrincipal], ['Histórico', s.historico], ['Medicamentos em uso', s.medicamentosEmUso]]),
    montar('O', 'Objetivo', [['Sinais vitais', sinais || sv.motivoSemMedida], ['Exame físico', ob.exameFisico], ['Exames solicitados', lista(ob.examesSolicitados).map(texto).join(', ')], ['Resultados de exames', ob.resultadosExames]]),
    montar('A', 'Avaliação', [['Diagnóstico presuntivo', a.diagnosticoPresuntivo], ['Diagnóstico conclusivo', a.diagnosticoConclusivo], ['Diagnósticos diferenciais', a.diferenciais]]),
    montar('P', 'Plano', [['Procedimentos', procedimentos], ['Prescrição', prescricoes], ['Vacinas', vacinas], ['Orientações', pl.orientacoes], ['Retorno', pl.retornoEm ? dataBR(pl.retornoEm) : '']]),
  ].filter((sec) => sec.itens.length > 0);
}

/** Registro antigo (sem SOAP): organiza os mesmos campos em S/O/A/P para mostrar igual. */
function secoesDoFormatoAntigo(o: any): SecaoSoap[] {
  const sinais = [o?.peso && `Peso ${texto(o.peso)} kg`, o?.temperatura && `Temperatura ${texto(o.temperatura)} °C`]
    .filter(Boolean)
    .join(' · ');
  const montar = (letra: SecaoSoap['letra'], titulo: string, itens: [string, unknown][]): SecaoSoap => ({
    letra,
    titulo,
    itens: itens.map(([rotulo, t]) => ({ rotulo, texto: texto(t) })).filter((i) => !!i.texto),
  });
  return [
    montar('S', 'Subjetivo', [['Queixa principal', o?.queixa]]),
    montar('O', 'Objetivo', [['Sinais vitais', sinais]]),
    montar('A', 'Avaliação', [['Diagnóstico', o?.diagnostico]]),
    montar('P', 'Plano', [['Procedimentos', o?.procedimentos], ['Prescrição', o?.prescricao], ['Orientações e retorno', o?.observacoes]]),
  ].filter((sec) => sec.itens.length > 0);
}

/** Aceita os nomes em camelCase (como no site) ou snake_case (padrão da API), no formato antigo ou no SOAP. */
function paraProntuario(o: any): Prontuario {
  const soap = !!(o?.subjetivo || o?.objetivo || o?.avaliacao || o?.plano);
  const pl = o?.plano || {};
  return {
    idConsulta: Number(o?.idConsulta ?? o?.id_consulta ?? 0),
    idPet: o?.idPet ?? o?.id_pet ?? null,
    pet: texto(o?.pet?.nome ?? o?.pet),
    data: texto(o?.data ?? o?.data_consulta).slice(0, 10),
    hora: texto(o?.hora ?? o?.hora_inicio).slice(0, 5),
    peso: texto(o?.peso),
    temperatura: texto(o?.temperatura),
    queixa: texto(o?.queixa ?? o?.subjetivo?.queixaPrincipal),
    diagnostico: texto(o?.diagnostico ?? (o?.avaliacao?.diagnosticoConclusivo || o?.avaliacao?.diagnosticoPresuntivo)),
    procedimentos: texto(o?.procedimentos ?? lista(pl.procedimentos).map((x) => texto(x?.descricao ?? x)).join('\n')),
    prescricao: texto(o?.prescricao ?? ''),
    observacoes: texto(o?.observacoes ?? pl.orientacoes),
    veterinario: texto(o?.responsavel?.nome ?? o?.veterinario?.nome ?? o?.veterinario),
    status: o?.status === 'rascunho' || o?.status === 'finalizado' ? o.status : undefined,
    crmv: texto(o?.responsavel?.crmv ?? o?.crmv),
    finalizadoEm: texto(o?.finalizadoEm ?? o?.finalizado_em),
    secoes: soap ? secoesSoap(o) : secoesDoFormatoAntigo(o),
    adendos: lista(o?.adendos).map((x) => ({ texto: texto(x?.texto), motivo: texto(x?.motivo), em: texto(x?.em), por: texto(x?.por?.nome ?? x?.por) })),
    retornoEm: texto(pl.retornoEm ?? o?.retorno_em).slice(0, 10),
    vacinas: lista(pl.imunizacoes).map((x) => ({ vacina: texto(x?.vacina), lote: texto(x?.lote), proximaDose: texto(x?.proximaDose).slice(0, 10) })),
    ocorrencias: (Array.isArray(o?.ocorrencias) ? o.ocorrencias : []).map((x: any) => ({
      tipo: x?.tipo,
      motivo: texto(x?.motivo),
      detalhe: texto(x?.detalhe),
      em: texto(x?.em),
      por: texto(x?.por),
    })),
  };
}

export async function listarProntuarios(): Promise<Prontuario[]> {
  try {
    const resposta = await request<{ prontuarios?: unknown[] }>('GET', '/user/prontuarios');
    return (resposta.prontuarios ?? [])
      .map(paraProntuario)
      .sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  } catch (error) {
    // Rota ainda não existe no backend: sem registros por enquanto
    if (error instanceof ApiError && (error.status === 404 || error.status === 405)) {
      return [];
    }
    throw error;
  }
}

/** Tem anotação clínica ou alguma ação (antecipada, reagendada, cancelada)? */
export function temRegistro(p: Prontuario): boolean {
  // Rascunho é só do veterinário: o tutor vê depois de assinado
  if (p.status === 'rascunho') return p.ocorrencias.length > 0;
  if (p.secoes.length > 0) return true;
  return (
    [p.queixa, p.diagnostico, p.procedimentos, p.prescricao, p.observacoes].some((t) => !!t) ||
    p.ocorrencias.length > 0
  );
}

export function tituloProntuario(p: Prontuario): string {
  const ultima = p.ocorrencias[p.ocorrencias.length - 1];
  const temClinico = [p.queixa, p.diagnostico, p.procedimentos, p.prescricao, p.observacoes].some((t) => !!t);
  if (ultima?.tipo === 'cancelada') return 'Consulta cancelada';
  if (ultima?.tipo === 'reagendada' && !temClinico) return 'Consulta reagendada';
  return (p.diagnostico || p.procedimentos || p.queixa || 'Atendimento').split('\n')[0];
}

export const ROTULO_OCORRENCIA: Record<OcorrenciaConsulta['tipo'], string> = {
  antecipada: 'Antecipada',
  reagendada: 'Reagendada',
  cancelada: 'Cancelada',
};

export function dataBR(iso: string): string {
  const [ano, mes, dia] = (iso || '').slice(0, 10).split('-');
  return dia ? `${dia}/${mes}/${ano}` : '';
}

export function dataHoraBR(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const dois = (n: number) => String(n).padStart(2, '0');
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

// ---------- Avisos para o tutor (retorno e vacinas) ----------

export type AvisoProntuario = {
  tipo: 'retorno' | 'vacina';
  data: string; // AAAA-MM-DD
  idPet: number | null;
  pet: string;
  titulo: string;
  texto: string;
};

function hojeISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function somarDias(iso: string, dias: number): string {
  const [a, m, d] = iso.split('-').map(Number);
  const x = new Date(a, m - 1, d + dias);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
}

/** Retorno marcado pelo veterinário e próxima dose de vacina (até 30 dias), dos prontuários assinados. */
export function avisosDoTutor(prontuarios: Prontuario[], opcoes = { vacinas: true }): AvisoProntuario[] {
  const hoje = hojeISO();
  const em30 = somarDias(hoje, 30);
  const avisos: AvisoProntuario[] = [];
  for (const p of prontuarios) {
    if (p.status === 'rascunho') continue;
    const vet = p.veterinario ? ` · pedido por ${p.veterinario}` : '';
    if (p.retornoEm && p.retornoEm >= hoje) {
      avisos.push({ tipo: 'retorno', data: p.retornoEm, idPet: p.idPet, pet: p.pet, titulo: `Retorno de ${p.pet}`, texto: `${dataBR(p.retornoEm)}${vet}` });
    }
    if (opcoes.vacinas) {
      for (const v of p.vacinas) {
        if (v.proximaDose && v.proximaDose >= hoje && v.proximaDose <= em30) {
          avisos.push({ tipo: 'vacina', data: v.proximaDose, idPet: p.idPet, pet: p.pet, titulo: `Vacina de ${p.pet}: ${v.vacina || 'próxima dose'}`, texto: dataBR(v.proximaDose) });
        }
      }
    }
  }
  return avisos.sort((a, b) => a.data.localeCompare(b.data));
}

// ---------- PDF ----------

export type DadosPdfPet = {
  nome: string;
  especie?: string;
  sexo?: string;
  idade?: string;
  peso?: string;
  tutor?: string;
};

const esc = (t: string) =>
  String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function blocoConsulta(p: Prontuario): string {
  const campos: [string, string][] = [
    ['Queixa principal', p.queixa],
    ['Diagnóstico', p.diagnostico],
    ['Procedimentos realizados', p.procedimentos],
    ['Prescrição e orientações', p.prescricao],
    ['Observações / retorno', p.observacoes],
  ];
  const sinais = [
    p.peso ? `Peso: <strong>${esc(p.peso)} kg</strong>` : '',
    p.temperatura ? `Temperatura: <strong>${esc(p.temperatura)} °C</strong>` : '',
  ].filter(Boolean).join('&nbsp;&nbsp;·&nbsp;&nbsp;');
  const ocorrencias = p.ocorrencias.map((o) => `
    <div class="oc oc-${esc(o.tipo)}">
      <strong>Consulta ${esc(ROTULO_OCORRENCIA[o.tipo]?.toLowerCase() || o.tipo)}</strong>
      <span>${esc(dataHoraBR(o.em))}${o.por ? ' · ' + esc(o.por) : ''}</span>
      ${o.detalhe ? `<p>${esc(o.detalhe)}</p>` : ''}
      <p class="mot">Motivo: ${esc(o.motivo)}</p>
    </div>`).join('');
  const soap = p.secoes
    .map((sec) => `<div class="soap"><h4><b>${esc(sec.letra)}</b> ${esc(sec.titulo)}</h4>${sec.itens
      .map((i) => `<p><em>${esc(i.rotulo)}:</em> ${esc(i.texto)}</p>`)
      .join('')}</div>`)
    .join('');
  const assinatura = p.finalizadoEm
    ? `<p class="assin">Assinado por ${esc(p.veterinario)}${p.crmv ? ' · CRMV ' + esc(p.crmv) : ''} em ${esc(dataHoraBR(p.finalizadoEm))}</p>`
    : '';
  const adendos = p.adendos
    .map((a) => `<div class="oc"><strong>Adendo</strong><span>${esc(dataHoraBR(a.em))}${a.por ? ' · ' + esc(a.por) : ''}</span><p>${esc(a.texto)}</p><p class="mot">Motivo: ${esc(a.motivo)}</p></div>`)
    .join('');
  const corpo = soap ? soap + adendos + assinatura : campos
    .filter(([, t]) => !!t)
    .map(([r, t]) => `<div class="campo"><h4>${esc(r)}</h4><p>${esc(t)}</p></div>`)
    .join('');
  return `
    <section class="consulta">
      <header>
        <h3>Consulta de ${esc(dataBR(p.data))}${p.hora ? ' · ' + esc(p.hora) : ''}</h3>
        ${p.veterinario ? `<span>Veterinário(a): ${esc(p.veterinario)}</span>` : ''}
      </header>
      ${ocorrencias}
      ${sinais ? `<p class="sinais">${sinais}</p>` : ''}
      ${corpo || (ocorrencias ? '' : '<p class="vazio">Sem anotações nesta consulta.</p>')}
    </section>`;
}

function montarHtml(pet: DadosPdfPet, lista: Prontuario[]): string {
  const infos = ([
    ['Espécie', pet.especie],
    ['Sexo', pet.sexo],
    ['Idade', pet.idade],
    ['Peso cadastrado', pet.peso],
    ['Tutor', pet.tutor],
  ] as [string, string | undefined][]).filter(([, v]) => !!v);
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8">
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #1f2a44; font: 12px/1.5 -apple-system, 'Segoe UI', Roboto, Arial, sans-serif; }
  .topo { display: flex; align-items: center; justify-content: space-between; padding-bottom: 12px; border-bottom: 2px solid #183C98; }
  .marca { color: #183C98; font-size: 22px; font-weight: 800; }
  .topo div { text-align: right; color: #52627D; font-size: 11px; }
  h1 { margin: 18px 0 4px; color: #183B72; font-size: 22px; }
  .sub { margin: 0 0 14px; color: #52627D; }
  .ficha { display: flex; flex-wrap: wrap; gap: 6px 22px; margin-bottom: 18px; padding: 12px 14px; border: 1px solid #E1E6F0; border-radius: 8px; background: #F6F8FC; }
  .ficha small { display: block; color: #71809A; font-size: 10px; text-transform: uppercase; letter-spacing: .05em; }
  .ficha strong { font-size: 13px; }
  .consulta { margin-bottom: 14px; padding: 12px 14px; border: 1px solid #E1E6F0; border-radius: 8px; page-break-inside: avoid; }
  .consulta header { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 8px; padding-bottom: 6px; border-bottom: 1px solid #EEF2FA; }
  .consulta h3 { margin: 0; color: #183B72; font-size: 14px; }
  .consulta header span { color: #71809A; font-size: 11px; }
  .sinais { margin: 0 0 8px; color: #52627D; }
  .campo { margin-bottom: 8px; }
  .campo h4 { margin: 0; color: #71809A; font-size: 10px; text-transform: uppercase; letter-spacing: .05em; }
  .campo p { margin: 2px 0 0; white-space: pre-line; }
  .oc { margin-bottom: 8px; padding: 6px 10px; border-left: 3px solid #5d6ed3; border-radius: 6px; background: #eef1ff; }
  .oc-reagendada { border-left-color: #6b46c1; background: #f4effd; }
  .oc-cancelada { border-left-color: #d64545; background: #fdeeee; }
  .oc span { margin-left: 6px; color: #71809A; font-size: 11px; }
  .oc p { margin: 2px 0 0; }
  .mot { font-style: italic; }
  .soap { margin-bottom: 8px; }
  .soap h4 { margin: 0 0 2px; color: #183B72; font-size: 12px; }
  .soap h4 b { display: inline-block; width: 18px; height: 18px; margin-right: 4px; border-radius: 4px; background: #183C98; color: #fff; text-align: center; line-height: 18px; }
  .soap p { margin: 1px 0; white-space: pre-line; }
  .soap em { color: #71809A; font-style: normal; }
  .assin { margin: 8px 0 0; padding-top: 6px; border-top: 1px dashed #E1E6F0; color: #52627D; font-size: 11px; }
  .vazio { margin: 0; color: #71809A; }
  .rodape { margin-top: 18px; padding-top: 8px; border-top: 1px solid #E1E6F0; color: #98a0b6; font-size: 10px; text-align: center; }
</style></head><body>
  <div class="topo"><span class="marca">PetVitaliz</span><div>PetVitaliz · Clínica veterinária<br>Emitido em ${esc(dataHoraBR(new Date().toISOString()))}</div></div>
  <h1>Prontuário · ${esc(pet.nome)}</h1>
  <p class="sub">${lista.length} ${lista.length === 1 ? 'registro' : 'registros'} de atendimento</p>
  ${infos.length ? `<div class="ficha">${infos.map(([r, v]) => `<div><small>${esc(r)}</small><strong>${esc(v || '')}</strong></div>`).join('')}</div>` : ''}
  ${lista.map(blocoConsulta).join('')}
  <p class="rodape">Documento gerado pelo app PetVitaliz. Dúvidas: (11) 4002-8922 · equipepetvitaliz@gmail.com</p>
</body></html>`;
}

/** Gera o PDF e abre o compartilhar do celular (salvar em Arquivos, WhatsApp, e-mail...). */
export async function baixarProntuarioPdf(pet: DadosPdfPet, lista: Prontuario[]): Promise<void> {
  const html = montarHtml(pet, lista);
  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }
  const { base64 } = await Print.printToFileAsync({ html, base64: true });
  if (!base64) {
    throw new Error('O PDF veio vazio.');
  }
  const nomeArquivo = `Prontuario-${pet.nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'pet'}.pdf`;
  const pdf = new File(Paths.cache, nomeArquivo);
  if (pdf.exists) {
    pdf.delete();
  }
  pdf.create();
  pdf.write(base64, { encoding: 'base64' });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(pdf.uri, {
      mimeType: 'application/pdf',
      UTI: 'com.adobe.pdf',
      dialogTitle: `Prontuário de ${pet.nome}`,
    });
  } else {
    await Print.printAsync({ uri: pdf.uri });
  }
}
