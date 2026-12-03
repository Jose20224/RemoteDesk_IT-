import { z } from "zod";

/** El token QR es un secreto aleatorio de 128 bits codificado en hexadecimal. */
export const qrPayload = z.object({
  version: z.literal("1"),
  id: z.string().regex(/^\d{9}$/),
  token: z.string().regex(/^[a-f0-9]{32}$/),
  server: z.string().max(512).url().refine((value) => {
    try {
      const url = new URL(value);
      return (url.protocol === "ws:" || url.protocol === "wss:")
        && !url.username && !url.password && !url.hash;
    } catch {
      return false;
    }
  }),
}).strict();
export type QrPayload = z.infer<typeof qrPayload>;

export function parseQrUri(input: string): QrPayload {
  if (input.length > 1024) throw new Error("Código QR demasiado largo");
  const uri = new URL(input);
  if (uri.protocol !== "remotedeskit:" || uri.hostname !== "connect"
      || uri.pathname !== "" || uri.username || uri.password || uri.port || uri.hash) {
    throw new Error("Código QR no compatible");
  }
  const keys = [...uri.searchParams.keys()];
  if (keys.length !== 4 || new Set(keys).size !== 4
      || !["v", "id", "t", "s"].every(key => keys.includes(key))) {
    throw new Error("Parámetros QR inválidos");
  }
  return qrPayload.parse({
    version: uri.searchParams.get("v"), id: uri.searchParams.get("id"),
    token: uri.searchParams.get("t"), server: uri.searchParams.get("s"),
  });
}
