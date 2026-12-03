
// import { RowDataPacket, ResultSetHeader } from "mysql2";
// import pool from "../config/db";

// export type CompanyOptionType = "signals" | "news";

// export interface CompanyOption {
//   id: number;
//   label: string;
// }

// interface CompanyOptionRow extends RowDataPacket {
//   id: number;
//   label: string;
// }

// const TABLES: Record<CompanyOptionType, string> = {
//   signals: "company_signals",
//   news: "company_news",
// };

// const CACHE_TTL = 60 * 60 * 1000; // 1 hour

// interface CacheEntry {
//   data: CompanyOption[];
//   expiresAt: number;
// }

// const cache: Partial<Record<CompanyOptionType, CacheEntry>> = {};

// function getTable(type: CompanyOptionType): string {
//   return TABLES[type];
// }

// function invalidateCache(): void {
//   delete cache.signals;
//   delete cache.news;
// }

// export async function getCompanyOptionsByType(
//   type: CompanyOptionType
// ): Promise<CompanyOption[]> {
//   const cached = cache[type];

//   if (cached && cached.expiresAt > Date.now()) {
//     return cached.data;
//   }

//   const table = getTable(type);

//   const [rows] = await pool.query<CompanyOptionRow[]>(
//     `SELECT id, label
//      FROM ${table}
//      WHERE is_active = 1
//      ORDER BY id ASC`
//   );

//   const data = rows.map((row) => ({
//     id: row.id,
//     label: row.label,
//   }));

//   cache[type] = {
//     data,
//     expiresAt: Date.now() + CACHE_TTL,
//   };

//   return data;
// }

// export async function getAllCompanyOptions() {
//   const [signals, news] = await Promise.all([
//     getCompanyOptionsByType("signals"),
//     getCompanyOptionsByType("news"),
//   ]);

//   return { signals, news };
// }

// export async function createCompanyOption(
//   type: CompanyOptionType,
//   label: string
// ): Promise<number> {
//   const table = getTable(type);

//   const [result] = await pool.execute<ResultSetHeader>(
//     `INSERT INTO ${table} (label) VALUES (?)`,
//     [label]
//   );

//   invalidateCache();

//   return result.insertId;
// }

// export async function updateCompanyOption(
//   type: CompanyOptionType,
//   id: number,
//   label: string
// ): Promise<boolean> {
//   const table = getTable(type);

//   const [result] = await pool.execute<ResultSetHeader>(
//     `UPDATE ${table}
//      SET label = ?
//      WHERE id = ? AND is_active = 1`,
//     [label, id]
//   );

//   if (result.affectedRows === 0) {
//     const [rows] = await pool.query<CompanyOptionRow[]>(
//       `SELECT id FROM ${table}
//        WHERE id = ? AND is_active = 1`,
//       [id]
//     );

//     if (rows.length === 0) {
//       return false;
//     }
//   }

//   invalidateCache();

//   return true;
// }

// export async function deleteCompanyOption(
//   type: CompanyOptionType,
//   id: number
// ): Promise<boolean> {
//   const table = getTable(type);

//   const [result] = await pool.execute<ResultSetHeader>(
//     `UPDATE ${table}
//      SET is_active = 0
//      WHERE id = ? AND is_active = 1`,
//     [id]
//   );

//   if (result.affectedRows === 0) {
//     return false;
//   }

//   invalidateCache();

//   return true;
// }






import supabase from "../config/supabase";

export type CompanyOptionType = "signals" | "news";

export interface CompanyOption {
  id: number;
  label: string;
}

const TABLES: Record<CompanyOptionType, string> = {
  signals: "company_signals",
  news: "company_news",
};

const CACHE_TTL = 60 * 60 * 1000; // 1 hour

interface CacheEntry {
  data: CompanyOption[];
  expiresAt: number;
}

const cache: Partial<Record<CompanyOptionType, CacheEntry>> = {};

function getTable(type: CompanyOptionType): string {
  return TABLES[type];
}

function invalidateCache(): void {
  delete cache.signals;
  delete cache.news;
}

export async function getCompanyOptionsByType(
  type: CompanyOptionType
): Promise<CompanyOption[]> {
  const cached = cache[type];

  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const table = getTable(type);

  const { data, error } = await supabase
    .from(table)
    .select("id, label")
    .eq("is_active", true)
    .order("id", { ascending: true });

  if (error) throw error;

  const options: CompanyOption[] = (data || []).map((row) => ({
    id: row.id,
    label: row.label,
  }));

  cache[type] = {
    data: options,
    expiresAt: Date.now() + CACHE_TTL,
  };

  return options;
}

export async function getAllCompanyOptions() {
  const [signals, news] = await Promise.all([
    getCompanyOptionsByType("signals"),
    getCompanyOptionsByType("news"),
  ]);

  return { signals, news };
}

export async function createCompanyOption(
  type: CompanyOptionType,
  label: string
): Promise<number> {
  const table = getTable(type);

  const { data, error } = await supabase
    .from(table)
    .insert({ label })
    .select("id")
    .single();

  if (error) throw error;

  invalidateCache();

  return data.id;
}

export async function updateCompanyOption(
  type: CompanyOptionType,
  id: number,
  label: string
): Promise<boolean> {
  const table = getTable(type);

  const { data, error } = await supabase
    .from(table)
    .update({ label })
    .eq("id", id)
    .eq("is_active", true)
    .select("id");

  if (error) throw error;

  if (!data?.length) {
    return false;
  }

  invalidateCache();

  return true;
}

export async function deleteCompanyOption(
  type: CompanyOptionType,
  id: number
): Promise<boolean> {
  const table = getTable(type);

  const { data, error } = await supabase
    .from(table)
    .update({ is_active: false })
    .eq("id", id)
    .eq("is_active", true)
    .select("id");

  if (error) throw error;

  if (!data?.length) {
    return false;
  }

  invalidateCache();

  return true;
}
