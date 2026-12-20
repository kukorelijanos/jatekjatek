import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

// One row (id = 1) holds the whole saved game state as JSON. The game
// simulation runs on the client; the server is the durable save slot, so the
// ranch survives reloads and is autosaved after every change.
export const gameSaves = sqliteTable("game_saves", {
  id: integer("id").primaryKey(),
  stateJson: text("state_json").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
