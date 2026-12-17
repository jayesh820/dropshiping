import "server-only";
import {
  createHash,
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";
import { prisma } from "@/lib/prisma";

export const enabled = () => process.env.CJ_ENABLED === "true";
export class CjError extends Error {}
export function issue(e: unknown) {
  return e instanceof CjError
    ? e.message
    : "CJ sync failed. Check configuration, migration and network.";
}
type Tokens = {
  accessToken: string;
  refreshToken: string;
  accessTokenExpiryDate: string;
  refreshTokenExpiryDate: string;
};
function seal(key: Buffer, tokens: Tokens) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([
    cipher.update(JSON.stringify(tokens)),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}
function open(key: Buffer, text: string): Tokens {
  const b = Buffer.from(text, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  decipher.setAuthTag(b.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([
      decipher.update(b.subarray(28)),
      decipher.final(),
    ]).toString(),
  );
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
async function request<T>(
  path: string,
  body?: object,
  token?: string,
  method = body ? "POST" : "GET",
) {
  const response = await fetch(
    "https://developers.cjdropshipping.com/api2.0/v1/" + path,
    {
      method,
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      redirect: "error",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { "CJ-Access-Token": token } : {}),
      },
      signal: AbortSignal.timeout(10000),
    },
  );
  if (response.status === 429) throw new CjError("CJ rate limit. Retry later.");
  if (!response.ok) throw new CjError("CJ HTTP " + response.status);
  const r = await response.json();
  if (r.result !== true || r.code !== 200)
    throw new CjError("CJ code " + Number(r.code));
  return r.data as T;
}

// Serialize token rotations and reserve one API slot across all server instances.
async function token(invalid?: string) {
  const apiKey = process.env.CJ_API_KEY;
  if (!enabled() || !apiKey)
    throw new CjError("Configure CJ credentials first.");
  const key = createHash("sha256")
    .update("token:" + apiKey)
    .digest();
  const account = createHash("sha256")
    .update("account:" + apiKey)
    .digest("hex");
  const slot = await prisma.$transaction(
    async (tx) => {
      await tx.cjSession.upsert({
        where: { account },
        create: { account, payload: "", nextCall: new Date() },
        update: { account },
      });
      const [row] = await tx.$queryRaw<
        { payload: string; nextCall: Date }[]
      >`SELECT payload,"nextCall" FROM cj_sessions WHERE account=${account} FOR UPDATE`;
      let t = row.payload ? open(key, row.payload) : null;
      let at = Math.max(Date.now(), row.nextCall.getTime());
      if (at > Date.now() + 12000) throw new CjError("CJ busy. Retry later.");
      if (
        !t ||
        t.accessToken === invalid ||
        !(Date.parse(t.accessTokenExpiryDate) > Date.now() + 120000)
      ) {
        await wait(at - Date.now());
        if (
          t?.refreshToken &&
          Date.parse(t.refreshTokenExpiryDate) > Date.now() + 60000
        ) {
          try {
            t = await request<Tokens>("authentication/refreshAccessToken", {
              refreshToken: t.refreshToken,
            });
          } catch (e) {
            if (!(e instanceof CjError && e.message === "CJ code 1600003"))
              throw e;
            await wait(1100);
            t = null;
          }
        } else t = null;
        t ??= await request<Tokens>("authentication/getAccessToken", {
          apiKey,
        });
        if (
          !t?.accessToken ||
          !(Date.parse(t.accessTokenExpiryDate) > Date.now())
        )
          throw new CjError("Invalid CJ session");
        at = Date.now() + 1100;
      }
      await tx.cjSession.update({
        where: { account },
        data: { payload: seal(key, t), nextCall: new Date(at + 1100) },
      });
      return { access: t.accessToken, at };
    },
    { timeout: 38000, maxWait: 12000 },
  );
  await wait(slot.at - Date.now());
  return slot.access;
}
export async function cj<T>(
  path: string,
  body?: object,
  method?: string,
): Promise<T> {
  let invalid: string | undefined;
  for (let i = 0; i < 3; i++) {
    const access = await token(invalid);
    try {
      return await request<T>(path, body, access, method);
    } catch (e) {
      if (!(e instanceof CjError) || i === 2) throw e;
      if (["CJ code 1600001", "CJ HTTP 401"].includes(e.message))
        invalid = access;
      else if (
        ["CJ code 1600200", "CJ rate limit. Retry later."].includes(e.message)
      )
        await wait(2000 * (i + 1));
      else throw e;
    }
  }
  throw new CjError("CJ unavailable");
}
export type Line = { vid: string; quantity: number };
export async function freight(origin: string, products: Line[], zip?: string) {
  const quotes = await cj<
    { logisticName: string; logisticPrice: number; logisticAging: string }[]
  >("logistic/freightCalculate", {
    startCountryCode: origin,
    endCountryCode: "IN",
    products,
    ...(zip ? { zip } : {}),
  });
  if (!Array.isArray(quotes)) throw new CjError("Invalid freight response");
  return quotes
    .filter(
      (q) =>
        typeof q.logisticName === "string" &&
        q.logisticName &&
        Number.isFinite(+q.logisticPrice) &&
        +q.logisticPrice >= 0,
    )
    .map((q) => ({
      carrier: q.logisticName,
      usd: +q.logisticPrice,
      days: String(q.logisticAging || ""),
    }))
    .sort((a, b) => a.usd - b.usd);
}
