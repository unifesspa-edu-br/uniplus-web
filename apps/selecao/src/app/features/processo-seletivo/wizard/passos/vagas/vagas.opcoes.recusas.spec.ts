import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ProcessoSeletivoDto,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import {
  recusaComReferencia,
  REFERENCIA_DA_RECUSA_DE_TESTE,
} from '../../shared/gravacao/recusa-do-servidor.testing';
import {
  ROTA_OPCOES,
  ROTA_PROCESSO_RELIDO,
  SEM_CORPO,
  proximoTick,
  recusa422,
  montarPassoDeOpcoes,
  responderPreenchimento,
  comPreenchimentoEReleitura as comReleitura,
} from './vagas.opcoes.testing';
import { VagasPassoComponent } from './vagas.component';
import { OFERTA, OUTRA_OFERTA, ROTA_DISTRIBUICAO } from './vagas.testing';

const CAUSAS = [
  {
    code: 'uniplus.selecao.processo_seletivo.opcoes_de_curso_acima_das_ofertas',
    message: 'Opções recusadas.',
    field: 'numero',
  },
  { code: 'numero_invalido', message: 'Número recusado.', field: 'numero' },
  { code: 'outro', message: 'Oferta recusada.', field: 'oferta' },
  { code: 'geral', message: 'Recusa geral.' },
  { code: 'geral', message: 'Recusa geral.' },
];

const CONFLITO = {
  type: 'about:blank',
  title: 'Em andamento.',
  status: 409,
  code: 'uniplus.idempotency.processing_conflict',
  traceId: 'trace-1',
};
const OPCAO_CONFLITO = {
  status: 409,
  statusText: 'Conflict',
  headers: { 'content-type': 'application/problem+json' },
};

describe('VagasPassoComponent — recusas e consulta do número de opções de curso', () => {
  const TEXTO = 'Com 2 opções de curso, cadastre pelo menos dois cursos.';

  let componente: VagasPassoComponent;
  let fixture: ComponentFixture<VagasPassoComponent>;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let tela: HTMLElement;
  let campo: () => HTMLSelectElement;
  let escolherNumero: (numero: string) => void;
  let ofertas: (...ids: string[]) => void;
  let gravado: (numero: number) => void;
  let encerrar: () => void;

  beforeEach(async () => {
    ({
      componente,
      fixture,
      store,
      controller,
      tela,
      campo,
      escolherNumero,
      ofertas,
      gravado,
      encerrar,
    } = await montarPassoDeOpcoes());
  });

  afterEach(() => encerrar());

  async function recusarNumeroAposGravarDistribuicao(): Promise<void> {
    controller.expectOne(ROTA_DISTRIBUICAO).flush(null, SEM_CORPO);
    await proximoTick();
    const { body, opts } = recusa422(
      'uniplus.selecao.processo_seletivo.opcoes_de_curso_acima_das_ofertas',
    );
    controller.expectOne(ROTA_OPCOES).flush(body, opts);
  }

  it('distribui a recusa de opções e conserva as demais causas', async () => {
    gravado(1);
    ofertas(OFERTA, OUTRA_OFERTA);
    escolherNumero('2');
    const gravacao = componente.persistir();
    const { body, opts } = recusa422('uniplus.validation');
    controller.expectOne(ROTA_DISTRIBUICAO).flush({ ...body, errors: CAUSAS }, opts);
    const resultado = await gravacao;
    fixture.detectChanges();
    expect(tela.querySelector('#f-opcoes-curso-erro')?.textContent).toContain(
      'Opções recusadas. Número recusado.',
    );
    expect(resultado.messages).toEqual([
      'Número de opções de curso: Opções recusadas. (código uniplus.selecao.processo_seletivo.opcoes_de_curso_acima_das_ofertas)',
      'Número de opções de curso: Número recusado. (código numero_invalido)',
      'Distribuição de vagas: Oferta recusada. (código outro)',
      'Recusa geral. (código geral)',
    ]);
  });

  it('a causa sem campo com o texto de uma causa do número também vai ao resumo', async () => {
    gravado(1);
    ofertas(OFERTA, OUTRA_OFERTA);
    escolherNumero('2');
    const gravacao = componente.persistir();
    const { body, opts } = recusa422('uniplus.validation');
    const errors = [CAUSAS[1], { code: CAUSAS[1].code, message: CAUSAS[1].message }];
    controller.expectOne(ROTA_DISTRIBUICAO).flush({ ...body, errors }, opts);
    const resultado = await gravacao;
    fixture.detectChanges();
    expect(tela.querySelector('#f-opcoes-curso-erro')?.textContent).toContain('Número recusado.');
    expect(resultado.messages).toEqual([
      'Número de opções de curso: Número recusado. (código numero_invalido)',
      'Número recusado. (código numero_invalido)',
    ]);
  });

  it('limpa a recusa de opções ao reenviar sem editar', async () => {
    gravado(1);
    ofertas(OFERTA, OUTRA_OFERTA);
    escolherNumero('2');
    const primeira = componente.persistir();
    const { body, opts } = recusa422('uniplus.validation');
    controller.expectOne(ROTA_DISTRIBUICAO).flush({ ...body, errors: CAUSAS }, opts);
    await primeira;
    fixture.detectChanges();
    expect(tela.querySelector('#f-opcoes-curso-erro')?.textContent).toContain('Opções recusadas.');
    const segunda = componente.persistir();
    fixture.detectChanges();
    expect(tela.querySelector('#f-opcoes-curso-erro')).toBeNull();
    controller.expectOne(ROTA_DISTRIBUICAO).flush(body, opts);
    await segunda;
  });

  it('mostra no campo, com o mesmo texto, a recusa da API ao gravar o número', async () => {
    gravado(1);
    ofertas(OFERTA, OUTRA_OFERTA);
    escolherNumero('2');
    const gravacao = componente.persistir();
    await recusarNumeroAposGravarDistribuicao();
    const resultado = await gravacao;
    fixture.detectChanges();
    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toEqual([
      `A distribuição de vagas foi gravada. O número de opções de curso não foi gravado. ${TEXTO}`,
    ]);
    expect(tela.querySelector('#f-opcoes-curso-erro')?.textContent).toContain(TEXTO);
  });

  it('leva ao suporte a referência da recusa da API ao gravar o número', async () => {
    gravado(1);
    ofertas(OFERTA, OUTRA_OFERTA);
    escolherNumero('2');

    const gravacao = componente.persistir();
    controller.expectOne(ROTA_DISTRIBUICAO).flush(null, SEM_CORPO);
    await proximoTick();
    const recusa = recusaComReferencia(422, 'Número de opções recusado.');
    controller.expectOne(ROTA_OPCOES).flush(recusa.corpo, recusa.opcoes);

    expect((await gravacao).referenciaAoSuporte).toEqual(REFERENCIA_DA_RECUSA_DE_TESTE);
  });

  async function recusarDistribuicaoAposGravarNumero(): Promise<void> {
    controller.expectOne(ROTA_OPCOES).flush(null, SEM_CORPO);
    await proximoTick();
    const { body, opts } = recusa422(
      'uniplus.selecao.processo_seletivo.opcoes_de_curso_acima_das_ofertas',
    );
    controller.expectOne(ROTA_DISTRIBUICAO).flush(body, opts);
  }

  it('mostra no mesmo campo a recusa da API sem campo, vinda da gravação da distribuição', async () => {
    gravado(2);
    ofertas(OFERTA);
    escolherNumero('1');

    const gravacao = componente.persistir();
    await recusarDistribuicaoAposGravarNumero();

    const resultado = await gravacao;
    fixture.detectChanges();

    expect(resultado.messages).toEqual([
      `O número de opções de curso foi gravado. A distribuição de vagas não foi gravada. ${TEXTO}`,
    ]);
    expect(tela.querySelector('#f-opcoes-curso-erro')?.textContent).toContain(TEXTO);
  });

  async function recusarDistribuicao(
    resposta: object,
    status: number,
  ): Promise<readonly string[] | undefined> {
    gravado(1);
    ofertas(OFERTA, OUTRA_OFERTA);
    escolherNumero('2');
    const gravacao = componente.persistir();
    const { body, opts } = recusa422('uniplus.validation');
    controller
      .expectOne(ROTA_DISTRIBUICAO)
      .flush({ ...body, status, ...resposta }, { ...opts, status });
    const resultado = await gravacao;
    fixture.detectChanges();
    return resultado.messages;
  }

  it('nomeia a oferta pela posição no envio, com o campo dela quando a tela o tem', async () => {
    const oferta = 'Letras · Licenciatura · IGE · REGULAR · NOTURNO';
    const errors = [
      { field: 'distribuicaoVagas[1].vagasOfertadasBase', code: 'total', message: 'Total.' },
      { field: 'distribuicaoVagas[1].ofertaCursoId', code: 'oferta', message: 'Oferta.' },
      { field: 'distribuicaoVagas[5].quadro', code: 'quadro', message: 'Quadro.' },
    ];

    await expect(recusarDistribuicao({ errors }, 422)).resolves.toEqual([
      `${oferta} — Total de vagas: Total. (código total)`,
      `${oferta}: Oferta. (código oferta)`,
      'Distribuição de vagas: Quadro. (código quadro)',
    ]);
  });

  it('explica na caixa e no campo o número acima das ofertas recusado sem lista de causas', async () => {
    const code = 'uniplus.selecao.processo_seletivo.opcoes_de_curso_acima_das_ofertas';

    await expect(recusarDistribuicao({ code }, 422)).resolves.toEqual([TEXTO]);
    expect(tela.querySelector('#f-opcoes-curso-erro')?.textContent).toContain(TEXTO);
  });

  it('numa falha do servidor, mostra o título, sem causas e sem marcar o campo', async () => {
    const resposta = { title: 'Falha no servidor.', errors: [CAUSAS[1]] };

    await expect(recusarDistribuicao(resposta, 500)).resolves.toEqual(['Falha no servidor.']);
    expect(tela.querySelector('#f-opcoes-curso-erro')).toBeNull();
  });

  async function falharReleituraAposGravacao(): Promise<void> {
    controller.expectOne(ROTA_DISTRIBUICAO).flush(null, SEM_CORPO);
    await proximoTick();
    controller.expectOne(ROTA_OPCOES).flush(null, SEM_CORPO);
    await responderPreenchimento(controller);
    await proximoTick();
    controller.expectOne(ROTA_PROCESSO_RELIDO).flush(null, { status: 500, statusText: 'Erro' });
  }

  async function conferirReducaoAposReleitura(): Promise<void> {
    // Com o número 2 gravado, reduzir para 1 curso e 1 opção só passa baixando o número antes.
    ofertas(OFERTA);
    escolherNumero('1');
    const segunda = componente.persistir();
    controller.expectOne(ROTA_PROCESSO_RELIDO).flush({ opcoesDeCurso: { numero: 2 } });
    await proximoTick();
    controller.expectNone(ROTA_DISTRIBUICAO);
    controller.expectOne(ROTA_OPCOES).flush(null, SEM_CORPO);
    await proximoTick();
    controller.expectOne(ROTA_DISTRIBUICAO).flush(null, SEM_CORPO);
    await expect(comReleitura(controller, segunda)).resolves.toEqual({ valid: true });
  }

  it('guarda o número gravado e relê o processo quando a releitura depois da gravação falha', async () => {
    gravado(1);
    ofertas(OFERTA, OUTRA_OFERTA);
    escolherNumero('2');

    const gravacao = componente.persistir();
    await falharReleituraAposGravacao();
    await gravacao;
    expect(store.opcoesDeCursoGravadas()).toBe(2);
    expect(store.vagasGravadasDefasadas()).toBe(true);

    await conferirReducaoAposReleitura();
  });

  it('trata o conflito de idempotência em andamento como resposta inconclusiva', async () => {
    gravado(1);
    ofertas(OFERTA);
    escolherNumero('1');

    const gravacao = componente.persistir();
    controller.expectOne(ROTA_DISTRIBUICAO).flush(CONFLITO, OPCAO_CONFLITO);
    await gravacao;

    expect(store.vagasGravadasDefasadas()).toBe(true);
  });

  it('descarta o erro do campo ao trocar de processo na mesma rota', async () => {
    ofertas(OFERTA);
    escolherNumero('2');
    await componente.persistir();
    fixture.detectChanges();
    expect(tela.querySelector('#f-opcoes-curso-erro')).not.toBeNull();

    store.geracao.update((valor) => valor + 1);
    TestBed.tick();
    fixture.detectChanges();

    expect(tela.querySelector('#f-opcoes-curso-erro')).toBeNull();
  });

  it('em consulta, lê o número gravado como texto', () => {
    store.patchObjectSection('opcoesDeCurso', { numero: '2' });
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();

    expect(campo()).toBeNull();
    const valor = tela.querySelector('ui-valor-em-consulta')?.textContent;
    expect(valor).toContain('Número de opções de curso');
    expect(valor).toContain('2 opções');
  });
});
