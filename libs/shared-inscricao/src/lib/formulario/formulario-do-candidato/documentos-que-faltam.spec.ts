import { describe, expect, it } from 'vitest';

import {
  CANDIDATO,
  documento,
  documentoRepetido,
  e,
  FAMILIA,
  MAE,
  ou,
  PAI,
} from './documentos-avaliados.testing';
import { type DocumentoAvaliado, situacoesEArquivosDosDocumentos } from './documentos-avaliados';
import { documentosQueFaltam } from './documentos-que-faltam';
import type { ArquivoEnviado, SituacaoDoArquivo } from './envio-de-documentos';
import { CONFIRMADO } from './envio-do-documento.testing';
import type { CampoApresentado } from './formulario-do-candidato.model';
import { PermissaoDeEdicao } from './permissao-de-edicao';
import { regrasDeDocumentos } from './regras-de-documentos';

const PERGUNTA_DO_NOME: CampoApresentado = {
  dadoCodigo: 'NOME_MEMBRO_FAMILIA',
  ordem: 0,
  apresentacao: {
    rotulo: 'Nome',
    tipoDeCampo: { codigo: 'TEXTO', rotulo: 'Texto' },
    ajuda: null,
    pedirConfirmacao: false,
  },
};
const comNome = (pessoa: typeof MAE, nome: string) => ({
  ...pessoa,
  respostas: { ...pessoa.respostas, NOME_MEMBRO_FAMILIA: nome },
});
const PESSOAS = {
  FAMILIA: [CANDIDATO, comNome(MAE, 'Marina Exemplo'), comNome(PAI, 'Caio Exemplo')],
};

const daMarina = (nome: string, outros: Parameters<typeof documento>[1] = {}) =>
  documento(nome, { grupoCodigo: 'FAMILIA', ocorrenciaId: 'o2', ...outros });

const arquivoDe = (
  chave: string,
  situacao: SituacaoDoArquivo = 'EM_VERIFICACAO',
  apresentacaoId = 'apresentacao-1',
): ArquivoEnviado => ({ ...CONFIRMADO, chave, situacao, apresentacaoId });

interface Outros {
  readonly arquivos?: readonly ArquivoEnviado[];
  readonly permissao?: PermissaoDeEdicao;
}

function faltas(documentos: readonly DocumentoAvaliado[], outros: Outros = {}) {
  const subitens = [PERGUNTA_DO_NOME];
  const regras = regrasDeDocumentos(documentos, [{ ...FAMILIA, subitens }], PESSOAS);
  return documentosQueFaltam({
    regras,
    situacoes: situacoesEArquivosDosDocumentos(documentos).situacoes,
    arquivos: outros.arquivos ?? [],
    permissao: outros.permissao ?? null,
  });
}
const rotulos = (...args: Parameters<typeof faltas>) => faltas(...args).map((f) => f.rotulo);

const nascimento = (outros: Parameters<typeof documento>[1] = {}) =>
  daMarina('Certidão de nascimento', { grupos: [ou('b1')], ...outros });
const casamento = (outros: Parameters<typeof documento>[1] = {}) =>
  daMarina('Certidão de casamento', { grupos: [ou('b1')], ...outros });

describe('documentos obrigatórios que faltam', () => {
  it('diz o documento e a pessoa, e aponta o cartão que recebe o arquivo', () => {
    expect(faltas([daMarina('Contracheque')])).toEqual([
      {
        campo: 'documentos.exigencia-Contracheque.o2',
        rotulo: 'Contracheque — Marina Exemplo',
      },
    ]);
  });

  it('não conta o facultativo, o atendido nem o que uma resposta ainda decide', () => {
    const documentos = [
      daMarina('Extrato', { obrigatorio: false }),
      daMarina('Identidade', { situacao: 'SATISFEITA' }),
      daMarina('Laudo', { situacao: 'PODE_SER_EXIGIDO' }),
    ];

    expect(faltas(documentos)).toEqual([]);
  });

  it('o item sem decisão não esconde a falta dos outros do mesmo conjunto', () => {
    const grupos = [e('todos')];
    const documentos = [
      daMarina('Identidade', { grupos }),
      daMarina('Laudo', { grupos, situacao: 'PODE_SER_EXIGIDO' }),
    ];

    expect(rotulos(documentos)).toEqual(['Identidade — Marina Exemplo']);
  });

  it('numa escolha sem arquivo, é uma falta só, com as alternativas', () => {
    expect(rotulos([nascimento(), casamento()])).toEqual([
      'Certidão de nascimento — Marina Exemplo ou Certidão de casamento — Marina Exemplo',
    ]);
  });

  it('numa escolha, um documento atendido basta', () => {
    expect(faltas([nascimento({ situacao: 'SATISFEITA' }), casamento()])).toEqual([]);
  });

  it('numa escolha, o arquivo de uma alternativa em verificação basta para não dizer que falta', () => {
    const arquivos = [arquivoDe('exigencia-Certidão de nascimento:o2')];

    expect(faltas([nascimento(), casamento()], { arquivos })).toEqual([]);
  });

  it('na escolha de dois, um só documento enviado ainda é falta', () => {
    const grupos = [ou('b1', 2)];
    const documentos = [
      daMarina('A', { grupos, situacao: 'SATISFEITA' }),
      daMarina('B', { grupos }),
      daMarina('C', { grupos }),
    ];

    expect(rotulos(documentos)).toEqual(['B — Marina Exemplo ou C — Marina Exemplo']);
  });

  it('não conta a escolha que uma resposta ainda decide', () => {
    const documentos = [nascimento(), casamento({ situacao: 'PODE_SER_EXIGIDO' })];

    expect(faltas(documentos)).toEqual([]);
  });

  it('não conta a escolha que já não se pode cumprir', () => {
    expect(faltas([daMarina('A', { grupos: [ou('b1', 2)] })])).toEqual([]);
  });

  it('a escolha mais externa decide: a de dentro não vira outra falta', () => {
    const documentos = [
      daMarina('A', { grupos: [ou('fora')] }),
      daMarina('B', { grupos: [ou('fora'), ou('dentro')] }),
    ];

    expect(rotulos(documentos)).toEqual(['A — Marina Exemplo ou B — Marina Exemplo']);
  });

  it('a escolha que se repete é decidida uma vez por pessoa', () => {
    const grupos = [ou('b1', 1, 'FAMILIA')];
    const da = (nome: string, ocorrenciaId: string) =>
      documento(nome, { grupoCodigo: 'FAMILIA', ocorrenciaId, grupos });

    expect(rotulos([da('RG', 'o2'), da('CNH', 'o2'), da('RG', 'o3'), da('CNH', 'o3')])).toEqual([
      'RG — Marina Exemplo ou CNH — Marina Exemplo',
      'RG — Caio Exemplo ou CNH — Caio Exemplo',
    ]);
  });

  it('no documento que junta pessoas, conta cada uma sem arquivo, mesmo com outra sem decisão', () => {
    const documentos = [
      documentoRepetido('RG', 'o2'),
      documentoRepetido('RG', 'o3', 'PODE_SER_EXIGIDO'),
    ];

    expect(faltas(documentos)).toEqual([
      { campo: 'documentos.exigencia-RG.o2', rotulo: 'RG — Marina Exemplo' },
    ]);
  });

  it('o arquivo em verificação não é falta de envio', () => {
    const arquivos = [arquivoDe('exigencia-Contracheque:o2')];

    expect(faltas([daMarina('Contracheque')], { arquivos })).toEqual([]);
  });

  it('o envio registrado e não confirmado continua sendo falta', () => {
    const arquivos = [arquivoDe('exigencia-Contracheque:o2', 'PENDENTE')];

    expect(rotulos([daMarina('Contracheque')], { arquivos })).toEqual([
      'Contracheque — Marina Exemplo',
    ]);
  });

  it('com duas apresentações pedidas, uma só ainda é falta, qualquer que seja o número de arquivos', () => {
    const documentos = [daMarina('Contracheque', { quantidadeMinima: 2 })];
    const chave = 'exigencia-Contracheque:o2';
    const frenteEVerso = [arquivoDe(chave), arquivoDe(chave)];

    expect(faltas(documentos, { arquivos: frenteEVerso })).toHaveLength(1);
    const comDuas = [...frenteEVerso, arquivoDe(chave, 'EM_VERIFICACAO', 'apresentacao-2')];
    expect(faltas(documentos, { arquivos: comDuas })).toEqual([]);
  });

  it('o arquivo verificado que a avaliação ainda não dá por atendido não é falta', () => {
    const arquivos = [arquivoDe('exigencia-Contracheque:o2', 'VERIFICADO')];

    expect(faltas([daMarina('Contracheque')], { arquivos })).toEqual([]);
  });

  it('o documento que só se lê não é falta, e o que foi pedido de volta é', () => {
    const documentos = [daMarina('Identidade'), daMarina('Contracheque')];
    const pedidos = new Set(['documentos.exigencia-Contracheque.o2']);
    const permissao = new PermissaoDeEdicao(pedidos, 'Só o que foi pedido.');

    expect(rotulos(documentos, { permissao })).toEqual(['Contracheque — Marina Exemplo']);
  });

  it('duas finalidades do mesmo arquivo dão uma falta, no cartão que o recebe', () => {
    const documentos = [
      daMarina('Identidade'),
      daMarina('Prova de idade', { exigenciaDeEnvioId: 'exigencia-Identidade' }),
    ];

    expect(faltas(documentos)).toEqual([
      { campo: 'documentos.exigencia-Identidade.o2', rotulo: 'Identidade — Marina Exemplo' },
    ]);
  });

  it('não conta o documento que usa o arquivo de outro ainda não pedido', () => {
    const documentos = [daMarina('Prova de idade', { exigenciaDeEnvioId: 'exigencia-Identidade' })];

    expect(faltas(documentos)).toEqual([]);
  });

  it('a escolha de um que oferece o documento já pedido sozinho não se conta à parte', () => {
    const documentos = [
      daMarina('Identidade'),
      nascimento(),
      casamento({ exigenciaDeEnvioId: 'exigencia-Identidade' }),
    ];

    expect(rotulos(documentos)).toEqual(['Identidade — Marina Exemplo']);
  });

  it('a escolha comum à família não some porque o documento de um familiar já é pedido sozinho', () => {
    const documentos = [
      daMarina('Cadastro', { exigenciaDeEnvioId: 'exigencia-RG' }),
      ...['o2', 'o3'].flatMap((pessoa) => [
        documentoRepetido('RG', pessoa),
        documentoRepetido('CNH', pessoa),
      ]),
    ];
    const doPai = arquivoDe('exigencia-RG:o3', 'VERIFICADO');

    expect(faltas(documentos)).toHaveLength(2);
    // Com o RG do pai anexado, o pedido sozinho completa o RG da família.
    expect(faltas(documentos, { arquivos: [doPai] }).map((f) => f.campo)).toEqual([
      'documentos.exigencia-RG.o2',
    ]);
  });
});
