import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

// The public catalogue is the only part of the teaching fixtures that goes online.
export const catalogNames = ['periods', 'events', 'timelines', 'causalityLinks', 'quizQuestions'];
export function publicCatalog(seed) {
  const catalog = {};
  for (const bucket of catalogNames) {
    const items = seed[bucket].filter(row => ['active', 'published'].includes(row.status));
    catalog[bucket] = items.map(({authorId, ...row}) => {
      if (row.sourceNote) row.sourceNote = row.sourceNote.replace('dữ liệu demo', 'học liệu');
      return row;
    });
  }
  return catalog;
}
export const defaultSettings = {
  schoolName: 'TimeLine', defaultClass: '11A1', feedbackDays: 3,
  quizLength: 10, allowLate: false, sourceReminder: true,
};

const schema = [
  `CREATE TABLE IF NOT EXISTS tl_accounts (
     id text PRIMARY KEY, email text UNIQUE NOT NULL, profile jsonb NOT NULL,
     password_hash text NOT NULL, recovery_hash text)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS tl_account_username ON tl_accounts
   ((profile->>'username')) WHERE profile->>'username' IS NOT NULL`,
  `CREATE TABLE IF NOT EXISTS tl_sessions (
     digest text PRIMARY KEY, user_id text NOT NULL REFERENCES tl_accounts(id) ON DELETE CASCADE,
     expires_at timestamptz NOT NULL)`,
  'CREATE INDEX IF NOT EXISTS tl_by_user ON tl_sessions (user_id)',
  `CREATE TABLE IF NOT EXISTS tl_items (
     bucket text NOT NULL, id text NOT NULL, data jsonb NOT NULL, PRIMARY KEY(bucket, id))`,
  `CREATE INDEX IF NOT EXISTS tl_items_by_owner ON tl_items (bucket, (data->>'userId'))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS tl_one_answer ON tl_items
   ((data->>'assignmentId'),(data->>'userId')) WHERE bucket='submissions'`,
  `CREATE TABLE IF NOT EXISTS tl_system (id text PRIMARY KEY, data jsonb NOT NULL)`,
];

export async function openSchoolDB(env) {
  let pool;
  let local;
  if (env.DATABASE_URL) {
    const {Pool} = await import('pg');
    pool = new Pool({connectionString: env.DATABASE_URL, max: 6, connectionTimeoutMillis: 8000,
      idleTimeoutMillis: 20000, statement_timeout: 12000, application_name: 'timeline'});
    pool.on('error', () => console.error('TimeLine: mất kết nối PostgreSQL, sẽ thử lại.'));
  } else {
    if (env.RENDER || env.RENDER_EXTERNAL_URL || env.NODE_ENV === 'production' ||
        !['localhost','127.0.0.1','::1'].includes(env.HOST || '127.0.0.1')) {
      throw new Error('Máy chủ công khai cần DATABASE_URL.');
    }
    const {PGlite} = await import('@electric-sql/pglite');
    local = new PGlite(env.TIMELINE_TEST_DB === 'memory' ? undefined : '.timeline-data');
  }
  const sql = (text, args = []) => (pool || local).query(text, args);
  const close = () => pool ? pool.end() : local.close();
  // Serialise writes so a class change, a grade and a submission cannot race.
  // Password hashing and network input are completed before acquiring the lock.
  async function write(job) {
    async function work(client) {
      const query = (text, args = []) => client.query(text, args);
      await query(`SELECT id FROM tl_system WHERE id='settings' FOR UPDATE`);
      return job(query);
    }
    if (local) return local.transaction(work);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const value = await work(client);
      await client.query('COMMIT');
      return value;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally { client.release(); }
  }
  try {
    for (const statement of schema) await sql(statement);
    await sql(`INSERT INTO tl_system VALUES ('settings',$1) ON CONFLICT DO NOTHING`, [JSON.stringify(defaultSettings)]);
    const seed = publicCatalog(JSON.parse(await readFile(new URL('../assets/data/seed.json', import.meta.url), 'utf8')));
    await write(async query => {
      if ((await query(`SELECT 1 FROM tl_system WHERE id='catalog-v5'`)).rows.length) return;
      for (const bucket of catalogNames) {
        const rows = seed[bucket];
        await query(`INSERT INTO tl_items (bucket,id,data)
          SELECT $1, value->>'id', value FROM jsonb_array_elements($2::jsonb)
          ON CONFLICT DO NOTHING`, [bucket, JSON.stringify(rows)]);
      }
      await query(`INSERT INTO tl_system VALUES ('catalog-v5','{}')`);
    });
    return { sql, write, close };
  } catch (error) { await close(); throw error; }
}

export async function saveItem(sql, bucket, previous, fields) {
  const now = new Date().toISOString();
  const item = {id: randomUUID(), createdAt: now, status:'active', ...previous, ...fields, updatedAt: now};
  await sql(`INSERT INTO tl_items (bucket,id,data) VALUES ($1,$2,$3)
    ON CONFLICT (bucket,id) DO UPDATE SET data=excluded.data`, [bucket,item.id,JSON.stringify(item)]);
  return item;
}
