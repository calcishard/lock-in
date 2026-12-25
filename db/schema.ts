import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
export const semester = sqliteTable("semester", {
  owner: text("owner").primaryKey(),
  revision: integer("revision").notNull(),
  payload: text("payload").notNull(),
});

export const privateState = sqliteTable("private_state", {
  id: text("id").primaryKey(),
  value: text("value").notNull(),
});
