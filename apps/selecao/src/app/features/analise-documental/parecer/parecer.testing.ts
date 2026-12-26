import { ActivatedRoute, convertToParamMap, type ParamMap } from '@angular/router';
import {
  type CadastroAbertoDto,
  type ParecerVigenteDto,
  ResultadoDaAnaliseCodigo,
  RespostaDaConferenciaCodigo,
  ResultadoDoDocumentoCodigo,
} from '@uniplus/shared-data/selecao';
import { of, type Observable } from 'rxjs';

import { CadastroDaBancaPage } from '../cadastro/cadastro-da-banca.page';
import {
  TelaDoCadastro,
  URL_DO_CADASTRO,
  cadastroAberto as cadastroDaLeitura,
} from '../cadastro/cadastro.testing';

const ROTA = convertToParamMap({
  id: 'p',
  faseId: 'f',
  etapaId: 'e',
  bancaId: 'b',
  avaliacaoId: 'a1',
});

/** O cadastro aberto como a análise documental o recebe: sem parecer e podendo registrar. */
export function cadastroAberto(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return cadastroDaLeitura({
    parecerVigente: null,
    podeRegistrarParecer: true,
    impedimentosDoParecer: [],
    ...parcial,
  });
}

export const PARECER: ParecerVigenteDto = {
  parecerId: 'r1',
  numero: 2,
  resultado: ResultadoDaAnaliseCodigo.INDEFERIDA,
  itens: [
    {
      itemId: 'i1',
      resultado: ResultadoDoDocumentoCodigo.NAO_ACEITO,
      motivoId: 'ilegivel',
      texto: 'Falta o verso.',
      itensDoEdital: ['9.14'],
    },
    { itemId: 'i2', resultado: ResultadoDoDocumentoCodigo.ACEITO, itensDoEdital: [] },
  ],
  marcacoes: [
    {
      chave: 'legivel',
      texto: 'O documento está legível',
      resposta: RespostaDaConferenciaCodigo.NAO_ATENDIDO,
    },
  ],
  registradoEm: '2027-02-05T12:00:00Z',
  registradoPor: { designacaoId: 'd1', nome: 'Pessoa Exemplo' },
};

/** A página do cadastro, com o parecer. */
export class ParecerNaTela extends TelaDoCadastro<CadastroDaBancaPage> {
  constructor(paramMap: Observable<ParamMap> = of(ROTA)) {
    super(CadastroDaBancaPage, cadastroAberto, [
      { provide: ActivatedRoute, useValue: { paramMap } },
    ]);
  }

  opcao(titulo: string, rotulo: 'Aceito' | 'Não aceito'): HTMLInputElement {
    const rotulos = Array.from(this.documento(titulo).querySelectorAll('label.radio'));
    const achado = rotulos.find((candidato) => candidato.textContent?.trim() === rotulo);
    return achado?.querySelector('input') as HTMLInputElement;
  }

  async decidir(titulo: string, rotulo: 'Aceito' | 'Não aceito'): Promise<void> {
    const opcao = this.opcao(titulo, rotulo);
    opcao.focus();
    opcao.click();
    await this.assentar();
  }

  /** Marca o documento como não aceito e preenche o motivo e o texto. */
  async naoAceitar(titulo: string, texto = 'O comprovante está ilegível.'): Promise<void> {
    await this.decidir(titulo, 'Não aceito');
    const cartao = this.documento(titulo);
    await this.escolher(cartao.querySelector('select') as HTMLSelectElement, 'ilegivel');
    await this.escrever(cartao.querySelector('textarea') as HTMLTextAreaElement, texto);
  }

  /** Aceita os dois documentos do cadastro padrão e preenche o que o aceite pede. */
  async aceitarTudo(): Promise<void> {
    await this.decidir('Comprovante de renda', 'Aceito');
    await this.decidir('Documento de identidade', 'Aceito');
    const bloco = this.um('sel-bloco-do-aceite');
    await this.escolher(bloco.querySelector('select') as HTMLSelectElement, 'favoravel');
    await this.escrever(
      bloco.querySelector('textarea') as HTMLTextAreaElement,
      'Os documentos comprovam a condição.',
    );
  }

  pedidoDoParecer() {
    return this.http.expectOne(`${URL_DO_CADASTRO}/pareceres`);
  }

  /** Com parecer no cadastro, o envio o altera, e o botão diz isso. */
  nomeDoBotaoDeEnviar(): string {
    const nomes = this.todos('button').map((botao) => botao.textContent?.trim());
    return nomes.includes('Alterar parecer') ? 'Alterar parecer' : 'Registrar parecer';
  }

  async registrar(): Promise<void> {
    await this.clicar(this.nomeDoBotaoDeEnviar());
  }
}
