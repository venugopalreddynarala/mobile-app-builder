import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { DinerError, createRequest, fetchSessionState, fetchTableInfo, joinSession, payOnline, placeOrder } from "./diner.server";

type Result<T> = { ok: true; data: T } | { ok: false; code: string };

async function run<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof DinerError) return { ok: false, code: error.message };
    console.error(error);
    return { ok: false, code: "UNKNOWN" };
  }
}

const qr = z.object({ slug: z.string().min(1).max(160), token: z.string().min(20).max(100) });
const session = z.object({ sessionId: z.uuid(), dinerToken: z.string().min(20).max(100) });

export const getTableInfo = createServerFn({ method: "GET" })
  .inputValidator((d) => qr.parse(d))
  .handler(({ data }) => run(() => fetchTableInfo(data.slug, data.token)));

export const joinTable = createServerFn({ method: "POST" })
  .inputValidator((d) => qr.extend({ pin: z.string().max(8) }).parse(d))
  .handler(({ data }) => run(() => joinSession(data.slug, data.token, data.pin)));

export const getDinerState = createServerFn({ method: "POST" })
  .inputValidator((d) => session.parse(d))
  .handler(({ data }) => run(() => fetchSessionState(data.sessionId, data.dinerToken)));

export const placeDinerOrder = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    session
      .extend({
        key: z.string().min(8).max(100),
        note: z.string().max(500),
        lines: z
          .array(
            z.object({
              menu_item_id: z.uuid(),
              variant_id: z.uuid().nullable(),
              addon_ids: z.array(z.uuid()).max(20),
              quantity: z.number().int().min(1).max(50),
              instructions: z.string().max(300),
            }),
          )
          .min(1)
          .max(50),
      })
      .parse(d),
  )
  .handler(({ data }) => run(() => placeOrder(data.sessionId, data.dinerToken, data.lines, data.key, data.note)));

export const requestService = createServerFn({ method: "POST" })
  .inputValidator((d) => session.extend({ type: z.enum(["waiter", "water", "bill"]) }).parse(d))
  .handler(({ data }) => run(() => createRequest(data.sessionId, data.dinerToken, data.type)));

export const payDinerOnline = createServerFn({ method: "POST" })
  .inputValidator((d) => session.extend({ channel: z.enum(["upi", "card", "netbanking", "wallet"]) }).parse(d))
  .handler(({ data }) => run(() => payOnline(data.sessionId, data.dinerToken, data.channel)));
