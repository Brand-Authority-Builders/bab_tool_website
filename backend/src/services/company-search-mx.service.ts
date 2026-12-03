
// import pool from "../config/db";
// import type { ResultSetHeader, RowDataPacket } from "mysql2";

// export type CompanySearchMxFilter = "include" | "exclude";

// interface CompanySearchMxRow extends RowDataPacket {
//   id: number;
//   name: string;
//   filter_type: CompanySearchMxFilter;
//   sort_order: number;
// }

// export async function getCompanySearchMx(
//   filterType: CompanySearchMxFilter
// ): Promise<CompanySearchMxRow[]> {
//   const [rows] = await pool.query<CompanySearchMxRow[]>(
//     `SELECT id, name, filter_type, sort_order
//      FROM company_search_mx
//      WHERE filter_type = ? AND is_active = 1
//      ORDER BY sort_order ASC, name ASC`,
//     [filterType]
//   );

//   return rows;
// }

// export async function createCompanySearchMx(
//   name: string,
//   filterType: CompanySearchMxFilter
// ): Promise<number> {
//   const trimmedName = name.trim();

//   if (!trimmedName) {
//     throw new Error("Value is required.");
//   }

//   const [existingRows] = await pool.query<RowDataPacket[]>(
//     `SELECT id, is_active
//      FROM company_search_mx
//      WHERE name = ? AND filter_type = ?
//      LIMIT 1`,
//     [trimmedName, filterType]
//   );

//   if (existingRows.length > 0) {
//     const existing = existingRows[0];

//     if (Number(existing.is_active) === 1) {
//       throw new Error("This value already exists.");
//     }

//     await pool.query(
//       `UPDATE company_search_mx
//        SET is_active = 1, updated_at = CURRENT_TIMESTAMP
//        WHERE id = ?`,
//       [existing.id]
//     );

//     return Number(existing.id);
//   }

//   const [orderRows] = await pool.query<RowDataPacket[]>(
//     `SELECT COALESCE(MAX(sort_order), 0) AS max_order
//      FROM company_search_mx
//      WHERE filter_type = ?`,
//     [filterType]
//   );

//   const nextOrder = Number(orderRows[0]?.max_order || 0) + 1;

//   const [result] = await pool.query<ResultSetHeader>(
//     `INSERT INTO company_search_mx
//       (name, filter_type, sort_order, is_active)
//      VALUES (?, ?, ?, 1)`,
//     [trimmedName, filterType, nextOrder]
//   );

//   return result.insertId;
// }

// export async function updateCompanySearchMx(
//   id: number,
//   name: string,
//   filterType: CompanySearchMxFilter
// ): Promise<boolean> {
//   const trimmedName = name.trim();

//   if (!trimmedName) {
//     throw new Error("Value is required.");
//   }

//   const [existingRows] = await pool.query<RowDataPacket[]>(
//     `SELECT id
//      FROM company_search_mx
//      WHERE id = ? AND filter_type = ? AND is_active = 1
//      LIMIT 1`,
//     [id, filterType]
//   );

//   if (existingRows.length === 0) {
//     return false;
//   }

//   const [duplicateRows] = await pool.query<RowDataPacket[]>(
//     `SELECT id
//      FROM company_search_mx
//      WHERE name = ? AND filter_type = ? AND id != ?
//      LIMIT 1`,
//     [trimmedName, filterType, id]
//   );

//   if (duplicateRows.length > 0) {
//     throw new Error("This value already exists.");
//   }

//   await pool.query(
//     `UPDATE company_search_mx
//      SET name = ?, updated_at = CURRENT_TIMESTAMP
//      WHERE id = ? AND filter_type = ? AND is_active = 1`,
//     [trimmedName, id, filterType]
//   );

//   return true;
// }

// export async function deleteCompanySearchMx(
//   id: number,
//   filterType: CompanySearchMxFilter
// ): Promise<boolean> {
//   const [result] = await pool.query<ResultSetHeader>(
//     `UPDATE company_search_mx
//      SET is_active = 0, updated_at = CURRENT_TIMESTAMP
//      WHERE id = ? AND filter_type = ? AND is_active = 1`,
//     [id, filterType]
//   );

//   return result.affectedRows > 0;
// }




import supabase from "../config/supabase";

export type CompanySearchMxFilter = "include" | "exclude";

export interface CompanySearchMx {
  id: number;
  name: string;
  filter_type: CompanySearchMxFilter;
  sort_order: number;
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function getCompanySearchMx(
  filterType: CompanySearchMxFilter
): Promise<CompanySearchMx[]> {
  const { data, error } = await supabase
    .from("company_search_mx")
    .select("id, name, filter_type, sort_order")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;

  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    filter_type: row.filter_type as CompanySearchMxFilter,
    sort_order: row.sort_order,
  }));
}

export async function createCompanySearchMx(
  name: string,
  filterType: CompanySearchMxFilter
): Promise<number> {
  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error("Value is required.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_search_mx")
    .select("id, is_active")
    .ilike("name", escapeIlike(trimmedName))
    .eq("filter_type", filterType)
    .limit(1)
    .maybeSingle();

  if (existingError) throw existingError;

  if (existing) {
    if (existing.is_active) {
      throw new Error("This value already exists.");
    }

    const { error: updateError } = await supabase
      .from("company_search_mx")
      .update({ is_active: true })
      .eq("id", existing.id);

    if (updateError) throw updateError;

    return existing.id;
  }

  const { data: orderRow, error: orderError } = await supabase
    .from("company_search_mx")
    .select("sort_order")
    .eq("filter_type", filterType)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (orderError) throw orderError;

  const nextOrder = Number(orderRow?.sort_order ?? 0) + 1;

  const { data, error } = await supabase
    .from("company_search_mx")
    .insert({
      name: trimmedName,
      filter_type: filterType,
      sort_order: nextOrder,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) throw error;

  return data.id;
}

export async function updateCompanySearchMx(
  id: number,
  name: string,
  filterType: CompanySearchMxFilter
): Promise<boolean> {
  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error("Value is required.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_search_mx")
    .select("id")
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .maybeSingle();

  if (existingError) throw existingError;
  if (!existing) return false;

  const { data: duplicate, error: duplicateError } = await supabase
    .from("company_search_mx")
    .select("id")
    .ilike("name", escapeIlike(trimmedName))
    .eq("filter_type", filterType)
    .neq("id", id)
    .limit(1)
    .maybeSingle();

  if (duplicateError) throw duplicateError;

  if (duplicate) {
    throw new Error("This value already exists.");
  }

  const { error } = await supabase
    .from("company_search_mx")
    .update({ name: trimmedName })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true);

  if (error) throw error;

  return true;
}

export async function deleteCompanySearchMx(
  id: number,
  filterType: CompanySearchMxFilter
): Promise<boolean> {
  const { data, error } = await supabase
    .from("company_search_mx")
    .update({ is_active: false })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .select("id");

  if (error) throw error;

  return (data?.length ?? 0) > 0;
}
