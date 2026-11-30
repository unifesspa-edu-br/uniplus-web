import { describe, expect, it } from 'vitest';
import {
  ConsequenciaDoDescumprimentoCodigo,
  TipoRestricaoValorCodigo,
  TipoPaginaFormularioCodigo,
  TipoObrigatoriedadeCodigo,
  type DadoColetadoDto,
  type FormularioDto,
  OperadorCodigo,
  TipoDeCampoCodigo,
} from '@uniplus/shared-data/selecao';
import type {
  ConteudoDoFormulario,
  PaginaDoFormulario,
} from '@uniplus/shared-inscricao/formulario';
import {
  cabecalhoParaEnvio,
  formularioDoServidor,
  conteudoDoFormulario,
  dadosAcrescentados,
  itensParaEnvio,
  itensParaEnvioSemSecao,
  planoDeGravacao,
} from './formulario-do-processo';
import { rotulado } from '../../shared/enum-da-resposta.testing';

type RegrasDoDado = DadoColetadoDto['regras'];

const regras = (extra: Partial<RegrasDoDado> = {}): RegrasDoDado => ({
  exibicao: null,
  obrigatoriedade: { tipo: rotulado(TipoObrigatoriedadeCodigo.SEMPRE), predicado: null },
  restricoes: [],
  impedimento: null,
  ...extra,
});

const dado = (
  dadoCodigo: string,
  ordem: number,
  paginaCodigo: string,
  extra: Partial<DadoColetadoDto> = {},
): DadoColetadoDto => ({
  dadoCodigo,
  ordem,
  paginaCodigo,
  apresentacao: {
    rotulo: dadoCodigo,
    tipoDeCampo: rotulado(TipoDeCampoCodigo.SIM_OU_NAO),
    ajuda: null,
    pedirConfirmacao: false,
  },
  regras: regras(),
  formato: null,
  opcoes: null,
  ...extra,
});

const pagina = (codigo: string, ordem: number): FormularioDto['paginas'][number] => ({
  codigo,
  ordem,
  tipo: rotulado(TipoPaginaFormularioCodigo.SECAO),
  bloco: null,
  apresentacao: { titulo: codigo, descricao: null, aviso: null },
  exibicao: null,
});

/** A seção como o editor a guarda: o tipo pelo código, sem o rótulo da API. */
const paginaNoEditor = (codigo: string, ordem: number): PaginaDoFormulario => ({
  codigo,
  ordem,
  tipo: TipoPaginaFormularioCodigo.SECAO,
  bloco: null,
  apresentacao: { titulo: codigo, descricao: null, aviso: null },
  exibicao: null,
});

const inscricao: FormularioDto = {
  codigo: 'INSCRICAO',
  faseId: 'F1',
  obrigatorio: true,
  titulo: 'Inscrição',
  modeloOrigem: null,
  paginas: [pagina('DADOS_BASICOS', 0), pagina('S1', 1), pagina('S2', 2)],
  coleta: {
    itens: [
      dado('NOME', 0, 'DADOS_BASICOS'),
      dado('A', 1, 'S1', {
        regras: regras({
          obrigatoriedade: {
            tipo: rotulado(TipoObrigatoriedadeCodigo.QUANDO),
            predicado: [[{ dado: 'NOME', operador: rotulado(OperadorCodigo.IGUAL), valor: 'X' }]],
          },
        }),
      }),
      dado('B', 2, 'S2'),
    ],
    grupos: [
      {
        codigo: 'FAMILIA',
        ordem: 3,
        paginaCodigo: 'S2',
        rotulo: 'Família',
        ocorrencias: { minimo: 1, maximo: null, incluiCandidato: true },
        regras: {
          exibicao: null,
          obrigatoriedade: { tipo: rotulado(TipoObrigatoriedadeCodigo.SEMPRE), predicado: null },
        },
        subitens: [dado('PARENTESCO_MEMBRO_FAMILIA', 0, '')],
      },
    ],
  },
  termos: [],
};

describe('formulário do processo no editor', () => {
  it('preserva o prazo de envio lido ao gravar o cabeçalho', () => {
    const prazo = { inicioDoEnvio: '2027-01-01T12:00:00Z', fimDoEnvio: '2027-01-10T12:00:00Z' };
    const lido = { ...inscricao, ...prazo };
    const formulario = formularioDoServidor({ formularios: [lido], cronogramaFases: [] }, lido);
    const comando = cabecalhoParaEnvio({ ...formulario, faseId: 'F1' });

    expect(comando).toMatchObject(prazo);
  });

  it('traz a obrigatoriedade em token e predicado, também nos campos de grupo, e sem pressuposto', () => {
    const conteudo = conteudoDoFormulario(inscricao);

    expect(conteudo.itens?.[1].regras.obrigatoriedade).toEqual({
      tipo: TipoObrigatoriedadeCodigo.QUANDO,
      predicado: [[{ dado: 'NOME', operador: OperadorCodigo.IGUAL, valor: 'X' }]],
    });
    expect(conteudo.grupos?.[0].subitens[0]).toMatchObject({
      dadoCodigo: 'PARENTESCO_MEMBRO_FAMILIA',
      regras: { obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE } },
    });
    expect(conteudo.pressupostos).toEqual([]);
  });

  it('o envio dos itens vai sem os dados básicos, que a API repõe, e sempre com a lista de grupos', () => {
    const enviado = itensParaEnvio(
      conteudoDoFormulario(inscricao),
      conteudoDoFormulario(inscricao),
      [],
    );
    if (enviado === null) throw new Error('Esperava o corpo dos itens.');

    expect(enviado.itens.map((i) => i.dadoCodigo)).toEqual(['A', 'B']);
    expect(enviado.grupos?.map((g) => g.codigo)).toEqual(['FAMILIA']);
  });
});

describe('planoDeGravacao', () => {
  const servidor = {
    valoresDoDocumento: [],
    faseId: 'F1',
    obrigatorio: true,
    consequenciaDaFaltaDeEnvio: null,
    conteudo: conteudoDoFormulario(inscricao),
  };
  const com = (mudanca: (c: ConteudoDoFormulario) => ConteudoDoFormulario) => ({
    ...servidor,
    conteudo: mudanca(servidor.conteudo),
  });

  it('o formulário novo grava o cabeçalho antes dos itens: os itens exigem o formulário criado', () => {
    expect(planoDeGravacao(null, servidor)).toEqual(['cabecalho', 'itens']);
  });

  it('sem mudança, não grava nada', () => {
    expect(planoDeGravacao(servidor, servidor)).toEqual([]);
  });

  it('a obrigatoriedade e a consequência da falta de envio são do cabeçalho', () => {
    expect(planoDeGravacao(servidor, { ...servidor, obrigatorio: false })).toEqual(['cabecalho']);
    expect(
      planoDeGravacao(servidor, {
        ...servidor,
        consequenciaDaFaltaDeEnvio: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
      }),
    ).toEqual(['cabecalho']);
  });

  it('só o rótulo de um item mudou: só os itens', () => {
    const plano = planoDeGravacao(
      servidor,
      com((c) => ({
        ...c,
        itens:
          c.itens?.map((i) =>
            i.dadoCodigo === 'B'
              ? { ...i, apresentacao: { ...i.apresentacao, rotulo: 'Novo' } }
              : i,
          ) ?? [],
      })),
    );
    expect(plano).toEqual(['itens']);
  });

  it('seções trocadas de lugar com os itens: itens sem seção, cabeçalho, e itens de novo', () => {
    const trocado = com((c) => ({
      ...c,
      paginas:
        c.paginas?.map((e) =>
          e.codigo === 'S1' ? { ...e, ordem: 2 } : e.codigo === 'S2' ? { ...e, ordem: 1 } : e,
        ) ?? [],
      itens:
        c.itens?.map((i) =>
          i.dadoCodigo === 'A' ? { ...i, ordem: 2 } : i.dadoCodigo === 'B' ? { ...i, ordem: 1 } : i,
        ) ?? [],
    }));

    expect(planoDeGravacao(servidor, trocado)).toEqual(['itensSemSecao', 'cabecalho', 'itens']);
  });

  it('só uma seção acrescentada, com um item nela: cabeçalho, depois itens', () => {
    const comSecao = com((c) => ({
      ...c,
      paginas: [...(c.paginas ?? []), paginaNoEditor('S3', 3)],
      itens: [
        ...(c.itens ?? []),
        {
          ...(c.itens?.[2] as NonNullable<typeof c.itens>[number]),
          dadoCodigo: 'C',
          ordem: 4,
          paginaCodigo: 'S3',
        },
      ],
    }));

    expect(planoDeGravacao(servidor, comSecao)).toEqual(['cabecalho', 'itens']);
  });

  it('os itens sem seção vão sem seção também nos grupos', () => {
    const enviado = itensParaEnvioSemSecao(servidor.conteudo);
    if (enviado === null) throw new Error('Esperava o corpo dos itens.');
    expect(
      [...enviado.itens, ...(enviado.grupos ?? [])].every(
        (entrada) => entrada.paginaCodigo === null,
      ),
    ).toBe(true);
  });

  it('o conteúdo lido do servidor e não editado gera plano vazio, com todas as regras e termos', () => {
    const comTudo: FormularioDto = {
      ...inscricao,
      termos: [
        {
          codigo: 'TERMO',
          ordem: 5,
          termo: {
            termoId: 't',
            versaoId: 'v',
            termoCodigo: 'T',
            versaoNumero: 1,
            conteudo: {
              nome: 'Termo',
              texto: 'Texto',
              baseLegal: 'LGPD',
              formaAceite: {
                codigo:
                  'REGISTRO_SEM_ENDERECO_IP' as FormularioDto['termos'][number]['termo']['conteudo']['formaAceite']['codigo'],
                rotulo: 'Registro sem endereço IP',
              },
              hashVersao: 'h',
            },
          },
          regras: {
            exibicao: [],
            obrigatoriedade: { tipo: rotulado(TipoObrigatoriedadeCodigo.SEMPRE), predicado: null },
          },
        },
      ],
    };
    const lido = { ...servidor, conteudo: conteudoDoFormulario(comTudo) };

    expect(planoDeGravacao(lido, { ...lido, conteudo: conteudoDoFormulario(comTudo) })).toEqual([]);
    expect(lido.conteudo.termos?.[0]).toMatchObject({
      termo: { termoId: 't', versaoId: 'v' },
      regras: { exibicao: null },
    });
  });

  it('o limite de ocorrências do grupo e a inclusão do candidato vêm do bloco de ocorrências', () => {
    expect(conteudoDoFormulario(inscricao).grupos?.[0].ocorrencias).toEqual({
      minimo: 1,
      maximo: null,
      incluiCandidato: true,
    });
  });

  it('só o título mudou: só o cabeçalho', () => {
    expect(
      planoDeGravacao(
        servidor,
        com((c) => ({ ...c, titulo: 'Outro' })),
      ),
    ).toEqual(['cabecalho']);
  });

  it('a fase mudou: o cabeçalho leva a fase nova', () => {
    expect(planoDeGravacao(servidor, { ...servidor, faseId: 'F2' })).toEqual(['cabecalho']);
  });

  it('a faixa de data lida do processo volta inteira no envio, com os dois limites', () => {
    const faixa = {
      tipo: TipoRestricaoValorCodigo.FAIXA_DE_DATA,
      minimo: null,
      maximo: null,
      entradas: null,
      dados: null,
      dataMinima: { ancora: 'ENVIO', data: null, anos: -120, dias: 0 },
      dataMaxima: { ancora: 'DATA_FIXA', data: '2030-12-31', anos: 0, dias: 0 },
    };
    const comFaixa: FormularioDto = {
      ...inscricao,
      coleta: {
        itens: [
          dado('NASCIMENTO', 0, 'S1', {
            apresentacao: {
              rotulo: 'NASCIMENTO',
              tipoDeCampo: rotulado(TipoDeCampoCodigo.DATA),
              ajuda: null,
              pedirConfirmacao: false,
            },
            regras: regras({ restricoes: [{ ...faixa, tipo: rotulado(faixa.tipo) }] }),
          }),
        ],
        grupos: [],
      },
    };

    const enviado = itensParaEnvio(
      conteudoDoFormulario(comFaixa),
      conteudoDoFormulario(comFaixa),
      [],
    );
    if (enviado === null) throw new Error('Esperava o corpo dos itens.');

    expect(enviado.itens[0].regras?.restricoes).toEqual([faixa]);
  });

  it('não monta o corpo dos itens quando um limite digitado não é número', () => {
    const conteudo = conteudoDoFormulario(inscricao);
    const comTexto = {
      ...conteudo,
      itens: (conteudo.itens ?? []).map((item) => ({
        ...item,
        regras: {
          ...item.regras,
          restricoes: [{ tipo: TipoRestricaoValorCodigo.FAIXA_NUMERICA, minimo: 'abc' }],
        },
      })),
    };

    expect(itensParaEnvio(comTexto, comTexto, [])).toBeNull();
  });
});

describe('dados acrescentados', () => {
  it('retorna somente os dados novos, inclusive grupos', () => {
    const depois = conteudoDoFormulario(inscricao);
    const antes = { ...depois, itens: (depois.itens ?? []).slice(0, 1), grupos: [] };
    expect(dadosAcrescentados(antes, depois)).toEqual([
      'A',
      'B',
      'PARENTESCO_MEMBRO_FAMILIA',
      'FAMILIA',
    ]);
    expect(dadosAcrescentados(depois, depois)).toEqual([]);
  });
});
