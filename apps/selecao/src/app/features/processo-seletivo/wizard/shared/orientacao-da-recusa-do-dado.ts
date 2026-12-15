import { RECUSAS_DA_COMPROVACAO } from './recusas-da-comprovacao';

import type { ProblemDetails } from '@uniplus/shared-core/http';
import { ehColetavel } from '@uniplus/shared-inscricao/formulario';

import {
  codigosDosFormulariosDaFase,
  formularioQueColeta,
  recusaDeFaseDoGatilho,
  type FaseNoCronograma,
  type LugarDaExigencia,
  type ProducaoDosDados,
  type RecusaDaRepeticao,
  type RecusaDeFase,
} from './producao-dos-dados';

/**
 * O que fazer quando o documento não pode se repetir pelo grupo escolhido. A repetição herdada é do
 * grupo de alternativas, que a tela não edita: a saída é devolver o grupo a um formulário que o
 * responda até a fase, ou tirar o documento dela — nunca um campo que o documento não tem.
 */
export function orientacaoDaRecusaDaRepeticao(
  recusa: RecusaDaRepeticao,
  producao: ProducaoDosDados,
  nomes: NomesDaOrientacao,
  herdada = false,
): string {
  const outraEscolha = escolhaParaRepeticao(herdada);
  if (recusa.tipo === 'GRUPO_INEXISTENTE') {
    return `Nenhum formulário do processo tem mais o grupo “${recusa.grupo}”, pelo qual o documento se repete. Como resolver: ${outraEscolha}.`;
  }

  const causa = causaDaRecusaDaRepeticao(recusa, nomes);
  const saidas = saidasDaRepeticao(recusa, producao, nomes, herdada);
  return `${causa} Como resolver: ${saidas.join('; ou ')}.`;
}

function escolhaParaRepeticao(herdada: boolean): string {
  return herdada
    ? 'no passo Formulários, ponha o grupo num formulário respondido até a fase do documento; ou retire este documento da fase'
    : 'escolha outro grupo em “Repetir por”, ou “Não repete”';
}

function saidasDaRepeticao(
  recusa: Extract<RecusaDaRepeticao, { tipo: 'GRUPO_FORA_DO_LUGAR' }>,
  producao: ProducaoDosDados,
  nomes: NomesDaOrientacao,
  herdada: boolean,
): string[] {
  const escolha = escolhaParaRepeticao(herdada);
  return herdada
    ? [escolha]
    : [
        ...saidaPorOutroLugar(recusa.recusa.dado, { ...producao, catalogo: new Map() }, nomes),
        escolha,
      ];
}

function causaDaRecusaDaRepeticao(
  recusa: Extract<RecusaDaRepeticao, { tipo: 'GRUPO_FORA_DO_LUGAR' }>,
  nomes: NomesDaOrientacao,
): string {
  const grupo = `O grupo “${recusa.grupo.rotulo}”`;
  const fase = nomes.fase(recusa.recusa.faseCodigo);
  return recusa.recusa.tipo === 'SO_DA_ISENCAO'
    ? `${grupo} é respondido no formulário de isenção e só repete documento apresentado nele, na fase ${fase}.`
    : recusa.recusa.tipo === 'FASE_POSTERIOR'
      ? `${grupo} é respondido na fase ${fase}, depois da fase em que o documento é exigido.`
      : `${grupo} é respondido na fase ${fase}, que o cronograma não tem.`;
}

/** Por que o grupo não é oferecido para a repetição do documento, curto o bastante para a dica do campo. */
export function motivoDoGrupoForaDoLugar(
  recusa: Extract<RecusaDaRepeticao, { tipo: 'GRUPO_FORA_DO_LUGAR' }>,
  nomes: NomesDaOrientacao,
): string {
  const fase = nomes.fase(recusa.recusa.faseCodigo);
  return recusa.recusa.tipo === 'SO_DA_ISENCAO'
    ? `“${recusa.grupo.rotulo}”, respondido só no formulário de isenção`
    : `“${recusa.grupo.rotulo}”, respondido na fase ${fase}, depois desta`;
}

/**
 * O que fazer quando o gatilho cita campo de membro fora da repetição pelo grupo que o coleta: o
 * campo só tem valor em cada ocorrência do grupo, e fora dela não há de quem lê-lo.
 */
export function orientacaoDoCampoDeMembroForaDaRepeticao(
  dado: string,
  producao: ProducaoDosDados,
  nomes: NomesDaOrientacao,
): string {
  const coletor = [...producao.grupos.values()].find((grupo) => grupo.campos.includes(dado));
  const campo = `“${nomes.dado(dado)}”`;
  return coletor === undefined
    ? `${campo} é campo de grupo repetível, e nenhum grupo dos formulários do processo o coleta. Como resolver: retire esta condição.`
    : `${campo} é campo do grupo “${coletor.rotulo}” e só condiciona documento que se repete por ele. Como resolver: escolha “${coletor.rotulo}” em “Repetir por”; ou retire esta condição.`;
}

/** Como a tela nomeia o dado e a fase na orientação. */
export interface NomesDaOrientacao {
  readonly dado: (codigo: string) => string;
  readonly fase: (codigo: string) => string;
}

/**
 * A recusa dita com o que fazer para resolvê-la. Cada saída proposta é conferida pela própria
 * regra antes de ser oferecida — a fase e o formulário para onde levar a exigência, o formulário
 * para onde levar o campo —, para que segui-la não termine em outra recusa. Sem saída que passe,
 * resta retirar a condição.
 */
export function orientacaoDaRecusaDeFase(
  recusa: RecusaDeFase,
  lugar: LugarDaExigencia,
  producao: ProducaoDosDados,
  nomes: NomesDaOrientacao,
): string {
  const dado = `“${nomes.dado(recusa.dado)}”`;
  const causa = causaDaRecusa(recusa, dado, nomes);

  const saidas = [
    ...saidaPorOutroLugar(recusa.dado, producao, nomes),
    ...orientacoesDeColeta(dado, saidasPorOutroFormulario(recusa.dado, lugar, producao), producao),
  ];
  return `${causa} Como resolver: ${completarSaidasDaRecusa(recusa, nomes, saidas)}.`;
}

function orientacoesDeColeta(
  dado: string,
  codigos: readonly string[],
  producao: ProducaoDosDados,
): string[] {
  return codigos.map(
    (codigo) => `colete ${dado} no formulário ${nomeDoFormulario(codigo, producao)}`,
  );
}

function nomeDoFormulario(codigo: string | null, producao: ProducaoDosDados): string {
  const formulario = producao.formularios.find((item) => item.codigo === codigo);
  if (formulario?.daInscricao) return 'de inscrição';
  if (formulario?.daIsencao) return 'de isenção';
  return 'correspondente';
}

function completarSaidasDaRecusa(
  recusa: RecusaDeFase,
  nomes: NomesDaOrientacao,
  saidas: string[],
): string {
  if (saidas.length === 0 && recusa.tipo === 'FASE_FORA_DO_CRONOGRAMA') {
    saidas.push(
      `acrescente ao cronograma a fase ${nomes.fase(recusa.faseCodigo)} e exija o documento nela ou em fase posterior`,
    );
  }
  return saidas.length === 0 ? 'retire esta condição' : saidas.join('; ou ');
}

function causaDaRecusa(recusa: RecusaDeFase, dado: string, nomes: NomesDaOrientacao): string {
  switch (recusa.tipo) {
    case 'FASE_FORA_DO_CRONOGRAMA':
      return recusa.origem === recusa.dado
        ? `${dado} só é conhecido na fase ${nomes.fase(recusa.faseCodigo)}, que o cronograma não tem.`
        : `${dado} depende de “${nomes.dado(recusa.origem)}”, só conhecido na fase ${nomes.fase(recusa.faseCodigo)}, que o cronograma não tem.`;
    case 'FASE_POSTERIOR':
      return `${dado} só é conhecido na fase ${nomes.fase(recusa.faseCodigo)}, depois da fase em que o documento é exigido.`;
    case 'SO_DA_ISENCAO':
      return `${dado} vem do formulário de isenção e só condiciona documento apresentado nele, que se responde na fase ${nomes.fase(recusa.faseCodigo)}.`;
  }
}

/**
 * Os lugares em que a exigência pode citar o dado, ditos como saída — nenhum quando não há. O
 * lugar é o par fase e formulário: na fase que divide inscrição e isenção, o dado só da isenção
 * vale no documento da isenção e não no da inscrição. A fase em que todo formulário aceita é dita
 * inteira; a que aceita só algum, com o formulário.
 */
function saidaPorOutroLugar(
  dado: string,
  producao: ProducaoDosDados,
  nomes: NomesDaOrientacao,
): readonly string[] {
  const emOrdem = [...producao.fases].sort((uma, outra) => uma.ordem - outra.ordem);
  const aceitas = fasesQueAceitam(dado, emOrdem, producao);
  if (aceitas.length === 0) return [];

  if (aceitas.some(({ inteira }) => !inteira))
    return [saidaPorFormulario(aceitas, nomes, producao)];
  return aceitas.length === 1
    ? [`exija o documento na fase ${nomes.fase(aceitas[0].fase.codigo)}`]
    : [saidaParaFasesInteiras(aceitas, emOrdem, nomes)];
}

function saidaParaFasesInteiras(
  aceitas: readonly FaseQueAceita[],
  emOrdem: readonly FaseNoCronograma[],
  nomes: NomesDaOrientacao,
): string {
  const primeira = aceitas[0];
  const posteriores = emOrdem.filter((fase) => fase.ordem >= primeira.fase.ordem);
  return aceitas.length === posteriores.length
    ? `exija o documento na fase ${nomes.fase(primeira.fase.codigo)} ou em fase posterior`
    : `exija o documento numa destas fases: ${aceitas.map(({ fase }) => nomes.fase(fase.codigo)).join(', ')}`;
}

/** Uma fase que aceita o dado em algum lugar, e se aceita em todos os formulários que responde. */
interface FaseQueAceita {
  readonly fase: FaseNoCronograma;
  readonly aceitos: readonly LugarDaExigencia[];
  readonly inteira: boolean;
}

function fasesQueAceitam(
  dado: string,
  fasesEmOrdem: readonly FaseNoCronograma[],
  producao: ProducaoDosDados,
): readonly FaseQueAceita[] {
  return fasesEmOrdem
    .map((fase) => {
      const lugares = lugaresDaFase(fase, producao);
      const aceitos = lugares.filter(
        (lugar) => recusaDeFaseDoGatilho(dado, lugar, producao) === null,
      );
      return { fase, aceitos, inteira: aceitos.length === lugares.length };
    })
    .filter(({ aceitos }) => aceitos.length > 0);
}

/** Quando só alguns formulários da fase aceitam, a saída diz o formulário e a fase de cada um. */
function saidaPorFormulario(
  aceitas: readonly FaseQueAceita[],
  nomes: NomesDaOrientacao,
  producao: ProducaoDosDados,
): string {
  const destinos = aceitas.flatMap(({ fase, inteira, aceitos }) =>
    inteira
      ? [`na fase ${nomes.fase(fase.codigo)}`]
      : aceitos.map(
          ({ formularioCodigo }) =>
            `no formulário ${nomeDoFormulario(formularioCodigo, producao)}, na fase ${nomes.fase(fase.codigo)}`,
        ),
  );
  return `exija o documento ${destinos.join(' ou ')}`;
}

/** Os lugares de uma fase: um por formulário que ela responde, ou a fase só, quando não responde nenhum. */
function lugaresDaFase(
  fase: FaseNoCronograma,
  producao: ProducaoDosDados,
): readonly LugarDaExigencia[] {
  const codigos = codigosDosFormulariosDaFase(producao, fase.codigo);
  return codigos.length === 0
    ? [{ faseCodigo: fase.codigo, formularioCodigo: null }]
    : codigos.map((formularioCodigo) => ({ faseCodigo: fase.codigo, formularioCodigo }));
}

/** Os formulários para onde levar a coleta do dado faz o gatilho valer onde a exigência é cobrada. */
function saidasPorOutroFormulario(
  dado: string,
  lugar: LugarDaExigencia,
  producao: ProducaoDosDados,
): readonly string[] {
  const doCatalogo = producao.catalogo.get(dado);
  if (doCatalogo === undefined || !ehColetavel(doCatalogo)) return [];

  return outrosFormularios(dado, producao)
    .filter((destino) => aceitaColetaNoFormulario(dado, lugar, producao, destino.codigo))
    .map((destino) => destino.codigo);
}

function aceitaColetaNoFormulario(
  dado: string,
  lugar: LugarDaExigencia,
  producao: ProducaoDosDados,
  codigo: string,
): boolean {
  return recusaDeFaseDoGatilho(dado, lugar, comColetaEm(producao, dado, codigo)) === null;
}

function outrosFormularios(dado: string, producao: ProducaoDosDados) {
  const atual = formularioQueColeta(dado, producao);
  return producao.formularios.filter(
    (formulario) => formulario.codigo !== atual?.codigo && formulario.faseCodigo !== '',
  );
}

/** A produção com o dado coletado só pelo formulário do código dado. */
function comColetaEm(producao: ProducaoDosDados, dado: string, codigo: string): ProducaoDosDados {
  return {
    ...producao,
    formularios: producao.formularios.map((formulario) => {
      const dados = new Set([...formulario.dados].filter((codigo) => codigo !== dado));
      if (formulario.codigo === codigo) dados.add(dado);
      return { ...formulario, dados };
    }),
  };
}

/** Onde o operador declara o formulário do documento, como a superfície da fase o rotula. */
const CAMPO_DO_FORMULARIO = 'no campo “Formulário” do documento, na fase';

/**
 * As recusas do servidor sobre onde o documento é cobrado — a fase do dado que o gatilho cita e o
 * formulário a que o documento pertence — ditas com o que fazer. Servem quando a conferência da
 * tela não as previu: o servidor não diz qual documento nem qual condição, e por isso o texto
 * orienta pelo caso e pelo campo que o resolve, sem nomeá-los.
 */
const RECUSA_DA_EXIGENCIA_DO_SERVIDOR: ReadonlyMap<string, string> = new Map([
  ...RECUSAS_DA_COMPROVACAO,
  [
    'uniplus.selecao.processo_seletivo.dado_conhecido_em_fase_posterior',
    'Uma condição de documento exigido ou de item de conferência cita dado que só é conhecido depois da fase em que ela se aplica. Ajuste a condição ou use uma fase em que o dado já seja conhecido, ou colete o dado num formulário respondido até essa fase.',
  ],
  [
    'uniplus.selecao.documento_exigido.dado_de_formulario_nao_alcancado',
    'Uma condição de documento exigido cita dado que ainda não é conhecido no formulário em que o documento é apresentado. Ajuste a condição ou escolha um formulário em que o dado já seja conhecido.',
  ],
  [
    'uniplus.selecao.processo_seletivo.fase_do_dado_fora_do_cronograma',
    'Uma condição de documento exigido ou de item de conferência cita dado que só é conhecido numa fase que o cronograma não tem. Acrescente essa fase ao cronograma e use a condição nela ou em fase posterior, ou retire a condição.',
  ],
  [
    'uniplus.selecao.documento_exigido.tipo_documento_com_protecao_pendente',
    'Um documento exigido é de um tipo que aguarda a aprovação da proteção de dados e não aceita vínculo novo. Retire o documento da lista, ou espere a proteção de dados aprovar o tipo ou o administrador do catálogo aceitar a recomendação dela.',
  ],
  [
    'uniplus.selecao.formulario_processo.codigo_obrigatorio',
    `Falta o código de um formulário ou a escolha do formulário de um documento. Revise os formulários do processo e escolha o formulário ${CAMPO_DO_FORMULARIO} em que ele é exigido.`,
  ],
  [
    'uniplus.selecao.formulario_processo.exigencia_em_formulario_de_outra_fase',
    `Um documento exigido declara um formulário que a fase dele não responde. Escolha ${CAMPO_DO_FORMULARIO} em que ele é exigido, um dos formulários que ela responde.`,
  ],
  [
    'uniplus.selecao.formulario_processo.exigencia_em_formulario_inexistente',
    `Um documento exigido declara um formulário que não existe. Escolha ${CAMPO_DO_FORMULARIO} em que ele é exigido, um dos formulários que ela responde.`,
  ],
  [
    'uniplus.selecao.regra_de_comprovacao.grupo_para_repeticao_nao_declarado',
    'Um documento exigido se repete por um grupo que nenhum formulário do processo tem. Escolha outro grupo, ou “Não repete”, no campo “Repetir por” do documento, na fase; quando a repetição é do grupo de alternativas, ponha o grupo de volta num formulário, no passo Formulários.',
  ],
  [
    'uniplus.selecao.regra_de_comprovacao.repeticao_dentro_de_repeticao',
    'Um documento exigido se repete por um grupo dentro de um grupo de alternativas que já se repete. Escolha “Não repete” no campo “Repetir por” do documento: ele já se repete pelo grupo de alternativas.',
  ],
  [
    'uniplus.predicado_dnf.dado_nao_coletado_pelo_processo',
    'Uma condição de documento exigido cita dado que o processo não coleta, ou campo de grupo repetível em documento que não se repete por esse grupo. Escolha o grupo no campo “Repetir por” do documento, colete o dado num formulário, ou retire a condição.',
  ],
  [
    'uniplus.selecao.regra_de_comprovacao.grupo_com_formularios_diferentes',
    `Os documentos de um grupo de alternativas estão em formulários diferentes, e o candidato satisfaz o grupo num formulário só. Escolha o mesmo formulário para todos eles, ${CAMPO_DO_FORMULARIO} do grupo.`,
  ],
]);

/**
 * A recusa do servidor sobre onde o documento é cobrado, com a orientação; `null` quando a recusa é
 * outra. O código vem no problema, ou em cada erro dele quando a recusa é de forma — a do formulário
 * que não existe chega assim, junto com as outras recusas de forma do mesmo envio.
 */
export function recusaDaExigenciaDoServidor(
  problema: Pick<ProblemDetails, 'code' | 'errors'>,
): string | null {
  const codigos = [problema.code, ...(problema.errors ?? []).map((erro) => erro.code)];
  return (
    codigos
      .map((codigo) => RECUSA_DA_EXIGENCIA_DO_SERVIDOR.get(codigo))
      .find((orientacao) => orientacao !== undefined) ?? null
  );
}
