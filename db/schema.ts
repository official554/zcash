import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";

export const accounts = sqliteTable('admin_accounts',{
  role:text().primaryKey(), uid:text().notNull().unique(), email:text().notNull(),
  created:integer().notNull(), seen:integer().notNull().default(0)
});
export const members = sqliteTable('members',{
  id:text().primaryKey(), uid:text().notNull().unique(), email:text().notNull(),
  name:text().notNull(), created:integer().notNull(), login:integer().notNull(),
  version:integer().notNull(), portfolio:text().notNull()
});
export const audit = sqliteTable('audit',{
  seq:integer().primaryKey({autoIncrement:true}), operation:text().notNull().unique(),
  actor:text().notNull(), role:text().notNull(), member:text().notNull().references(()=>members.id),
  version:integer().notNull(), action:text().notNull(), description:text().notNull(),
  amount:integer().notNull(), ref:text().notNull(), at:integer().notNull(), notify:integer().notNull()
},t=>[uniqueIndex('audit_revision').on(t.member,t.version),index('notify_order').on(t.notify,t.seq)]);
export const movements = sqliteTable('movements',{
  id:integer().primaryKey({autoIncrement:true}), member:text().notNull().references(()=>members.id),
  operation:text().notNull().references(()=>audit.operation), label:text().notNull(),
  amount:integer().notNull(), at:integer().notNull()
},t=>[index('movement_member').on(t.member,t.id)]);
export const requests=sqliteTable('requests',{
  id:text().primaryKey(), member:text().notNull().references(()=>members.id),
  kind:text().notNull(), amount:integer().notNull(), channel:text().notNull(), note:text().notNull(),
  receipt:text(), status:text().notNull(), created:integer().notNull(),
  reviewed:integer(), reason:text()
},t=>[index('queue').on(t.status,t.created),index('by_member').on(t.member,t.created)]);
export const applications=sqliteTable('applications',{
  id:text().primaryKey(), member:text().notNull().references(()=>members.id),
  city:text().notNull(), proposal:text().notNull(), created:integer().notNull()
},t=>[index('application_member').on(t.member,t.created)]);
export const pushDevices=sqliteTable('push_devices',{
  endpoint:text().primaryKey(), uid:text().notNull(), created:integer().notNull()
});
