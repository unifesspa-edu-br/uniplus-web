import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { TestRequest } from '@angular/common/http/testing';
import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  type CadastroAbertoDto,
  type DadoDeclaradoDto,
  type FormularioDaPreAnaliseDto,
  type MotivoDaPreAnaliseDto,
  type PedidoNoRascunhoLidoDto,
  type PreAnaliseDoCadastroDto,
  type SecaoDeDadosDeclaradosDto,
  RespostaDaConferenciaCodigo,
} from '@uniplus/shared-data/selecao';
import { passarOTempo } from '@uniplus/shared-testing';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import {
  TelaDoCadastro,
  URL_DO_CADASTRO,
  cadastroAberto,
  item,
} from '../cadastro/cadastro.testing';
import { ESPERA_PARA_JUNTAR_MUDANCAS_EM_MS } from '../cadastro/gravacao-do-rascunho';
import { CadastroDaPreAnalisePage } from './cadastro-da-pre-analise.page';

export const URL_DAS_CONCLUSOES = `${URL_DO_CADASTRO}/conclusoes`;
export const URL_DAS_REABERTURAS = `${URL_DO_CADASTRO}/reaberturas`;
export const URL_DO_RASCUNHO = `${URL_DO_CADASTRO}/rascunho-da-conferencia`;
export const BOTAO_DA_RENDA = 'Pedir reenvio: Comprovante de renda';

const ROTA = convertToParamMap({
  id: 'p',
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  avaliacaoId: 'a1',
});

export const confirmarSaida = vi.fn(() => true);

export const HABILITACAO: FormularioDaPreAnaliseDto = {
  formularioCodigo: 'HABILITACAO',
  fimDoPrazo: '2027-02-05T15:00:00Z',
  prazoEncerrado: false,
};

export const ILEGIVEL: MotivoDaPreAnaliseDto = {
  motivoId: 'm1',
  codigo: 'ILEGIVEL',
  descricao: 'Documento ilegível',
};
export const INCOMPLETO: MotivoDaPreAnaliseDto = {
  motivoId: 'm2',
  codigo: 'INCOMPLETO',
  descricao: 'Documento incompleto',
};

const PRE_ANALISE: PreAnaliseDoCadastroDto = {
  formularios: [HABILITACAO],
  motivos: [ILEGIVEL, INCOMPLETO],
  temReenvioParaRever: false,
  podeConcluir: true,
  impedimentosDaConclusao: [],
  podeReabrir: false,
  impedimentosDaReabertura: [],
};

export const DADO: DadoDeclaradoDto = {
  dadoCodigo: 'RENDA_MEMBRO',
  rotulo: 'Renda mensal',
  descricao: '',
  tipo: { codigo: FormaDoValorDoItemCodigo.TEXTO, rotulo: 'Texto' },
  componente: { codigo: ExibicaoDoValorDoItemCodigo.PADRAO, rotulo: 'Texto' },
  semAcesso: false,
  valor: 'Um salário mínimo',
};

export function preAnalise(
  parcial: Partial<PreAnaliseDoCadastroDto> = {},
): PreAnaliseDoCadastroDto {
  return { ...PRE_ANALISE, ...parcial };
}

const FAMILIA: SecaoDeDadosDeclaradosDto = {
  formularioCodigo: 'HABILITACAO',
  codigo: 'FAMILIA',
  titulo: 'Composição familiar',
  itens: [],
  grupos: [
    {
      codigo: 'G',
      rotulo: 'Pessoas da família',
      ocorrencias: [{ id: 'membro-2', titulo: 'Integrante 1', itens: [DADO] }],
    },
  ],
};

const LISTA = [
  { chave: 'c1', texto: 'Documento legível' },
  { chave: 'c2', texto: 'Renda declarada confere' },
];

/** A lista de conferência com todos os itens marcados e gravados. */
export const LISTA_MARCADA = LISTA.map((marcado) => ({
  ...marcado,
  resposta: RespostaDaConferenciaCodigo.ATENDIDO,
}));

export function cadastroEmPreAnalise(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return cadastroAberto({
    itens: [item({ formularioCodigo: 'HABILITACAO' })],
    dadosDeclarados: [FAMILIA],
    itensDeConferencia: LISTA,
    preAnalise: PRE_ANALISE,
    ...parcial,
  });
}

const PEDIDO_GRAVADO: PedidoNoRascunhoLidoDto = {
  exigenciaId: 'x1',
  formularioCodigo: 'HABILITACAO',
  motivoId: 'm1',
  explicacao: 'Página cortada.',
  prazoEncerrado: false,
};

/** O cadastro com o pedido de reenvio do documento já gravado no rascunho. */
export function cadastroComPedido(
  pedido: Partial<PedidoNoRascunhoLidoDto> = {},
  parcial: Partial<CadastroAbertoDto> = {},
): CadastroAbertoDto {
  return cadastroEmPreAnalise({
    rascunhoDaConferencia: {
      versaoDasMarcacoes: 'v1',
      gravadoEm: '2027-02-01T12:00:00Z',
      pedidos: [{ ...PEDIDO_GRAVADO, ...pedido } as PedidoNoRascunhoLidoDto],
    },
    ...parcial,
  });
}

export function preAnaliseComPrazoVencido(): PreAnaliseDoCadastroDto {
  return preAnalise({ formularios: [{ ...HABILITACAO, prazoEncerrado: true }] });
}

/** A página do cadastro em pré-análise, com o relógio controlado já ligado por quem a cria. */
export class TelaDaPreAnalise extends TelaDoCadastro<CadastroDaPreAnalisePage> {
  constructor() {
    super(CadastroDaPreAnalisePage, cadastroEmPreAnalise, [
      { provide: ActivatedRoute, useValue: { paramMap: of(ROTA) } },
      { provide: ConfirmacaoDeSaida, useValue: { confirmar: confirmarSaida } },
    ]);
  }

  campoDaExplicacao(): HTMLTextAreaElement {
    return this.um<HTMLTextAreaElement>('sel-pedir-reenvio-dialog textarea');
  }

  campoDoMotivo(): HTMLSelectElement {
    return this.um<HTMLSelectElement>('sel-pedir-reenvio-dialog select');
  }

  async pedirReenvio(botao: string, explicacao: string, motivoId = 'm1'): Promise<void> {
    await this.clicar(botao);
    await this.escolher(this.campoDoMotivo(), motivoId);
    await this.escrever(this.campoDaExplicacao(), explicacao);
    await this.clicar('Gravar pedido');
  }

  /** O elemento do pedido em preparo daquele documento. */
  pedidoDo(documento: string): HTMLElement {
    const area = this.documento(documento).querySelector<HTMLElement>('sel-pedidos-do-ponto');
    if (!area) throw new Error(`Sem a área do pedido de ${documento}`);
    return area;
  }

  async marcar(indice: number): Promise<void> {
    this.todos('fieldset')[indice].querySelector('input')?.click();
    await this.assentar();
  }

  /** Pede a conclusão e responde à leitura que a antecede. */
  async prepararConclusao(lido: CadastroAbertoDto, etag?: string): Promise<void> {
    await this.clicar('Concluir pré-análise');
    await this.responder(lido, etag);
  }

  async aguardarAsMarcacoes(): Promise<void> {
    await passarOTempo(ESPERA_PARA_JUNTAR_MUDANCAS_EM_MS);
    await this.assentar();
  }

  unicoPedido(url: string): TestRequest {
    return this.http.expectOne(url);
  }

  async aceitar(pedido: TestRequest, corpo: object = {}): Promise<void> {
    pedido.flush(corpo, { status: 201, statusText: 'Created' });
    await this.assentar();
  }

  async gravarRascunho(
    versao = 'v1',
    pedido: TestRequest = this.unicoPedido(URL_DO_RASCUNHO),
  ): Promise<void> {
    pedido.flush({
      versaoDasMarcacoes: versao,
      gravadoEm: '2027-02-01T12:00:00Z',
      itensSemMarcacao: [],
    });
    await this.assentar();
  }
}
