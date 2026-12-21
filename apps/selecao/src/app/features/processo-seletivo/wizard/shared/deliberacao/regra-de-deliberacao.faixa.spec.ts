import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { RegraDeDeliberacaoComponent } from './regra-de-deliberacao.component';
import {
  REGRA_COM_FAIXA,
  conferirDica,
  digitarEApagar,
  proverVocabulariosDaDeliberacao,
} from './regra-de-deliberacao.testing';
import { fornecerVocabulariosDaRegra } from './vocabularios-da-regra.testing';
import { umaRecusa } from '../configuracao-do-recurso/prazo-do-recurso.testing';

async function montarRegraComFaixaDeIntegrantes() {
  await TestBed.configureTestingModule({
    imports: [RegraDeDeliberacaoComponent],
    providers: [fornecerVocabulariosDaRegra(), proverVocabulariosDaDeliberacao()],
  }).compileComponents();
  const tela = TestBed.createComponent(RegraDeDeliberacaoComponent);
  tela.componentRef.setInput('idBase', 'banca');
  tela.componentRef.setInput('regra', REGRA_COM_FAIXA);
  return tela;
}

describe('Faixa de integrantes', () => {
  it('mostra a faixa e a associa ao campo', async () => {
    const tela = await montarRegraComFaixaDeIntegrantes();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    conferirDica(elemento, true);
    expect(elemento.querySelector('#banca-integrantes')?.getAttribute('aria-describedby')).toBe(
      'banca-integrantes-dica',
    );
  });

  it('mantém dica, erro e recusa nessa ordem quando a recusa será conferida novamente', async () => {
    const tela = await montarRegraComFaixaDeIntegrantes();
    tela.componentRef.setInput('erros', { integrantes: 'Informe titulares.' });
    tela.componentRef.setInput('recusas', { integrantes: [umaRecusa('integrantes', true)] });
    tela.detectChanges();
    const campo = (tela.nativeElement as HTMLElement).querySelector('#banca-integrantes');
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'banca-integrantes-dica banca-integrantes-erro banca-integrantes-recusas',
    );
  });

  it('retira a faixa ao digitar e não a recupera ao apagar', async () => {
    const tela = await montarRegraComFaixaDeIntegrantes();
    tela.componentInstance.regraChange.subscribe((regra) =>
      tela.componentRef.setInput('regra', regra),
    );
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    const campo = elemento.querySelector<HTMLInputElement>('#banca-integrantes');
    if (!campo) throw new Error('Campo de titulares ausente.');
    digitarEApagar(campo, () => {
      tela.detectChanges();
      expect(elemento.querySelector('#banca-integrantes-dica')).toBeNull();
    });
    expect(elemento.querySelector('#banca-integrantes-dica')).toBeNull();
  });
});
