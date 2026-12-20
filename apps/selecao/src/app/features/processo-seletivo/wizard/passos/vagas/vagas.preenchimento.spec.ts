import { expect, it } from 'vitest';
import {
  ProcessoSeletivoDto,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { abrirPasso, criarPassoDeVagas } from './passo-de-vagas.testing';

it('informa que o preenchimento das vagas será definido futuramente, sem edição', async () => {
  const passo = await criarPassoDeVagas();
  abrirPasso(passo, { ofertas: [], modalidades: [] });
  const tela = passo.fixture.nativeElement as HTMLElement;
  const aviso = [...tela.querySelectorAll('[role="status"]')].find((elemento) =>
    elemento.textContent?.includes('O preenchimento das vagas'),
  );
  expect(aviso?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
    'O preenchimento das vagas (ordem de ocupação e quadro de remanejamento) será definido numa próxima versão desta tela. Sem ele, a publicação do processo é recusada.',
  );
  const controles = [...tela.querySelectorAll('button, input, select, textarea')];
  expect(
    controles.filter((elemento) =>
      /preenchimento das vagas|ordem de ocupação|quadro de remanejamento/i.test(
        `${elemento.textContent} ${elemento.getAttribute('aria-label')} ${elemento.id} ${elemento.getAttribute('name')}`,
      ),
    ),
  ).toHaveLength(0);
  passo.controller.verify();
});

it('não mostra o aviso de preenchimento na consulta de processo publicado', async () => {
  const passo = await criarPassoDeVagas();
  passo.store.remoteSnapshot.set({
    situacao: {
      codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
    },
  } as ProcessoSeletivoDto);
  abrirPasso(passo, { ofertas: [], modalidades: [] });
  expect(passo.store.emConsulta()).toBe(true);
  expect((passo.fixture.nativeElement as HTMLElement).textContent).not.toContain(
    'O preenchimento das vagas',
  );
  passo.controller.verify();
});
