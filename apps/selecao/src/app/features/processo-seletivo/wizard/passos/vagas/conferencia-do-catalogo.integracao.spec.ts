import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CatalogoDasRegrasDoPreenchimento } from '../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { EscolhaDoPreenchimento } from './servicos/escolha-do-preenchimento.service';
import { GravacaoDasVagas } from './servicos/gravacao-das-vagas.service';
import { montarPassoDeOpcoes, type PassoDeOpcoesDeCurso } from './vagas.opcoes.testing';
import { OFERTA } from './vagas.testing';

let passo: PassoDeOpcoesDeCurso;
beforeEach(async () => {
  passo = await montarPassoDeOpcoes();
  passo.ofertas(OFERTA);
  vi.spyOn(
    passo.fixture.debugElement.injector.get(EscolhaDoPreenchimento),
    'temOfertaAberta',
  ).mockReturnValue(false);
});
afterEach(() => passo.encerrar());

it.each([
  ['carregando', 'Aguarde o carregamento das regras do preenchimento das vagas.'],
  ['falhou', 'Não foi possível carregar as regras do preenchimento das vagas. Tente de novo.'],
  ['pronta', 'Nenhuma regra do catálogo serve às modalidades das ofertas; ajuste a distribuição.'],
] as const)('impede gravação com catálogo %s sem bloco gravável', async (situacao, mensagem) => {
  const catalogo = passo.fixture.debugElement.injector.get(CatalogoDasRegrasDoPreenchimento);
  catalogo.regras.set([]);
  catalogo.situacao.set(situacao);
  const gravar = vi.spyOn(passo.fixture.debugElement.injector.get(GravacaoDasVagas), 'gravar');
  const resultado = await passo.componente.persistir();
  expect(resultado.messages).toContain(mensagem);
  expect(gravar).not.toHaveBeenCalled();
});

it('oferece nova tentativa quando o catálogo falha', () => {
  const catalogo = passo.fixture.debugElement.injector.get(CatalogoDasRegrasDoPreenchimento);
  catalogo.situacao.set('falhou');
  const carregar = vi.spyOn(catalogo, 'carregar').mockImplementation(() => undefined);
  passo.fixture.detectChanges();
  const botao = [...passo.tela.querySelectorAll('button')].find((item) =>
    item.textContent?.includes('Tentar de novo'),
  );
  expect(botao).toBeDefined();
  botao?.click();
  expect(carregar).toHaveBeenCalledOnce();
});

it('permite reiniciar o carregamento das regras', () => {
  const catalogo = passo.fixture.debugElement.injector.get(CatalogoDasRegrasDoPreenchimento);
  catalogo.situacao.set('carregando');
  const carregar = vi.spyOn(catalogo, 'carregar').mockImplementation(() => undefined);
  passo.fixture.detectChanges();
  const botao = [...passo.tela.querySelectorAll('button')].find((item) =>
    item.textContent?.includes('Carregar de novo'),
  );
  expect(botao).toBeDefined();
  botao?.click();
  expect(carregar).toHaveBeenCalledWith(false);
});
