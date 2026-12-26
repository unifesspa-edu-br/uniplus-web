import type { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { DocumentoAvaliado } from './documentos-avaliados';
import {
  configurarOBloco,
  documento,
  DOCUMENTOS_E_OUTRA,
  entradasDoBloco,
  montarOBloco,
  naTela,
  nestaFase,
  nomes,
} from './documentos-da-inscricao.testing';
import { regrasNaOrdemDaTela, titulosNaOrdemDaLista } from './documentos-por-pessoa';
import { COMPOSICAO_FAMILIAR, daPessoa, TRES_PESSOAS } from './documentos-por-pessoa.testing';
import { CenarioDoEnvio } from './envio-do-documento.testing';
import type { FormularioDoCandidatoComponent } from './formulario-do-candidato';

/** A API traz os documentos pela exigência, com os de Caio e Marina antes do que não é de pessoa alguma. */
const COMO_A_API_TRAZ: readonly DocumentoAvaliado[] = [
  daPessoa('CPF', 'o3'),
  daPessoa('CPF', 'o2'),
  documento('Histórico escolar'),
  daPessoa('RG', 'o2'),
];
const COMO_A_TELA_MOSTRA = [
  'Histórico escolar',
  'CPF — Marina Exemplo',
  'RG — Marina Exemplo',
  'CPF — Caio Exemplo',
];

describe('a ordem dos documentos na tela, na lista do que falta e nas recusas', () => {
  let fixture: ComponentFixture<FormularioDoCandidatoComponent>;

  beforeEach(() => configurarOBloco());
  afterEach(() => fixture.nativeElement.remove());

  const montar = (documentos: readonly DocumentoAvaliado[]): HTMLElement => {
    fixture = montarOBloco(
      {
        ...entradasDoBloco(naTela(nestaFase(...documentos)), new CenarioDoEnvio().envio, null),
        inicial: { grupos: TRES_PESSOAS },
        exigirSecaoValida: true,
      },
      {
        ...DOCUMENTOS_E_OUTRA,
        coleta: { ...DOCUMENTOS_E_OUTRA.coleta, grupos: [COMPOSICAO_FAMILIAR] },
      },
    );
    const tela = fixture.nativeElement as HTMLElement;
    document.body.append(tela);
    return tela;
  };
  const listaDoQueFalta = (tela: HTMLElement): (string | undefined)[] => {
    [...tela.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Outra seção') && !b.closest('li'))
      ?.click();
    fixture.detectChanges();
    return [...tela.querySelectorAll('.alert li button')].map((b) => b.textContent?.trim());
  };

  it('os três seguem a ordem dos cartões, e não a da API', () => {
    const tela = montar(COMO_A_API_TRAZ);
    const dasRecusas = titulosNaOrdemDaLista(COMO_A_API_TRAZ, [COMPOSICAO_FAMILIAR], TRES_PESSOAS);

    expect(nomes(tela)).toEqual(COMO_A_TELA_MOSTRA);
    expect(listaDoQueFalta(tela)).toEqual(COMO_A_TELA_MOSTRA);
    expect([...dasRecusas.values()]).toEqual(COMO_A_TELA_MOSTRA);
  });

  it('a falta fica na posição do cartão que recebe o arquivo, e não na de quem o usa', () => {
    const usaODeMarina = daPessoa('Matrícula', 'o2', { exigenciaDeEnvioId: 'exigencia-RG' });
    const tela = montar([usaODeMarina, daPessoa('CPF', 'o2'), daPessoa('RG', 'o2')]);

    expect(listaDoQueFalta(tela)).toEqual(['CPF — Marina Exemplo', 'RG — Marina Exemplo']);
  });

  it('sem documento de pessoa, a ordem é a das regras', () => {
    const tela = montar([documento('B'), documento('A')]);

    expect(listaDoQueFalta(tela)).toEqual(['B', 'A']);
    expect(regrasNaOrdemDaTela({ semPessoa: [], pessoas: [] })).toEqual([]);
  });
});
