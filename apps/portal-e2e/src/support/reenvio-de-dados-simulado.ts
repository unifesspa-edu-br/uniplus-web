import type { Page, Route } from '@playwright/test';
import type {
  FormularioDaConvocacaoDto,
  ItemDoPedidoDeReenvioDto,
  ReenvioDoPedidoRequest,
  SituacaoDoItemDoPedidoCodigo,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  FormularioGuardado,
  type RespostaDaApi,
  simularFormularioGuardado,
  VERSAO_ANTIGA,
} from './convocacao-simulada';
import {
  abrirPaginaDosPedidos,
  COMPROVANTE_DO_REENVIO,
  PEDIDO,
  RECIBO,
  simularRespostasAosPedidos,
} from './pedidos-de-reenvio-simulados';

type Formulario = FormularioDaConvocacaoDto['formulario'];

/** Um texto sem onde quebrar, para provar que a página o quebra em tela estreita. */
export const EXPLICACAO_DA_RENDA =
  'O valor não confere com o arquivo contracheque_de_dezembro_com_descontos_e_adicionais_digitalizado_em_alta_resolucao.pdf';
/** O nome do campo de cada pessoa da família. */
export const RENDA_DE_MARIA = 'Renda mensal, Maria Marli';
export const RENDA_DE_JOAO = 'Renda mensal, João Bento';
export const ITEM_DE_JOAO = '0199e000-0000-7000-8000-0000000000b2';

const GRUPO = 'COMPOSICAO_FAMILIAR';
const PAGINA = 'Inscricao:SECAO_7';
const OCORRENCIAS = { minimo: 0, maximo: null, incluiCandidato: false };
const ABERTO = { codigo: 'ABERTO' as SituacaoDoItemDoPedidoCodigo, rotulo: 'Aberto' };
const REENVIADO = { codigo: 'REENVIADO' as SituacaoDoItemDoPedidoCodigo, rotulo: 'Reenviado' };

/** O formulário com a renda de duas pessoas da família e o pedido das duas; a API guarda o reenvio. */
export class FormularioComRendaPedida extends FormularioGuardado {
  private itens: readonly ItemDoPedidoDeReenvioDto[] = [
    rendaDe('0199e000-0000-7000-8000-0000000000b1', 'membro-1', 'Maria Marli'),
    rendaDe(ITEM_DE_JOAO, 'membro-2', 'João Bento'),
  ];
  /** O corpo do último reenvio aceito. */
  recebido: ReenvioDoPedidoRequest | null = null;

  responderAosPedidos(): RespostaDaApi {
    const contentType = 'application/vnd.uniplus.pedidos-de-reenvio.v1+json';
    return { status: 200, contentType, corpo: [{ ...PEDIDO, itens: this.itens }] };
  }

  reenviar(rota: Route): RespostaDaApi {
    if (rota.request().method() === 'OPTIONS') return RECEBIDO;
    if (rota.request().headers()['if-match'] !== this.eTag) return VERSAO_ANTIGA;
    const recebido = rota.request().postDataJSON() as ReenvioDoPedidoRequest;
    const ids = new Set(recebido.itens.map((item) => item.itemDoPedidoId));
    this.recebido = recebido;
    this.itens = this.itens.map((item) => (ids.has(item.itemDoPedidoId) ? reenviado(item) : item));
    this.criarRevisao();
    return { ...RECEBIDO, eTag: this.eTag };
  }

  protected override conteudo(): FormularioDaConvocacaoDto {
    const conteudo = super.conteudo();
    const ocorrencias = [
      { id: 'membro-1', respostas: { RENDA: 1000 } },
      { id: 'membro-2', respostas: { RENDA: 2000 } },
    ];
    return {
      ...conteudo,
      formulario: comARendaDaFamilia(conteudo.formulario),
      grupos: { [GRUPO]: ocorrencias },
    };
  }
}

const RECEBIDO: RespostaDaApi = {
  status: 200,
  contentType: 'application/vnd.uniplus.recibo-do-reenvio.v1+json',
  corpo: RECIBO,
};

function rendaDe(
  itemDoPedidoId: string,
  ocorrenciaId: string,
  rotulo: string,
): ItemDoPedidoDeReenvioDto {
  return {
    itemDoPedidoId,
    nome: 'Renda mensal',
    explicacao: EXPLICACAO_DA_RENDA,
    dado: { codigo: 'RENDA', grupoCodigo: GRUPO },
    pessoa: { ocorrenciaId, rotulo },
    situacao: ABERTO,
  };
}

function reenviado(item: ItemDoPedidoDeReenvioDto): ItemDoPedidoDeReenvioDto {
  return {
    ...item,
    situacao: REENVIADO,
    recebidoEm: RECIBO.recebidoEm,
    numeroDoComprovante: COMPROVANTE_DO_REENVIO,
  };
}

/** Acrescenta o grupo da família à última seção, com a mesma regra da resposta que ela já pede. */
function comARendaDaFamilia(base: Formulario): Formulario {
  const { coleta, regras } = base.formulario;
  return {
    ...base,
    formulario: {
      ...base.formulario,
      coleta: { ...coleta, grupos: [grupoColetado(coleta.itens[0])] },
      regras: { ...regras, paginas: regras.paginas.map(comARegraDaRenda) },
    },
  };
}

function grupoColetado(
  modelo: Formulario['formulario']['coleta']['itens'][number],
): Formulario['formulario']['coleta']['grupos'][number] {
  const tipoDeCampo = { codigo: 'NUMERO' as TipoDeCampoCodigo, rotulo: 'Número' };
  const apresentacao = { ...modelo.apresentacao, rotulo: 'Renda mensal', tipoDeCampo };
  return {
    codigo: GRUPO,
    ordem: 1,
    paginaCodigo: PAGINA,
    rotulo: 'Pessoa da família',
    ocorrencias: OCORRENCIAS,
    subitens: [{ ...modelo, dadoCodigo: 'RENDA', apresentacao }],
  };
}

function comARegraDaRenda(
  pagina: Formulario['formulario']['regras']['paginas'][number],
): Formulario['formulario']['regras']['paginas'][number] {
  const [modelo] = pagina.itens;
  if (pagina.codigo !== PAGINA || !modelo) return pagina;
  const { exibicao, obrigatoriedade } = modelo.regras;
  const grupo = {
    codigo: GRUPO,
    ocorrencias: OCORRENCIAS,
    regras: { exibicao, obrigatoriedade },
    subitens: [{ ...modelo, dadoCodigo: 'RENDA' }],
  };
  return { ...pagina, grupos: [grupo] };
}

/** Abre a página pelo endereço dela, com login real e a renda de duas pessoas pedida de volta. */
export async function abrirPedidoDaRenda(page: Page): Promise<FormularioComRendaPedida> {
  const guardado = new FormularioComRendaPedida();
  await abrirPaginaDosPedidos(page, async () => {
    await simularFormularioGuardado(page, guardado);
    await simularRespostasAosPedidos(page, guardado);
  });
  return guardado;
}
