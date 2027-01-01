import { ligarRelogioControlado } from '@uniplus/shared-testing';
import { avancar, botaoComTexto, falhar, situacaoDaNovaTentativa } from '../nova-tentativa.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHAMADA,
  PROCESSO_ID,
  ROTA_DAS_CHAMADAS,
  ROTA_DA_VERSAO_PUBLICADA,
  conceder,
  montar,
  versaoPublicada,
  type Tela,
} from './chamadas.testing';
import { CONVOCADO } from './convocados-da-proposta.testing';
import { PublicarChamadaPage } from './publicar-chamada.page';

const ROTA_DA_PROPOSTA = `${ROTA_DAS_CHAMADAS}/proposta`;
const ROTA_DOS_CONVOCADOS = `${ROTA_DA_PROPOSTA}/convocados`;

const curso = (ofertaCursoId: string, nome: string) => ({
  curso: {
    ofertaCursoId,
    codigo: ofertaCursoId,
    nome,
    grau: 'Bacharelado',
    unidadeOfertante: 'Faculdade',
    cidade: 'Marabá',
    regimeDeTurno: 'Integral',
  },
  vagasOfertadas: 40,
  vagasSemCandidato: 39,
  convocados: [{ modalidadeCodigo: 'AC', modalidadeNome: 'Ampla', quantidade: 1 }],
});

const PROPOSTA = {
  numero: 2,
  atoDaClassificacaoId: 'ato',
  versaoConfiguracaoId: 'versao',
  resumoDaProposta: 'resumo-1',
  totalDeConvocados: 2,
  cursos: [curso('MED', 'Medicina'), curso('DIR', 'Direito')],
};

describe('a conferência dos convocados na troca de curso', () => {
  let tela: Tela<PublicarChamadaPage>;

  beforeEach(() => ligarRelogioControlado());
  afterEach(() => {
    vi.useRealTimers();
    tela.api.verify();
  });

  const botaoDeConferir = (cursoId: string) =>
    tela.host.querySelector<HTMLButtonElement>(`#ing-conferir-${cursoId}`);

  it('a primeira falha do curso novo não é anunciada como nova tentativa repetida', async () => {
    conceder('ingresso:convocacoes:consultar');
    tela = await montar(PublicarChamadaPage, { processoId: PROCESSO_ID, faseChave: 'MATRICULA' });
    await tela.responder(ROTA_DA_VERSAO_PUBLICADA, versaoPublicada());
    await tela.responder(ROTA_DAS_CHAMADAS, [CHAMADA]);
    await tela.responder(ROTA_DA_PROPOSTA, PROPOSTA);

    botaoDeConferir('MED')?.click();
    await avancar();
    falhar(tela.api.expectOne((pedido) => pedido.url === ROTA_DOS_CONVOCADOS));
    await avancar();

    botaoComTexto(tela, 'Tentar novamente').click();
    await avancar();
    const daAntiga = tela.api.expectOne((pedido) => pedido.url === ROTA_DOS_CONVOCADOS);

    botaoDeConferir('DIR')?.click();
    await avancar();
    if (!daAntiga.cancelled) falhar(daAntiga);
    await avancar();
    await tela.responder(ROTA_DOS_CONVOCADOS, {}, 500);
    await avancar();

    expect(tela.texto()).not.toContain('também falhou');
    expect(situacaoDaNovaTentativa(tela)).toBe('');

    botaoComTexto(tela, 'Tentar novamente').click();
    await avancar();
    await tela.responder(ROTA_DOS_CONVOCADOS, {
      resumoDaProposta: 'resumo-1',
      convocados: [CONVOCADO],
    });
    await avancar();
    await tela.responder(`${ROTA_DOS_CONVOCADOS}/vinculo-ativo`, {
      resumoDaProposta: 'resumo-1',
      convocados: [
        {
          numeroInscricao: '2027-000101',
          vinculoAtivo: { codigo: 'SEM_VINCULO', rotulo: 'Sem vínculo' },
        },
      ],
    });
    expect(tela.texto()).toContain('Helena de Teste');
  });
});
