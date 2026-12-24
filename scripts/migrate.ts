import {createHash} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';
import pg from 'pg';

// Explicit, reviewed migration command; never run from runtime request handlers.
// Use a direct (non-pooled) connection because the migration holds a session lock.
const url=process.env.DATABASE_URL_UNPOOLED;
if(!url)throw new Error('DATABASE_URL_UNPOOLED is required for migrations.');
const client=new pg.Client({connectionString:url,connectionTimeoutMillis:10000});
await client.connect();
try{
  await client.query('BEGIN');
  await client.query("SELECT pg_advisory_xact_lock(hashtext('v-dimensions-schema-migrations'))");
  await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (version text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
  const dir=new URL('../db/migrations/',import.meta.url);
  const filenames=(await readdir(dir)).filter(name=>/^\d{4}_[a-z0-9_]+\.sql$/.test(name)).sort();
  if(!filenames.length)throw new Error('No migrations found.');
  const versions=new Set();
  const wanted=new Map();
  for(const name of filenames){
    const version=name.slice(0,4);
    if(versions.has(version))throw new Error('Duplicate migration version '+version);
    versions.add(version);
    const sql=await readFile(new URL(name,dir),'utf8');
    wanted.set(name,{sql,checksum:createHash('sha256').update(sql).digest('hex')});
  }
  const {rows}=await client.query<{version:string;checksum:string}>('SELECT version, checksum FROM schema_migrations');
  for(const row of rows){
    if(wanted.get(row.version)?.checksum!==row.checksum)throw new Error('Applied migration missing or changed: '+row.version);
  }
  const applied=new Set(rows.map(row=>row.version));
  let latest=rows.map(row=>row.version).sort().at(-1)??'';
  for(const [name,migration] of wanted){
    if(applied.has(name))continue;
    if(name<latest)throw new Error('Out-of-order migration: '+name);
    await client.query(migration.sql);
    await client.query('INSERT INTO schema_migrations (version, checksum) VALUES ($1,$2)',[name,migration.checksum]);
    latest=name;
    console.log('Prepared migration '+name);
  }
  await client.query('COMMIT');
  console.log('Schema migrations complete.');
}catch(error){
  await client.query('ROLLBACK');
  // Avoid logging SQL errors that could contain sensitive environment details.
  console.error('Migration transaction failed; nothing was committed.');
  process.exitCode=1;
}finally{await client.end();}
