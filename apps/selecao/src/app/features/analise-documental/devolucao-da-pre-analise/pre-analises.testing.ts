import {
  SituacaoDaPreAnaliseCodigo,
  SituacaoDoCadastroCodigo,
  type CadastroAbertoDto,
  type FormularioDaDevolucaoDto,
  type PreAnaliseDoConvocadoDto,
} from '@uniplus/shared-data/selecao';

import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { PARECER, ParecerNaTela, cadastroAberto } from '../parecer/parecer.testing';

export const ROTA_DAS_PRE_ANALISES = `${URL_DO_CADASTRO}/pre-analises`;

/** O cadastro concluído de outra pessoa, como a presidência da banca de análise o recebe. */
export const CADASTRO_DE_QUEM_CONDUZ: CadastroAbertoDto = cadastroAberto({
  situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
  atribuidaAMim: false,
  parecerVigente: PARECER,
  podeDevolver: true,
  impedimentosDaDevolucao: [],
});

export const HABILITACAO: FormularioDaDevolucaoDto = {
  formularioCodigo: 'HABILITACAO',
  titulo: 'Habilitação',
  fimDoPrazo: '2027-02-03T02:59:00Z',
  prazoEncerrado: false,
  novoEnvioBloqueadoSeDevolvida: true,
};

export const BANCA_1 = 'Banca de pré-análise documental 1';
export const BANCA_2 = 'Banca de pré-análise documental 2';

export function preAnalise(
  parcial: Partial<PreAnaliseDoConvocadoDto> = {},
): PreAnaliseDoConvocadoDto {
  return {
    preAnaliseId: 'pa1',
    bancaNome: BANCA_1,
    eTag: '"7"',
    impedimentosDaDevolucao: [],
    formularios: [HABILITACAO],
    podeDevolver: true,
    situacao: SituacaoDaPreAnaliseCodigo.CONCLUIDA,
    concluidaEm: '2027-01-30T14:20:00Z',
    ...parcial,
  };
}

export const SEGUNDA = preAnalise({ preAnaliseId: 'pa2', bancaNome: BANCA_2, eTag: '"9"' });

export function impedida(
  mensagens: readonly string[],
  parcial: Partial<PreAnaliseDoConvocadoDto> = {},
): PreAnaliseDoConvocadoDto {
  const impedimentosDaDevolucao = mensagens.map((mensagem, posicao) => ({
    codigo: `uniplus.teste.impedimento_${posicao}`,
    mensagem,
  }));
  return preAnalise({ podeDevolver: false, impedimentosDaDevolucao, ...parcial });
}

export function rotaDaDevolucao(preAnaliseId = 'pa1'): string {
  return `${ROTA_DAS_PRE_ANALISES}/${preAnaliseId}/devolucoes`;
}

/** A página do cadastro, com a seção das pré-análises. */
export class PreAnalisesNaTela extends ParecerNaTela {
  pedidoDaLista() {
    return this.http.expectOne(ROTA_DAS_PRE_ANALISES);
  }

  async responderLista(lista: readonly PreAnaliseDoConvocadoDto[]): Promise<void> {
    this.pedidoDaLista().flush(lista);
    await this.assentar();
  }

  async ver(
    lista: readonly PreAnaliseDoConvocadoDto[],
    cadastro: CadastroAbertoDto = CADASTRO_DE_QUEM_CONDUZ,
  ): Promise<void> {
    await this.abrir(cadastro);
    await this.clicar('Ver pré-análises');
    await this.responderLista(lista);
  }

  secao(): HTMLElement {
    return this.um('sel-pre-analises-do-convocado');
  }

  textoDaSecao(): string {
    return this.secao().textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  pre(bancaNome: string): HTMLElement {
    const achada = this.todos('sel-pre-analise-do-convocado').find(
      (item) => item.querySelector('h3')?.textContent?.trim() === bancaNome,
    );
    if (!achada) throw new Error(`Sem a pré-análise da ${bancaNome}`);
    return achada;
  }

  /** Os pares de rótulo e valor mostrados numa pré-análise. */
  dados(bancaNome: string): Record<string, string> {
    const pares = Array.from(this.pre(bancaNome).querySelectorAll('dl'));
    const texto = (par: Element, seletor: string) =>
      par.querySelector(seletor)?.textContent?.trim() ?? '';
    return Object.fromEntries(pares.map((par) => [texto(par, 'dt'), texto(par, 'dd')]));
  }

  /** O botão da pré-análise daquela banca; falha quando não há. */
  botaoDa(bancaNome: string): HTMLButtonElement {
    const botao = this.pre(bancaNome).querySelector('button');
    if (!botao) throw new Error(`Sem botão na pré-análise da ${bancaNome}`);
    return botao;
  }

  /** Aciona o botão com o foco nele, como pelo teclado. */
  async acionarNa(bancaNome: string): Promise<void> {
    const botao = this.botaoDa(bancaNome);
    botao.focus();
    botao.click();
    await this.assentar();
  }

  dialogoDaDevolucao(): HTMLDialogElement {
    return this.um<HTMLDialogElement>('sel-devolver-pre-analise-dialog dialog');
  }

  textoDoDialogo(): string {
    return this.dialogoDaDevolucao().textContent?.replace(/\s+/g, ' ').trim() ?? '';
  }

  botaoDoDialogo(nome: string): HTMLButtonElement {
    const botoes = Array.from(this.dialogoDaDevolucao().querySelectorAll('button'));
    const achado = botoes.find((botao) => botao.textContent?.trim() === nome);
    if (!achado) throw new Error(`Sem o botão ${nome} no diálogo`);
    return achado;
  }

  async clicarNoDialogo(nome: string): Promise<void> {
    this.botaoDoDialogo(nome).click();
    await this.assentar();
  }

  campo(): HTMLTextAreaElement {
    return this.um<HTMLTextAreaElement>('sel-devolver-pre-analise-dialog textarea');
  }

  /** Abre o diálogo da banca, escreve a justificativa e confirma. */
  async devolver(bancaNome: string = BANCA_1, texto = 'Conferir a renda.'): Promise<void> {
    await this.acionarNa(bancaNome);
    await this.escrever(this.campo(), texto);
    await this.clicarNoDialogo('Confirmar devolução');
  }

  pedidoDeDevolucao(preAnaliseId = 'pa1') {
    return this.http.expectOne(rotaDaDevolucao(preAnaliseId));
  }

  async aceitar(preAnaliseId = 'pa1'): Promise<void> {
    const corpo = { preAnaliseId, registradoEm: '2027-02-04T14:20:00Z' };
    this.pedidoDeDevolucao(preAnaliseId).flush(corpo, { status: 201, statusText: 'Created' });
    await this.assentar();
  }
}
