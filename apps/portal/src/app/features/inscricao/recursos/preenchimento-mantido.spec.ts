import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormularioDoCandidatoComponent } from '@uniplus/shared-inscricao/formulario';

import { EnvioDoRecurso } from './envio-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';
import {
  CLASSIFICACAO,
  CenarioDoRecurso,
  JUSTIFICATIVA,
  TERMO,
  naListaComRecurso,
  recursoGravado,
} from './recurso.testing';

const TEXTO = 'Peço a revisão da nota de redação usada no cálculo.';

/** Só o formulário ligado à leitura e ao envio, como uma página o liga. */
@Component({
  selector: 'ptl-formulario-do-recurso-em-teste',
  imports: [FormularioDoCandidatoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (leitura.partida(); as partida) {
      <insc-formulario-do-candidato
        apresentacaoDoTextoLivre="varias-linhas"
        [formulario]="partida.formulario.formulario"
        [noProcesso]="partida.formulario"
        [inicial]="partida.inicial"
        [termosAceitosIniciais]="partida.termosAceitos"
        [errosDoServidor]="envio.errosDoServidor()"
        [concluirNaUltimaSecao]="false"
      />
    }
  `,
})
class FormularioDoRecursoEmTesteComponent {
  protected readonly leitura = inject(LeituraDoRecurso);
  protected readonly envio = inject(EnvioDoRecurso);
  readonly formulario = viewChild.required(FormularioDoCandidatoComponent);
}

describe('o que a pessoa escreveu continua na tela depois de o envio não ser gravado', () => {
  let cenario: CenarioDoRecurso;
  let fixture: ComponentFixture<FormularioDoRecursoEmTesteComponent>;

  const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const formulario = (): FormularioDoCandidatoComponent => fixture.componentInstance.formulario();
  const aceite = (): HTMLInputElement | null => tela().querySelector('input[type="checkbox"]');

  beforeEach(() => {
    cenario = CenarioDoRecurso.preparar();
    fixture = TestBed.createComponent(FormularioDoRecursoEmTesteComponent);
  });

  afterEach(() => vi.restoreAllMocks());

  function escreverEAceitar(): void {
    fixture.detectChanges();
    const seletor = `[data-campo="${JUSTIFICATIVA}"] textarea`;
    const campo = tela().querySelector<HTMLTextAreaElement>(seletor);
    if (!campo) throw new Error('o formulário não mostrou a justificativa');
    campo.value = TEXTO;
    campo.dispatchEvent(new Event('input'));
    formulario().navegacao.irPara(1);
    fixture.detectChanges();
    aceite()?.click();
    fixture.detectChanges();
  }

  function enviarOQueEstaNaTela(): void {
    void cenario.envio.enviar({
      simulacao: formulario().simulacao(),
      termosAceitos: formulario().termosAceitos(),
      decisoesMarcadas: [CLASSIFICACAO.decisao],
    });
  }

  async function perderParaOutraVersao(): Promise<void> {
    enviarOQueEstaNaTela();
    await cenario.recusarEnvio(412, 'uniplus.selecao.recurso.precondicao_falhou');
    await cenario.responderConferencia(naListaComRecurso(2), recursoGravado(2));
    fixture.detectChanges();
  }

  it('o texto, o aceite e a seção não mudam com a releitura, e o próximo envio os leva', async () => {
    const semAceite = recursoGravado(1, { aceites: [] });
    cenario.abrirParaAlterar(1, naListaComRecurso(1), semAceite);
    escreverEAceitar();
    const antes = tela().querySelector('insc-formulario-do-candidato');

    await perderParaOutraVersao();

    expect(tela().querySelector('insc-formulario-do-candidato')).toBe(antes);
    expect(formulario().navegacao.indice()).toBe(1);
    expect(aceite()?.checked).toBe(true);
    enviarOQueEstaNaTela();
    const pedido = cenario.pedidoDeEnvio().request;
    expect(pedido.headers.get('If-Match')).toBe('"2"');
    expect(pedido.body.respostas).toEqual({ [JUSTIFICATIVA]: TEXTO });
    expect(pedido.body.aceites).toMatchObject([{ codigo: TERMO.codigo }]);
  });

  it('nada do preenchimento vai ao armazenamento, ao histórico nem ao console do navegador', async () => {
    const gravar = vi.spyOn(Storage.prototype, 'setItem');
    const historico = [vi.spyOn(history, 'pushState'), vi.spyOn(history, 'replaceState')];
    const console_ = (['log', 'info', 'warn', 'error'] as const).map((m) => vi.spyOn(console, m));
    cenario.abrirParaAlterar(1);
    escreverEAceitar();

    await perderParaOutraVersao();

    for (const espiao of [gravar, ...historico, ...console_]) expect(espiao).not.toHaveBeenCalled();
  });
});
