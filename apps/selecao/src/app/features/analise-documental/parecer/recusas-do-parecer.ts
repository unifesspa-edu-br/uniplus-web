import { type ProblemDetails, type ProblemValidationError } from '@uniplus/shared-core/http';
import { ResultadoDoDocumentoCodigo, type PedidoDeParecerDto } from '@uniplus/shared-data/selecao';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import { recusaVista, type TabelaDeRecusas } from '../../../envio-de-comando/causas-da-recusa';
import type { RecusaDoComando } from '../../../envio-de-comando/envio-do-comando';
import type { DocumentoDoParecer } from './documento-do-parecer';
import type { CampoDoAceite, CampoDoDocumento, ErrosDoParecer } from './erros-do-parecer';
import type { ValoresDoParecer } from './formulario-do-parecer';
import { todosAceitos } from './situacao-dos-documentos';

const TABELA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    // Os textos da API mandam abrir ou recarregar o cadastro, o que a tela já faz sozinha.
    'avaliacao.precondicao_falhou':
      'O cadastro mudou depois que você o abriu. Confira os documentos antes de registrar.',
    'avaliacao.precondicao_requerida':
      'Não foi possível conferir qual versão do cadastro você estava vendo. Confira e registre de novo.',
    precondicao_malformada:
      'Não foi possível conferir qual versão do cadastro você estava vendo. Confira e registre de novo.',
    'conferencia_da_banca.alterada_em_outra_aba':
      'As marcações da lista de conferência mudaram em outra aba. O que você marcou aqui foi mantido: confira a lista antes de registrar.',
  },
};

/** O que há na tela agora: só neles uma recusa pode aparecer junto ao campo. */
export interface CamposEmTela {
  readonly documentos: readonly DocumentoDoParecer[];
  readonly chaves: readonly string[];
  readonly valores: ValoresDoParecer;
}

export interface RecusaDoParecer {
  readonly erros: ErrosDoParecer;
  /** As que não têm campo na tela, para o resumo. */
  readonly gerais: readonly RecusaDoCampo[];
  readonly incerta: boolean;
}

type Destino =
  | { readonly grupo: 'documento'; readonly id: string; readonly campo: CampoDoDocumento }
  | { readonly grupo: 'conferencia'; readonly chave: string }
  | { readonly grupo: 'aceite'; readonly campo: CampoDoAceite };

const CAMPO_DE_DOCUMENTO =
  /^itens\[(\d+)\](?:\.(itemId|resultado|motivoId|texto|itensDoEdital)(?:\[(\d+)\])?)?$/;
const CAMPO_DE_MARCACAO = /^marcacoes\[(\d+)\](?:\.(?:chave|resposta))?$/;
const SEM_DECISAO = 'parecer_da_banca.item_sem_decisao';

function identificador(causa: ProblemValidationError, lista: string): string | null {
  const achado = causa.identificadores?.find((item) => item.lista === lista);
  return achado?.identificador ?? null;
}

function destinoNoDocumento(
  causa: ProblemValidationError,
  enviado: PedidoDeParecerDto,
): Destino | null {
  const [, posicao, campo] = CAMPO_DE_DOCUMENTO.exec(causa.field ?? '') ?? [];
  const id = identificador(causa, 'itens') ?? enviado.itens[Number(posicao)]?.itemId;
  if (!id) return null;
  const semPosicao = causa.code.endsWith(SEM_DECISAO) ? 'resultado' : 'geral';
  const doCampo = campo && campo !== 'itemId' ? (campo as CampoDoDocumento) : 'geral';
  return { grupo: 'documento', id, campo: posicao === undefined ? semPosicao : doCampo };
}

function destinoNaConferencia(
  causa: ProblemValidationError,
  enviado: PedidoDeParecerDto,
): Destino | null {
  const posicao = CAMPO_DE_MARCACAO.exec(causa.field ?? '')?.[1];
  const chave = identificador(causa, 'marcacoes') ?? enviado.marcacoes[Number(posicao)]?.chave;
  return chave ? { grupo: 'conferencia', chave } : null;
}

function destinoDa(causa: ProblemValidationError, enviado: PedidoDeParecerDto): Destino | null {
  const campo = causa.field ?? '';
  if (campo === 'motivoFavoravelId' || campo === 'textoDoAceite') return { grupo: 'aceite', campo };
  if (campo.startsWith('itens')) return destinoNoDocumento(causa, enviado);
  return campo.startsWith('marcacoes') ? destinoNaConferencia(causa, enviado) : null;
}

/** O campo do documento não aceito só existe na tela enquanto ele está como não aceito. */
function documentoEmTela(
  { id, campo }: Extract<Destino, { grupo: 'documento' }>,
  tela: CamposEmTela,
): boolean {
  const documento = tela.documentos.find((candidato) => candidato.itemId === id);
  if (!documento) return false;
  if (campo === 'geral') return true;
  if (campo === 'resultado') return !documento.semAcesso;
  return tela.valores.documentos[id]?.resultado === ResultadoDoDocumentoCodigo.NAO_ACEITO;
}

function estaEmTela(destino: Destino, tela: CamposEmTela): boolean {
  if (destino.grupo === 'documento') return documentoEmTela(destino, tela);
  if (destino.grupo === 'conferencia') return tela.chaves.includes(destino.chave);
  return todosAceitos(tela.documentos, tela.valores);
}

/** A recusa de um item do edital diz qual foi. */
function textoDaCausa(causa: ProblemValidationError, enviado: PedidoDeParecerDto): string {
  const [, posicao, campo, item] = CAMPO_DE_DOCUMENTO.exec(causa.field ?? '') ?? [];
  if (campo !== 'itensDoEdital' || item === undefined) return causa.message;
  const recusado = enviado.itens[Number(posicao)]?.itensDoEdital[Number(item)];
  return recusado ? `${recusado}: ${causa.message}` : causa.message;
}

function comTexto(anterior: string | undefined, texto: string): string {
  return anterior ? `${anterior} ${texto}` : texto;
}

/** Os textos de um grupo de campos com mais um, no campo apontado. */
function comMaisUm<T extends Readonly<Partial<Record<string, string>>>>(
  campos: T,
  campo: string,
  texto: string,
): T {
  return { ...campos, [campo]: comTexto(campos[campo], texto) };
}

function marcar(erros: ErrosDoParecer, destino: Destino, texto: string): ErrosDoParecer {
  if (destino.grupo === 'conferencia') {
    return { ...erros, conferencia: comMaisUm(erros.conferencia, destino.chave, texto) };
  }
  if (destino.grupo === 'aceite') {
    return { ...erros, aceite: comMaisUm(erros.aceite, destino.campo, texto) };
  }
  const doDocumento = comMaisUm(erros.documentos[destino.id] ?? {}, destino.campo, texto);
  return { ...erros, documentos: { ...erros.documentos, [destino.id]: doDocumento } };
}

/** A causa sem campo na tela; a de um documento diz de qual, quando ele ainda está lá. */
function causaGeral(
  problema: ProblemDetails,
  causa: ProblemValidationError,
  tela: CamposEmTela,
): RecusaDoCampo {
  const vista = recusaVista(
    { problema: { ...problema, errors: [causa] }, incerta: false },
    {},
    TABELA,
  );
  const id = identificador(causa, 'itens');
  const titulo = tela.documentos.find((documento) => documento.itemId === id)?.titulo;
  const [geral] = vista.gerais;
  return titulo ? { ...geral, mensagem: `${titulo}: ${geral.mensagem}` } : geral;
}

function semRepeticao(causas: readonly RecusaDoCampo[]): readonly RecusaDoCampo[] {
  const porTexto = new Map(causas.map((causa) => [`${causa.codigo} ${causa.mensagem}`, causa]));
  return [...porTexto.values()];
}

function distribuir(
  problema: ProblemDetails,
  enviado: PedidoDeParecerDto,
  tela: CamposEmTela,
): Omit<RecusaDoParecer, 'incerta'> {
  let erros: ErrosDoParecer = { documentos: {}, conferencia: {}, aceite: {} };
  const gerais: RecusaDoCampo[] = [];
  for (const causa of problema.errors ?? []) {
    const destino = destinoDa(causa, enviado);
    if (destino && estaEmTela(destino, tela)) {
      erros = marcar(erros, destino, textoDaCausa(causa, enviado));
    } else gerais.push(causaGeral(problema, causa, tela));
  }
  return { erros, gerais: semRepeticao(gerais) };
}

/** Todas as recusas, cada uma no seu campo por posição e identificador; as demais no resumo. */
export function recusaDoParecer(
  recusa: RecusaDoComando | null,
  enviado: PedidoDeParecerDto | null,
  tela: CamposEmTela,
): RecusaDoParecer {
  const problema = recusa?.problema;
  if (!problema?.errors?.length || !enviado) {
    const { gerais, incerta } = recusaVista(recusa, {}, TABELA);
    return { erros: { documentos: {}, conferencia: {}, aceite: {} }, gerais, incerta };
  }
  return { ...distribuir(problema, enviado, tela), incerta: recusa?.incerta ?? false };
}

const CODIGOS_QUE_RETIRAM = [
  'uniplus.selecao.avaliacao.nao_atribuida_a_voce',
  'uniplus.selecao.avaliacao.resultado_publicado',
];

/**
 * O que fazer com o cadastro depois da recusa: tirar os dados da tela, porque ele não é mais da
 * pessoa ou já não se altera; ler de novo, porque mudou; ou nada, porque o problema é o preenchido.
 */
export function providenciaDaRecusa(problema: ProblemDetails): 'retirar' | 'reler' | 'nenhuma' {
  const codigos = [problema.code, ...(problema.errors ?? []).map((causa) => causa.code)];
  const semAcesso = problema.status === 403 || problema.status === 404;
  if (semAcesso || codigos.some((codigo) => CODIGOS_QUE_RETIRAM.includes(codigo))) return 'retirar';
  const mudou = [409, 412, 428].includes(problema.status);
  return mudou || codigos.some((c) => c.endsWith('precondicao_malformada')) ? 'reler' : 'nenhuma';
}
