
// import type { ResultSetHeader, RowDataPacket } from "mysql2";
// import pool from "../config/db";

// export type CompanyMxFilter = "include" | "exclude";

// interface CompanyMxRow extends RowDataPacket {
//   id: number;
//   name: string;
//   filter_type: CompanyMxFilter;
// }

// export interface CompanyMx {
//   id: number;
//   name: string;
// }

// export function validateCompanyMxFilter(
//   type: string
// ): type is CompanyMxFilter {
//   return type === "include" || type === "exclude";
// }

// export async function getCompanyMx(
//   filterType: CompanyMxFilter
// ): Promise<CompanyMx[]> {
//   const [rows] = await pool.query<CompanyMxRow[]>(
//     `SELECT id, name
//      FROM company_mx
//      WHERE filter_type = ? AND is_active = 1
//      ORDER BY sort_order ASC, name ASC`,
//     [filterType]
//   );

//   return rows.map((row) => ({
//     id: row.id,
//     name: row.name,
//   }));
// }

// export async function createCompanyMx(
//   filterType: CompanyMxFilter,
//   name: string
// ): Promise<CompanyMx> {
//   const cleanName = name.trim();

//   const [existing] = await pool.query<CompanyMxRow[]>(
//     `SELECT id
//      FROM company_mx
//      WHERE filter_type = ?
//        AND is_active = 1
//        AND LOWER(name) = LOWER(?)
//      LIMIT 1`,
//     [filterType, cleanName]
//   );

//   if (existing.length > 0) {
//     throw new Error("This company MX value already exists in this list.");
//   }

//   const [maxRows] = await pool.query<RowDataPacket[]>(
//     `SELECT COALESCE(MAX(sort_order), 0) AS max_order
//      FROM company_mx
//      WHERE filter_type = ? AND is_active = 1`,
//     [filterType]
//   );

//   const nextOrder = Number(maxRows[0]?.max_order ?? 0) + 1;

//   const [result] = await pool.query<ResultSetHeader>(
//     `INSERT INTO company_mx
//       (name, filter_type, sort_order, is_active)
//      VALUES (?, ?, ?, 1)`,
//     [cleanName, filterType, nextOrder]
//   );

//   return {
//     id: result.insertId,
//     name: cleanName,
//   };
// }

// export async function updateCompanyMx(
//   filterType: CompanyMxFilter,
//   id: number,
//   name: string
// ): Promise<CompanyMx | null> {
//   const cleanName = name.trim();

//   const [existing] = await pool.query<CompanyMxRow[]>(
//     `SELECT id
//      FROM company_mx
//      WHERE filter_type = ?
//        AND is_active = 1
//        AND LOWER(name) = LOWER(?)
//        AND id != ?
//      LIMIT 1`,
//     [filterType, cleanName, id]
//   );

//   if (existing.length > 0) {
//     throw new Error("Another company MX value with this name already exists in this list.");
//   }

//   const [result] = await pool.query<ResultSetHeader>(
//     `UPDATE company_mx
//      SET name = ?
//      WHERE id = ?
//        AND filter_type = ?
//        AND is_active = 1`,
//     [cleanName, id, filterType]
//   );

//   if (result.affectedRows === 0) {
//     return null;
//   }

//   return { id, name: cleanName };
// }

// export async function deleteCompanyMx(
//   filterType: CompanyMxFilter,
//   id: number
// ): Promise<boolean> {
//   const [result] = await pool.query<ResultSetHeader>(
//     `UPDATE company_mx
//      SET is_active = 0
//      WHERE id = ?
//        AND filter_type = ?
//        AND is_active = 1`,
//     [id, filterType]
//   );

//   return result.affectedRows > 0;
// }





import supabase from "../config/supabase";

export type CompanyMxFilter = "include" | "exclude";

export interface CompanyMx {
  id: number;
  name: string;
}

export function validateCompanyMxFilter(
  type: string
): type is CompanyMxFilter {
  return type === "include" || type === "exclude";
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function getCompanyMx(
  filterType: CompanyMxFilter
): Promise<CompanyMx[]> {
  const { data, error } = await supabase
    .from("company_mx")
    .select("id, name")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;

  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
  }));
}

export async function createCompanyMx(
  filterType: CompanyMxFilter,
  name: string
): Promise<CompanyMx> {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error("Company MX value is required.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_mx")
    .select("id")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .ilike("name", escapeIlike(cleanName))
    .limit(1);

  if (existingError) throw existingError;

  if (existing?.length) {
    throw new Error("This company MX value already exists in this list.");
  }

  const { data: maxRow, error: maxError } = await supabase
    .from("company_mx")
    .select("sort_order")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (maxError) throw maxError;

  const nextOrder = Number(maxRow?.sort_order ?? 0) + 1;

  const { data, error } = await supabase
    .from("company_mx")
    .insert({
      name: cleanName,
      filter_type: filterType,
      sort_order: nextOrder,
      is_active: true,
    })
    .select("id, name")
    .single();

  if (error) throw error;

  return {
    id: data.id,
    name: data.name,
  };
}

export async function updateCompanyMx(
  filterType: CompanyMxFilter,
  id: number,
  name: string
): Promise<CompanyMx | null> {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error("Company MX value is required.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_mx")
    .select("id")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .ilike("name", escapeIlike(cleanName))
    .neq("id", id)
    .limit(1);

  if (existingError) throw existingError;

  if (existing?.length) {
    throw new Error(
      "Another company MX value with this name already exists in this list."
    );
  }

  const { data, error } = await supabase
    .from("company_mx")
    .update({ name: cleanName })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return { id, name: cleanName };
}

export async function deleteCompanyMx(
  filterType: CompanyMxFilter,
  id: number
): Promise<boolean> {
  const { data, error } = await supabase
    .from("company_mx")
    .update({ is_active: false })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .select("id");

  if (error) throw error;

  return (data?.length ?? 0) > 0;
}
