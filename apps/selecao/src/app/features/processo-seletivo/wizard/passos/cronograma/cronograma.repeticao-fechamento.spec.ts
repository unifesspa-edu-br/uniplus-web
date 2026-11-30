import { GravacaoDaProvaPresencialService } from '../prova-presencial/gravacao-da-prova-presencial.service';
import { type ProviderToken, type WritableSignal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { FadaPassoComponent } from '../fada/fada.component';
import { IdentificacaoPassoComponent } from '../identificacao/identificacao.component';
import { GravacaoDaIdentificacao } from '../identificacao/servicos/gravacao-da-identificacao.service';
import { FormularioPassoComponent } from '../formulario/formulario.component';
import { GravacaoDosFormularios } from '../formulario/servicos/gravacao-dos-formularios.service';
import { DesempatePassoComponent } from '../desempate/desempate.component';
import { GravacaoDoDesempate } from '../desempate/gravacao-do-desempate.service';
import { CronogramaPassoComponent } from './cronograma.component';
import { RecusasDoServidorNasEtapas } from './servicos/recusas-do-servidor-nas-etapas.service';
import { ReleituraDosIdentificadores } from './servicos/releitura-dos-identificadores.service';
import { GravacaoDaClassificacao } from '../classificacao/gravacao-da-classificacao.service';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { apiOk } from '@uniplus/shared-core/http';
import { errorResult, mockProblemDetails } from '@uniplus/shared-testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { configurarPagina, montarPagina } from '../../../processo-seletivo.page.testing';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import {
  GravacaoDoProcesso,
  type RecursoDoProcesso,
} from '../../shared/gravacao/gravacao-do-processo';
import { dtoComCronograma, COM_CRONOGRAMA } from '../../shared/hidratacao.testing';
import {
  formularioDoRascunho,
  inscricaoGravada,
} from '../formulario/formulario-de-inscricao.testing';

async function preparar(recurso: RecursoDoProcesso, passo = 'Cronograma') {
  vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const montagem = montarPagina();
  montagem.store.processoSeletivoId.set('processo');
  const injetor = montagem.fixture.debugElement.injector;
  const envio = vi
    .fn()
    .mockReturnValueOnce(of(errorResult(mockProblemDetails({ status: 503 }))))
    .mockReturnValue(of(apiOk(undefined, 204, new HttpHeaders())));
  await injetor.get(GravacaoDoProcesso).gravarPasso(recurso, {}, envio, passo);
  return { ...montagem, injetor, envio };
}

async function repetir(montagem: Awaited<ReturnType<typeof preparar>>) {
  const pagina = montagem.fixture.componentInstance as unknown as {
    repetirGravacao: () => Promise<void>;
  };
  await pagina.repetirGravacao();
}

describe('Fechamento após repetição', () => {
  beforeEach(configurarPagina);

  it('projeta a convenção lida como na gravação normal', async () => {
    const montagem = await preparar('algoritmoContagem');
    vi.spyOn(montagem.injetor.get(ReleituraDoSnapshot), 'reler').mockImplementation(async () => {
      montagem.store.registrarGravadoLido(COM_CRONOGRAMA);
      return 'lida';
    });
    montagem.fixture.detectChanges();
    expect(
      montagem.fixture.nativeElement.querySelector('#cr-algoritmo-contagem option[value=""]'),
    ).not.toBeNull();
    await repetir(montagem);
    montagem.fixture.detectChanges();
    expect(
      montagem.fixture.nativeElement.querySelector('#cr-algoritmo-contagem option[value=""]'),
    ).toBeNull();
    expect(montagem.store.algoritmoGravado()).toBe(true);
    expect(montagem.envio).toHaveBeenCalledTimes(2);
  });

  it('marca o formulário lido como gravado preservando seu conteúdo', async () => {
    const montagem = await preparar('cabecalhoDoFormulario');
    const formulario = formularioDoRascunho(inscricaoGravada());
    montagem.store.projetarSecao('formulario', { formularios: [formulario] });
    vi.spyOn(montagem.injetor.get(ReleituraDoSnapshot), 'reler').mockImplementation(async () => {
      montagem.store.registrarGravadoLido(
        dtoComCronograma({ formularios: [{ codigo: formulario.codigo }] }),
      );
      return 'lida';
    });
    await repetir(montagem);
    expect(montagem.store.draft().formulario.formularios[0]).toEqual({
      ...formulario,
      gravado: true,
    });
    expect(montagem.envio).toHaveBeenCalledTimes(2);
  });
  it.each([
    [
      'cascata',
      { cascata: { regraCodigo: 'REGRA', regraVersao: 'v1' } },
      'cascataNoServidor',
      true,
    ],
    [
      'identificadorLegivel',
      { identificadorLegivel: 'Edital 1' },
      'identificadorGravado',
      'Edital 1',
    ],
    ['opcoesDeCurso', { opcoesDeCurso: { numero: 2 } }, 'opcoesDeCursoGravadas', 2],
    [
      'provaPresencial',
      { provaPresencial: { temProvaPresencial: false, municipios: [] } },
      'provaPresencialGravada',
      { temProvaPresencial: false, municipios: [] },
    ],
  ] as const)('projeta %s após a repetição', async (recurso, dados, sinal, esperado) => {
    const montagem = await preparar(recurso);
    vi.spyOn(montagem.injetor.get(ReleituraDoSnapshot), 'reler').mockImplementation(async () => {
      montagem.store.registrarGravadoLido(dtoComCronograma(dados));
      return 'lida';
    });
    await repetir(montagem);
    expect(montagem.store[sinal]()).toEqual(esperado);
    expect(montagem.envio).toHaveBeenCalledTimes(2);
  });

  it('não entrega confirmação ao trocar de processo durante a releitura', async () => {
    const montagem = await preparar('taxa');
    const avisos: unknown[] = [];
    montagem.injetor
      .get(GravacaoDoProcesso)
      .gravacaoConfirmadaNaRepeticao.subscribe((aviso) => avisos.push(aviso));
    let concluir!: (valor: 'lida') => void;
    let iniciou!: () => void;
    const leituraIniciada = new Promise<void>((resolve) => (iniciou = resolve));
    vi.spyOn(montagem.injetor.get(ReleituraDoSnapshot), 'reler').mockImplementation(() => {
      iniciou();
      return new Promise((resolve) => (concluir = resolve));
    });
    const repeticao = repetir(montagem);
    await leituraIniciada;
    montagem.store.geracao.update((valor) => valor + 1);
    concluir('lida');
    await repeticao;
    expect(avisos).toEqual([]);
  });
  it('limpa recusas da classificação antes de liberar a edição', async () => {
    const montagem = await preparar('classificacao');
    montagem.injetor.get(GravacaoDaClassificacao);
    montagem.store.classificacao.recusaDaEscalaDaNotaFinal.set('Recusa anterior');
    vi.spyOn(montagem.injetor.get(ReleituraDoSnapshot), 'reler').mockResolvedValue('lida');
    const avisos: boolean[] = [];
    montagem.injetor.get(GravacaoDoProcesso).gravacaoConfirmadaNaRepeticao.subscribe(() => {
      avisos.push(montagem.store.aceitaEdicao());
    });
    await repetir(montagem);
    expect(montagem.store.classificacao.recusaDaEscalaDaNotaFinal()).toBeNull();
    expect(avisos).toEqual([false]);
    expect(montagem.store.aceitaEdicao()).toBe(true);
  });
  it.each(
    (
      [
        [
          'Identificação',
          'identificadorLegivel',
          IdentificacaoPassoComponent,
          GravacaoDaIdentificacao,
          'recusasDoServidor',
        ],
        ['FADA', 'fada', FadaPassoComponent, null, 'recusasPorCampo'],
        [
          'Formulários',
          'itensDoFormulario',
          FormularioPassoComponent,
          GravacaoDosFormularios,
          'recusas',
        ],
        ['Desempate', 'desempate', DesempatePassoComponent, GravacaoDoDesempate, 'recusas'],
        ['Cronograma', 'etapas', CronogramaPassoComponent, RecusasDoServidorNasEtapas, 'guardadas'],
      ] as const
    ).map((linha) => [linha] as const),
  )('limpa recusas de %s após repetir', async ([passo, recurso, componente, servico, campo]) => {
    const montagem = await preparar(recurso, passo);
    const elemento = montagem.fixture.debugElement.query(By.directive(componente));
    const alvo: unknown =
      servico === null
        ? elemento.componentInstance
        : elemento.injector.get(servico as ProviderToken<unknown>);
    const recusas = (alvo as Record<string, WritableSignal<ReadonlyMap<unknown, unknown>>>)[campo];
    recusas.set(new Map([['recusa', []]]));
    if (recurso === 'desempate') montagem.store.classificacao.desempatePendenteDeGravacao.set(true);
    vi.spyOn(montagem.injetor.get(ReleituraDoSnapshot), 'reler').mockResolvedValue('lida');
    if (recurso === 'etapas')
      vi.spyOn(montagem.injetor.get(ReleituraDosIdentificadores), 'recolher').mockResolvedValue(
        'confere',
      );
    await repetir(montagem);
    expect(recusas().size).toBe(0);
    if (recurso === 'desempate')
      expect(montagem.store.classificacao.desempatePendenteDeGravacao()).toBe(false);
  });

  it('limpa recusas da prova presencial após repetir', async () => {
    const montagem = await preparar('provaPresencial', 'Prova presencial');
    const gravacao = montagem.injetor.get(GravacaoDaProvaPresencialService);
    gravacao.recusasDaGravacao.set({
      escolha: [],
      lista: [],
      porMunicipio: new Map([['municipio', []]]),
    });
    vi.spyOn(montagem.injetor.get(ReleituraDoSnapshot), 'reler').mockResolvedValue('lida');
    await repetir(montagem);
    expect(gravacao.recusasDaGravacao().porMunicipio.size).toBe(0);
  });
});
