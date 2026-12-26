import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  type RespostaQueDispensouDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CadastroNaTela, cadastroAberto } from './cadastro.testing';

const RUI = { grupoCodigo: 'MEMBROS', ocorrenciaId: 'm1', rotulo: 'Integrante 1' };
const FGTS = { id: 'x9', nome: 'Extrato do FGTS' };

function simOuNao(dadoCodigo: string, rotulo: string, valor: boolean) {
  return {
    dadoCodigo,
    rotulo,
    descricao: rotulo,
    tipo: { codigo: FormaDoValorDoItemCodigo.SIM_OU_NAO, rotulo: 'Sim ou não' },
    componente: { codigo: ExibicaoDoValorDoItemCodigo.PADRAO, rotulo: 'Padrão' },
    semAcesso: false,
    valor,
  };
}

const DA_CANDIDATA: RespostaQueDispensouDto = {
  resposta: simOuNao('CASA_ALUGADA', 'A casa é alugada?', false),
  documentos: [
    { exigencia: { id: 'x1', nome: 'Contrato de aluguel' }, outraRespostaTambemDispensou: false },
    {
      exigencia: FGTS,
      outraRespostaTambemDispensou: false,
      grupoRotulo: 'Pessoas da composição familiar',
    },
    {
      exigencia: { id: 'x2', nome: 'Recibo' },
      outraRespostaTambemDispensou: true,
      pessoa: { ...RUI, nome: 'Rui Exemplo' },
    },
  ],
};

const DE_FAMILIAR: RespostaQueDispensouDto = {
  pessoa: { ...RUI, nome: 'Rui Exemplo' },
  resposta: simOuNao('TEM_FGTS', 'Esta pessoa tem conta no FGTS?', false),
  documentos: [{ exigencia: FGTS, outraRespostaTambemDispensou: false }],
};

describe('cadastro aberto: documentos não pedidos', () => {
  let tela: CadastroNaTela;

  beforeEach(() => {
    tela = new CadastroNaTela();
  });

  afterEach(() => tela.desmontar());

  const secao = () => tela.elemento.querySelector('sel-documentos-nao-pedidos');
  const texto = (elemento: Element | null | undefined) =>
    elemento?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  const linhas = () => [...(secao()?.querySelectorAll(':scope section > ul > li') ?? [])];

  async function abrir(respostas: readonly RespostaQueDispensouDto[]): Promise<void> {
    await tela.abrir(cadastroAberto({ respostasQueDispensaram: respostas }));
  }

  it('mostra a pergunta, a resposta, de quem é e os documentos, na ordem da API', async () => {
    await abrir([DA_CANDIDATA, DE_FAMILIAR]);

    const [candidata, familiar] = linhas().map(texto);
    expect(candidata).toContain('Resposta de: Pessoa candidata');
    expect(candidata).toContain('A casa é alugada? Não');
    expect(candidata).toContain('Contrato de aluguel');
    expect(familiar).toContain('Resposta de: Rui Exemplo');
    expect(familiar).toContain('Esta pessoa tem conta no FGTS? Não');
    expect(familiar).toContain('Extrato do FGTS');
  });

  it('diz o grupo, o familiar e a outra resposta que também dispensou o documento', async () => {
    await abrir([DA_CANDIDATA]);

    const documentos = [...linhas()[0].querySelectorAll('ul > li')].map(texto);
    expect(documentos).toEqual([
      'Contrato de aluguel',
      'Extrato do FGTS, de todo o grupo Pessoas da composição familiar',
      'Recibo, de Rui Exemplo (outra resposta também o dispensou)',
    ]);
  });

  it('não oferece botão nem campo sobre os documentos da seção', async () => {
    await abrir([DE_FAMILIAR]);

    expect(secao()?.querySelectorAll('button, input, select, textarea')).toHaveLength(0);
  });

  it('sem poder ver a resposta, mostra a pergunta e avisa', async () => {
    const resposta = { ...DE_FAMILIAR.resposta, semAcesso: true, valor: 'valor protegido' };
    await abrir([{ ...DE_FAMILIAR, resposta }]);

    expect(texto(linhas()[0])).toContain('Esta pessoa tem conta no FGTS? Sem acesso');
    expect(texto(linhas()[0])).not.toContain('valor protegido');
    expect(texto(linhas()[0])).not.toContain('Sem resposta');
  });

  it('mostra o mesmo documento nas duas respostas com aviso em ambas', async () => {
    const documento = { exigencia: FGTS, outraRespostaTambemDispensou: true };
    await abrir([
      { ...DA_CANDIDATA, documentos: [documento] },
      { ...DE_FAMILIAR, documentos: [documento] },
    ]);

    expect(linhas().map(texto)).toEqual([
      expect.stringContaining('Extrato do FGTS (outra resposta também o dispensou)'),
      expect.stringContaining('Extrato do FGTS (outra resposta também o dispensou)'),
    ]);
  });

  it('mostra sim e o rótulo da opção na ordem recebida', async () => {
    const sim = { ...DA_CANDIDATA, resposta: simOuNao('TEM_RENDA', 'Tem renda?', true) };
    const opcao = {
      ...DE_FAMILIAR,
      resposta: {
        ...DE_FAMILIAR.resposta,
        tipo: { codigo: FormaDoValorDoItemCodigo.OPCAO, rotulo: 'Opção' },
        valor: { codigo: 'OUTRA', rotulo: 'Outra opção' },
      },
    };
    await abrir([sim, opcao]);

    expect(texto(linhas()[0])).toContain('Tem renda? Sim');
    expect(texto(linhas()[1])).toContain('Esta pessoa tem conta no FGTS? Outra opção');
  });

  it('apresenta título, explicação e listas na ordem de leitura', async () => {
    await abrir([DA_CANDIDATA]);

    expect(secao()?.querySelector('section > h2')?.textContent).toBe('Documentos não pedidos');
    expect(texto(secao())).toContain(
      'Estes documentos não foram pedidos por causa das respostas do formulário.',
    );
    expect(secao()?.querySelectorAll('section > ul > li > ul > li')).toHaveLength(3);
  });

  it.each([
    ['nada foi dispensado', []],
    ['a banca não recebe a informação', undefined],
  ])('quando %s, a seção não aparece', async (_situacao, respostas) => {
    await tela.abrir(cadastroAberto({ respostasQueDispensaram: respostas }));

    expect(tela.texto()).not.toContain('Documentos não pedidos');
  });
});
