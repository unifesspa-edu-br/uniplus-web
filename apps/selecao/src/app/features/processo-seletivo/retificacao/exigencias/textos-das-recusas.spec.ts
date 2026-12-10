import { expect, it } from 'vitest';
import { recusasPorExigencia } from './recusas-por-exigencia';

it('usa o título recebido quando a recusa não tem mensagem', () => {
  const recusa = {
    campo: '/documentosExigidos',
    codigo: 'erro',
    mensagem: '',
    pagina: null,
    ordem: 0,
    identificadores: [],
  };
  const resultado = recusasPorExigencia([recusa], null, 'Título fictício');
  expect(resultado[0].recusa.mensagem).toBe('Título fictício');
});
