import 'dotenv/config';
import mysql from 'mysql2/promise';
import { createClient } from '@supabase/supabase-js';

const required = [
  'MYSQL_HOST',
  'MYSQL_USER',
  'MYSQL_PASSWORD',
  'MYSQL_DATABASE',
  'SUPABASE_URL',
  'SUPABASE_SERVICE_ROLE_KEY',
];

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}

const db = await mysql.createConnection({
  host: process.env.MYSQL_HOST,
  port: Number(process.env.MYSQL_PORT || 3306),
  user: process.env.MYSQL_USER,
  password: process.env.MYSQL_PASSWORD,
  database: process.env.MYSQL_DATABASE,
});

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  }
);

const tables = [
  'company_industries',
  'company_last_funding_types',
  'company_mx',
  'company_search_industries',
  'company_search_last_funding_types',
  'company_search_mx',
  'company_search_types',
  'company_types',
  'saved_lists',
  'saved_list_items',
  'saved_list_profiles',
];

const booleanColumns = new Set(['is_active']);
const jsonColumns = new Set(['profile_data']);
const batchSize = 100;

function normalizeRow(row) {
  const result = { ...row };

  for (const column of booleanColumns) {
    if (column in result && result[column] !== null) {
      result[column] = Boolean(result[column]);
    }
  }

  for (const column of jsonColumns) {
    if (column in result && typeof result[column] === 'string') {
      result[column] = JSON.parse(result[column]);
    }
  }

  return result;
}

async function migrateTable(table) {
  console.log(`\nMigrating ${table}...`);

  const [rows] = await db.query(`SELECT * FROM \`${table}\``);

  console.log(`MySQL records: ${rows.length}`);

  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows
      .slice(i, i + batchSize)
      .map(normalizeRow);

    const { error } = await supabase
      .from(table)
      .upsert(batch, { onConflict: 'id' });

    if (error) {
      throw new Error(
        `Failed migrating ${table}, batch ${Math.floor(i / batchSize) + 1}: ${error.message}`
      );
    }

    console.log(
      `Uploaded ${Math.min(i + batch.length, rows.length)} / ${rows.length}`
    );
  }

  const { count, error } = await supabase
    .from(table)
    .select('*', { count: 'exact', head: true });

  if (error) {
    throw new Error(`Could not verify ${table}: ${error.message}`);
  }

  console.log(`Supabase records: ${count}`);

  if (count !== rows.length) {
    throw new Error(
      `COUNT MISMATCH in ${table}: MySQL=${rows.length}, Supabase=${count}`
    );
  }

  console.log(`SUCCESS: ${table}`);
}

try {
  console.log('Starting MySQL → Supabase migration');

  for (const table of tables) {
    await migrateTable(table);
  }

  console.log('\n====================================');
  console.log('ALL 11 TABLES MIGRATED SUCCESSFULLY');
  console.log('====================================');
} catch (error) {
  console.error('\nMIGRATION FAILED:');
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await db.end();
}
