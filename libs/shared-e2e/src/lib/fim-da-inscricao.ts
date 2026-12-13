import type { CertamePublicadoDto } from '@uniplus/shared-data/selecao';
import { API_URL } from './backend-real';

export async function fimDaInscricao(processoId: string): Promise<number> {
  const resposta = await fetch(`${API_URL}/api/selecao/certames/${processoId}`, {
    headers: { Accept: 'application/vnd.uniplus.certame.v1+json' },
  });
  const certame = (await resposta.json()) as CertamePublicadoDto;
  const fim = Date.parse(certame.periodo?.fim ?? '');
  if (Number.isNaN(fim)) {
    throw new Error(
      `O certame ${processoId} não publica o fim do período de inscrição (${resposta.status}).`,
    );
  }
  return fim;
}

export async function aguardarFimDaInscricao(processoId: string): Promise<void> {
  const falta = (await fimDaInscricao(processoId)) - Date.now() + 2_000;
  if (falta > 0) await new Promise((resolver) => setTimeout(resolver, falta));
}
