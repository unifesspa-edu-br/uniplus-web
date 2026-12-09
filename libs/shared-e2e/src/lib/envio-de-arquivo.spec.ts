import { afterEach, describe, expect, it, vi } from 'vitest';
import { enviarPelaUrlAssinada } from './envio-de-arquivo';

afterEach(() => vi.unstubAllGlobals());

describe('enviarPelaUrlAssinada', () => {
  it('recusa redirecionamento sem segui-lo e informa o status', async () => {
    const fetchSimulado = vi.fn().mockResolvedValue(new Response(null, { status: 302 }));
    vi.stubGlobal('fetch', fetchSimulado);
    await expect(
      enviarPelaUrlAssinada('http://localhost/upload', 'application/pdf', Buffer.from('x')),
    ).rejects.toMatchObject({ status: 302 });
    expect(fetchSimulado).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ redirect: 'manual' }),
    );
  });

  it('recusa resposta sem ETag', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 200 })));
    await expect(
      enviarPelaUrlAssinada('http://localhost/upload', 'application/pdf', Buffer.from('x')),
    ).rejects.toThrow('ETag');
  });
});
