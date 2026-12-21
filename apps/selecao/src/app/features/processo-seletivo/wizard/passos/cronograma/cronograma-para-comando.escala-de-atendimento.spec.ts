import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { etapaDoServidor } from '../../shared/cronograma-do-servidor.testing';
import { etapasDe } from '../../shared/hidratacao';
import { dtoComCronograma } from '../../shared/hidratacao.testing';
import { etapaDoFormulario, grupoDaEtapa } from './cronograma-form';
import { comoComandoDeEtapa } from './cronograma-para-comando';
import { ItensDeAvaliacaoDaEtapaComponent } from './itens-de-avaliacao-da-etapa.component';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO } from './cronograma.testing';

const etapa = () =>
  etapasDe(
    dtoComCronograma({
      etapas: [
        etapaDoServidor({
          avaliacao: {
            escalaDeAtendimento: [
              { chave: 'atendeu', ordem: 1, rotulo: 'Atendeu', fracao: 1 },
              { chave: 'parcial', ordem: 2, rotulo: 'Parcial', fracao: 0.5 },
            ],
          },
        }),
      ],
    }),
  )[0];

describe('chaves dos níveis de atendimento', () => {
  it('lê as chaves dos dois níveis', () => {
    expect(etapa().escalaDeAtendimento).toMatchObject([{ chave: 'atendeu' }, { chave: 'parcial' }]);
  });
  it('envia as chaves dos dois níveis', () => {
    expect(comoComandoDeEtapa(etapa()).escalaDeAtendimento).toMatchObject([
      { chave: 'atendeu' },
      { chave: 'parcial' },
    ]);
  });
  it('omite a chave de um nível novo', () => {
    const nova = { ...etapa(), escalaDeAtendimento: [{ rotulo: 'Novo', percentual: '50' }] };
    expect(comoComandoDeEtapa(nova).escalaDeAtendimento?.[0]).not.toHaveProperty('chave');
  });
  describe('edição no formulário', () => {
    let tela: ContextoDoCronograma;
    usarCronograma((contexto) => {
      tela = contexto;
    });

    it.each([
      ['rotulo', 'Editado'],
      ['percentual', '75'],
    ])('mantém a chave ao editar %s', (campo, valor) => {
      tela.comFases(ID_AVALIACAO);
      tela.comEtapasEmFases(['AVALIACAO']);
      tela.expansao.alternarFase(0);
      tela.expansao.alternarEtapa(0);
      const grupo = tela.cronograma.etapas.at(0);
      grupo.controls.escalaDeAtendimento.setValue(
        grupoDaEtapa(etapa()).controls.escalaDeAtendimento.value,
      );
      tela.detectar();
      const editor = tela.elementoDaTela.query(
        By.directive(ItensDeAvaliacaoDaEtapaComponent),
      ).componentInstance;
      editor.editarNivel(0, { [campo]: valor });
      expect(comoComandoDeEtapa(etapaDoFormulario(grupo)).escalaDeAtendimento?.[0]).toMatchObject({
        chave: 'atendeu',
      });
    });
  });
});
