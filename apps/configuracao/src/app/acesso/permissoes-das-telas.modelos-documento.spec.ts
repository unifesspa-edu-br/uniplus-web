import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { PERMISSOES_DAS_TELAS } from './permissoes-das-telas';

it('exige a permissão de manter modelos de documento', () => {
  expect(PERMISSOES_DAS_TELAS['modelos-documento']).toEqual([
    PERMISSAO.configuracao.modelosDocumentoManter,
  ]);
});
