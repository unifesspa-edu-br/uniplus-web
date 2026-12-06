import {
  ConsequenciaDoDescumprimentoCodigo,
  ModoDeDeliberacao,
  PapelDaBancaCodigo,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { By } from '@angular/platform-browser';
import { conferirConsequenciaNaEdicaoEConsulta } from '../../shared/bancas/consequencia-da-ausencia.testing';
import { CatalogoDasConsequenciasDeIndeferimento } from '../cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { DocumentosDaFaseComponent } from './documentos/documentos-da-fase.component';

import { comRotulos } from '../../shared/deliberacao/vocabularios-da-regra.testing';
import { COLEGIADA, comRegra } from '../../shared/deliberacao/regra-de-deliberacao.testing';
import { usarFase, type ContextoDaFase } from './fase-passo.testing';
import { fase, ID_BANCA_HETERO } from './fase.testing';

const ID_DA_REGRA = 'fase-AVALIACAO-regra-banca-teste';
const SEM_CATEGORIAS = { tipoBancaId: ID_BANCA_HETERO, categoriasDocumentoIds: [] };

describe('FasePassoComponent', () => {
  let componente: ContextoDaFase['componente'];
  let store: ContextoDaFase['store'];
  let detectar: ContextoDaFase['detectar'];
  let nativo: ContextoDaFase['nativo'];
  let comCronograma: ContextoDaFase['comCronograma'];
  let elementoDaTela: ContextoDaFase['elementoDaTela'];

  usarFase((tela) => {
    ({ componente, store, detectar, nativo, comCronograma, elementoDaTela } = tela);
  });

  const campo = <T extends HTMLElement>(sufixo: string) =>
    nativo.querySelector<T>(`#${ID_DA_REGRA}-${sufixo}`);
  const escolher = (sufixo: string, valor: string) => {
    const select = campo<HTMLSelectElement>(sufixo);
    if (select === null) throw new Error(`Seletor ${sufixo} não está na tela.`);
    select.value = valor;
    select.dispatchEvent(new Event('change'));
    detectar();
  };
  const digitar = (sufixo: string, valor: string) => {
    const input = campo<HTMLInputElement>(sufixo);
    if (input === null) throw new Error(`Campo ${sufixo} não está na tela.`);
    input.value = valor;
    input.dispatchEvent(new Event('input'));
    detectar();
  };
  const regraDoRascunho = () =>
    store.draft().cronograma.fases[0].bancasRequeridas[0]?.regraDeDeliberacao;

  describe('regra de deliberação da banca requerida', () => {
    it('compartilha o catálogo de consequências com os documentos da fase', () => {
      comCronograma(fase({}));
      const documentos = elementoDaTela.query(By.directive(DocumentosDaFaseComponent));
      expect(documentos.injector.get(CatalogoDasConsequenciasDeIndeferimento)).toBe(
        elementoDaTela.injector.get(CatalogoDasConsequenciasDeIndeferimento),
      );
    });
    it('mostra a consequência da fase ao editar, suspender e consultar', () => {
      const valor = {
        codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
        rotulo: 'Rótulo preservado',
      };
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: null,
              consequenciaDaAusencia: valor,
            },
          ],
        }),
      );
      const seletor = () =>
        nativo.querySelector<HTMLSelectElement>('#fase-AVALIACAO-ausencia-banca-teste');
      conferirConsequenciaNaEdicaoEConsulta(store, detectar, nativo, seletor);
    });

    it('declara a banca sem regra, com o seletor de modo e nada mais', () => {
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: null,
            },
          ],
        }),
      );

      expect(campo<HTMLSelectElement>('modo')?.value).toBe('');
      expect(campo('integrantes')).toBeNull();
    });

    it('cria a regra ao escolher o modo e a completa campo a campo', () => {
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: null,
            },
          ],
        }),
      );

      escolher('modo', ModoDeDeliberacao.COLEGIADA_COM_VOTACAO);
      digitar('integrantes', '5');
      escolher('encerramento', 'PRESIDENCIA_NO_QUORUM');
      digitar('quorum', '3');
      escolher('criterio', 'MAIORIA_SIMPLES');
      escolher('desempate', 'VOTO_DA_PRESIDENCIA');
      digitar('suplentes', '2');

      expect(regraDoRascunho()).toEqual(comRotulos(COLEGIADA));
      expect(componente.erroDoCampo('bancasRequeridas.0.quorum')).toBeNull();
    });

    it('cobra sob o campo o que a regra ainda não tem, antes de gravar', () => {
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: comRegra({ criterio: '' }),
            },
          ],
        }),
      );

      expect(campo('criterio-erro')?.textContent).toContain('Escolha o critério');
      expect(campo('criterio')?.getAttribute('aria-invalid')).toBe('true');
      expect(campo('quorum-erro')).toBeNull();
    });

    it('volta a banca a sem regra ao escolher a opção de não declará-la', () => {
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: COLEGIADA,
            },
          ],
        }),
      );

      escolher('modo', '');

      expect(regraDoRascunho()).toBeNull();
      expect(campo('integrantes')).toBeNull();
    });

    it('preserva a votação ao declarar o ato individual', () => {
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: COLEGIADA,
            },
          ],
        }),
      );

      escolher('modo', ModoDeDeliberacao.ATO_INDIVIDUAL);
      digitar('integrantes', '1');
      digitar('suplentes', '0');

      expect(regraDoRascunho()).toEqual({
        ...COLEGIADA,
        modo: ModoDeDeliberacao.ATO_INDIVIDUAL,
        integrantes: '1',
        suplentes: '0',
        desempate: '',
        rotulos: { modo: { codigo: ModoDeDeliberacao.ATO_INDIVIDUAL, rotulo: 'Ato individual' } },
      });
      expect(campo('criterio')).not.toBeNull();
    });

    it('não aceita edição enquanto uma gravação corre', () => {
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: COLEGIADA,
            },
          ],
        }),
      );

      store.salvando.set(true);
      detectar();

      expect(campo<HTMLSelectElement>('modo')?.disabled).toBe(true);
      expect(campo<HTMLInputElement>('integrantes')?.disabled).toBe(true);
    });

    it('lê a regra em consulta como uma linha, sem campo nem seletor', () => {
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: comRotulos(COLEGIADA),
            },
          ],
        }),
      );
      store.remoteSnapshot.set({
        situacao: {
          codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
          rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        },
      } as unknown as ProcessoSeletivoDto);
      detectar();

      const leitura = (nativo.textContent ?? '').replace(/\s+/g, ' ');
      expect(leitura).toContain(
        '5 titulares, 2 suplentes; Colegiada, com votação; quórum 3; Maioria simples',
      );
      expect(campo('modo')).toBeNull();
    });

    it('lê em consulta a banca sem regra declarada como tal', () => {
      comCronograma(
        fase({
          bancasRequeridas: [
            {
              id: null,
              identificadorLocal: 'banca-teste',
              consequenciaDaAusencia: null,
              copiaDoTipo: null,
              ...SEM_CATEGORIAS,
              regraDeDeliberacao: null,
            },
          ],
        }),
      );
      store.remoteSnapshot.set({
        situacao: {
          codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
          rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        },
      } as unknown as ProcessoSeletivoDto);
      detectar();

      expect(nativo.textContent).toContain('Sem regra de deliberação declarada');
    });

    it('mostra a cópia e a posição de cada banca em consulta', () => {
      const copiaDoTipo = {
        rotulo: 'Tipo preservado',
        papel: { codigo: PapelDaBancaCodigo.AVALIA_O_MERITO, rotulo: 'Avalia' },
        exigeDuasOuMaisBancas: false,
        encerraRecursoNaPrimeiraInstancia: false,
      };
      const banca = {
        id: 'gravada',
        identificadorLocal: 'banca-gravada',
        consequenciaDaAusencia: null,
        copiaDoTipo,
        ...SEM_CATEGORIAS,
        regraDeDeliberacao: null,
      };
      comCronograma(
        fase({
          bancasRequeridas: [banca, { ...banca, id: 'outra', identificadorLocal: 'banca-outra' }],
        }),
      );
      store.remoteSnapshot.set({
        situacao: {
          codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
          rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        },
      } as unknown as ProcessoSeletivoDto);
      detectar();

      expect(nativo.textContent).toContain('Tipo preservado 1');
      expect(nativo.textContent).toContain('Tipo preservado 2');
      expect(nativo.querySelector('sel-bancas-da-fase')?.textContent).not.toContain(
        'Heteroidentificação',
      );
    });
  });
});
