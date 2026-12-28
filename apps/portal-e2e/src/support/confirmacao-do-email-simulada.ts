import type { Page, Route } from '@playwright/test';
import type {
  ConfirmacaoDoEmailDto,
  FormularioDaConvocacaoDto,
} from '@uniplus/shared-data/selecao';
import { responder, type RespostaDaApi } from './convocacao-simulada';
import { abrirFormularioQueEnvia, FormularioQueRecebeEnvios } from './envio-da-convocacao-simulado';

export const ENDERECO = 'helena.exemplo@gmail.com';
export const CODIGO = '87654321';
export const MENSAGEM_CODIGO = 'O código venceu. Peça outro código.';
const DADO = 'EMAIL_GOOGLE_BANCA';
const CAMINHO = /\/formularios\/[^/]+\/confirmacao-do-email(?:\/codigo)?$/;

type Modo = ConfirmacaoDoEmailDto['pedidoDeConfirmacao']['codigo'];

export class FormularioComConfirmacao extends FormularioQueRecebeEnvios {
  confirmacao: ConfirmacaoDoEmailDto;
  recusarCodigo = false;
  recusarCodigoComDuasCausas = false;
  comItem = true;

  constructor(modo: Modo = 'OBRIGATORIO') {
    super();
    this.confirmacao = {
      dadoCodigo: DADO,
      pedidoDeConfirmacao: { codigo: modo, rotulo: modo },
      situacao: { codigo: 'AGUARDANDO_CONFIRMACAO', rotulo: 'Aguardando confirmação' },
      ultimoPedido: null,
      enderecoSugerido: ENDERECO,
      novoCodigoAPartirDe: null,
      segundosParaNovoCodigo: 0,
      alteravelAte: '2027-02-04T21:00:00Z',
    };
  }

  protected override conteudo(): FormularioDaConvocacaoDto {
    const base = super.conteudo();
    if (!this.comItem) return base;
    return {
      ...base,
      confirmacaoDoEmail: this.confirmacao,
      formulario: formularioComEmail(base.formulario),
    };
  }

  receberConfirmacao(rota: Route): RespostaDaApi {
    if (rota.request().method() === 'OPTIONS') return { status: 204, contentType: '', corpo: null };
    if (rota.request().url().endsWith('/codigo')) return this.pedirCodigo(rota);
    const pedido = rota.request().postDataJSON() as { codigo: string };
    if (this.recusarCodigo || this.recusarCodigoComDuasCausas || pedido.codigo !== CODIGO)
      return recusa(this.recusarCodigoComDuasCausas);
    const ultimoPedido = this.confirmacao.ultimoPedido;
    if (ultimoPedido)
      this.confirmacao = {
        ...this.confirmacao,
        ultimoPedido: { ...ultimoPedido, confirmado: true },
      };
    return { status: 200, contentType: 'application/json', corpo: this.confirmacao };
  }

  private pedirCodigo(rota: Route): RespostaDaApi {
    const { endereco } = rota.request().postDataJSON() as { endereco: string };
    const prazoAnterior = this.confirmacao.ultimoPedido?.venceEm ?? '2027-02-03T15:14:59Z';
    this.confirmacao = {
      ...this.confirmacao,
      ultimoPedido: {
        endereco,
        confirmado: false,
        venceEm: new Date(new Date(prazoAnterior).getTime() + 1000).toISOString(),
        segundosParaVencer: 900,
        tentativasRestantes: 5,
      },
    };
    return { status: 200, contentType: 'application/json', corpo: this.confirmacao };
  }
}

function formularioComEmail(base: FormularioDaConvocacaoDto['formulario']): typeof base {
  const formulario = base.formulario;
  const email = itemDeEmail(formulario.coleta.itens[0]);
  return {
    ...base,
    formulario: {
      ...formulario,
      coleta: { ...formulario.coleta, itens: [...formulario.coleta.itens, email] },
      regras: regrasComEmail(formulario.regras),
    },
  };
}

function regrasComEmail(
  regras: FormularioDaConvocacaoDto['formulario']['formulario']['regras'],
): typeof regras {
  const regra = { ...regras.paginas[7].itens[0], dadoCodigo: DADO };
  const paginas = regras.paginas.map((pagina, indice) =>
    indice === 0 ? { ...pagina, itens: [...pagina.itens, regra] } : pagina,
  );
  return { ...regras, paginas };
}

function itemDeEmail(
  item: FormularioDaConvocacaoDto['formulario']['formulario']['coleta']['itens'][number],
): typeof item {
  return {
    ...item,
    dadoCodigo: DADO,
    ordem: 1,
    paginaCodigo: 'Inscricao:SECAO_0',
    apresentacao: { ...item.apresentacao, rotulo: 'E-mail para a entrevista' },
  };
}

const CAUSAS_DA_RECUSA = [
  { field: 'codigo', code: 'uniplus.selecao.codigo_vencido', message: 'O código venceu.' },
  { field: 'codigo', code: 'uniplus.selecao.codigo_invalido', message: 'Confira o código.' },
];

function recusa(comDuasCausas: boolean): RespostaDaApi {
  return {
    status: 422,
    contentType: 'application/problem+json',
    corpo: {
      type: 'https://exemplo.unifesspa.edu.br/erros/codigo_vencido',
      title: MENSAGEM_CODIGO,
      status: 422,
      code: 'uniplus.selecao.confirmacao_do_email.codigo_vencido',
      traceId: '0',
      ...(comDuasCausas && { errors: CAUSAS_DA_RECUSA }),
    },
  };
}

export async function abrirConfirmacao(
  page: Page,
  guardado = new FormularioComConfirmacao(),
): Promise<FormularioComConfirmacao> {
  await page.route(CAMINHO, (rota) => responder(rota, guardado.receberConfirmacao(rota)));
  await abrirFormularioQueEnvia(page, guardado);
  return guardado;
}
