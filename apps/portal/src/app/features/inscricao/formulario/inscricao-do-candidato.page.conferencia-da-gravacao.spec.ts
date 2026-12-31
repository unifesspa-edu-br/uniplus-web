import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ApiResult } from '@uniplus/shared-core/http';
import { passarOTempo } from '@uniplus/shared-testing';
import type { InscricaoDto, MinhaInscricaoDto } from '@uniplus/shared-data/selecao';
import { MinhasInscricoesService } from '../minhas-inscricoes.service';
import { okDe } from './gravacao-da-inscricao.testing';
import { itemSimulado } from './minhas-inscricoes.testing';
import {
  botao,
  campoDe,
  CenarioDaInscricao,
  indisponivel,
  inscricao,
  ok,
  problema,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

const ETAG_DA_TELA = '"inscricao-1:1"';
const ETAG_GRAVADO = '"inscricao-1:2"';
const NOME_DIGITADO = 'Fernanda Drumond';
const SEM_RESPOSTA = problema(0, 'uniplus.client.network_error');
const ATE_O_AVISO_MS = 2000;

describe('conferência do que foi gravado, na inscrição', () => {
  let cenario: CenarioDaInscricao;
  let tela: HTMLElement;
  /** As consultas da inscrição, na ordem em que saíram; nenhuma responde sozinha. */
  let consultas: Subject<ApiResult<InscricaoDto>>[];

  beforeEach(async () => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    tela = await cenario.abrir();
    consultas = [];
    cenario.servico.obter = () => {
      const consulta = new Subject<ApiResult<InscricaoDto>>();
      consultas.push(consulta);
      return consulta;
    };
  });
  afterEach(() => cenario.encerrar());

  const relida = (eTag: string, nome = NOME_DIGITADO) =>
    okDe(inscricao({ ...RESPONDIDA, respostas: { ...RESPONDIDA.respostas, NOME: nome }, eTag }));
  const camposBloqueados = (): boolean | undefined =>
    tela.querySelector<HTMLFieldSetElement>('fieldset.inscricao-formulario')?.disabled;
  const aviso = (): string =>
    tela.querySelector('ui-conferencia-da-gravacao [role="alert"]')?.textContent ?? '';

  async function digitarONome(): Promise<void> {
    const campo = campoDe(tela, 'NOME');
    campo.value = NOME_DIGITADO;
    campo.dispatchEvent(new Event('input'));
    await cenario.atenderOFormulario();
  }

  async function demorar(): Promise<void> {
    await passarOTempo(ATE_O_AVISO_MS);
    cenario.fixture.detectChanges();
  }

  async function salvarSemResposta(): Promise<void> {
    await digitarONome();
    cenario.servico.salvar = vi.fn(() => of(SEM_RESPOSTA));
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
  }

  async function salvarEDemorar(): Promise<void> {
    await salvarSemResposta();
    await demorar();
  }

  async function responder(indice: number, resposta: ApiResult<InscricaoDto>): Promise<void> {
    consultas[indice].next(resposta);
    await cenario.atenderOFormulario();
  }

  it('a consulta que responde logo não mostra o aviso, e a tela segue bloqueada até ela', async () => {
    await salvarSemResposta();
    await passarOTempo(ATE_O_AVISO_MS - 1);

    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(true);
    const salvar = botao(tela, 'Salvando o rascunho…');
    expect(indisponivel(salvar)).toBe(true);
    expect(salvar.hasAttribute('aria-describedby')).toBe(false);

    await responder(0, relida(ETAG_GRAVADO));
    await demorar();
    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(false);
  });

  it('sem resposta da consulta, diz o que está conferindo e mantém os campos bloqueados', async () => {
    await salvarEDemorar();

    expect(aviso()).toContain('Conferindo o que foi gravado');
    expect(camposBloqueados()).toBe(true);
    expect(botao(tela, 'Conferir de novo')).toBeDefined();
    const motivo = botao(tela, 'Salvando').getAttribute('aria-describedby');
    expect(tela.querySelector(`[id="${motivo}"]`)?.textContent).toContain(
      'de novo: o que você preencheu não foi perdido.',
    );
  });

  it('a consulta pedida de novo libera a tela com o que a pessoa digitou', async () => {
    await salvarEDemorar();
    await cenario.clicar(botao(tela, 'Conferir de novo'));

    expect(consultas).toHaveLength(2);
    expect(camposBloqueados()).toBe(true);
    await responder(1, relida(ETAG_GRAVADO));

    expect(camposBloqueados()).toBe(false);
    expect(campoDe(tela, 'NOME').value).toBe(NOME_DIGITADO);
    expect(tela.textContent).toContain('Rascunho salvo');
    expect(aviso()).toBe('');
  });

  it('a resposta atrasada da consulta antiga não libera a tela nem troca a versão lida', async () => {
    await salvarEDemorar();
    await cenario.clicar(botao(tela, 'Conferir de novo'));
    await responder(0, relida('"atrasada"', 'Nome antigo'));
    expect(camposBloqueados()).toBe(true);

    await responder(1, relida(ETAG_GRAVADO));
    await responder(0, relida('"atrasada"', 'Nome antigo'));
    const salvar = vi.fn(() => ok(inscricao(RESPONDIDA)));
    cenario.servico.salvar = salvar;
    await cenario.clicar(botao(tela, 'Salvar rascunho'));

    expect(salvar).toHaveBeenCalledWith(expect.anything(), expect.anything(), ETAG_GRAVADO);
    expect(campoDe(tela, 'NOME').value).toBe(NOME_DIGITADO);
  });

  it('se nada foi gravado, a repetição leva o mesmo conteúdo e a mesma versão', async () => {
    const submeter = vi.fn(() => of(SEM_RESPOSTA));
    cenario.servico.submeter = submeter;
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    await demorar();
    await cenario.clicar(botao(tela, 'Conferir de novo'));
    await responder(1, okDe(inscricao({ ...RESPONDIDA, eTag: ETAG_DA_TELA })));
    await cenario.clicar(botao(tela, 'Enviar inscrição'));

    expect(submeter).toHaveBeenCalledTimes(2);
    expect(submeter.mock.calls[1]).toEqual(submeter.mock.calls[0]);
  });

  it('pede de novo também a situação da inscrição, quando é ela que não responde', async () => {
    const semResposta = new Subject<ApiResult<readonly MinhaInscricaoDto[]>>();
    const listar = vi
      .spyOn(TestBed.inject(MinhasInscricoesService), 'listar')
      .mockReturnValueOnce(semResposta)
      .mockReturnValue(ok([itemSimulado(inscricao(RESPONDIDA))]));
    cenario.servico.recusaDoEnvio = SEM_RESPOSTA;
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    await responder(0, relida(ETAG_DA_TELA));
    await demorar();
    expect(aviso()).toContain('Conferindo o que foi gravado');

    await cenario.clicar(botao(tela, 'Conferir de novo'));
    await responder(1, relida(ETAG_DA_TELA));

    expect(listar).toHaveBeenCalledTimes(2);
    expect(aviso()).toBe('');
    expect(camposBloqueados()).toBe(false);
  });

  it('depois de mudar um arquivo, pede de novo a versão sem perder o que foi digitado', async () => {
    cenario.mudancasDoEnvio.set(1);
    await cenario.atenderOFormulario();
    await demorar();
    expect(aviso()).toContain('Aguarde ou peça a conferência de novo.');
    expect(aviso()).not.toContain('o que você preencheu');
    expect(indisponivel(botao(tela, 'Salvar rascunho'))).toBe(true);
    await digitarONome();

    await cenario.clicar(botao(tela, 'Conferir de novo'));
    await responder(1, okDe(inscricao({ ...RESPONDIDA, eTag: ETAG_GRAVADO })));

    expect(indisponivel(botao(tela, 'Salvar rascunho'))).toBe(false);
    expect(campoDe(tela, 'NOME').value).toBe(NOME_DIGITADO);
    expect(aviso()).toBe('');
  });

  it('outro arquivo mudado durante a consulta deixa só a mais nova em curso', async () => {
    cenario.mudancasDoEnvio.set(1);
    await cenario.atenderOFormulario();
    cenario.mudancasDoEnvio.set(2);
    await cenario.atenderOFormulario();

    await demorar();
    expect(aviso()).toContain('Conferindo o que foi gravado');
    expect(consultas.map((consulta) => consulta.observed)).toEqual([false, true]);
    await responder(1, okDe(inscricao({ ...RESPONDIDA, eTag: ETAG_GRAVADO })));

    expect(aviso()).toBe('');
  });

  it('ao terminar, leva ao título da página o foco que estava no botão', async () => {
    await salvarEDemorar();
    const conferir = botao(tela, 'Conferir de novo');
    conferir.focus();
    await cenario.clicar(conferir);
    expect(document.activeElement).toBe(conferir);

    await responder(1, relida(ETAG_GRAVADO));

    expect(document.activeElement).toBe(tela.querySelector('h1'));
  });
});
