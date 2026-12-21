import { describe, expect, it } from 'vitest';

import { prefixoDoRecursoDaFase } from '../fase/ids-da-fase';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  AjudantesDeRecusasDasFases,
  type ErroDaFase,
  REGRA_DO_RECURSO,
} from './cronograma-recusas-das-fases.testing';

const PREFIXO = 'fases[0].regraRecurso';
const PARAMETROS = prefixoDoRecursoDaFase(ID_AVALIACAO);
const recusaDoRecurso = (campo: string): ErroDaFase => ({
  field: `${PREFIXO}${campo}`,
  code: 'uniplus.selecao.configuracao_do_recurso_da_fase.prazo_nao_positivo',
  message: `Recusa de ${campo || 'regra'}.`,
});

describe('CronogramaPassoComponent: recusas da regra de recurso', () => {
  let tela: ContextoDoCronograma;
  let ajudantes: AjudantesDeRecusasDasFases;

  usarCronograma((contexto) => {
    tela = contexto;
    ajudantes = new AjudantesDeRecusasDasFases(contexto);
  });

  async function recusar(...erros: ErroDaFase[]): Promise<void> {
    tela.comFases(ID_AVALIACAO);
    tela.comUmaEtapa();
    ajudantes.declararRegraDeRecurso(REGRA_DO_RECURSO);
    await ajudantes.recusarFases(erros);
    await tela.proximoPasso();
    tela.detectar();
  }

  function conferirRecusa(identificador: string, campo: string): void {
    const elemento = tela.nativo.querySelector(`#${identificador}`);
    expect(elemento).not.toBeNull();
    expect(tela.expansao.faseExpandida(0)).toBe(true);
    expect(elemento?.getAttribute('aria-invalid')).toBe('true');
    const descrito = elemento?.closest('[role="radiogroup"]') ?? elemento;
    const descricoes = descrito?.getAttribute('aria-describedby')?.split(' ') ?? [];
    const textos = descricoes
      .map((id) => tela.nativo.querySelector(`[id="${id}"]`)?.textContent)
      .join(' ');
    expect(textos).toContain(`Recusa de ${campo}.`);
    expect(textos).toContain(recusaDoRecurso(campo).code);
    expect(elemento?.contains(document.activeElement)).toBe(false);
  }

  it.each([
    ['.prazoValor', `${PARAMETROS}-prazo-interposicao-valor`],
    ['.regraCodigo', 'fase-AVALIACAO-regra'],
    ['.atoAncoraCodigo', 'fase-AVALIACAO-ancora'],
    ['.admiteInstanciaSuperior', `${PARAMETROS}-superior-nao`],
    ['.prazoUnidade', `${PARAMETROS}-prazo-interposicao-unidade`],
    ['.efeitoSuspensivo', `${PARAMETROS}-efeito-grupo`],
    ['.quemPodeRecorrer', `${PARAMETROS}-quem-pode-recorrer-grupo`],
    ['.guardaDaVaga', `${PARAMETROS}-guarda-grupo`],
  ])('abre a fase e mostra a recusa de %s sem focar o campo', async (campo, identificador) => {
    await recusar(recusaDoRecurso(campo));
    conferirRecusa(identificador, campo);
  });

  it.each(['', '.prazoSegundaInstanciaValor'])(
    'mostra a recusa de %s sem focar o bloco quando não há campo',
    async (campo) => {
      await recusar(recusaDoRecurso(campo));
      const bloco = tela.nativo.querySelector('#fase-AVALIACAO-recurso-recusa');
      expect(tela.expansao.faseExpandida(0)).toBe(true);
      expect(bloco?.textContent).toContain(`Recusa de ${campo || 'regra'}.`);
      expect(bloco?.textContent).toContain(recusaDoRecurso(campo).code);
      expect(document.activeElement).not.toBe(bloco);
    },
  );
});
