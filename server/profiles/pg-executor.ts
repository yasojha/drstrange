import pg from 'pg';
import type {SqlExecutor} from './postgres-repository.js';

/** Generic PostgreSQL driver, works with Neon or any compatible provider. */
export function createPgExecutor(connectionString:string): SqlExecutor & {close:()=>Promise<void>} {
  if(!connectionString)throw new Error('DATABASE_URL is required.');
  const pool=new pg.Pool({connectionString,max:2,idleTimeoutMillis:10000,connectionTimeoutMillis:5000});
  return {
    async query<Row>(sql:string,parameters:readonly unknown[]){
      const {rows}=await pool.query(sql,[...parameters]);return rows as Row[];
    },
    close:()=>pool.end(),
  };
}
