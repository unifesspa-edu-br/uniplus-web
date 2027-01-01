import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  type DadoDeclaradoDto,
  type ItemDoCadastroDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ParecerNaTela, cadastroAberto as cadastroDoParecer } from '../parecer/parecer.testing';
import { CadastroNaTela, IDENTIDADE, RENDA, cadastroAberto, item } from './cadastro.testing';

const CANDIDATA = { nome: 'Camila Ibiapina Zanetti', cpf: '52998224725' } as const;
const MAE = { nome: 'Maria Ibiapina', cpf: '11144477735' } as const;

function documentoDe(pessoa: Partial<NonNullable<ItemDoCadastroDto['pessoa']>>) {
  const padrao = { grupoCodigo: 'MEMBROS', ocorrenciaId: 'm1', rotulo: 'Integrante 1' };
  return item({
    itemId: 'i2',
    exigencia: { id: 'x2', nome: 'RG' },
    pessoa: { ...padrao, ...pessoa },
  });
}

function comprovado(rotulo: string, valor?: string): DadoDeclaradoDto {
  return {
    dadoCodigo: rotulo,
    rotulo,
    descricao: rotulo,
    tipo: { codigo: FormaDoValorDoItemCodigo.TEXTO, rotulo: 'Texto' },
    componente: { codigo: ExibicaoDoValorDoItemCodigo.PADRAO, rotulo: 'Padrão' },
    semAcesso: false,
    valor,
  };
}

describe('cadastro aberto: CPF e dados ao lado do documento', () => {
  let tela: CadastroNaTela;

  beforeEach(() => {
    tela = new CadastroNaTela();
  });

  afterEach(() => tela.desmontar());

  const textoDo = (documento: string) =>
    tela.documento(documento).textContent?.replace(/\s+/g, ' ') ?? '';

  it('o documento sem pessoa leva o nome e o CPF completo da pessoa candidata', async () => {
    await tela.abrir(cadastroAberto({ ...CANDIDATA, itens: [RENDA] }));

    const cpf = tela
      .todos('article p')
      .find((paragrafo) => paragrafo.textContent?.includes('CPF de'));
    expect(cpf?.textContent?.trim()).toBe('CPF de Camila Ibiapina Zanetti: 529.982.247-25');
    expect(tela.todos('ui-dado-revelavel')).toHaveLength(0);
  });

  it('com nome social, o documento da candidata mostra também o nome civil', async () => {
    const nomes = { nome: 'Cami Zanetti', nomeSocial: 'Cami Zanetti', nomeCivil: CANDIDATA.nome };
    await tela.abrir(cadastroAberto({ ...nomes, cpf: CANDIDATA.cpf, itens: [RENDA] }));

    expect(tela.texto()).toContain(
      'CPF de Cami Zanetti (nome civil: Camila Ibiapina Zanetti): 529.982.247-25',
    );
  });

  it.each([
    [CANDIDATA.nome, CANDIDATA.cpf, 'Cami Zanetti (nome civil: Camila Ibiapina Zanetti)'],
    ['Cami Zanetti', CANDIDATA.cpf, 'Cami Zanetti (nome civil: Camila Ibiapina Zanetti)'],
    [MAE.nome, CANDIDATA.cpf, MAE.nome],
    [undefined, CANDIDATA.cpf, 'Integrante 1, nome não disponível'],
  ])('no grupo familiar, %s com o CPF %s é citado como %s', async (nome, cpf, citado) => {
    const nomes = { nome: 'Cami Zanetti', nomeSocial: 'Cami Zanetti', nomeCivil: CANDIDATA.nome };
    const itens = [documentoDe({ nome, cpf })];
    await tela.abrir(cadastroAberto({ ...nomes, cpf: CANDIDATA.cpf, itens }));

    expect(textoDo('RG')).toContain(`CPF de ${citado}: 529.982.247-25`);
  });

  it('o documento de familiar leva o nome e o CPF dele, e não os da candidata', async () => {
    await tela.abrir(cadastroAberto({ ...CANDIDATA, itens: [documentoDe(MAE)] }));

    expect(textoDo('RG')).toContain('CPF de Maria Ibiapina: 111.444.777-35');
    expect(tela.texto()).not.toContain('529.982.247-25');
  });

  it('familiar sem nome informado é citado pela posição na família', async () => {
    await tela.abrir(cadastroAberto({ itens: [documentoDe({ cpf: MAE.cpf })] }));

    expect(textoDo('RG')).toContain('CPF de Integrante 1, nome não disponível: 111.444.777-35');
  });

  it('pessoa do grupo sem CPF no item não recebe o da candidata', async () => {
    const naFamilia = documentoDe({ rotulo: 'Pessoa candidata' });

    await tela.abrir(cadastroAberto({ ...CANDIDATA, itens: [naFamilia] }));

    expect(textoDo('RG')).not.toContain('CPF');
  });

  it('a mesma referência em grupos diferentes são pessoas diferentes', async () => {
    const outro = item({
      itemId: 'i3',
      exigencia: { id: 'x3', nome: 'Certidão' },
      pessoa: { grupoCodigo: 'DEPENDENTES', ocorrenciaId: 'm1', rotulo: 'Dependente 1' },
    });

    await tela.abrir(cadastroAberto({ itens: [documentoDe({}), outro] }));

    expect(tela.titulos('sel-documentos-do-cadastro h3')).toEqual(['Integrante 1', 'Dependente 1']);
  });

  it('mostra os dados que o documento comprova, com o que não foi informado escrito', async () => {
    const dadosComprovados = [comprovado('CRM', '1234-PA'), comprovado('Data do laudo')];

    await tela.abrir(cadastroAberto({ itens: [item({ dadosComprovados })] }));

    const cartao = textoDo('Comprovante de renda');
    expect(cartao).toContain('Dados que este documento comprova');
    expect(cartao).toContain('1234-PA');
    expect(cartao).toContain('Não informado');
  });

  it.each([[undefined], [[]]])('sem dado comprovado (%j), não há título', async (dados) => {
    await tela.abrir(cadastroAberto({ itens: [item({ dadosComprovados: dados })] }));

    expect(tela.texto()).not.toContain('Dados que este documento comprova');
  });

  it.each([
    ['com', 'Cami Zanetti', ['Nome', 'Nome civil', 'Nome social']],
    ['sem', undefined, ['Nome', 'Nome civil']],
  ])('%s nome social, mostra os nomes que vieram', async (_, nomeSocial, esperados) => {
    await tela.abrir(cadastroAberto({ nomeCivil: CANDIDATA.nome, nomeSocial }));

    const nomes = tela.titulos('dt').filter((rotulo) => rotulo.startsWith('Nome'));
    expect(nomes).toEqual(esperados);
    expect(tela.texto()).toContain(CANDIDATA.nome);
  });
});

describe('parecer: CPF ao lado do documento a decidir', () => {
  let tela: ParecerNaTela;

  afterEach(() => tela.desmontar());

  it('cada documento a decidir mostra o CPF de quem ele é', async () => {
    const pessoa = { grupoCodigo: 'MEMBROS', ocorrenciaId: 'm1', rotulo: 'Integrante 1', ...MAE };
    const itens = [RENDA, item({ ...IDENTIDADE, pessoa })];
    const antes = window.location.href + document.title;

    tela = await new ParecerNaTela().abrir(cadastroDoParecer({ ...CANDIDATA, itens }));

    expect(tela.documento('Comprovante de renda').textContent).toContain(
      'CPF de Camila Ibiapina Zanetti: 529.982.247-25',
    );
    expect(tela.documento('Documento de identidade').textContent).toContain(
      'CPF de Maria Ibiapina: 111.444.777-35',
    );
    expect(window.location.href + document.title).toBe(antes);
  });
});
