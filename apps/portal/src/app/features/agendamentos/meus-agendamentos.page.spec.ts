import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { authErrorInterceptor } from '@uniplus/shared-auth/interceptors';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  FormaDaSessaoCodigo,
  SELECAO_BASE_PATH,
  SituacaoInscricaoCodigo,
  type MinhaInscricaoDto,
  type SessaoDaInscricaoDto,
} from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';

import { MeusAgendamentosPage } from './meus-agendamentos.page';

const BASE = 'https://api.example.org';
const SALA = 'https://salas.example.org/entrevista-ficticia';
const NAO_ENCONTRADA = 'uniplus.selecao.inscricao.nao_encontrada';
const SEM_SESSAO = 'Ainda não há sessão marcada.';

function inscricao(
  processo: string,
  nomeDoProcesso: string,
  situacao = SituacaoInscricaoCodigo.ENVIADA,
): MinhaInscricaoDto {
  return {
    inscricaoId: `inscricao-${processo}`,
    processoSeletivoId: processo,
    nomeDoProcesso,
    numeroInscricao: '00000042',
    situacao: { codigo: situacao, rotulo: situacao },
    opcoesDeCurso: [],
    canceladaEm: null,
    motivoDoCancelamento: null,
    acoes: {
      podeContinuar: false,
      podeCorrigir: false,
      podeCancelar: false,
      podeDescartar: false,
    },
    motivoDasInscricoesFechadas: null,
    numeroDoUltimoComprovante: 1,
  };
}

function presencial(etapa: string, inicio: string, termino: string): SessaoDaInscricaoDto {
  const forma = { codigo: FormaDaSessaoCodigo.PRESENCIAL, rotulo: 'Presencial' };
  return { nomeDaEtapa: etapa, inicio, termino, forma, local: 'Prédio de exemplo, sala 1' };
}

function porVideo(etapa: string, link?: string): SessaoDaInscricaoDto {
  const forma = { codigo: FormaDaSessaoCodigo.VIDEOCONFERENCIA, rotulo: 'Videoconferência' };
  return {
    nomeDaEtapa: etapa,
    inicio: '2027-02-01T12:00:00+00:00',
    termino: '2027-02-01T13:00:00+00:00',
    forma,
    link,
  };
}

const ENTREVISTA = porVideo('Heteroidentificação', SALA);
const PERICIA = presencial(
  'Avaliação biopsicossocial',
  '2027-02-03T17:00:00+00:00',
  '2027-02-03T17:30:00+00:00',
);

async function abrir() {
  TestBed.configureTestingModule({
    imports: [MeusAgendamentosPage],
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([authErrorInterceptor, apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: AuthService, useValue: { sessaoEncerrada: () => false } },
    ],
  });
  const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const fixture = TestBed.createComponent(MeusAgendamentosPage);
  fixture.detectChanges();
  TestBed.tick();
  return telaDe(fixture, navegar);
}

function telaDe(fixture: ComponentFixture<MeusAgendamentosPage>, navegar: unknown) {
  const http = TestBed.inject(HttpTestingController);
  const elemento = fixture.nativeElement as HTMLElement;
  const inscricoes = () => http.expectOne(`${BASE}/api/selecao/minhas-inscricoes`);
  const sessoes = (processo: string) =>
    http.expectOne(
      `${BASE}/api/selecao/processos-seletivos/${processo}/inscricao/sessoes-da-banca`,
    );
  const falha = (status: number, code: string) =>
    [
      { type: 'about:blank', title: 'Falha', status, code, traceId: 'rastro' },
      { status, statusText: 'Falha', headers: { 'Content-Type': 'application/problem+json' } },
    ] as const;
  const assentar = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
    TestBed.tick();
  };
  const botao = () =>
    Array.from(elemento.querySelectorAll('button')).find((candidato) =>
      candidato.textContent?.includes('Tentar novamente'),
    );
  return {
    elemento,
    http,
    navegar,
    inscricoes,
    sessoes,
    falha,
    assentar,
    botao,
    texto: () => (elemento.textContent ?? '').replace(/\s+/g, ' '),
    cartoes: () => Array.from(elemento.querySelectorAll('li.card')),
    tentarDeNovo: () => {
      botao()?.focus();
      botao()?.click();
      TestBed.tick();
      fixture.detectChanges();
    },
  };
}

type Tela = Awaited<ReturnType<typeof abrir>>;

/** Abre a página com um processo respondendo cada lista dada, na ordem «a», «b». */
async function abrirCom(...listas: readonly (readonly SessaoDaInscricaoDto[])[]) {
  const tela = await abrir();
  const processos = listas.map((_, indice) => ['a', 'b'][indice]);
  tela.inscricoes().flush(processos.map((id) => inscricao(id, `Processo ${id.toUpperCase()}`)));
  listas.forEach((lista, indice) => tela.sessoes(processos[indice]).flush(lista));
  await tela.assentar();
  return tela;
}

/** Abre a página com o processo «a» respondendo e o «b» em falha. */
async function abrirComFalhaNoB(doProcessoA: readonly SessaoDaInscricaoDto[]) {
  const tela = await abrir();
  tela.inscricoes().flush([inscricao('a', 'Processo A'), inscricao('b', 'Processo B')]);
  tela.sessoes('a').flush(doProcessoA);
  tela.sessoes('b').flush(...tela.falha(500, 'uniplus.erro_interno'));
  await tela.assentar();
  return tela;
}

describe('Meus agendamentos', () => {
  it('enquanto consulta, avisa e não afirma que não há sessão', async () => {
    const tela = await abrir();

    expect(tela.elemento.querySelector('h1')?.textContent?.trim()).toBe('Meus agendamentos');
    expect(tela.elemento.querySelector('p[role="status"]:not(.sr-only)')?.textContent).toContain(
      'Consultando os seus agendamentos…',
    );
    expect(tela.texto()).not.toContain(SEM_SESSAO);
  });

  it('mostra processo, etapa, período de Belém, forma e local numa lista', async () => {
    const tela = await abrirCom([PERICIA]);

    const [cartao] = tela.cartoes();
    expect(cartao.querySelector('h2')?.textContent?.trim()).toBe('Avaliação biopsicossocial');
    expect(Array.from(cartao.querySelectorAll('dd'), (valor) => valor.textContent?.trim())).toEqual(
      ['Processo A', '03/02/2027, das 14:00 às 14:30', 'Presencial', 'Prédio de exemplo, sala 1'],
    );
    expect(tela.elemento.querySelector('[role="list"] > li')).toBe(cartao);
    expect(tela.texto()).toContain('1 sessão na página.');
  });

  it('junta os processos pelo instante de início, e no mesmo instante pelo nome', async () => {
    const depois = presencial('Terceira', '2027-02-03T12:00:00+00:00', '2027-02-03T13:00:00Z');
    const antes = presencial('Primeira', '2027-02-03T08:00:00-03:00', '2027-02-03T09:00:00-03:00');
    const junto = presencial('Segunda', '2027-02-03T11:00:00+00:00', '2027-02-03T12:00:00Z');

    const tela = await abrirCom([depois, junto], [antes]);

    const titulos = tela.cartoes().map((cartao) => cartao.querySelector('h2')?.textContent);
    expect(titulos).toEqual(['Segunda', 'Primeira', 'Terceira']);
    expect(tela.texto()).toContain('3 sessões na página.');
  });

  it('oferece a sala num link que abre em nova aba, sem escrever o endereço', async () => {
    const tela = await abrirCom([ENTREVISTA]);

    const link = tela.elemento.querySelector<HTMLAnchorElement>('li a');
    expect(link?.getAttribute('href')).toBe(SALA);
    expect([link?.target, link?.rel]).toEqual(['_blank', 'noopener noreferrer']);
    expect(link?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Abrir a sala, Heteroidentificação, 01/02/2027, das 09:00 às 10:00, abre em nova aba',
    );
    expect(link?.querySelector('.sr-only')?.textContent).toContain('abre em nova aba');
    expect(tela.texto()).not.toContain('salas.example.org');
  });

  it('diz que o link da sala ainda não foi informado', async () => {
    const tela = await abrirCom([porVideo('Heteroidentificação')]);

    expect(tela.texto()).toContain('O link da sala ainda não foi informado.');
    expect(tela.elemento.querySelector('li a')).toBeNull();
  });

  it.each(['http://salas.example.org/sala', 'https:sala', 'javascript:alert(1)'])(
    'não oferece nem escreve o link inseguro %s',
    async (endereco) => {
      const tela = await abrirCom([porVideo('Heteroidentificação', endereco)]);

      expect(tela.texto()).toContain(
        'O link informado não é um endereço seguro. Procure a unidade responsável.',
      );
      expect(tela.elemento.querySelector('li a')).toBeNull();
      expect(tela.elemento.innerHTML).not.toContain(endereco);
    },
  );

  it('consulta só as inscrições enviadas e, sem nenhuma, não consulta sessões', async () => {
    const tela = await abrir();

    tela
      .inscricoes()
      .flush([
        inscricao('a', 'Processo A', SituacaoInscricaoCodigo.RASCUNHO),
        inscricao('b', 'Processo B', SituacaoInscricaoCodigo.CANCELADA),
      ]);
    await tela.assentar();

    tela.http.verify();
    expect(tela.texto()).toContain(SEM_SESSAO);
  });

  it('sem sessão em processo algum, diz e anuncia isso e orienta sobre a convocação', async () => {
    const tela = await abrirCom([], []);

    expect(tela.texto()).toContain(SEM_SESSAO);
    expect(tela.texto()).toContain(
      'As sessões das bancas aparecem nesta página quando forem marcadas.',
    );
    expect(tela.texto()).toContain('A convocação é publicada na página do processo seletivo.');
    expect(tela.elemento.querySelector('a')?.getAttribute('href')).toBe('/processos');
    expect(tela.botao()).toBeUndefined();
    const anuncio = tela.elemento.querySelector('ui-empty-state [role="status"]');
    await vi.waitFor(() => expect(anuncio?.textContent).toContain(SEM_SESSAO));
  });

  it('a falta de inscrição ativa no processo vale como falta de sessão', async () => {
    const tela = await abrir();
    tela.inscricoes().flush([inscricao('a', 'Processo A')]);

    tela.sessoes('a').flush(...tela.falha(404, NAO_ENCONTRADA));
    await tela.assentar();

    expect(tela.texto()).toContain(SEM_SESSAO);
    expect(tela.botao()).toBeUndefined();
  });

  it('outro «não encontrado» é falha, e não falta de sessão', async () => {
    const tela = await abrir();
    tela.inscricoes().flush([inscricao('a', 'Processo A')]);

    tela.sessoes('a').flush(...tela.falha(404, 'uniplus.recurso.nao_encontrado'));
    await tela.assentar();

    expect(tela.texto()).toContain('Não foi possível consultar as sessões em Processo A.');
    expect(tela.texto()).not.toContain(SEM_SESSAO);
  });

  it('sem a lista de inscrições, mostra o erro e nunca a falta de sessão', async () => {
    const tela = await abrir();

    tela.inscricoes().flush(...tela.falha(500, 'uniplus.erro_interno'));
    await tela.assentar();

    expect(tela.texto()).toContain('Não recebemos a resposta sobre os seus agendamentos.');
    expect(tela.botao()).toBeDefined();
    expect(tela.texto()).not.toContain(SEM_SESSAO);
    expect(tela.texto()).not.toContain('Consultando');
  });

  it('a nova tentativa que dá certo mostra as sessões e leva o foco ao título', async () => {
    const tela = await abrir();
    tela.inscricoes().flush(...tela.falha(500, 'uniplus.erro_interno'));
    await tela.assentar();

    tela.tentarDeNovo();
    tela.inscricoes().flush([inscricao('a', 'Processo A')]);
    tela.sessoes('a').flush([PERICIA]);
    await tela.assentar();

    expect(tela.cartoes()).toHaveLength(1);
    expect(tela.botao()).toBeUndefined();
    expect(document.activeElement).toBe(tela.elemento.querySelector('h1'));
  });

  it('com falha num processo, mostra as sessões dos outros e nomeia o que falhou', async () => {
    const tela = await abrirComFalhaNoB([PERICIA]);

    expect(tela.cartoes()).toHaveLength(1);
    expect(tela.texto()).toContain('Não foi possível consultar as sessões em Processo B.');
    expect(tela.botao()).toBeDefined();
  });

  it('com falha num processo e sem sessão nos demais, mostra só o aviso', async () => {
    const tela = await abrirComFalhaNoB([]);

    expect(tela.texto()).toContain('Não foi possível consultar as sessões em Processo B.');
    expect(tela.texto()).not.toContain(SEM_SESSAO);
    expect(tela.cartoes()).toHaveLength(0);
  });

  it('a exceção numa consulta vira falha só daquele processo', async () => {
    const tela = await abrir();
    tela.inscricoes().flush([inscricao('a', 'Processo A'), inscricao('b', 'Processo B')]);

    tela.sessoes('a').flush([PERICIA]);
    tela.sessoes('b').flush({ resposta: 'que não é uma lista' });
    await tela.assentar();

    expect(tela.cartoes()).toHaveLength(1);
    expect(tela.texto()).toContain('Não foi possível consultar as sessões em Processo B.');
  });

  it('mantém o que já foi lido durante a nova tentativa e se o processo parar de responder', async () => {
    const tela = await abrirComFalhaNoB([PERICIA]);

    tela.tentarDeNovo();
    expect(tela.cartoes()).toHaveLength(1);
    expect(tela.texto()).toContain('Tentando novamente…');
    tela.inscricoes().flush([inscricao('a', 'Processo A'), inscricao('b', 'Processo B')]);
    tela.sessoes('a').flush(...tela.falha(500, 'uniplus.erro_interno'));
    tela.sessoes('b').flush([ENTREVISTA]);
    await tela.assentar();

    expect(tela.cartoes()).toHaveLength(2);
    expect(tela.texto()).toContain('Não foi possível consultar as sessões em Processo A.');
    expect(tela.texto()).toContain('A nova tentativa também falhou.');
  });

  async function tentarComOProcessoAEmFalha(tela: Tela, status: number, code: string) {
    tela.tentarDeNovo();
    tela.inscricoes().flush([inscricao('a', 'Processo A'), inscricao('b', 'Processo B')]);
    tela.sessoes('a').flush(...tela.falha(status, code));
    tela.sessoes('b').flush([]);
    await tela.assentar();
  }

  it.each([
    [403, 'uniplus.selecao.inscricao.dono_divergente'],
    [404, 'uniplus.recurso.nao_encontrado'],
  ])('a recusa %i tira da tela o que foi lido do processo, de vez', async (status, code) => {
    const tela = await abrirComFalhaNoB([ENTREVISTA]);

    await tentarComOProcessoAEmFalha(tela, status, code);

    expect(tela.cartoes()).toHaveLength(0);
    expect(tela.elemento.innerHTML).not.toContain(SALA);
    expect(tela.texto()).toContain('Não foi possível consultar as sessões em Processo A.');
    await tentarComOProcessoAEmFalha(tela, 500, 'uniplus.erro_interno');
    expect(tela.cartoes()).toHaveLength(0);
  });

  it('a falha passageira mantém o que foi lido do processo', async () => {
    const tela = await abrirComFalhaNoB([ENTREVISTA]);

    await tentarComOProcessoAEmFalha(tela, 500, 'uniplus.erro_interno');

    expect(tela.cartoes()).toHaveLength(1);
    expect(tela.elemento.querySelector('li a')?.getAttribute('href')).toBe(SALA);
    expect(tela.texto()).toContain('Não foi possível consultar as sessões em Processo A.');
    expect(tela.texto()).toContain('a sessão pode ter mudado');
  });

  it('se a nova tentativa não listar as inscrições, as sessões lidas continuam na tela', async () => {
    const tela = await abrirComFalhaNoB([PERICIA]);

    tela.tentarDeNovo();
    tela.inscricoes().flush(...tela.falha(500, 'uniplus.erro_interno'));
    await tela.assentar();

    expect(tela.cartoes()).toHaveLength(1);
    expect(tela.texto()).toContain('Não recebemos a resposta sobre os seus agendamentos.');
    expect(tela.texto()).toContain('a sessão pode ter mudado');
  });

  it('a inscrição de outra conta num processo não leva à página de acesso negado', async () => {
    const tela = await abrir();
    tela.inscricoes().flush([inscricao('a', 'Processo A')]);

    tela.sessoes('a').flush(...tela.falha(403, 'uniplus.selecao.inscricao.dono_divergente'));
    await tela.assentar();

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(tela.texto()).toContain('Não foi possível consultar as sessões em Processo A.');
  });
});
