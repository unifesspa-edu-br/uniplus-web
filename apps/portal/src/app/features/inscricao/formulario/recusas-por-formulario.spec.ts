import { describe, expect, it } from 'vitest';

import { DOIS_FORMULARIOS, TERMO_ACADEMICO } from './formularios-da-inscricao.testing';
import { recusasPorFormulario } from './recusas-por-formulario';

const DOCUMENTO = {
  exigenciaId: 'exigencia-1',
  nome: 'Histórico escolar',
  ocorrenciaId: null,
};
const REFERENCIAS = {
  formularios: DOIS_FORMULARIOS,
  documentos: [
    { ...DOCUMENTO, formularioCodigo: 'DADOS_ACADEMICOS' },
    {
      exigenciaId: 'exigencia-2',
      nome: 'Documento solto',
      ocorrenciaId: null,
      formularioCodigo: null,
    },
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
