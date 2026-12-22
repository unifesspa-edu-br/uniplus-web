import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  conferirAcessibilidade,
  simularGeometriaDoDocumento,
} from '../../shared/acessibilidade/regiao-viva.testing';
import {
  BETINA,
  CEPS,
  CTIC,
  DAVI,
  LIA,
  PaginaDeAssinantes,
  abrirAssinantes,
  perfilNaUnidade,
  recusa,
  urlDaUnidade,
} from './assinantes.testing';

const DUAS_UNIDADES = {
  perfis: [
    perfilNaUnidade(CTIC, 'CTIC'),
    perfilNaUnidade(CEPS, 'CEPS'),
    perfilNaUnidade(CTIC, 'CTIC'),
  ],
};
const PRECONDICAO = 'uniplus.configuracao.cadastro_de_assinantes.precondicao_falhou';
const REENVIO = `${urlDaUnidade(CTIC)}/${BETINA.id}/reenvio-do-convite`;

describe('AssinantesPage', () => {
  let pagina: PaginaDeAssinantes;

  afterEach(() => {
    pagina.http.verify();
    pagina.raiz.remove();
    TestBed.resetTestingModule();
  });

  it('com uma unidade só, abre o cadastro dela e leva o foco ao título', async () => {
    pagina = await abrirAssinantes();
    const leitura = pagina.http.expectOne(urlDaUnidade(CTIC));
    expect(leitura.request.headers.get('Accept')).toContain('assinante.v1');
    leitura.flush([BETINA, DAVI, LIA]);
    await pagina.propagar();

    expect(document.activeElement).toBe(pagina.raiz.querySelector('h1'));
    expect(pagina.linhas().map((celulas) => celulas.slice(0, 4))).toEqual([
      ['Betina Neves', '***.456.789-**', 'Ativa', 'Pendente'],
      ['Davi Rocha', '***.222.333-**', 'Ativa', 'Vigente (último aceite em 10/03/2026)'],
      ['Lia Campos', '***.222.333-**', 'Inativa', 'Pede novo aceite ao reativar'],
    ]);
  });

  it('só oferece reenviar o convite de quem está ativo e não aceitou', async () => {
    pagina = await abrirAssinantes();
    await pagina.responder([BETINA, DAVI, LIA]);

    const reenvios = Array.from(
      pagina.raiz.querySelectorAll('tbody button[aria-label^="Reenviar "]'),
      (botao) => botao.getAttribute('aria-label'),
    );
    expect(reenvios).toEqual(['Reenviar convite para Betina Neves']);
  });

  it('com mais de uma unidade, espera a escolha, sem repetir as opções', async () => {
    pagina = await abrirAssinantes(DUAS_UNIDADES);

    const opcoes = Array.from(pagina.raiz.querySelectorAll('option'), (opcao) =>
      opcao.textContent?.trim(),
    );
    expect(opcoes).toEqual(['Selecione a unidade', 'CTIC — Unidade CTIC', 'CEPS — Unidade CEPS']);
    pagina.http.expectNone(() => true);

    await pagina.escolher(CEPS);
    await pagina.responder([], CEPS);
    expect(pagina.texto()).toContain('Nenhum assinante cadastrado nesta unidade');
  });

  it('a unidade que sai dos perfis leva junto a escolha e a lista', async () => {
    pagina = await abrirAssinantes(DUAS_UNIDADES);
    await pagina.escolher(CEPS);
    await pagina.responder([{ ...BETINA, unidadeId: CEPS }], CEPS);

    pagina.perfis.perfis.set([perfilNaUnidade(CTIC, 'CTIC'), perfilNaUnidade('outra', 'PROEG')]);
    await pagina.propagar();

    expect(pagina.raiz.querySelector('table')).toBeNull();
    expect(pagina.raiz.querySelector<HTMLSelectElement>('select')?.value).toBe('');
  });

  it('sem perfil em unidade alguma, diz isso e não consulta', async () => {
    pagina = await abrirAssinantes({ perfis: [] });

    expect(pagina.texto()).toContain('Você não tem perfil de acesso em nenhuma unidade.');
    expect(pagina.raiz.querySelector('select')).toBeNull();
  });

  it('com os perfis indisponíveis, não afirma que não há unidade e permite tentar de novo', async () => {
    pagina = await abrirAssinantes({ perfis: [], estado: 'indisponivel' });

    expect(pagina.texto()).toContain('Não foi possível consultar os perfis de acesso.');
    expect(pagina.texto()).not.toContain('Você não tem perfil de acesso');

    const tentar = Array.from(pagina.raiz.querySelectorAll('button')).find((botao) =>
      botao.textContent?.includes('Tentar novamente'),
    );
    tentar?.click();
    expect(pagina.perfis.recarregar).toHaveBeenCalledOnce();
  });

  it('a unidade sem permissão não mostra lista nem cadastro', async () => {
    pagina = await abrirAssinantes();
    pagina.http
      .expectOne(urlDaUnidade(CTIC))
      .flush(
        ...recusa(404, 'uniplus.configuracao.cadastro_de_assinantes.nao_encontrado', 'Não achado'),
      );
    await pagina.propagar();

    expect(pagina.texto()).toContain('Não foi possível abrir o cadastro nesta unidade');
    expect(pagina.raiz.querySelector('#cfg-assinantes-novo')).toBeNull();
    expect(pagina.texto()).not.toContain('Tentar novamente');
  });

  it('a falha da leitura oferece nova tentativa, sem dizer que a unidade está vazia', async () => {
    pagina = await abrirAssinantes();
    pagina.http.expectOne(urlDaUnidade(CTIC)).flush(null, { status: 500, statusText: 'Erro' });
    await pagina.propagar();

    expect(pagina.texto()).toContain('Não foi possível carregar os assinantes');
    expect(pagina.texto()).not.toContain('Nenhum assinante cadastrado');
    const tentar = Array.from(pagina.raiz.querySelectorAll('button')).find((botao) =>
      botao.textContent?.includes('Tentar novamente'),
    );
    tentar?.click();
    await pagina.propagar();
    await pagina.responder([BETINA]);
    expect(pagina.linhas()).toHaveLength(1);
  });

  it('reenvia o convite sobre a versão lida, uma vez, e relê a lista', async () => {
    pagina = await abrirAssinantes();
    await pagina.responder([BETINA]);

    await pagina.clicar(pagina.reenvio('Betina Neves'));
    await pagina.clicar(pagina.reenvio('Betina Neves'));
    const reenvio = pagina.http.expectOne(REENVIO);
    expect(reenvio.request.method).toBe('POST');
    expect(reenvio.request.headers.get('If-Match')).toBe('"3"');

    reenvio.flush({ ...BETINA, versaoDoCadastro: 4 });
    await pagina.propagar();
    await pagina.responder([{ ...BETINA, versaoDoCadastro: 4 }]);

    expect(pagina.anuncio()).toContain('Convite reenviado.');
  });

  it('com o cadastro alterado por outra pessoa, relê e mostra a recusa da API', async () => {
    pagina = await abrirAssinantes();
    await pagina.responder([BETINA]);

    await pagina.clicar(pagina.reenvio('Betina Neves'));
    pagina.http.expectOne(REENVIO).flush(...recusa(412, PRECONDICAO, 'O cadastro mudou'));
    await pagina.propagar();
    await pagina.responder([DAVI]);

    expect(pagina.anuncio()).toContain('O cadastro mudou');
    expect(pagina.linhas()).toHaveLength(1);
  });

  it('sem resposta do servidor, avisa que a ação não foi confirmada e relê', async () => {
    pagina = await abrirAssinantes();
    await pagina.responder([BETINA]);

    await pagina.clicar(pagina.reenvio('Betina Neves'));
    pagina.http.expectOne(REENVIO).error(new ProgressEvent('error'));
    await pagina.propagar();
    await pagina.responder([BETINA]);

    expect(pagina.anuncio()).toContain('Não foi possível confirmar se a ação foi feita.');
  });

  it('a resposta do reenvio de uma unidade que saiu da tela não relê nem anuncia na outra', async () => {
    pagina = await abrirAssinantes(DUAS_UNIDADES);
    await pagina.escolher(CTIC);
    await pagina.responder([BETINA]);
    await pagina.clicar(pagina.reenvio('Betina Neves'));
    const reenvio = pagina.http.expectOne(REENVIO);

    await pagina.escolher(CEPS);
    await pagina.responder([{ ...BETINA, unidadeId: CEPS }], CEPS);
    reenvio.flush(BETINA);
    await pagina.propagar();

    pagina.http.expectNone(urlDaUnidade(CEPS));
    expect(pagina.anuncio()).toBe('');
    await pagina.clicar(pagina.reenvio('Betina Neves'));
    pagina.http.expectOne(`${urlDaUnidade(CEPS)}/${BETINA.id}/reenvio-do-convite`).flush(BETINA);
    await pagina.propagar();
    await pagina.responder([], CEPS);
  });

  it('o desfecho que chega com outra unidade na tela diz de qual é, no sucesso e na recusa', async () => {
    pagina = await abrirAssinantes(DUAS_UNIDADES);
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    const recusado = vi.spyOn(TestBed.inject(NotificationService), 'warning');
    for (const resposta of [null, recusa(412, PRECONDICAO, 'O cadastro mudou')]) {
      await pagina.escolher(CTIC);
      await pagina.responder([BETINA]);
      await pagina.clicar(pagina.reenvio('Betina Neves'));
      const reenvio = pagina.http.expectOne(REENVIO);
      await pagina.escolher(CEPS);
      await pagina.responder([], CEPS);
      if (resposta === null) reenvio.flush(BETINA);
      else reenvio.flush(...resposta);
      await pagina.propagar();
    }

    expect(sucesso).toHaveBeenCalledWith('Unidade CTIC: convite reenviado.');
    expect(recusado).toHaveBeenCalledWith('Unidade CTIC: o cadastro mudou');
  });

  it('na mesma unidade o aviso não muda', async () => {
    pagina = await abrirAssinantes();
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await pagina.responder([BETINA]);
    await pagina.clicar(pagina.reenvio('Betina Neves'));
    pagina.http.expectOne(REENVIO).flush(BETINA);
    await pagina.propagar();
    await pagina.responder([BETINA]);

    expect(sucesso).toHaveBeenCalledWith('Convite reenviado.');
  });

  it('a lista não tem violação de acessibilidade detectável', async () => {
    const repor = simularGeometriaDoDocumento();
    pagina = await abrirAssinantes();
    await pagina.responder([BETINA, DAVI, LIA]);

    const resultado = await conferirAcessibilidade(pagina.raiz);
    repor();

    expect(resultado.violations).toEqual([]);
  });
});
