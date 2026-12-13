import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ModoDaDeliberacao, type DocumentoDaConfiguracaoBanca } from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from '../../../retificacao/retificacao-em-edicao';
import { EntradasInvalidasDaRetificacao } from '../../../retificacao/entradas-invalidas-da-retificacao';
import { bancaParaDocumento, bancaParaModelo } from '../../documento/adaptadores/banca.adaptador';
import { RegraDeDeliberacaoComponent } from './regra-de-deliberacao.component';
import { fornecerVocabulariosDaRegra } from './vocabularios-da-regra.testing';
import { proverVocabulariosDaDeliberacao } from './regra-de-deliberacao.testing';

describe('entradas numéricas na retificação', () => {
  it.each(['suplentes', 'quorum'] as const)(
    'preserva %s inválido e libera ao corrigir ou destruir',
    async (campo) => {
      const entradas = new EntradasInvalidasDaRetificacao();
      await TestBed.configureTestingModule({
        imports: [RegraDeDeliberacaoComponent],
        providers: [
          fornecerVocabulariosDaRegra(),
          proverVocabulariosDaDeliberacao(),
          { provide: RetificacaoEmEdicao, useValue: { entradasInvalidas: entradas } },
        ],
      }).compileComponents();
      const fixture = TestBed.createComponent(RegraDeDeliberacaoComponent);
      let banca: DocumentoDaConfiguracaoBanca = {
        chave: 'b',
        tipoBancaCodigo: 'T',
        regraDeDeliberacao: {
          modo: ModoDaDeliberacao.COLEGIADA_COM_VOTACAO,
          integrantes: 3,
          suplentes: 2,
          quorum: 2,
        },
      };
      fixture.componentRef.setInput('idBase', 'b');
      fixture.componentRef.setInput('regra', bancaParaModelo(banca).regraDeDeliberacao);
      fixture.componentInstance.regraChange.subscribe((regra) => {
        banca = bancaParaDocumento(banca, {
          ...bancaParaModelo(banca),
          regraDeDeliberacao: regra,
        });
        fixture.componentRef.setInput('regra', bancaParaModelo(banca).regraDeDeliberacao);
      });
      fixture.detectChanges();
      const input = fixture.nativeElement.querySelector(`#b-${campo}`) as HTMLInputElement;
      const digitar = (valor: string) => {
        input.value = valor;
        input.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      };
      for (const valor of ['2.5', 'abc', '-1']) {
        digitar(valor);
        expect(banca.regraDeDeliberacao?.[campo]).toBe(2);
        expect(entradas.temAlguma()).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toContain(`b-${campo}-erro`);
        expect(fixture.nativeElement.textContent).toContain('Informe um número inteiro válido.');
      }
      digitar('3');
      expect(entradas.temAlguma()).toBe(false);
      expect(banca.regraDeDeliberacao?.[campo]).toBe(3);
      digitar('');
      expect(banca.regraDeDeliberacao).not.toHaveProperty(campo);
      digitar('2.5');
      fixture.destroy();
      expect(entradas.temAlguma()).toBe(false);
    },
  );
  it('mantém a emissão de texto inválido no wizard de criação', async () => {
    await TestBed.configureTestingModule({
      imports: [RegraDeDeliberacaoComponent],
      providers: [fornecerVocabulariosDaRegra(), proverVocabulariosDaDeliberacao()],
    }).compileComponents();
    const fixture = TestBed.createComponent(RegraDeDeliberacaoComponent);
    const banca = {
      chave: 'b',
      tipoBancaCodigo: 'T',
      regraDeDeliberacao: {
        modo: ModoDaDeliberacao.COLEGIADA_COM_VOTACAO,
        integrantes: 3,
        suplentes: 2,
        quorum: 2,
      },
    };
    fixture.componentRef.setInput('idBase', 'b');
    fixture.componentRef.setInput('regra', bancaParaModelo(banca).regraDeDeliberacao);
    let emitido = '';
    fixture.componentInstance.regraChange.subscribe((regra) => {
      emitido = regra?.suplentes ?? '';
    });
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('#b-suplentes') as HTMLInputElement;
    input.value = '2.5';
    input.dispatchEvent(new Event('input'));
    expect(emitido).toBe('2.5');
  });
});
