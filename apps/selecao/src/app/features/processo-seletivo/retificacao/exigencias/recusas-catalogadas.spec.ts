import { expect, it } from 'vitest';
import { recusaDaExigenciaDoServidor } from '../../wizard/shared/orientacao-da-recusa-do-dado';
import { documentoDaVersao } from '../retificacao.testing';
import { recusasPorExigencia } from './recusas-por-exigencia';

it('reaproveita a orientação do assistente para a recusa de uma exigência', () => {
  const codigo = 'uniplus.selecao.base_legal_da_comprovacao.referencia_obrigatoria';
  const recusa = {
    campo: '/documentosExigidos/exigencias/0/basesLegais/0/referencia',
    codigo,
    mensagem: 'Texto do servidor',
    pagina: null,
    ordem: 0,
    identificadores: [],
  };
  const documento = {
    ...documentoDaVersao('Processo fictício', 1),
    documentosExigidos: { exigencias: [{ chave: 'documento', obrigatorio: true }] },
  };
  const [resultado] = recusasPorExigencia([recusa], documento, 'Confira');
  expect(resultado.chaves).toEqual(['documento']);
  expect(resultado.recusa.mensagem).toBe(recusaDaExigenciaDoServidor({ code: codigo, errors: [] }));
  expect(resultado.recusa.mensagem).toBe('Informe a referência da norma.');
});
