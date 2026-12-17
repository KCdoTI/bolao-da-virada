import { getStore } from "../server/store.js";
import { hashToken, HttpError } from "../server/poolService.js";
import { obterCotasPagas } from "../src/utils/lotteryEngine.js";

export default async function handler(req: any, res: any) {
  res.setHeader("Cache-Control", "no-store");
  try {
    const store = await getStore();
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(
      req.headers.authorization || "",
    )?.[1];

    if (req.method === "GET") {
      const receiptId = String(req.query.id || "");
      let poolId = "";

      if (token) {
        const row = await store.get(hashToken(token), true);
        if (!row) throw new HttpError(403, "Acesso inválido.");
        poolId = row.id;
      } else {
        const slug = String(req.query.slug || "");
        const cotaToken = String(req.query.cota || "");
        if (!slug || !cotaToken) {
          throw new HttpError(401, "Acesso autenticado necessário.");
        }
        const row = await store.get(slug, false);
        if (!row) throw new HttpError(404, "Bolão não encontrado.");
        const own = row.payload.participantes.find(
          (p) => p.token_acesso === cotaToken,
        );
        if (!own || obterCotasPagas(own) <= 0) {
          throw new HttpError(
            403,
            "Comprovantes disponíveis apenas para participantes com pagamento confirmado.",
          );
        }
        poolId = row.id;
      }

      const data = await store.getReceipt(receiptId, poolId);
      if (!data) throw new HttpError(404, "Comprovante não encontrado.");
      return res.status(200).json({ data });
    }

    if (!token) throw new HttpError(401, "Acesso do organizador necessário.");
    const row = await store.get(hashToken(token), true);
    if (!row) throw new HttpError(403, "Acesso inválido.");

    if (req.method !== "POST")
      throw new HttpError(405, "Método não permitido.");

    const isGeral = req.body?.tipo === "geral";
    if (!isGeral && (row.payload.bolao.fechado_em || row.payload.bolao.resultado))
      throw new HttpError(409, "Bolão já lacrado ou apurado.");

    if (
      !String(req.headers["content-type"] || "").startsWith("application/json")
    )
      throw new HttpError(415, "Envie JSON.");
    const data = req.body?.data;
    if (typeof data !== "string" || data.length > 2800000)
      throw new HttpError(413, "Use uma foto de até 2 MB.");
    const match =
      /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
    if (!match) throw new HttpError(400, "Formato de imagem inválido.");
    const bytes = Buffer.from(match[2], "base64");
    if (
      bytes.length > 2 * 1024 * 1024 ||
      !(
        (match[1] === "jpeg" &&
          bytes[0] === 255 &&
          bytes[1] === 216 &&
          bytes[2] === 255) ||
        (match[1] === "png" &&
          bytes
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) ||
        (match[1] === "webp" &&
          bytes.toString("ascii", 0, 4) === "RIFF" &&
          bytes.toString("ascii", 8, 12) === "WEBP")
      )
    )
      throw new HttpError(400, "Arquivo de imagem inválido.");
    const id = hashToken(row.id + data);
    await store.putReceipt(id, row.id, data);
    return res.status(201).json({ url: "receipt:" + id });
  } catch (e) {
    return res
      .status(e instanceof HttpError ? e.status : 503)
      .json({
        error:
          e instanceof HttpError
            ? e.message
            : "Não foi possível guardar o comprovante.",
      });
  }
}
