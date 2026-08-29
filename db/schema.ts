import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const reliabilitySweeps = sqliteTable("reliability_sweeps", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  scenario: text("scenario").notNull(),
  servicesJson: text("services_json").notNull(),
  summary: text("summary").notNull(),
  fallbackServed: integer("fallback_served", { mode: "boolean" }).notNull().default(false),
  createdAt: text("created_at").notNull(),
}, (table) => [index("idx_reliability_sweeps_created_at").on(table.createdAt)]);
