import { resolve } from 'node:path';
import { declaracoesDaRegra, lerFolhaDeEstilo } from '@uniplus/shared-testing';

describe('folha de estilo das telas administrativas', () => {
  const folha = lerFolhaDeEstilo(resolve(__dirname, 'administrativo.css'));

  it('dá ao conteúdo do quadro o mesmo espaço interno do cabeçalho', () => {
    const doCabecalho = declaracoesDaRegra(folha, '.panel-head').get('padding');

    expect(doCabecalho).toBeDefined();
    expect(declaracoesDaRegra(folha, '.panel .panel-body').get('padding')).toBe(doCabecalho);
  });
});
