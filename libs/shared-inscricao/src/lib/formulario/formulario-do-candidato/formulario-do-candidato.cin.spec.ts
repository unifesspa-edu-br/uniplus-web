import { cpfRevelavel } from '@uniplus/shared-utils';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  itemDasRegras,
  apresentacaoDaPagina,
} from './formularios-de-exemplo.testing';

const CPF = '69959836371';
const FORMULARIO = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: {
    itens: [
      campoApresentado('DOCUMENTO', 'Documento', 'ESCOLHA_UNICA', {
        valoresSelecionaveis: [
          { codigo: 'CIN', descricao: 'CIN', ordem: 0 },
          { codigo: 'OUTRO', descricao: 'Outro', ordem: 1 },
        ],
      }),
      campoApresentado('CIN_NUMERO', 'Número da CIN', 'TEXTO', { formato: 'CPF', ordem: 1 }),
    ],
    grupos: [],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: [
          itemDasRegras('DOCUMENTO'),
          itemDasRegras('CIN_NUMERO', {
            exibicao: [[{ dado: 'DOCUMENTO', operador: 'IGUAL', valor: 'CIN' }]],
            obrigatoriedade: { tipo: 'NUNCA' },
          }),
        ],
      },
    ],
  },
};
const fixa = { valor: CPF, exibicao: '***.598.363-**', revelavel: cpfRevelavel(CPF) };
const DUAS_SECOES = {
  ...FORMULARIO,
  paginas: [
    ...FORMULARIO.paginas,
    {
      codigo: 'OUTRA',
      codigoNasRegras: 'Inscricao:OUTRA',
      ordem: 2,
      tipo: { codigo: 'SECAO' },
      apresentacao: apresentacaoDaPagina('Outra seção'),
    },
  ],
  regras: { paginas: [...FORMULARIO.regras.paginas, { codigo: 'Inscricao:OUTRA' }] },
};

describe('Número da CIN no formulário', () => {
  let cenario: CenarioDoFormularioDoCandidato;
  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  it('apresenta a CIN mascarada e descreve sua origem', () => {
    const tela = cenario.montar(FORMULARIO, {
      inicial: { respostas: { DOCUMENTO: 'CIN' } },
      respostasFixas: { CIN_NUMERO: fixa },
    });
    const campo = tela.querySelector('[data-campo="CIN_NUMERO"]') as HTMLElement;
    const input = campo.querySelector('input') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe('***.598.363-**');
    const descricao = campo.querySelector('[id$="-fixa"]') as HTMLElement;
    expect(descricao.textContent).toContain('CPF da sua conta gov.br');
    expect(descricao.textContent).toContain('não pode ser alterado');
    expect(input.getAttribute('aria-describedby')?.split(' ')).toContain(descricao.id);
  });

  it('permite revelar a CIN e concluir o formulário', () => {
    const tela = cenario.montar(FORMULARIO, {
      inicial: { respostas: { DOCUMENTO: 'CIN' } },
      respostasFixas: { CIN_NUMERO: fixa },
    });
    const campo = tela.querySelector('[data-campo="CIN_NUMERO"]') as HTMLElement;
    const input = campo.querySelector('input') as HTMLInputElement;
    const botao = campo.querySelector('button') as HTMLButtonElement;
    cenario.clicar(botao);
    expect(input.value).toBe('699.598.363-71');
    cenario.clicar(botao);
    expect(input.value).toBe('***.598.363-**');
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(0);
  });

  it('mostra e oculta o número ao trocar o documento', () => {
    const tela = cenario.montar(FORMULARIO, { respostasFixas: { CIN_NUMERO: fixa } });
    expect(tela.querySelector('[data-campo="CIN_NUMERO"]')).toBeNull();
    cenario.clicar(cenario.opcao('CIN'));
    expect(tela.querySelector('[data-campo="CIN_NUMERO"]')).not.toBeNull();
    cenario.clicar(cenario.opcao('Outro'));
    expect(tela.querySelector('[data-campo="CIN_NUMERO"]')).toBeNull();
    cenario.clicar(cenario.opcao('CIN'));
    expect((tela.querySelector('[data-campo="CIN_NUMERO"] input') as HTMLInputElement).value).toBe(
      '***.598.363-**',
    );
  });

  it('sem CPF da conta, protege a resposta gravada e não impede a conclusão', () => {
    const tela = cenario.montar(FORMULARIO, {
      inicial: { respostas: { DOCUMENTO: 'CIN', CIN_NUMERO: CPF } },
      respostasFixas: { CIN_NUMERO: { valor: null, exibicao: '' } },
    });
    const input = tela.querySelector('[data-campo="CIN_NUMERO"] input') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe('');
    expect(cenario.respostasDaUltimaSimulacao()['CIN_NUMERO']).toBeNull();
    cenario.clicar(cenario.botao('Concluir a seção'));
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(0);
  });

  it('avança com CIN sem CPF da conta', () => {
    const tela = cenario.montar(DUAS_SECOES, {
      inicial: { respostas: { DOCUMENTO: 'CIN' } },
      exigirSecaoValida: true,
      respostasFixas: { CIN_NUMERO: { valor: null, exibicao: '' } },
    });
    cenario.clicar(cenario.botao('Próxima seção'));
    expect(tela.querySelector('h3')?.textContent).toContain('Outra seção');
  });

  it('aplica a regra e as opções do conjunto básico da API ao trocar o documento', () => {
    // Recorte dos dois itens do conjunto básico: ConjuntoBasicoDaInscricao.cs:297-298
    // e opções da migration Inicial:6081-6088.
    const codigoDaSecao = 'Inscricao:DADOS_BASICOS';
    const formularioDaApi = {
      ...DUAS_SECOES,
      paginas: [
        { ...DUAS_SECOES.paginas[0], codigo: 'DADOS_BASICOS', codigoNasRegras: codigoDaSecao },
        DUAS_SECOES.paginas[1],
      ],
      coleta: {
        itens: [
          campoApresentado(
            'DOCUMENTO_IDENTIFICACAO',
            'Documento de identificação',
            'ESCOLHA_UNICA',
            {
              valoresSelecionaveis: [
                { codigo: 'RG', descricao: 'RG', ordem: 0 },
                { codigo: 'CIN', descricao: 'CIN', ordem: 1 },
                { codigo: 'CNH', descricao: 'CNH', ordem: 2 },
                { codigo: 'CARTEIRA_DE_TRABALHO', descricao: 'Carteira de trabalho', ordem: 3 },
                {
                  codigo: 'CARTEIRA_CONSELHO_PROFISSIONAL',
                  descricao: 'Carteira profissional emitida por conselho',
                  ordem: 4,
                },
                { codigo: 'PASSAPORTE', descricao: 'Passaporte', ordem: 5 },
                {
                  codigo: 'IDENTIDADE_FUNCIONAL',
                  descricao: 'Carteira de identificação funcional',
                  ordem: 6,
                },
                { codigo: 'IDENTIDADE_MILITAR', descricao: 'Identidade militar', ordem: 7 },
              ],
            },
          ),
          campoApresentado('CIN_NUMERO', 'Número da CIN', 'TEXTO', { formato: 'CPF', ordem: 1 }),
        ],
        grupos: [],
      },
      regras: {
        paginas: [
          {
            codigo: codigoDaSecao,
            itens: [
              itemDasRegras('DOCUMENTO_IDENTIFICACAO'),
              itemDasRegras('CIN_NUMERO', {
                exibicao: [[{ dado: 'DOCUMENTO_IDENTIFICACAO', operador: 'IGUAL', valor: 'CIN' }]],
                obrigatoriedade: { tipo: 'NUNCA' },
              }),
            ],
          },
          { codigo: 'Inscricao:OUTRA' },
        ],
      },
    };
    const tela = cenario.montar(formularioDaApi, {
      inicial: { respostas: { DOCUMENTO_IDENTIFICACAO: 'RG' } },
      exigirSecaoValida: true,
      respostasFixas: { CIN_NUMERO: fixa },
    });
    const selecionar = (valor: string) => {
      const select = tela.querySelector(
        '[data-campo="DOCUMENTO_IDENTIFICACAO"] select',
      ) as HTMLSelectElement;
      select.value = valor;
      select.dispatchEvent(new Event('change'));
      cenario.fixture.detectChanges();
    };
    expect(tela.querySelector('[data-campo="CIN_NUMERO"]')).toBeNull();
    selecionar('CIN');
    const input = tela.querySelector('[data-campo="CIN_NUMERO"] input') as HTMLInputElement;
    expect(input.readOnly).toBe(true);
    expect(input.value).toBe('***.598.363-**');
    expect(cenario.respostasDaUltimaSimulacao()['CIN_NUMERO']).toBe(CPF);
    selecionar('RG');
    expect(tela.querySelector('[data-campo="CIN_NUMERO"]')).toBeNull();
    selecionar('CIN');
    expect((tela.querySelector('[data-campo="CIN_NUMERO"] input') as HTMLInputElement).value).toBe(
      '***.598.363-**',
    );
    cenario.clicar(cenario.botao('Próxima seção'));
    expect(tela.querySelector('h3')?.textContent).toContain('Outra seção');
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(0);

    const telaSemCpf = cenario.montar(formularioDaApi, {
      inicial: { respostas: { DOCUMENTO_IDENTIFICACAO: 'CIN' } },
      exigirSecaoValida: true,
      respostasFixas: { CIN_NUMERO: { valor: null, exibicao: '' } },
    });
    expect(
      (telaSemCpf.querySelector('[data-campo="CIN_NUMERO"] input') as HTMLInputElement).value,
    ).toBe('');
    cenario.clicar(cenario.botao('Próxima seção'));
    expect(telaSemCpf.querySelector('h3')?.textContent).toContain('Outra seção');
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(0);
  });
});
