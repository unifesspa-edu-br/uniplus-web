import { describe, expect, it } from 'vitest';
import type { DocumentoAvaliado } from '@uniplus/shared-inscricao/formulario';

import { DOIS_FORMULARIOS, TERMO_ACADEMICO } from './formularios-da-inscricao.testing';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';
import { recusasPorFormulario } from './recusas-por-formulario';

const avaliado = (outros: Partial<DocumentoAvaliado>): DocumentoAvaliado => ({
  exigenciaId: 'exigencia-1',
  tipoDocumentoCodigo: 'DOCUMENTO',
  nome: 'Histórico escolar',
  ocorrenciaId: null,
  formularioCodigo: 'DADOS_ACADEMICOS',
  obrigatorio: true,
  acoes: { podeEnviarArquivo: true },
  formatos: { qualquer: true, lista: null },
  modelo: null,
  formatosAceitos: ['PDF'],
  tamanhoMaximoBytes: 1024,
  quantidadeMinima: 1,
  arquivos: [],
  situacao: { rotulo: 'Pendente', variante: 'warning' },
  exigido: true,
  atendido: false,
  dispensadoPeloGrupo: false,
  grupoCodigo: null,
  grupos: [],
  grupoDoFormularioParaRepeticao: null,
  ...outros,
});
const DOCUMENTO = avaliado({});
const REFERENCIAS = {
  formularios: DOIS_FORMULARIOS,
  documentos: [
    DOCUMENTO,
    avaliado({ exigenciaId: 'exigencia-2', nome: 'Documento solto', formularioCodigo: null }),
  ],
};
const recusa = (campo: string) => ({ campo, mensagem: `Recusa de ${campo}.` });

describe('recusasPorFormulario', () => {
  it('linha 1: liga o dado ao formulário que o coleta e dá o rótulo dele', () => {
    const { itens } = recusasPorFormulario(
      [recusa('INSTITUICAO_DE_ORIGEM'), recusa('NOME')],
      REFERENCIAS,
    );

    expect(itens.map((i) => [i.formularioCodigo, i.rotulo])).toEqual([
      ['DADOS_ACADEMICOS', 'Instituição de origem'],
      ['INSCRICAO', 'Nome completo'],
    ]);
  });

  it('liga o termo pelo código dele nas regras, que traz o formulário', () => {
    const { itens } = recusasPorFormulario([recusa(TERMO_ACADEMICO)], REFERENCIAS);

    expect(itens[0]).toMatchObject({
      formularioCodigo: 'DADOS_ACADEMICOS',
      rotulo: 'Declaração de veracidade',
    });
  });

  it('liga o documento ao formulário da exigência na avaliação, com o nome dela', () => {
    const { itens } = recusasPorFormulario(
      [recusa('documentos.exigencia-1.ocorrencia-1')],
      REFERENCIAS,
    );

    expect(itens[0]).toMatchObject({
      formularioCodigo: 'DADOS_ACADEMICOS',
      rotulo: 'Histórico escolar',
    });
  });

  it('a recusa de uma pessoa não se liga ao documento de outra', () => {
    const documentos = [{ ...DOCUMENTO, ocorrenciaId: 'um', formularioCodigo: 'INSCRICAO' }];

    const { gerais } = recusasPorFormulario([recusa('documentos.exigencia-1.dois')], {
      ...REFERENCIAS,
      documentos,
    });

    expect(gerais).toHaveLength(1);
  });

  it('linha 2: a recusa que não se localiza aparece como mensagem geral', () => {
    const { gerais } = recusasPorFormulario(
      [recusa('CAMPO_DESCONHECIDO'), recusa('documentos.exigencia-2'), recusa('documentos.outra')],
      REFERENCIAS,
    );

    expect(gerais.map((erro) => erro.destino)).toEqual([
      { tipo: 'sem-localizacao' },
      { tipo: 'sem-localizacao' },
      { tipo: 'sem-localizacao' },
    ]);
  });

  it('o formulário da primeira recusa, na ordem da API, é o que a tela abre', () => {
    const recusas = recusasPorFormulario(
      [recusa('INSTITUICAO_DE_ORIGEM'), recusa('NOME')],
      REFERENCIAS,
    );

    expect(recusas.primeiro).toBe('DADOS_ACADEMICOS');
    expect([...recusas.porFormulario.keys()]).toEqual(['DADOS_ACADEMICOS', 'INSCRICAO']);
    expect(recusas.porFormulario.get('INSCRICAO')).toEqual([
      { ...recusa('NOME'), destino: { tipo: 'campo' } },
    ]);
  });

  it('linha 14: grupo desconhecido vai à mensagem geral', () => {
    expect(recusasPorFormulario([recusa('DESCONHECIDO[0]')], REFERENCIAS).gerais).toHaveLength(1);
  });

  it('linha 15: caminhos de aceites vão à mensagem geral', () => {
    const caminhos = ['aceites[0]', 'aceites[0].campo'];
    expect(recusasPorFormulario(caminhos.map(recusa), REFERENCIAS).gerais).toHaveLength(2);
  });

  it('linha 16: caminhos malformados vão à mensagem geral', () => {
    const caminhos = ['G[]', 'G[-1]', ''];
    expect(recusasPorFormulario(caminhos.map(recusa), REFERENCIAS).gerais).toHaveLength(3);
  });

  it('sem recusa, nenhum formulário é indicado', () => {
    expect(recusasPorFormulario([], REFERENCIAS)).toMatchObject({ primeiro: null, itens: [] });
  });
});

const COM_NOME = formularioComGrupo();
const GRUPO = COM_NOME.formulario.coleta.grupos[0];
const FAMILIA = {
  ...COM_NOME,
  formulario: {
    ...COM_NOME.formulario,
    coleta: {
      ...COM_NOME.formulario.coleta,
      grupos: [
        {
          ...GRUPO,
          subitens: [{ ...GRUPO.subitens[0], dadoCodigo: 'NOME_MEMBRO_FAMILIA' }],
        },
      ],
    },
  },
};
const daPessoa = (exigenciaId: string, nome: string, ocorrenciaId: string) =>
  avaliado({
    exigenciaId,
    nome,
    ocorrenciaId,
    formularioCodigo: FAMILIA.codigo,
    grupoCodigo: 'FAMILIA',
  });
const pessoas = (marina: string, caio: string) => ({
  grupos: {
    FAMILIA: [
      { id: 'um', respostas: { NOME_MEMBRO_FAMILIA: marina } },
      { id: 'dois', respostas: { NOME_MEMBRO_FAMILIA: caio } },
    ],
  },
});
const DOS_FAMILIARES = {
  formularios: [FAMILIA],
  documentos: [
    daPessoa('cpf', 'CPF', 'um'),
    daPessoa('cpf', 'CPF', 'dois'),
    daPessoa('rg', 'RG', 'um'),
  ],
  simulacao: pessoas('Marina Exemplo', 'Caio Exemplo'),
};
const rotulos = (campos: string[], referencias = DOS_FAMILIARES) =>
  recusasPorFormulario(campos.map(recusa), referencias).itens.map((i) => [i.campo, i.rotulo]);

describe('recusasPorFormulario, documentos de cada pessoa da família', () => {
  it('o mesmo documento em falta para duas pessoas dá uma linha com o nome de cada uma', () => {
    expect(rotulos(['documentos.cpf.um', 'documentos.cpf.dois'])).toEqual([
      ['documentos.cpf.um', 'CPF — Marina Exemplo'],
      ['documentos.cpf.dois', 'CPF — Caio Exemplo'],
    ]);
  });

  it('as recusas de documento seguem a ordem da lista, e as demais ficam no lugar', () => {
    const campos = ['documentos.rg.um', 'DESCONHECIDO', 'documentos.cpf.dois', 'documentos.cpf.um'];

    expect(rotulos(campos).map(([, rotulo]) => rotulo)).toEqual([
      'CPF — Marina Exemplo',
      null,
      'RG — Marina Exemplo',
      'CPF — Caio Exemplo',
    ]);
  });

  it('o título é o nome de agora, corrigido depois do envio', () => {
    const referencias = { ...DOS_FAMILIARES, simulacaoAtual: pessoas('Marina de Teste', '') };

    expect(rotulos(['documentos.cpf.um', 'documentos.cpf.dois'], referencias)).toEqual([
      ['documentos.cpf.um', 'CPF — Marina de Teste'],
      ['documentos.cpf.dois', 'CPF — Integrante 2'],
    ]);
  });

  it('a recusa de pessoa já retirada fica depois das de quem continua', () => {
    const [marina] = pessoas('Marina Exemplo', '').grupos.FAMILIA;
    const referencias = { ...DOS_FAMILIARES, simulacaoAtual: { grupos: { FAMILIA: [marina] } } };
    const campos = ['documentos.cpf.dois', 'documentos.cpf.um'];

    expect(rotulos(campos, referencias).map(([campo]) => campo)).toEqual([
      'documentos.cpf.um',
      'documentos.cpf.dois',
    ]);
  });

  it('a recusa que não diz a pessoa leva só o nome do documento', () => {
    expect(rotulos(['documentos.cpf'])).toEqual([['documentos.cpf', 'CPF']]);
  });
});

/** O grupo fica entre o CPF e a data de nascimento. */
const INTERCALADO = {
  ...COM_NOME,
  formulario: {
    ...COM_NOME.formulario,
    coleta: {
      itens: COM_NOME.formulario.coleta.itens.map((item) => ({
        ...item,
        ordem: item.ordem * 10,
      })),
      grupos: [{ ...GRUPO, ordem: 15 }],
    },
  },
};
const FORA_DE_ORDEM = [
  'ENDERECO_RESIDENCIAL',
  'DATA_NASCIMENTO',
  'CAMPO_DESCONHECIDO',
  'FAMILIA',
  'NOME',
];

describe('recusasPorFormulario, ordem da tela', () => {
  const ligar = (campos: string[]) =>
    recusasPorFormulario(campos.map(recusa), { formularios: [INTERCALADO], documentos: [] });

  it('lista perguntas e grupos pela ordem configurada, e a recusa geral fica no lugar', () => {
    const { itens, gerais } = ligar(FORA_DE_ORDEM);

    expect(itens.map((item) => item.campo)).toEqual([
      'NOME',
      'FAMILIA',
      '',
      'DATA_NASCIMENTO',
      'ENDERECO_RESIDENCIAL',
    ]);
    expect(gerais).toHaveLength(1);
  });

  it('entrega ao formulário as recusas na ordem em que o foco deve percorrê-las', () => {
    const { porFormulario } = ligar(FORA_DE_ORDEM);

    expect(porFormulario.get('INSCRICAO')?.map((erro) => erro.campo)).toEqual([
      'NOME',
      'FAMILIA',
      'DATA_NASCIMENTO',
      'ENDERECO_RESIDENCIAL',
    ]);
  });

  it('duas recusas do mesmo campo mantêm a ordem da API', () => {
    const { itens } = recusasPorFormulario(
      [
        { campo: 'NOME', mensagem: 'Primeira.' },
        { campo: 'NOME', mensagem: 'Segunda.' },
      ],
      { formularios: [INTERCALADO], documentos: [] },
    );

    expect(itens.map((item) => item.mensagem)).toEqual(['Primeira.', 'Segunda.']);
  });
});

const DOIS_INTEGRANTES = {
  formularios: [INTERCALADO],
  documentos: [],
  simulacao: { grupos: { FAMILIA: [{ id: 'um' }, { id: 'dois' }] } },
};

describe('recusasPorFormulario, ordem dentro do grupo', () => {
  it('segue a pessoa e a pergunta como a tela, com a recusa do grupo e a da pessoa antes', () => {
    const campos = [
      'FAMILIA.dois.RENDA',
      'FAMILIA.um.OUTRO_CAMPO',
      'FAMILIA.um.RENDA',
      'FAMILIA[0]',
      'FAMILIA',
    ];

    const { itens } = recusasPorFormulario(campos.map(recusa), DOIS_INTEGRANTES);

    expect(itens.map((i) => i.campo)).toEqual([
      'FAMILIA',
      'FAMILIA.um',
      'FAMILIA.um.RENDA',
      'FAMILIA.um.OUTRO_CAMPO',
      'FAMILIA.dois.RENDA',
    ]);
  });
});
