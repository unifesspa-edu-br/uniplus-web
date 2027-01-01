import { HttpHeaders } from '@angular/common/http';
import { Component, computed, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { type Observable, of } from 'rxjs';
import { type ApiResult, apiFailure, apiOk } from '@uniplus/shared-core/http';
import type { ComprovanteDaInscricaoDto } from '@uniplus/shared-data/selecao';

import { AcaoDaCorrecaoDirective } from './acao-da-correcao.directive';
import { comprovanteBase } from './comprovante-da-inscricao.testing';
import { ComprovanteDoEnvioComponent } from './comprovante-do-envio.component';
import type { FonteDoComprovante } from './leitura-do-comprovante.component';
import type { RecusasDoComprovante } from './recusas-do-comprovante';

const SEM_CABECALHOS = new HttpHeaders();
const NAO_ENCONTRADO = { titulo: 'Não achei', texto: 'Texto de não encontrado.' };
const RECUSAS: RecusasDoComprovante = {
  naoEncontrado: NAO_ENCONTRADO,
  explicar: (problema) =>
    problema.status === 403 ? { titulo: 'Sem acesso', texto: 'Texto de sem acesso.' } : null,
};

export const ok = (
  alteracoes: Partial<ComprovanteDaInscricaoDto['inscricao']> = {},
): ApiResult<ComprovanteDaInscricaoDto> => {
  const base = comprovanteBase();
  const processo = { ...base.processo, identificadorDoProcesso: null };
  const inscricao = { ...base.inscricao, ...alteracoes };
  return apiOk({ ...base, processo, inscricao }, 200, SEM_CABECALHOS);
};
export const falha = (status: number): ApiResult<ComprovanteDaInscricaoDto> =>
  apiFailure(
    { type: 'about:blank', title: 'Falha', status, code: 'x', traceId: '' },
    status,
    SEM_CABECALHOS,
  );

@Component({
  standalone: true,
  imports: [ComprovanteDoEnvioComponent, AcaoDaCorrecaoDirective],
  template: `
    <insc-comprovante-do-envio
      titulo="Comprovante de teste"
      descricao="Descrição de teste."
      [fonte]="fonte()"
      [numero]="numero()"
      [registro]="registro()"
      [recusas]="recusas"
      [rotaDoEnvio]="rotaDoEnvio"
    >
      <a inscAcaoDoDocumento href="#volta">Voltar de teste</a>
      <ng-template inscAcaoDaCorrecao let-c
        ><a href="#corrigir">Corrigir {{ c.inscricao.numero }}</a></ng-template
      >
    </insc-comprovante-do-envio>
  `,
})
class Hospedeiro {
  readonly fonte = signal<FonteDoComprovante>(() => of(ok()));
  readonly numero = signal('2');
  readonly registro = computed(() => `teste|${this.numero()}`);
  readonly recusas = RECUSAS;
  readonly rotaDoEnvio = (numero: number): readonly unknown[] => ['/envio', numero];
}

export let fixture: ComponentFixture<Hospedeiro>;
export const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;
export const texto = (): string => tela().textContent?.replace(/\s+/g, ' ') ?? '';

export async function atualizar(): Promise<void> {
  fixture.detectChanges();
  await fixture.whenStable();
  await new Promise((resolver) => setTimeout(resolver));
  fixture.detectChanges();
}

export function criar(): Hospedeiro {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  fixture = TestBed.createComponent(Hospedeiro);
  return fixture.componentInstance;
}

export async function abrir(fonte?: FonteDoComprovante): Promise<Hospedeiro> {
  const pagina = criar();
  if (fonte) pagina.fonte.set(fonte);
  await atualizar();
  return pagina;
}

export const de =
  (resultado: ApiResult<ComprovanteDaInscricaoDto>) => (): Observable<typeof resultado> =>
    of(resultado);
export const botaoDeTentar = (): HTMLButtonElement | undefined =>
  Array.from(tela().querySelectorAll('button')).find(
    (b) => b.textContent?.trim() === 'Tentar novamente',
  );
