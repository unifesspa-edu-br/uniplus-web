import { ApplicationRef } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { provideTiposDeDecisaoDaApi } from '../../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import {
  FORA_DO_PRAZO_NO_CADASTRO,
  PROBLEMA_JSON,
  ROTA_DA_ESCOLHA_DO_PROCESSO,
  ROTA_DO_CADASTRO,
  SEM_RESULTADO_NO_CADASTRO,
  corpoDoProblema,
  escolhidoPeloProcesso,
  esperar,
  montarOStoreDosMotivos,
  rotaDoMotivoNaFase,
  type Montagem,
} from '../motivos/motivos-da-fase.testing';
import { MotivosDaFaseComponent } from './motivos-da-fase.component';

const CADASTRO = [SEM_RESULTADO_NO_CADASTRO, FORA_DO_PRAZO_NO_CADASTRO];

let montagem: Montagem;
let tela: ComponentFixture<MotivosDaFaseComponent>;

afterEach(() => montagem.controller.verify());

async function assentar(): Promise<void> {
  tela.detectChanges();
  TestBed.inject(ApplicationRef).tick();
  await esperar();
}

async function montarASecao(
  escolhidos = [escolhidoPeloProcesso(SEM_RESULTADO_NO_CADASTRO)],
  cadastro = CADASTRO,
): Promise<void> {
  montagem = montarOStoreDosMotivos({ tiposDeclarados: ['HOMOLOGACAO_DAS_INSCRICOES'] }, [
    provideTiposDeDecisaoDaApi(),
  ]);
  tela = TestBed.createComponent(MotivosDaFaseComponent);
  document.body.appendChild(tela.nativeElement);
  await assentar();
  montagem.controller.expectOne((req) => req.url === ROTA_DO_CADASTRO).flush(cadastro);
  montagem.controller.expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO).flush(escolhidos);
  await assentar();
}

async function responderGravacao(motivoId: string): Promise<void> {
  montagem.controller
    .expectOne(rotaDoMotivoNaFase(motivoId))
    .flush(null, { status: 204, statusText: 'No Content' });
  await esperar();
}

async function responderRecusa(motivoId: string): Promise<void> {
  montagem.controller
    .expectOne(rotaDoMotivoNaFase(motivoId))
    .flush(corpoDoProblema(503, 'uniplus.concorrencia.espera_esgotada'), {
      status: 503,
      statusText: 'Indisponível',
      headers: PROBLEMA_JSON,
    });
  await esperar();
}

async function responderEscolhas(
  escolhidos: ReturnType<typeof escolhidoPeloProcesso>[],
): Promise<void> {
  montagem.controller.expectOne(ROTA_DA_ESCOLHA_DO_PROCESSO).flush(escolhidos);
  await assentar();
}

const elemento = (): HTMLElement => tela.nativeElement;
const caixa = (codigo: string): HTMLInputElement =>
  elemento().querySelector(
    `#fase-HOMOLOGACAO_INSCRICOES-motivos-HOMOLOGACAO_DAS_INSCRICOES-${codigo}`,
  ) as HTMLInputElement;
const botaoDeNovaTentativa = (): HTMLButtonElement =>
  elemento().querySelector<HTMLButtonElement>(
    '#fase-HOMOLOGACAO_INSCRICOES-motivos-tentar-de-novo',
  ) as HTMLButtonElement;

async function recusarMudancaDoMotivo(
  codigo: string,
  motivoId: string,
  escolhidos: ReturnType<typeof escolhidoPeloProcesso>[],
): Promise<void> {
  caixa(codigo).click();
  await responderRecusa(motivoId);
  await responderEscolhas(escolhidos);
}

describe('Foco nos motivos da fase', () => {
  it('mantém o foco ao marcar durante e depois da gravação', async () => {
    await montarASecao();
    const campo = caixa('FORA_DO_PRAZO');
    campo.focus();
    campo.click();
    await assentar();
    expect(document.activeElement).toBe(campo);
    await responderGravacao(FORA_DO_PRAZO_NO_CADASTRO.id);
    await responderEscolhas([
      escolhidoPeloProcesso(SEM_RESULTADO_NO_CADASTRO),
      escolhidoPeloProcesso(FORA_DO_PRAZO_NO_CADASTRO),
    ]);
    await assentar();
    expect(document.activeElement).toBe(campo);
  });

  it('mantém o foco ao retirar motivo ativo que continua listado', async () => {
    await montarASecao();
    const campo = caixa('SEM_RESULTADO_INEP');
    campo.focus();
    campo.click();
    await assentar();
    await responderGravacao(SEM_RESULTADO_NO_CADASTRO.id);
    await responderEscolhas([]);
    await assentar();
    expect(caixa('SEM_RESULTADO_INEP')).toBe(campo);
    expect(document.activeElement).toBe(campo);
  });

  it('leva o foco ao título ao retirar motivo desativado após a releitura', async () => {
    const antigo = { ...SEM_RESULTADO_NO_CADASTRO, ativo: false };
    await montarASecao([escolhidoPeloProcesso(antigo)], [antigo]);
    const campo = caixa('SEM_RESULTADO_INEP');
    campo.focus();
    campo.click();
    await assentar();
    await responderGravacao(antigo.id);
    await responderEscolhas([]);
    await assentar();
    expect(elemento().contains(campo)).toBe(false);
    expect(document.activeElement?.id).toBe('fase-HOMOLOGACAO_INSCRICOES-motivos-titulo');
  });

  it('devolve o foco ao título quando a nova tentativa remove a caixa desativada', async () => {
    const antigo = { ...SEM_RESULTADO_NO_CADASTRO, ativo: false };
    await montarASecao([escolhidoPeloProcesso(antigo)], [antigo]);
    const campo = caixa('SEM_RESULTADO_INEP');
    await recusarMudancaDoMotivo('SEM_RESULTADO_INEP', antigo.id, [escolhidoPeloProcesso(antigo)]);
    campo.focus();
    botaoDeNovaTentativa().click();
    await responderGravacao(antigo.id);
    await responderEscolhas([]);
    await assentar();
    expect(elemento().contains(campo)).toBe(false);
    expect(document.activeElement?.id).toBe('fase-HOMOLOGACAO_INSCRICOES-motivos-titulo');
  });

  it.each([true, false])('ao tentar de novo, respeita o foco no botão: %s', async (noBotao) => {
    await montarASecao();
    await recusarMudancaDoMotivo('FORA_DO_PRAZO', FORA_DO_PRAZO_NO_CADASTRO.id, []);
    const botao = botaoDeNovaTentativa();
    const campo = caixa('FORA_DO_PRAZO');
    (noBotao ? botao : campo).focus();
    botao.click();
    await assentar();
    expect(document.activeElement).toBe(noBotao ? elemento().querySelector('h3') : campo);
    await responderGravacao(FORA_DO_PRAZO_NO_CADASTRO.id);
    await responderEscolhas([]);
    expect(document.activeElement).toBe(noBotao ? elemento().querySelector('h3') : campo);
  });
});
