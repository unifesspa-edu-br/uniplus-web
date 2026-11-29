import { describe, expect, it } from 'vitest';
import { PRELIMINAR_DO_RECURSO, umRecursoDaEtapa } from '../../shared/etapa-do-cronograma.testing';
import { prefixoDoRecursoDaFase } from '../fase/ids-da-fase';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  AjudantesDaPublicacaoRecusada,
  daEtapa,
  daFase,
  doRecurso,
} from './cronograma-recusas-da-publicacao.testing';
import { AjudantesDeRecusasDasFases } from './cronograma-recusas-das-fases.testing';

const ETAPA = '01960000-0000-7000-0000-0000000000e1';
const RECURSO = '01960000-0000-7000-0000-0000000000f1';
const CODIGOS = ['nao_declarado', 'inexistente', 'de_outra_fase', 'obrigatorio'];
const MENSAGEM = 'Confira o formulário do recurso.';

describe('recusa do formulário do recurso pela publicação', () => {
  let tela: ContextoDoCronograma;
  let publicacao: AjudantesDaPublicacaoRecusada;
  usarCronograma((montada) => {
    tela = montada;
    publicacao = new AjudantesDaPublicacaoRecusada(montada);
  });

  function preparar(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    new AjudantesDeRecusasDasFases(tela).declararRegraDeRecurso();
    const etapa = tela.cronograma.etapas.at(0);
    etapa.controls.id.setValue(ETAPA);
    etapa.controls.produtos.setValue([PRELIMINAR_DO_RECURSO]);
    etapa.controls.recursos.setValue([umRecursoDaEtapa({ id: RECURSO })]);
    tela.expansao.abrirFases([0]);
    tela.expansao.abrirEtapas([0]);
    tela.expansao.abrirBloco(0, 'recursos');
    tela.detectar();
  }

  function descricao(id: string) {
    const campo = tela.nativo.querySelector(`#${id}`);
    const bloco = tela.nativo.querySelector(`#${id}-recusas`);
    return {
      invalido: campo?.getAttribute('aria-invalid'),
      descricao: campo?.getAttribute('aria-describedby'),
      texto: bloco?.querySelector('span')?.textContent,
      link: bloco?.querySelector('a')?.getAttribute('href'),
    };
  }

  function recusar(codigo: string): void {
    const dados = { code: codigo, message: MENSAGEM };
    publicacao.recusar(
      {
        field: 'fases[0].regraRecurso.formularioCodigo',
        ...dados,
        identificadores: [daFase('AVALIACAO')],
      },
      {
        field: 'etapas[0].recursos[0].formularioCodigo',
        ...dados,
        identificadores: [daEtapa(ETAPA), doRecurso(RECURSO)],
      },
    );
  }

  function conferir(id: string, codigo: string): void {
    expect(descricao(id)).toEqual({
      invalido: 'true',
      descricao: `${id}-ajuda ${id}-recusas`,
      texto: MENSAGEM,
      link: `https://erros.exemplo.unifesspa.edu.br/erros/${codigo}`,
    });
  }

  it.each(CODIGOS)('encaminha %s ao recurso indicado da fase e da etapa', (sufixo) => {
    preparar();
    const codigo = `uniplus.selecao.formulario_do_recurso.${sufixo}`;
    recusar(codigo);
    conferir(`${prefixoDoRecursoDaFase(ID_AVALIACAO)}-formulario`, codigo);
    conferir('cr-rec-0-0-formulario', codigo);
  });
});
