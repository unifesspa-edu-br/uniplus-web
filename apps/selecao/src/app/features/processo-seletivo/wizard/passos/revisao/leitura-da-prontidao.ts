import { acompanharLeitura } from '@uniplus/shared-ui/components';
import type { ProntidaoDaPublicacao } from './prontidao-da-publicacao.service';
import type { ConferenciaDaPublicacao } from './servicos/conferencia-da-publicacao.service';

export const TITULO_DA_FALHA_DA_PRONTIDAO = 'Não foi possível carregar o checklist de conformidade';

export function acompanharLeituraDaProntidao(
  prontidao: ProntidaoDaPublicacao,
  conferencia: ConferenciaDaPublicacao,
) {
  return acompanharLeitura({
    falha: prontidao.erro,
    pendente: prontidao.carregando,
    recarregar: () => void conferencia.atualizar(),
    destino: () => document.getElementById('revisao-estrutural-titulo'),
  });
}
