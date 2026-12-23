import { ActivatedRoute, convertToParamMap } from '@angular/router';
import type { TestRequest } from '@angular/common/http/testing';
import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  type CadastroAbertoDto,
  type DadoDeclaradoDto,
  type FormularioDaPreAnaliseDto,
  type PreAnaliseDoCadastroDto,
  type SecaoDeDadosDeclaradosDto,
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
import { ESPERA_PARA_JUNTAR_MARCACOES_EM_MS } from '../cadastro/gravacao-das-marcacoes';
import { CadastroDaPreAnalisePage } from './cadastro-da-pre-analise.page';

export const URL_DOS_PEDIDOS = `${URL_DO_CADASTRO}/pedidos-de-reenvio`;
export const URL_DAS_CONCLUSOES = `${URL_DO_CADASTRO}/conclusoes`;
export const URL_DAS_REABERTURAS = `${URL_DO_CADASTRO}/reaberturas`;
export const URL_DAS_MARCACOES = `${URL_DO_CADASTRO}/marcacoes`;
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

const PRE_ANALISE: PreAnaliseDoCadastroDto = {
  formularios: [HABILITACAO],
  temReenvioParaRever: false,
  podeRegistrarPedido: true,
  impedimentosDoPedido: [],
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
  formularioCodigo: 'HABILITACAO',
};

export function preAnalise(
  parcial: Partial<PreAnaliseDoCadastroDto> = {},
): PreAnaliseDoCadastroDto {
  return { ...PRE_ANALISE, ...parcial };
}

const FAMILIA: SecaoDeDadosDeclaradosDto = {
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

export function cadastroEmPreAnalise(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return cadastroAberto({
    itens: [item({ formularioCodigo: 'HABILITACAO' })],
    dadosDeclarados: [FAMILIA],
    itensDeConferencia: LISTA,
    preAnalise: PRE_ANALISE,
    ...parcial,
  });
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

  async pedirReenvio(botao: string, explicacao: string): Promise<void> {
    await this.clicar(botao);
    await this.escrever(this.campoDaExplicacao(), explicacao);
    await this.clicar('Registrar pedido');
  }

  async marcar(indice: number): Promise<void> {
    this.todos('fieldset')[indice].querySelector('input')?.click();
    await this.assentar();
  }

  async aguardarAsMarcacoes(): Promise<void> {
    await passarOTempo(ESPERA_PARA_JUNTAR_MARCACOES_EM_MS);
    await this.assentar();
  }

  unicoPedido(url: string): TestRequest {
    return this.http.expectOne(url);
  }

  async aceitar(pedido: TestRequest, corpo: object = {}): Promise<void> {
    pedido.flush(corpo, { status: 201, statusText: 'Created' });
    await this.assentar();
  }

  async gravarMarcacoes(versao = 'v1'): Promise<void> {
    this.unicoPedido(URL_DAS_MARCACOES).flush({
      versaoDasMarcacoes: versao,
      gravadoEm: '2027-02-01T12:00:00Z',
      itensSemMarcacao: [],
    });
    await this.assentar();
  }
}
