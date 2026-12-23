import { describe, expect, it } from 'vitest';
import { TipoDeCampoCodigo } from '@uniplus/shared-data/selecao';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import { edicoesNaoSalvas, reaplicarEdicoes, type TelaDaInscricao } from './edicoes-nao-salvas';
import { formularioCarregado, inicialDaInscricao } from './formularios-da-inscricao';
import {
  DIREITO,
  MEDICINA,
  inscricao,
  type AjustesDaInscricao,
} from './inscricao-do-candidato.page.testing';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  comFormulario,
  campoColetado,
} from './inscricao-do-candidato.testing';
import type { InscricaoCarregada } from './leitura-da-inscricao';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';

const formulario = FORMULARIO_DE_INSCRICAO_MOCK;
const ofertas = { ofertaCursoId: null, ofertaCursoSegundaOpcaoId: null };

function carga(ajustes: AjustesDaInscricao = {}, definicao = formulario): InscricaoCarregada {
  const inscricaoLida = inscricao(ajustes);
  const formularios = [formularioCarregado(definicao, inscricaoLida.formulario, null)];
  return {
    inscricao: inscricaoLida,
    formularios,
    inicial: inicialDaInscricao(formularios),
    ofertas: [],
    numeroDeOpcoes: 1,
  };
}

function tela(simulacao: SimulacaoDoFormulario, termos: readonly string[] = []): TelaDaInscricao {
  return { simulacao, termosAceitos: new Map([['INSCRICAO', termos]]), ofertas };
}

function resultado(antes: InscricaoCarregada, atual: TelaDaInscricao, depois: InscricaoCarregada) {
  return reaplicarEdicoes(edicoesNaoSalvas(antes, atual), depois);
}

describe('edições não salvas', () => {
  it('não trata o valor inicial da conta como edição', () => {
    const social = campoColetado('DESEJA_NOME_SOCIAL', 'Usar nome social', TipoDeCampoCodigo.TEXTO);
    const definicao = comFormulario(formulario, {
      coleta: { ...formulario.formulario.coleta, itens: [social] },
    });
    const anterior = carga({}, definicao);
    const comConta = formularioCarregado(definicao, anterior.inscricao.formulario, {
      cpf: '',
      nomeSocial: 'Nome',
    });
    const base = { ...anterior, formularios: [comConta] };
    const relida = carga({ respostas: { DESEJA_NOME_SOCIAL: false } }, definicao);
    const obtido = resultado(base, tela({ respostas: { DESEJA_NOME_SOCIAL: true } }), relida);
    expect(obtido.formularios[0].inicial.respostas?.['DESEJA_NOME_SOCIAL']).toBe(false);
    expect(obtido.divergentes).toEqual([]);
  });

  it('combina campos diferentes da mesma ocorrência e aponta só o campo divergente', () => {
    const grupo = formularioComGrupo();
    const antes = { id: 'um', respostas: { RENDA: 1, OUTRO_CAMPO: 'Antes' } };
    const local = { id: 'um', respostas: { RENDA: 2, OUTRO_CAMPO: 'Antes' } };
    const servidor = { id: 'um', respostas: { RENDA: 1, OUTRO_CAMPO: 'Outro' } };
    const obtido = resultado(
      carga({ grupos: { FAMILIA: [antes] } }, grupo),
      tela({ grupos: { FAMILIA: [local] } }),
      carga({ grupos: { FAMILIA: [servidor] } }, grupo),
    );
    expect(obtido.divergentes).toEqual([]);
    expect(obtido.formularios[0].inicial.grupos?.['FAMILIA']?.[0].respostas).toEqual({
      RENDA: 2,
      OUTRO_CAMPO: 'Outro',
    });
    const divergente = resultado(
      carga({ grupos: { FAMILIA: [antes] } }, grupo),
      tela({ grupos: { FAMILIA: [local] } }),
      carga(
        { grupos: { FAMILIA: [{ ...servidor, respostas: { ...servidor.respostas, RENDA: 3 } }] } },
        grupo,
      ),
    );
    expect(divergente.divergentes).toMatchObject([
      { ocorrenciaId: 'um', campoDoGrupo: 'RENDA', valorGravado: 3 },
    ]);
  });

  it('identifica campo e posição de cada ocorrência divergente', () => {
    const grupo = formularioComGrupo();
    const ocorrencias = (renda: number, nome: string) => [
      { id: 'um', respostas: { RENDA: renda, OUTRO_CAMPO: nome } },
      { id: 'dois', respostas: { RENDA: renda, OUTRO_CAMPO: nome } },
    ];
    const obtido = resultado(
      carga({ grupos: { FAMILIA: ocorrencias(1, 'A') } }, grupo),
      tela({ grupos: { FAMILIA: ocorrencias(2, 'B') } }),
      carga({ grupos: { FAMILIA: ocorrencias(3, 'C') } }, grupo),
    );
    expect(obtido.divergentes.map((aviso) => aviso.rotulo)).toEqual([
      'Integrante — 1º registro — Renda',
      'Integrante — 1º registro — Nome',
      'Integrante — 2º registro — Renda',
      'Integrante — 2º registro — Nome',
    ]);
  });

  it('mantém uma ocorrência criada em dois conflitos sem duplicá-la', () => {
    const grupo = formularioComGrupo();
    const ocorrencia = { id: 'um', respostas: { RENDA: 1 } };
    const atual = tela({ grupos: { FAMILIA: [ocorrencia] } });
    const primeiro = resultado(carga({}, grupo), atual, carga({}, grupo));
    const base = { ...carga({}, grupo), formularios: primeiro.formularios };
    const segundo = resultado(base, atual, carga({}, grupo));
    expect(segundo.formularios[0].inicial.grupos?.['FAMILIA']).toEqual([ocorrencia]);
  });

  it('1. reaplica a resposta alterada apenas na tela', () => {
    const resultadoObtido = resultado(carga(), tela({ respostas: { NOME: 'Novo' } }), carga());
    expect(resultadoObtido.formularios[0].inicial.respostas?.['NOME']).toBe('Novo');
  });

  it('2. conserva a alteração feita apenas no servidor', () => {
    const resultadoObtido = resultado(
      carga(),
      tela({}),
      carga({ respostas: { NOME: 'Servidor' } }),
    );
    expect(resultadoObtido.formularios[0].inicial.respostas?.['NOME']).toBe('Servidor');
    expect(resultadoObtido.divergentes).toEqual([]);
  });

  it('3. mantém a edição e apresenta o valor divergente gravado', () => {
    const resultadoObtido = resultado(
      carga(),
      tela({ respostas: { NOME: 'Tela' } }),
      carga({ respostas: { NOME: 'Servidor' } }),
    );
    expect(resultadoObtido.formularios[0].inicial.respostas?.['NOME']).toBe('Tela');
    expect(resultadoObtido.divergentes).toMatchObject([
      { codigo: 'NOME', valorGravado: 'Servidor' },
    ]);
  });

  it('4. não aponta divergência quando os valores são iguais', () => {
    const resultadoObtido = resultado(
      carga(),
      tela({ respostas: { NOME: 'Igual' } }),
      carga({ respostas: { NOME: 'Igual' } }),
    );
    expect(resultadoObtido.divergentes).toEqual([]);
  });

  it('5. reaplica o apagamento', () => {
    const resultadoObtido = resultado(
      carga({ respostas: { NOME: 'Antes' } }),
      tela({}),
      carga({ respostas: { NOME: 'Antes' } }),
    );
    expect(resultadoObtido.formularios[0].inicial.respostas).not.toHaveProperty('NOME');
  });

  it('6. lista a pergunta retirada', () => {
    const nova = comFormulario(formulario, {
      coleta: { ...formulario.formulario.coleta, itens: [] },
    });
    const resultadoObtido = resultado(
      carga(),
      tela({ respostas: { NOME: 'Tela' } }),
      carga({}, nova),
    );
    expect(resultadoObtido.naoReaplicadas).toMatchObject([{ codigo: 'NOME', motivo: 'retirada' }]);
  });

  it('7. lista a pergunta cujo tipo ou opções mudou', () => {
    const itens = formulario.formulario.coleta.itens.map((item) =>
      item.dadoCodigo === 'NOME' ? campoColetado('NOME', 'Nome', TipoDeCampoCodigo.NUMERO) : item,
    );
    const nova = comFormulario(formulario, { coleta: { ...formulario.formulario.coleta, itens } });
    const resultadoObtido = resultado(
      carga(),
      tela({ respostas: { NOME: 'Tela' } }),
      carga({}, nova),
    );
    expect(resultadoObtido.naoReaplicadas).toMatchObject([{ codigo: 'NOME', motivo: 'mudou' }]);
  });

  it('não reaplica resposta quando uma opção da pergunta foi retirada', () => {
    const opcoes = [
      { codigo: 'A', descricao: 'Opção A', ordem: 0 },
      { codigo: 'B', descricao: 'Opção B', ordem: 1 },
    ];
    const itens = formulario.formulario.coleta.itens.map((item) =>
      item.dadoCodigo === 'NOME' ? { ...item, valoresSelecionaveis: opcoes } : item,
    );
    const antiga = comFormulario(formulario, {
      coleta: { ...formulario.formulario.coleta, itens },
    });
    const nova = comFormulario(antiga, {
      coleta: {
        ...antiga.formulario.coleta,
        itens: itens.map((item) =>
          item.dadoCodigo === 'NOME' ? { ...item, valoresSelecionaveis: [opcoes[0]] } : item,
        ),
      },
    });
    const obtido = resultado(
      carga({}, antiga),
      tela({ respostas: { NOME: 'B' } }),
      carga({}, nova),
    );
    expect(obtido.formularios[0].inicial.respostas).not.toHaveProperty('NOME');
    expect(obtido.naoReaplicadas).toMatchObject([{ codigo: 'NOME', motivo: 'mudou' }]);
  });

  it('8. reaplica item idêntico em outra versão', () => {
    const resultadoObtido = resultado(
      carga(),
      tela({ respostas: { NOME: 'Tela' } }),
      carga({ versaoFormularioId: 'nova' }),
    );
    expect(resultadoObtido.formularios[0].inicial.respostas?.['NOME']).toBe('Tela');
  });

  it('9. reaplica somente aceite de termo com versão e resumo iguais', () => {
    const termo = formulario.formulario.termos[0];
    const nova = comFormulario(formulario, { termos: [{ ...termo, versaoId: 'nova' }] });
    expect(
      resultado(carga(), tela({}, ['VERACIDADE']), carga({}, nova)).naoReaplicadas,
    ).toMatchObject([{ codigo: 'VERACIDADE' }]);
    expect(
      resultado(carga(), tela({}, ['VERACIDADE']), carga()).formularios[0].termosAceitos,
    ).toContain('VERACIDADE');
  });

  it('não reaplica aceite quando só o resumo do termo muda', () => {
    const termo = formulario.formulario.termos[0];
    const nova = comFormulario(formulario, {
      termos: [{ ...termo, conteudo: { ...termo.conteudo, hashVersao: 'outro-resumo' } }],
    });
    const obtido = resultado(carga(), tela({}, ['VERACIDADE']), carga({}, nova));
    expect(obtido.formularios[0].termosAceitos).not.toContain('VERACIDADE');
    expect(obtido.naoReaplicadas).toMatchObject([{ codigo: 'VERACIDADE', motivo: 'mudou' }]);
  });

  it('10. reaplica criação, lista grupo retirado e detecta remoção divergente', () => {
    const grupo = formularioComGrupo();
    const ocorrencia = { id: 'um', respostas: { RENDA: 1 } };
    const criada = tela({ grupos: { FAMILIA: [ocorrencia] } });
    expect(
      resultado(carga({}, grupo), criada, carga({}, grupo)).formularios[0].inicial.grupos?.[
        'FAMILIA'
      ],
    ).toEqual([ocorrencia]);
    expect(resultado(carga({}, grupo), criada, carga()).naoReaplicadas).toMatchObject([
      { codigo: 'FAMILIA', motivo: 'retirada' },
    ]);
    const alterada = { ...ocorrencia, respostas: { RENDA: 2 } };
    expect(
      resultado(
        carga({ grupos: { FAMILIA: [ocorrencia] } }, grupo),
        tela({ grupos: { FAMILIA: [] } }),
        carga({ grupos: { FAMILIA: [alterada] } }, grupo),
      ).divergentes,
    ).toMatchObject([{ codigo: 'FAMILIA', ocorrenciaId: 'um' }]);
  });

  it('11. lista oferta retirada e segunda opção que deixou de existir', () => {
    const atual = { ...tela({}), ofertas: { ofertaCursoId: 'a', ofertaCursoSegundaOpcaoId: 'b' } };
    expect(resultado(carga(), atual, carga()).naoReaplicadas.map((aviso) => aviso.codigo)).toEqual([
      'ofertaCursoId',
      'ofertaCursoSegundaOpcaoId',
    ]);
  });

  it('descarta a segunda opção quando ambas as ofertas existem mas só uma é permitida', () => {
    const antes: InscricaoCarregada = {
      ...carga(),
      ofertas: [MEDICINA, DIREITO],
      numeroDeOpcoes: 2,
    };
    const depois: InscricaoCarregada = {
      ...carga(),
      ofertas: [MEDICINA, DIREITO],
      numeroDeOpcoes: 1,
    };
    const atual = {
      ...tela({}),
      ofertas: { ofertaCursoId: MEDICINA.id, ofertaCursoSegundaOpcaoId: DIREITO.id },
    };
    const obtido = resultado(antes, atual, depois);
    expect(obtido.ofertas).toEqual({ ofertaCursoId: MEDICINA.id, ofertaCursoSegundaOpcaoId: null });
    expect(obtido.naoReaplicadas).toMatchObject([
      { codigo: 'ofertaCursoSegundaOpcaoId', motivo: 'segunda-opcao-indisponivel' },
    ]);
  });

  it('avisa quando as escolhas de janelas diferentes ficam incompatíveis', () => {
    const antes = {
      ...carga({ ofertaCursoId: MEDICINA.id }),
      ofertas: [MEDICINA, DIREITO],
      numeroDeOpcoes: 2 as const,
    };
    const depois = {
      ...carga({ ofertaCursoId: MEDICINA.id, ofertaCursoSegundaOpcaoId: DIREITO.id }),
      ofertas: [MEDICINA, DIREITO],
      numeroDeOpcoes: 2 as const,
    };
    const atual = {
      ...tela({}),
      ofertas: { ofertaCursoId: DIREITO.id, ofertaCursoSegundaOpcaoId: null },
    };
    const obtido = resultado(antes, atual, depois);
    expect(obtido.divergentes).toMatchObject([
      { rotulo: 'Opções de curso', valorGravado: DIREITO.id },
    ]);
  });

  it('avisa quando a segunda opção fica sem primeira', () => {
    const antes = {
      ...carga({ ofertaCursoId: MEDICINA.id }),
      ofertas: [MEDICINA, DIREITO],
      numeroDeOpcoes: 2 as const,
    };
    const depois = {
      ...carga({ ofertaCursoId: MEDICINA.id, ofertaCursoSegundaOpcaoId: DIREITO.id }),
      ofertas: [MEDICINA, DIREITO],
      numeroDeOpcoes: 2 as const,
    };
    const atual = {
      ...tela({}),
      ofertas: { ofertaCursoId: null, ofertaCursoSegundaOpcaoId: null },
    };
    const obtido = resultado(antes, atual, depois);
    expect(obtido.divergentes).toMatchObject([
      { codigo: 'ofertaCursoId', valorGravado: DIREITO.id },
    ]);
  });

  it('12. compara conflito seguinte com o gravado, sem perder a edição', () => {
    const primeiro = resultado(
      carga(),
      tela({ respostas: { NOME: 'Tela' } }),
      carga({ respostas: { NOME: 'Servidor' } }),
    );
    const relida = {
      ...carga({ respostas: { NOME: 'Servidor' } }),
      formularios: primeiro.formularios,
    };
    const segundo = resultado(
      relida,
      tela(primeiro.formularios[0].inicial),
      carga({ respostas: { NOME: 'Outro' } }),
    );
    expect(segundo.formularios[0].inicial.respostas?.['NOME']).toBe('Tela');
    expect(segundo.divergentes).toMatchObject([{ valorGravado: 'Outro' }]);
  });
});
