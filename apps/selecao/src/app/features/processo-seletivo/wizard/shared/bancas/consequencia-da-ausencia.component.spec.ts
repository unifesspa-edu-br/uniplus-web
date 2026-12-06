import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ConsequenciaDoDescumprimentoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import {
  CatalogoDasConsequenciasDeIndeferimento,
  montarOpcoesDeConsequencia,
} from '../../passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { ConsequenciaDaAusenciaComponent } from './consequencia-da-ausencia.component';

const codigo = ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO;
const gravado = { codigo, rotulo: 'Gravado' };
const anterior = { codigo, rotulo: 'Rótulo gravado' };
const opcoes = [{ codigo: 'NOVO', rotulo: 'Sem efeito no resultado' }];

function configurarCatalogo(
  opcoesDoCatalogo: { codigo: string; rotulo: string }[],
  situacao = signal('pronto'),
) {
  const consequencias = signal(opcoesDoCatalogo);
  const catalogo = {
    consequencias,
    opcoes: computed(() => montarOpcoesDeConsequencia(consequencias())),
    situacao,
  };
  TestBed.configureTestingModule({
    providers: [{ provide: CatalogoDasConsequenciasDeIndeferimento, useValue: catalogo }],
  });
}

function campoComConsequencia(
  valor: { codigo: string; rotulo: string },
  opcoesDoCatalogo: { codigo: string; rotulo: string }[],
  situacao = signal('pronto'),
) {
  configurarCatalogo(opcoesDoCatalogo, situacao);
  const fixture = TestBed.createComponent(ConsequenciaDaAusenciaComponent);
  fixture.componentRef.setInput('id', 'ausencia');
  fixture.componentRef.setInput('valor', valor);
  fixture.detectChanges();
  return fixture;
}

describe('ConsequenciaDaAusenciaComponent', () => {
  it('preserva o rótulo gravado para uma opção do catálogo', async () => {
    const fixture = campoComConsequencia(gravado, [{ codigo, rotulo: 'Catálogo' }]);
    await fixture.whenStable();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    expect(select.id).toBe('ausencia');
    expect(select.selectedOptions[0].textContent?.trim()).toBe('Gravado');
  });

  it('desabilita enquanto o catálogo não está pronto e habilita quando fica pronto', async () => {
    const situacao = signal('carregando');
    const fixture = campoComConsequencia(gravado, [{ codigo, rotulo: 'Catálogo' }], situacao);
    await fixture.whenStable();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    expect(select.disabled).toBe(true);
    situacao.set('pronto');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(select.disabled).toBe(false);
  });

  it('desabilita quando a entrada exige', async () => {
    const fixture = campoComConsequencia(gravado, [{ codigo, rotulo: 'Catálogo' }]);
    fixture.componentRef.setInput('desabilitada', true);
    fixture.detectChanges();
    await fixture.whenStable();
    const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
    expect(select.disabled).toBe(true);
  });

  it('mostra o valor lido fora do vocabulário', () => {
    const fixture = campoComConsequencia(anterior, opcoes);
    const host = fixture.nativeElement as HTMLElement;
    const select = host.querySelector('select');
    if (!select) throw new Error('Campo não encontrado');
    expect(host.querySelector('label')?.htmlFor).toBe(select.id);
    expect(Array.from(select.options).map((opcao) => opcao.textContent?.trim())).toEqual([
      'Sem consequência declarada',
      'Rótulo gravado',
      'Sem efeito no resultado',
    ]);
    expect(select.value).toBe(anterior.codigo);
  });

  it('com valor fora do vocabulário, permite escolher do catálogo e depois limpar', () => {
    const fixture = campoComConsequencia(anterior, opcoes);
    const select = (fixture.nativeElement as HTMLElement).querySelector('select');
    if (!select) throw new Error('Campo não encontrado');
    const escolhas: unknown[] = [];
    fixture.componentInstance.valorChange.subscribe((valor) => escolhas.push(valor));
    select.value = 'NOVO';
    select.dispatchEvent(new Event('change'));
    select.value = '';
    select.dispatchEvent(new Event('change'));
    expect(escolhas).toEqual([{ codigo: 'NOVO', rotulo: 'Sem efeito no resultado' }, null]);
  });
});
