import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TipoDeDecisaoDoDocumento as Tipo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { rotuloDaApi } from '../../../shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { ProcedimentoDoTipoComponent } from './procedimento-do-tipo.component';
import { tiposNaTela } from './procedimentos-na-tela';
import { regraDoCatalogo } from './procedimentos.testing';

const ID_DO_TIPO = 'procedimento-NOTA_DA_ETAPA';
const RECUSA_DO_TIPO = {
  tipoDeDecisao: Tipo.NOTA_DA_ETAPA,
  alvo: null,
  semLinha: true,
  recusa: { codigo: 'PROCEDIMENTO', mensagem: 'Corrija o procedimento.', pagina: null },
};

function montar(entradas: Record<string, unknown> = {}): HTMLElement {
  const fixture = TestBed.createComponent(ProcedimentoDoTipoComponent);
  document.body.appendChild(fixture.nativeElement);
  const padrao = {
    tipo: tiposNaTela([], [Tipo.NOTA_DA_ETAPA], rotuloDaApi)[0],
    idBase: 'procedimento',
    regrasDoCatalogo: [regraDoCatalogo('PROCEDIMENTO_RECURSO_RECORRECAO', 'Referência')],
    alvosOferecidos: [{ alvo: { itemDeAvaliacaoChave: 'argumentacao' }, rotulo: 'Argumentação' }],
    modo: 'edicao',
    semProcedimento: false,
  };
  for (const [nome, valor] of Object.entries({ ...padrao, ...entradas })) {
    fixture.componentRef.setInput(nome, valor);
  }
  fixture.detectChanges();
  TestBed.inject(ApplicationRef).tick();
  return fixture.nativeElement as HTMLElement;
}

const descricaoDe = (elemento: HTMLElement, seletor: string): string | null => {
  const controle = elemento.querySelector(seletor);
  expect(controle).not.toBeNull();
  return controle?.getAttribute('aria-describedby') ?? null;
};

describe('ProcedimentoDoTipoComponent: ids que descrevem os controles', () => {
  describe('o grupo do tipo de decisão', () => {
    it('não cita nada sem recusa ao tipo nem recusa ao período', () => {
      expect(descricaoDe(montar(), `#${ID_DO_TIPO}`)).toBeNull();
    });

    it('cita só a recusa ao período quando ela existe', () => {
      const elemento = montar({ idDaRecusaDaJanela: 'periodo-recusa' });
      expect(descricaoDe(elemento, `#${ID_DO_TIPO}`)).toBe('periodo-recusa');
    });

    it('cita a recusa ao tipo e depois a recusa ao período', () => {
      const elemento = montar({ idDaRecusaDaJanela: 'periodo-recusa', recusas: [RECUSA_DO_TIPO] });
      expect(descricaoDe(elemento, `#${ID_DO_TIPO}`)).toBe(`${ID_DO_TIPO}-recusa periodo-recusa`);
    });
  });

  describe('as opções de onde o procedimento vale', () => {
    it('não citam nada sem aviso nem recusa', () => {
      expect(descricaoDe(montar(), 'input[type=radio]')).toBeNull();
    });

    it('citam só o aviso de falta do procedimento', () => {
      const elemento = montar({ semProcedimento: true });
      expect(descricaoDe(elemento, 'input[type=radio]')).toBe(`${ID_DO_TIPO}-falta`);
    });

    it('citam o aviso de falta, a recusa ao tipo e a recusa ao período, nessa ordem', () => {
      const elemento = montar({
        semProcedimento: true,
        idDaRecusaDaJanela: 'periodo-recusa',
        recusas: [RECUSA_DO_TIPO],
      });
      expect(descricaoDe(elemento, 'input[type=radio]')).toBe(
        `${ID_DO_TIPO}-falta ${ID_DO_TIPO}-recusa periodo-recusa`,
      );
    });
  });
});
