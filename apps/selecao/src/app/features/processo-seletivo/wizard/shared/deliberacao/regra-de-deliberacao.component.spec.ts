import { ModoDeDeliberacao } from '@uniplus/shared-data/selecao';
import { proverVocabulariosDaDeliberacao } from './regra-de-deliberacao.testing';
import { MODOS, CRITERIOS, ENCERRAMENTOS } from './regra-de-deliberacao.testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import type { RegraDeDeliberacaoDaBanca } from '../../modelos/deliberacao.models';
import { umaRecusa } from '../configuracao-do-recurso/prazo-do-recurso.testing';
import type { RecusaOrdenada } from '../recusas/ordem-das-recusas';
import type { CampoDaBanca } from './recusas-da-regra';
import { RegraDeDeliberacaoComponent } from './regra-de-deliberacao.component';
import { ATO_INDIVIDUAL, COLEGIADA, comRegra } from './regra-de-deliberacao.testing';
import { fornecerVocabulariosDaRegra } from './vocabularios-da-regra.testing';

const ID = 'banca';

const recusaDe = (campo: CampoDaBanca, mensagem: string, aConferir = false): RecusaOrdenada => ({
  ...umaRecusa(campo, aConferir),
  codigo: `uniplus.selecao.banca.${campo}`,
  mensagem,
});

describe('RegraDeDeliberacaoComponent', () => {
  let fixture: ComponentFixture<RegraDeDeliberacaoComponent>;
  let emitidas: (RegraDeDeliberacaoDaBanca | null)[];

  const nativo = () => fixture.nativeElement as HTMLElement;
  const controle = <T extends HTMLElement>(campo: string): T | null =>
    nativo().querySelector<T>(`#${ID}-${campo}`);
  const exibe = (
    regra: RegraDeDeliberacaoDaBanca | null,
    extras: { erros?: unknown; recusas?: unknown; desabilitada?: boolean } = {},
  ) => {
    fixture.componentRef.setInput('regra', regra);
    if (extras.erros) fixture.componentRef.setInput('erros', extras.erros);
    if (extras.recusas) fixture.componentRef.setInput('recusas', extras.recusas);
    if (extras.desabilitada) fixture.componentRef.setInput('desabilitada', true);
    fixture.detectChanges();
  };
  const escolher = (campo: string, valor: string) => {
    const select = controle<HTMLSelectElement>(campo);
    if (select === null) throw new Error(`Seletor ${campo} não está na tela.`);
    select.value = valor;
    select.dispatchEvent(new Event('change'));
  };
  const digitar = (campo: string, valor: string) => {
    const input = controle<HTMLInputElement>(campo);
    if (input === null) throw new Error(`Campo ${campo} não está na tela.`);
    input.value = valor;
    input.dispatchEvent(new Event('input'));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [fornecerVocabulariosDaRegra(), proverVocabulariosDaDeliberacao()],
      imports: [RegraDeDeliberacaoComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(RegraDeDeliberacaoComponent);
    fixture.componentRef.setInput('idBase', ID);
    emitidas = [];
    fixture.componentInstance.regraChange.subscribe((regra) => emitidas.push(regra));
  });

  it('mostra o modo lido que não consta das opções', () => {
    const codigo = 'modoNovo' as ModoDeDeliberacao;
    exibe(comRegra({ modo: codigo, rotulos: { modo: { codigo, rotulo: 'Modo novo' } } }));
    const seletor = controle<HTMLSelectElement>('modo');
    expect(seletor?.value).toBe(codigo);
    expect(seletor?.selectedOptions[0].textContent?.trim()).toBe('Modo novo');
    expect(controle('integrantes')).toBeNull();
    expect(controle('quorum')).toBeNull();
    expect(nativo().querySelector('fieldset')).toBeNull();
    expect(nativo().querySelector('button')).toBeNull();
    expect(nativo().textContent).toContain('Escolha novamente a regra de deliberação.');
  });

  it('mostra no modo a recusa de um campo oculto pelo modo desconhecido', () => {
    const modo = 'modoNovo' as ModoDeDeliberacao;
    exibe(comRegra({ modo }), { recusas: { quorum: [recusaDe('quorum', 'Confira o quórum.')] } });

    expect(controle('quorum')).toBeNull();
    expect(controle('modo-recusas')?.textContent).toContain('Confira o quórum.');
    expect(controle('modo')?.getAttribute('aria-describedby')).toBe(`${ID}-modo-recusas`);
  });

  describe('sem regra declarada', () => {
    beforeEach(() => exibe(null));

    it('mostra só o modo, com a opção de não declarar regra escolhida', () => {
      expect(controle<HTMLSelectElement>('modo')?.value).toBe('');
      expect(controle('integrantes')).toBeNull();
      expect(controle('criterio')).toBeNull();
    });

    it('oferece a deliberação colegiada e o ato individual', () => {
      const opcoes = Array.from(controle<HTMLSelectElement>('modo')?.options ?? []).map((opcao) =>
        opcao.textContent?.trim(),
      );

      expect(opcoes).toEqual(['Sem regra declarada', 'Colegiada, com votação', 'Ato individual']);
    });

    it('cria a regra do modo escolhido, com os campos ainda em branco', () => {
      escolher('modo', MODOS.colegiadaComVotacao.codigo);

      expect(emitidas).toEqual([
        expect.objectContaining({
          modo: MODOS.colegiadaComVotacao.codigo,
          integrantes: '',
          suplentes: '0',
        }),
      ]);
    });
  });

  describe('colegiada', () => {
    beforeEach(() => exibe(COLEGIADA));

    it('mostra composição, encerramento, quórum, critério e desempate', () => {
      for (const campo of [
        'integrantes',
        'suplentes',
        'encerramento',
        'quorum',
        'criterio',
        'desempate',
      ]) {
        expect(controle(campo), campo).not.toBeNull();
      }
      expect(controle('semUnanimidade')).toBeNull();
      expect(controle<HTMLInputElement>('integrantes')?.value).toBe('5');
      expect(controle<HTMLSelectElement>('criterio')?.value).toBe('MAIORIA_SIMPLES');
    });

    it('devolve a regra com o campo digitado', () => {
      digitar('integrantes', '7');

      expect(emitidas.at(-1)).toEqual(comRegra({ integrantes: '7' }));
    });

    it('troca de critério e já tira o desempate que ele não admite', () => {
      escolher('criterio', 'UNANIMIDADE');

      expect(emitidas.at(-1)).toMatchObject({
        criterio: CRITERIOS.unanimidade.codigo,
        desempate: '',
      });
    });

    it('volta a banca ao estado sem regra', () => {
      escolher('modo', '');

      expect(emitidas).toEqual([null]);
    });

    it('passa ao ato individual preservando a votação', () => {
      escolher('modo', MODOS.atoIndividual.codigo);

      expect(emitidas.at(-1)).toMatchObject({
        modo: MODOS.atoIndividual.codigo,
        criterio: CRITERIOS.maioriaSimples.codigo,
        quorum: '3',
      });
    });

    it('pede o resultado sem unanimidade só no critério que o admite', () => {
      exibe(comRegra({ criterio: CRITERIOS.unanimidade.codigo, desempate: '' }));

      expect(controle('semUnanimidade')).not.toBeNull();
      expect(controle('desempate')).toBeNull();
    });

    it('não pede desempate nem resultado sem unanimidade de um só integrante', () => {
      exibe(comRegra({ integrantes: '1' }));

      expect(controle('desempate')).toBeNull();
      expect(controle('semUnanimidade')).toBeNull();
    });
  });

  describe('quórum que acompanha os integrantes', () => {
    beforeEach(() =>
      exibe(comRegra({ encerramento: ENCERRAMENTOS.todosOsTitulares.codigo, quorum: '5' })),
    );

    it('não deixa digitar o quórum e explica por quê', () => {
      expect(controle<HTMLInputElement>('quorum')?.readOnly).toBe(true);
      expect(controle('quorum-dica')?.textContent).toContain('o quórum é o número de integrantes');
      expect(controle('quorum')?.getAttribute('aria-describedby')).toBe(`${ID}-quorum-dica`);
    });
  });

  describe('ato individual', () => {
    beforeEach(() => exibe(ATO_INDIVIDUAL));

    it('mostra os campos de votação do recurso com legenda', () => {
      expect(controle('integrantes')).not.toBeNull();
      expect(controle('quorum')).not.toBeNull();
      expect(controle('criterio')).not.toBeNull();
      expect(nativo().querySelector('legend')?.textContent).toContain(
        'Votação usada quando esta banca julga recurso',
      );
    });

    it('retira a votação, anuncia e devolve o foco ao seletor de modo', () => {
      exibe(comRegra({ modo: MODOS.atoIndividual.codigo }));
      document.body.appendChild(nativo());
      const botao = Array.from(nativo().querySelectorAll('button')).find((item) =>
        item.textContent?.includes('Retirar a votação do recurso'),
      );
      botao?.click();
      fixture.detectChanges();

      expect(emitidas.at(-1)).toEqual(
        comRegra({
          modo: MODOS.atoIndividual.codigo,
          quorum: '',
          criterio: '',
          encerramento: '',
          desempate: '',
          semUnanimidade: '',
        }),
      );
      expect(nativo().querySelector('[role="status"]')?.textContent).toContain(
        'Votação do recurso retirada.',
      );
      expect(document.activeElement).toBe(controle('modo'));
      nativo().remove();
    });
  });

  describe('recusas', () => {
    const erros: Partial<Record<CampoDaBanca, string>> = {
      quorum: 'O quórum precisa ficar entre 1 e o número de integrantes.',
      regra: 'Declare a regra de deliberação da banca para publicar.',
    };

    it('mostra a recusa sob o campo, ligada a ele para o leitor de tela', () => {
      exibe(COLEGIADA, { erros });

      const alerta = controle(`quorum-erro`);
      expect(alerta?.textContent).toContain('entre 1 e o número de integrantes');
      expect(alerta?.getAttribute('role')).toBe('alert');
      expect(controle('quorum')?.getAttribute('aria-invalid')).toBe('true');
      expect(controle('quorum')?.getAttribute('aria-describedby')).toBe(`${ID}-quorum-erro`);
      expect(controle('criterio')?.getAttribute('aria-invalid')).toBeNull();
    });

    it('mostra a recusa da regra inteira sob o modo', () => {
      exibe(null, { erros });

      expect(controle('modo-erro')?.textContent).toContain('Declare a regra de deliberação');
      expect(controle('modo')?.getAttribute('aria-invalid')).toBe('true');
      expect(controle('modo')?.getAttribute('aria-describedby')).toBe(`${ID}-modo-erro`);
    });
  });

  describe('recusas do servidor', () => {
    const doQuorum = recusaDe(
      'quorum',
      'O quórum precisa ficar entre 1 e o número de integrantes.',
    );

    it('mostra a recusa sob o campo e liga o campo a ela', () => {
      exibe(COLEGIADA, { recusas: { quorum: [doQuorum] } });

      expect(controle('quorum-recusas')?.textContent).toContain(
        'entre 1 e o número de integrantes',
      );
      expect(controle('quorum-recusas')?.textContent).not.toContain(doQuorum.codigo);
      expect(controle('quorum')?.getAttribute('aria-invalid')).toBe('true');
      expect(controle('quorum')?.getAttribute('aria-describedby')).toBe(`${ID}-quorum-recusas`);
      expect(controle('criterio')?.getAttribute('aria-invalid')).toBeNull();
      expect(controle('criterio-recusas')).toBeNull();
    });

    it('descreve o campo pela dica e pela recusa do servidor, que vale no lugar do erro da conferência', () => {
      exibe(comRegra({ encerramento: ENCERRAMENTOS.todosOsTitulares.codigo, quorum: '5' }), {
        erros: { quorum: 'Confira o quórum.' },
        recusas: { quorum: [doQuorum] },
      });

      expect(controle('quorum')?.getAttribute('aria-describedby')).toBe(
        `${ID}-quorum-dica ${ID}-quorum-recusas`,
      );
    });

    it('a recusa a conferir de novo fica à vista com a nota e não marca o campo como inválido', () => {
      exibe(COLEGIADA, { recusas: { quorum: [{ ...doQuorum, aConferir: true }] } });

      expect(controle('quorum-recusas')?.textContent).toContain('conferida de novo');
      expect(controle('quorum')?.hasAttribute('aria-invalid')).toBe(false);
      expect(controle('quorum')?.getAttribute('aria-describedby')).toBe(`${ID}-quorum-recusas`);
    });

    it('mostra sob o modo a recusa do campo que a tela não mostra agora', () => {
      exibe(COLEGIADA, { recusas: { semUnanimidade: [recusaDe('semUnanimidade', 'Escolha.')] } });

      expect(controle('semUnanimidade')).toBeNull();
      expect(controle('modo-recusas')?.textContent).toContain('Escolha.');
      expect(controle('modo')?.getAttribute('aria-invalid')).toBe('true');
      expect(controle('modo')?.getAttribute('aria-describedby')).toBe(`${ID}-modo-recusas`);
    });

    it('mostra sob o modo a recusa da regra inteira, junto das dos campos escondidos', () => {
      const daRegra = recusaDe('regra', 'Declare a regra de deliberação da banca.');
      exibe(null, { recusas: { regra: [daRegra], criterio: [recusaDe('criterio', 'Escolha.')] } });

      const sobOModo = controle('modo-recusas')?.textContent ?? '';
      expect(sobOModo).toContain('Declare a regra de deliberação');
      expect(sobOModo).toContain('Escolha.');
    });

    it('não duplica sob o modo a recusa do campo que a tela mostra', () => {
      exibe(COLEGIADA, { recusas: { quorum: [doQuorum] } });

      expect(controle('modo-recusas')).toBeNull();
      expect(controle('modo')?.hasAttribute('aria-invalid')).toBe(false);
    });

    it('a recusa só do servidor não aparece como erro da conferência local', () => {
      exibe(COLEGIADA, { recusas: { quorum: [doQuorum] } });

      expect(controle('quorum-erro')).toBeNull();
    });
  });

  it('não aceita edição quando desabilitada', () => {
    exibe(COLEGIADA, { desabilitada: true });

    for (const campo of [
      'modo',
      'integrantes',
      'suplentes',
      'encerramento',
      'quorum',
      'criterio',
    ]) {
      expect(controle<HTMLInputElement>(campo)?.disabled, campo).toBe(true);
    }
  });
});
