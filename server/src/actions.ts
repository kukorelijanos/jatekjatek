import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

// Három mentési hely (id = 1..3), mindegyik a teljes, verziózott játékállapotot
// tárolja JSON-ként. A szimuláció a kliensen fut; a szerver a tartós mentés.
const slotSchema = z.number().int().min(1).max(3);

const slotSummary = z.object({
  slot: z.number(),
  exists: z.boolean(),
  money: z.number().nullable(),
  horses: z.number().nullable(),
  staff: z.number().nullable(),
  month: z.number().nullable(),
  week: z.number().nullable(),
  reputation: z.number().nullable(),
  updatedAt: z.string().nullable(),
});

function summarize(slot: number, stateJson: string | null, updatedAt: Date | null) {
  const empty = {
    slot, exists: false, money: null, horses: null, staff: null,
    month: null, week: null, reputation: null, updatedAt: null,
  };
  if (!stateJson) return empty;
  try {
    const parsed = JSON.parse(stateJson) as Record<string, unknown>;
    return {
      slot,
      exists: true,
      money: typeof parsed.money === "number" ? Math.round(parsed.money) : null,
      horses: Array.isArray(parsed.horses) ? parsed.horses.length : null,
      staff: Array.isArray(parsed.staff) ? parsed.staff.length : null,
      month: typeof parsed.month === "number" ? parsed.month : null,
      week: typeof parsed.week === "number" ? parsed.week : null,
      reputation: typeof parsed.reputation === "number" ? Math.round(parsed.reputation) : null,
      updatedAt: updatedAt ? updatedAt.toISOString() : null,
    };
  } catch {
    return empty;
  }
}

export const Actions = {
  getGame: defineAction({
    description: "Returns the saved game state JSON for a save slot (1-3), or null when empty.",
    request: z.object({ slot: slotSchema.default(1) }),
    response: z.object({ stateJson: z.string().nullable() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.gameSaves)
        .where(eq(schema.gameSaves.id, args.slot))
        .limit(1);
      return { stateJson: rows[0]?.stateJson ?? null };
    },
  }),

  listSaves: defineAction({
    description: "Lists the three save slots with a short summary of each saved ranch.",
    request: z.object({}),
    response: z.object({ slots: z.array(slotSummary) }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db.select().from(schema.gameSaves);
      const byId = new Map(rows.map((r) => [r.id, r]));
      return {
        slots: [1, 2, 3].map((slot) => {
          const row = byId.get(slot);
          return summarize(slot, row?.stateJson ?? null, row?.updatedAt ?? null);
        }),
      };
    },
  }),

  saveGame: defineAction({
    description: "Saves the whole game state JSON into the given save slot (autosave and manual save).",
    request: z.object({ slot: slotSchema.default(1), stateJson: z.string().min(2).max(2_000_000) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      const existing = await db
        .select({ id: schema.gameSaves.id })
        .from(schema.gameSaves)
        .where(eq(schema.gameSaves.id, args.slot))
        .limit(1);
      if (existing.length > 0) {
        await db
          .update(schema.gameSaves)
          .set({ stateJson: args.stateJson, updatedAt: new Date() })
          .where(eq(schema.gameSaves.id, args.slot));
      } else {
        await db.insert(schema.gameSaves).values({ id: args.slot, stateJson: args.stateJson });
      }
      return { ok: true };
    },
  }),

  resetGame: defineAction({
    description: "Deletes the saved game in the given slot so a fresh ranch can start there.",
    request: z.object({ slot: slotSchema.default(1) }),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx, args) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.gameSaves).where(eq(schema.gameSaves.id, args.slot));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
