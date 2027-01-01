import { BehaviorSubject } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ReexameNaTela,
  URL_DO_REEXAME,
  reexameAberto,
  rotaDoReexame,
  urlDoReexame,
} from './reexame.testing';

const ABRIR = 'Abrir Arquivo 1 de Comprovante de renda (abre em nova aba)';
const ENDERECO = 'https://armazenamento.invalid/q1';
const NAO_DECIDE = 'O reexame não decide o recurso.';
const ARQUIVO_NAO_ENCONTRADO = 'uniplus.selecao.documento_da_inscricao.arquivo_nao_encontrado';

function abaFalsa() {
  return { opener: window as Window | null, location: { href: '' }, close: vi.fn() };
}

describe('acessos e trocas de recurso do reexame', () => {
  let tela: ReexameNaTela | undefined;
  let aba: ReturnType<typeof abaFalsa> = abaFalsa();

  afterEach(() => {
    try {
      tela?.desmontar();
    } finally {
      tela = undefined;
      vi.restoreAllMocks();
    }
  });

  function comAba(): void {
    aba = abaFalsa();
    vi.spyOn(window, 'open').mockReturnValue(aba as unknown as Window);
  }

  it('abre o arquivo verificado pedindo um endereço novo a cada abertura, sem guardá-lo', async () => {
    comAba();
    tela = await new ReexameNaTela().abrirReexame();
    await tela.clicar(ABRIR);
    tela.http
      .expectOne(`${URL_DO_REEXAME}/arquivos/q1/acesso?forma=PARA_VER`)
      .flush({ url: ENDERECO, expiraEm: '2027-02-03T14:35:00Z' });
    await tela.assentar();

    expect(aba.opener).toBeNull();
    expect(aba.location.href).toBe(ENDERECO);
    expect(tela.elemento.innerHTML).not.toContain(ENDERECO);
    await tela.clicar(ABRIR);
    tela.http
      .expectOne(`${URL_DO_REEXAME}/arquivos/q1/acesso?forma=PARA_VER`)
      .flush({ url: `${ENDERECO}-2`, expiraEm: '2027-02-03T14:35:00Z' });
    await tela.assentar();

    expect(tela.elemento.innerHTML).not.toContain(`${ENDERECO}-2`);
  });

  it('arquivo não encontrado avisa só no arquivo e mantém o reexame', async () => {
    comAba();
    tela = await new ReexameNaTela().abrirReexame();
    await tela.clicar(ABRIR);
    await tela.recusar(
      tela.http.expectOne(`${URL_DO_REEXAME}/arquivos/q1/acesso?forma=PARA_VER`),
      404,
      { code: ARQUIVO_NAO_ENCONTRADO },
    );

    expect(tela.documento('Comprovante de renda').textContent).toContain('Arquivo não disponível');
    expect(tela.texto()).not.toContain('Tentar de novo');
    expect(tela.texto()).toContain('Comprovante de renda');
    expect(tela.texto()).toContain('Leandro Teste');
    expect(aba.close).toHaveBeenCalled();
  });

  it.each([
    [
      404,
      'uniplus.selecao.recurso.reexame_nao_encontrado',
      'Este reexame saiu da tela',
      'Este reexame não está disponível para você. Volte aos cadastros da banca para continuar.',
    ],
    [
      403,
      'uniplus.auth.impedido_por_inscricao_no_processo',
      'Seu acesso a este reexame terminou',
      'Você tem inscrição neste processo e, por isso, não pode atuar nesta banca.',
    ],
    [
      403,
      'uniplus.auth.forbidden',
      'Seu acesso a este reexame terminou',
      'Você não tem mais acesso a este reexame. Volte aos cadastros da banca para continuar.',
    ],
  ])(
    'a recusa %s %s ao abrir o arquivo retira o reexame da tela',
    async (status, code, titulo, mensagem) => {
      comAba();
      tela = await new ReexameNaTela().abrirReexame();
      await tela.clicar(ABRIR);
      await tela.recusar(
        tela.http.expectOne(`${URL_DO_REEXAME}/arquivos/q1/acesso?forma=PARA_VER`),
        status,
        { code },
      );

      expect(tela.texto()).toContain(titulo);
      expect(tela.texto()).toContain(mensagem);
      expect(tela.texto()).toContain(NAO_DECIDE);
      expect(tela.texto()).not.toContain('Comprovante de renda');
      expect(tela.texto()).not.toContain('2027000001');
      expect(tela.texto()).not.toContain('Leandro Teste');
      expect(tela.todos('article, ui-valor-em-consulta')).toHaveLength(0);
      expect(aba.close).toHaveBeenCalled();
    },
  );

  it.each([
    [
      404,
      { code: 'uniplus.selecao.recurso.reexame_nao_encontrado' },
      'Este reexame não está disponível para você. Volte aos cadastros da banca para continuar.',
    ],
    [
      403,
      { code: 'uniplus.auth.impedido_por_inscricao_no_processo' },
      'Você tem inscrição neste processo e, por isso, não pode atuar nesta banca.',
    ],
    [
      403,
      { code: 'uniplus.auth.forbidden' },
      'Você não tem mais acesso a este reexame. Volte aos cadastros da banca para continuar.',
    ],
  ])('a leitura recusada com %s mostra só o aviso do reexame', async (status, corpo, mensagem) => {
    tela = new ReexameNaTela();
    await tela.assentar();
    await tela.recusar(tela.pedidoDoReexame(), status, corpo);

    expect(tela.texto()).toContain('Não foi possível abrir este reexame');
    expect(tela.texto()).toContain(mensagem);
    expect(tela.texto()).toContain(NAO_DECIDE);
    expect(tela.texto()).not.toContain('2027000001');
    expect(tela.texto()).not.toContain('Leandro Teste');
    expect(tela.texto()).not.toContain('Este cadastro não está disponível');
    expect(tela.texto()).not.toContain('acesso a este cadastro');
    expect(tela.todos('article, ui-valor-em-consulta')).toHaveLength(0);
  });

  it('arquivo que chega depois da perda de acesso não navega e fecha a aba', async () => {
    comAba();
    tela = await new ReexameNaTela().abrirReexame();
    await tela.clicar(ABRIR);
    const arquivo = tela.http.expectOne(`${URL_DO_REEXAME}/arquivos/q1/acesso?forma=PARA_VER`);
    await tela.clicar('Atualizar reexame');
    await tela.recusar(tela.pedidoDoReexame(), 404, {
      code: 'uniplus.selecao.recurso.reexame_nao_encontrado',
    });
    arquivo.flush({ url: ENDERECO, expiraEm: '2027-02-03T14:35:00Z' });
    await tela.assentar();

    expect(aba.location.href).toBe('');
    expect(aba.close).toHaveBeenCalled();
    expect(tela.texto()).toContain('Este reexame saiu da tela');
  });

  it('trocar de recurso cancela a leitura em andamento e mostra só o novo', async () => {
    const rota = new BehaviorSubject(rotaDoReexame('r1'));
    tela = new ReexameNaTela(rota.asObservable());
    await tela.assentar();
    const leituraR1 = tela.pedidoDoReexame();
    rota.next(rotaDoReexame('r2'));
    await tela.assentar();

    expect(leituraR1.cancelled).toBe(true);
    tela
      .pedidoDoReexame(urlDoReexame('r2'))
      .flush(
        reexameAberto({ recursoId: 'r2', numeroInscricao: '2027000002', nome: 'Marlene Teste' }),
      );
    await tela.assentar();

    expect(tela.texto()).toContain('Marlene Teste');
    expect(tela.texto()).toContain('2027000002');
    expect(tela.texto()).not.toContain('Leandro Teste');
    expect(tela.texto()).not.toContain('2027000001');
  });

  it('trocar de recurso descarta a atualização e a abertura de arquivo em andamento', async () => {
    const rota = new BehaviorSubject(rotaDoReexame('r1'));
    comAba();
    tela = new ReexameNaTela(rota.asObservable());
    await tela.abrirReexame();
    await tela.clicar('Atualizar reexame');
    const atualizacaoR1 = tela.pedidoDoReexame();
    await tela.clicar(ABRIR);
    const arquivoR1 = tela.http.expectOne(`${URL_DO_REEXAME}/arquivos/q1/acesso?forma=PARA_VER`);

    rota.next(rotaDoReexame('r2'));
    await tela.assentar();
    tela
      .pedidoDoReexame(urlDoReexame('r2'))
      .flush(reexameAberto({ recursoId: 'r2', nome: 'Marlene Teste' }));
    await tela.assentar();
    atualizacaoR1.flush(reexameAberto({ recursoId: 'r1', nome: 'Leandro Teste' }));
    if (!arquivoR1.cancelled) arquivoR1.flush({ url: ENDERECO, expiraEm: '2027-02-03T14:35:00Z' });
    await tela.assentar();

    expect(aba.location.href).toBe('');
    expect(tela.texto()).toContain('Marlene Teste');
    expect(tela.texto()).not.toContain('Leandro Teste');
    expect(tela.texto()).not.toContain('O reexame foi atualizado.');
    expect(tela.texto()).not.toContain('Nada mudou no reexame.');
  });
});
