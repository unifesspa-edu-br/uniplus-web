import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { RecusasDaPublicacao } from '../../shared/recusas/recusas-da-publicacao.service';
import { RevisaoPassoComponent } from './revisao.component';
import { usarRevisao } from './revisao-publicacao.testing';
import {
  criarProcesso,
  flushProntidaoVerde,
  prepararCamposLocais,
  CenarioDaRevisao,
} from './revisao.testing';

const OBRIGATORIO = 'uniplus.validacao.obrigatorio';
const ANO_RECUSADO = {
  field: 'ato.ano',
  code: OBRIGATORIO,
  message: 'O ano do ato é obrigatório.',
};
const TIPO_RECUSADO = {
  field: 'ato.tipoAtoCodigo',
  code: OBRIGATORIO,
  message: 'O tipo do ato é obrigatório.',
};

describe('RevisaoPassoComponent: ano do ato no campo', () => {
  let cenario: CenarioDaRevisao;
  let fixture: ComponentFixture<RevisaoPassoComponent>;
  let store: ProcessoSeletivoStore;

  usarRevisao((montado) => {
    cenario = montado;
    ({ fixture } = montado);
    store = TestBed.inject(ProcessoSeletivoStore);
  });

  const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const campo = (): HTMLElement | null => tela().querySelector('#rev-ano');

  async function abrirComAnoEm(ano: string): Promise<void> {
    prepararCamposLocais(cenario);
    const { ato } = store.draft().publicacao;
    store.patchObjectSection('publicacao', { ato: { ...ato, ano } });
    await criarProcesso(cenario);
    await flushProntidaoVerde(cenario);
    fixture.detectChanges();
  }

  it('diz no campo do ano que falta informá-lo, com o campo marcado e ligado à mensagem', async () => {
    await abrirComAnoEm('');

    const falta = tela().querySelector('#rev-ano-falta');
    expect(falta?.textContent).toContain('Informe o ano do ato de publicação.');
    expect(falta?.getAttribute('role')).toBe('alert');
    expect(campo()?.getAttribute('aria-invalid')).toBe('true');
    expect(campo()?.getAttribute('aria-describedby')).toBe('rev-ano-falta');
  });

  it('trata o ano zero como em branco, no campo', async () => {
    await abrirComAnoEm('0');

    expect(tela().querySelector('#rev-ano-falta')).not.toBeNull();
    expect(campo()?.getAttribute('aria-invalid')).toBe('true');
  });

  it('não marca o campo quando o ano está preenchido', async () => {
    await abrirComAnoEm('2027');

    expect(tela().querySelector('#rev-ano-falta')).toBeNull();
    expect(campo()?.getAttribute('aria-invalid')).toBeNull();
    expect(campo()?.getAttribute('aria-describedby')).toBeNull();
  });

  it('mostra no campo do ano a recusa do servidor, somada à do tipo do ato', async () => {
    await abrirComAnoEm('2027');
    TestBed.inject(RecusasDaPublicacao).registrar(
      {
        type: 'about:blank',
        title: 'A publicação do edital foi recusada',
        status: 422,
        code: OBRIGATORIO,
        traceId: 't1',
        errors: [TIPO_RECUSADO, ANO_RECUSADO],
      },
      'A publicação do edital foi recusada',
    );
    fixture.detectChanges();

    expect(tela().querySelector('#rev-ano-erro')?.textContent).toContain(ANO_RECUSADO.message);
    expect(tela().querySelector('#rev-ano-erro')?.textContent).not.toContain(TIPO_RECUSADO.message);
    expect(campo()?.getAttribute('aria-invalid')).toBe('true');
    expect(campo()?.getAttribute('aria-describedby')).toBe('rev-ano-erro');
    expect(tela().querySelector('#rev-ano-falta')).toBeNull();
  });

  it('diz a falta do ano apagado depois da recusa, que segue à vista a conferir', async () => {
    await abrirComAnoEm('2027');
    TestBed.inject(RecusasDaPublicacao).registrar(
      {
        type: 'about:blank',
        title: 'A publicação do edital foi recusada',
        status: 422,
        code: OBRIGATORIO,
        traceId: 't1',
        errors: [ANO_RECUSADO],
      },
      'A publicação do edital foi recusada',
    );
    const { ato } = store.draft().publicacao;
    store.patchObjectSection('publicacao', { ato: { ...ato, ano: '' } });
    fixture.detectChanges();

    expect(tela().querySelector('#rev-ano-erro')?.textContent).toContain('conferida de novo');
    expect(tela().querySelector('#rev-ano-falta')?.textContent).toContain('Informe o ano');
    expect(campo()?.getAttribute('aria-invalid')).toBe('true');
    expect(campo()?.getAttribute('aria-describedby')).toBe('rev-ano-falta rev-ano-erro');
  });
});
