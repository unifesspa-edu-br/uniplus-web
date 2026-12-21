import { esperarBotaoDoRodapeEmOperacao, esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { expect, it } from 'vitest';
import { CALENDARIO_VIGENTE, montarLista, semConteudo } from './calendarios.testing';

it('descreve a marcação em andamento no fechar e no cancelar', async () => {
  const p = await montarLista();
  const post = await p.confirmarVigencia();
  const dialogo = p.dialogo('vigencia');
  const cancelar = p.cancelarDaConfirmacao('vigencia');
  const fechar = dialogo.querySelector<HTMLButtonElement>('button[aria-label="Fechar"]');
  const id = fechar?.getAttribute('aria-describedby');
  const descricao = Array.from(dialogo.querySelectorAll('[id]')).find((e) => e.id === id);
  esperarOperacaoEmCurso(dialogo, 'Aguarde a marcação do calendário como vigente terminar.');
  esperarBotaoDoRodapeEmOperacao(cancelar);
  expect(cancelar.getAttribute('aria-describedby')).toBe(id);
  expect(descricao?.textContent).not.toContain('Aguarde a remoção terminar.');
  post.flush(...semConteudo());
  await p.recarregarCom([CALENDARIO_VIGENTE]);
  p.http.verify();
});
