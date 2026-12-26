import {sqliteTable,text,index,integer} from 'drizzle-orm/sqlite-core';
export const records=sqliteTable('records',{id:text('id').primaryKey(),owner:text('owner').notNull(),kind:text('kind').notNull(),payload:text('payload').notNull(),updated:text('updated').notNull()},t=>[index('owner_kind').on(t.owner,t.kind)]);
export const renaultConnections=sqliteTable('renault_connections',{owner:text('owner').primaryKey(),sealed:text('sealed').notNull(),updated:text('updated').notNull()});
export const renaultChallenges=sqliteTable('renault_challenges',{owner:text('owner').primaryKey(),id:text('id').notNull(),sealed:text('sealed').notNull(),expires:text('expires').notNull(),attempts:integer('attempts').notNull().default(0)});
export const renaultRequests=sqliteTable('renault_requests',{id:text('id').primaryKey(),until:integer('until').notNull(),count:integer('count').notNull()});
export const chargingCredentials=sqliteTable('charging_credentials',{owner:text('owner').primaryKey(),sealed:text('sealed').notNull()});
export const chargingCache=sqliteTable('charging_cache',{id:text('id').primaryKey(),expires:integer('expires').notNull(),payload:text('payload').notNull()});
export const geocodingCache=sqliteTable('geocoding_cache',{id:text('id').primaryKey(),expires:integer('expires').notNull(),payload:text('payload').notNull()});
export const geocodingLimits=sqliteTable('geocoding_limits',{id:text('id').primaryKey(),until:integer('until').notNull()});

export const routingLimits=sqliteTable('routing_limits',{id:text('id').primaryKey(),until:integer('until').notNull()});
