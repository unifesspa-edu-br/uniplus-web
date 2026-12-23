import { afterEach, describe, expect, it } from 'vitest';
import { PROCESSO_ID, ROTA_DOS_PROCESSOS, montar, type Tela } from './chamadas.testing';
import { ProcessosComChamadasPage } from './processos-com-chamadas.page';

const resumo = (id: string, nome: string, codigo: string) => ({
  id,
  nome,
  situacao: { codigo, rotulo: codigo === 'RASCUNHO' ? 'Rascunho' : 'Publicado' },
});

const PROXIMA = `<${ROTA_DOS_PROCESSOS}?cursor=abc&direction=next>; rel="next"`;

describe('ProcessosComChamadasPage', () => {
  let tela: Tela<ProcessosComChamadasPage>;

  afterEach(() => tela.api.verify());

  it('lista os processos publicados e deixa o rascunho de fora', async () => {
    tela = await montar(ProcessosComChamadasPage);
    await tela.responder(ROTA_DOS_PROCESSOS, [
      resumo(PROCESSO_ID, 'PSR 2027', 'PUBLICADO'),
      resumo('r1', 'Edital em preparo', 'RASCUNHO'),
    ]);

    const links = [...tela.host.querySelectorAll('li a')];
    expect(links.map((link) => link.textContent?.trim())).toEqual(['PSR 2027']);
    expect(links[0].getAttribute('href')).toBe(`/${PROCESSO_ID}`);
    expect(tela.host.querySelector('ui-pager')).toBeNull();
  });

  it('pede a página seguinte pelo cursor e mantém a atual até ela chegar', async () => {
    tela = await montar(ProcessosComChamadasPage);
    await tela.responder(
      ROTA_DOS_PROCESSOS,
      [resumo(PROCESSO_ID, 'PSR 2027', 'PUBLICADO')],
      200,
      PROXIMA,
    );

    const proxima = [...tela.host.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Próxim'),
    );
    proxima?.click();
    await tela.propagar();
    expect(tela.texto()).toContain('PSR 2027');

    const pedido = tela.api.expectOne((requisicao) => requisicao.url === ROTA_DOS_PROCESSOS);
    expect(pedido.request.params.get('cursor')).toBe('abc');
    pedido.flush([resumo('m1', 'Medicina 2027', 'PUBLICADO')]);
    await tela.propagar();
    expect(tela.texto()).toContain('Medicina 2027');
  });

  it('diz que a leitura falhou e deixa tentar de novo', async () => {
    tela = await montar(ProcessosComChamadasPage);
    await tela.responder(ROTA_DOS_PROCESSOS, { title: 'Indisponível', status: 503 }, 503);

    expect(tela.texto()).toContain('Não foi possível carregar');
    const tentar = [...tela.host.querySelectorAll('button')].find((botao) =>
      botao.textContent?.includes('Tentar novamente'),
    );
    tentar?.click();
    await tela.propagar();
    await tela.responder(ROTA_DOS_PROCESSOS, []);

    expect(tela.texto()).toContain('Nenhum processo publicado nesta página');
  });
  it('mostra na própria tela a recusa de permissão, sem levar ao acesso negado', async () => {
    tela = await montar(ProcessosComChamadasPage);
    await tela.responder(ROTA_DOS_PROCESSOS, {}, 403);

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).toContain('Você não tem acesso a esta consulta');
  });
});
