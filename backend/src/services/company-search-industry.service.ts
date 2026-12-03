
// import pool from "../config/db";
// import {
//   ResultSetHeader,
//   RowDataPacket,
// } from "mysql2";

// export type CompanyIndustryFilterType = "include" | "exclude";

// export interface CompanyIndustry {
//   id: number;
//   name: string;
//   filter_type: CompanyIndustryFilterType;
//   sort_order: number;
//   is_active: number;
// }

// interface CompanyIndustryRow extends RowDataPacket, CompanyIndustry {}

// function validateFilterType(
//   type: string
// ): type is CompanyIndustryFilterType {
//   return type === "include" || type === "exclude";
// }

// // GET active industries
// export async function getCompanySearchIndustries(
//   type: CompanyIndustryFilterType
// ): Promise<CompanyIndustry[]> {
//   const [rows] = await pool.query<CompanyIndustryRow[]>(
//     `SELECT id, name, filter_type, sort_order, is_active
//      FROM company_search_industries
//      WHERE filter_type = ?
//        AND is_active = 1
//      ORDER BY sort_order ASC, name ASC`,
//     [type]
//   );

//   return rows;
// }

// // CREATE industry
// export async function createCompanySearchIndustry(
//   name: string,
//   type: CompanyIndustryFilterType
// ): Promise<number> {
//   const trimmedName = name.trim();

//   if (!trimmedName) {
//     throw new Error("Industry name is required");
//   }

//   // Check whether this industry already exists.
//   const [existingRows] = await pool.query<CompanyIndustryRow[]>(
//     `SELECT id, is_active
//      FROM company_search_industries
//      WHERE name = ? AND filter_type = ?
//      LIMIT 1`,
//     [trimmedName, type]
//   );

//   if (existingRows.length > 0) {
//     const existing = existingRows[0];

//     // Reactivate a previously soft-deleted industry.
//     if (existing.is_active === 0) {
//       await pool.query(
//         `UPDATE company_search_industries
//          SET is_active = 1,
//              updated_at = CURRENT_TIMESTAMP
//          WHERE id = ?`,
//         [existing.id]
//       );

//       return existing.id;
//     }

//     throw new Error("This industry already exists");
//   }

//   const [maxRows] = await pool.query<RowDataPacket[]>(
//     `SELECT COALESCE(MAX(sort_order), 0) AS max_order
//      FROM company_search_industries
//      WHERE filter_type = ?`,
//     [type]
//   );

//   const nextOrder = Number(maxRows[0].max_order) + 1;

//   const [result] = await pool.query<ResultSetHeader>(
//     `INSERT INTO company_search_industries
//       (name, filter_type, sort_order, is_active)
//      VALUES (?, ?, ?, 1)`,
//     [trimmedName, type, nextOrder]
//   );

//   return result.insertId;
// }

// // UPDATE industry
// export async function updateCompanySearchIndustry(
//   id: number,
//   name: string,
//   type: CompanyIndustryFilterType
// ): Promise<boolean> {
//   const trimmedName = name.trim();

//   if (!trimmedName) {
//     throw new Error("Industry name is required");
//   }

//   const [existingRows] = await pool.query<CompanyIndustryRow[]>(
//     `SELECT id
//      FROM company_search_industries
//      WHERE id = ?
//        AND filter_type = ?
//        AND is_active = 1
//      LIMIT 1`,
//     [id, type]
//   );

//   if (existingRows.length === 0) {
//     return false;
//   }

//   const [duplicateRows] = await pool.query<CompanyIndustryRow[]>(
//     `SELECT id
//      FROM company_search_industries
//      WHERE name = ?
//        AND filter_type = ?
//        AND id != ?
//      LIMIT 1`,
//     [trimmedName, type, id]
//   );

//   if (duplicateRows.length > 0) {
//     throw new Error("This industry already exists");
//   }

//   await pool.query(
//     `UPDATE company_search_industries
//      SET name = ?,
//          updated_at = CURRENT_TIMESTAMP
//      WHERE id = ?
//        AND filter_type = ?
//        AND is_active = 1`,
//     [trimmedName, id, type]
//   );

//   return true;
// }

// // SOFT DELETE industry
// export async function deleteCompanySearchIndustry(
//   id: number,
//   type: CompanyIndustryFilterType
// ): Promise<boolean> {
//   const [result] = await pool.query<ResultSetHeader>(
//     `UPDATE company_search_industries
//      SET is_active = 0,
//          updated_at = CURRENT_TIMESTAMP
//      WHERE id = ?
//        AND filter_type = ?
//        AND is_active = 1`,
//     [id, type]
//   );

//   return result.affectedRows > 0;
// }

// export { validateFilterType };







import supabase from "../config/supabase";

export type CompanyIndustryFilterType = "include" | "exclude";

export interface CompanyIndustry {
  id: number;
  name: string;
  filter_type: CompanyIndustryFilterType;
  sort_order: number;
  is_active: number;
}

function validateFilterType(
  type: string
): type is CompanyIndustryFilterType {
  return type === "include" || type === "exclude";
}

function mapIndustry(row: {
  id: number;
  name: string;
  filter_type: string;
  sort_order: number;
  is_active: boolean;
}): CompanyIndustry {
  return {
    id: row.id,
    name: row.name,
    filter_type: row.filter_type as CompanyIndustryFilterType,
    sort_order: row.sort_order,
    is_active: row.is_active ? 1 : 0,
  };
}

// GET active industries
export async function getCompanySearchIndustries(
  type: CompanyIndustryFilterType
): Promise<CompanyIndustry[]> {
  const { data, error } = await supabase
    .from("company_search_industries")
    .select("id, name, filter_type, sort_order, is_active")
    .eq("filter_type", type)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;

  return (data || []).map(mapIndustry);
}

// CREATE industry
export async function createCompanySearchIndustry(
  name: string,
  type: CompanyIndustryFilterType
): Promise<number> {
  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error("Industry name is required");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_search_industries")
    .select("id, is_active")
    .eq("name", trimmedName)
    .eq("filter_type", type)
    .limit(1)
    .maybeSingle();

  if (existingError) throw existingError;

  // Reactivate a previously soft-deleted industry.
  if (existing) {
    if (!existing.is_active) {
      const { error: updateError } = await supabase
        .from("company_search_industries")
        .update({ is_active: true })
        .eq("id", existing.id);

      if (updateError) throw updateError;

      return existing.id;
    }

    throw new Error("This industry already exists");
  }

  const { data: maxRow, error: maxError } = await supabase
    .from("company_search_industries")
    .select("sort_order")
    .eq("filter_type", type)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (maxError) throw maxError;

  const nextOrder = Number(maxRow?.sort_order ?? 0) + 1;

  const { data, error } = await supabase
    .from("company_search_industries")
    .insert({
      name: trimmedName,
      filter_type: type,
      sort_order: nextOrder,
      is_active: true,
    })
    .select("id")
    .single();

  if (error) throw error;

  return data.id;
}

// UPDATE industry
export async function updateCompanySearchIndustry(
  id: number,
  name: string,
  type: CompanyIndustryFilterType
): Promise<boolean> {
  const trimmedName = name.trim();

  if (!trimmedName) {
    throw new Error("Industry name is required");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_search_industries")
    .select("id")
    .eq("id", id)
    .eq("filter_type", type)
    .eq("is_active", true)
    .maybeSingle();

  if (existingError) throw existingError;
  if (!existing) return false;

  const { data: duplicate, error: duplicateError } = await supabase
    .from("company_search_industries")
    .select("id")
    .eq("name", trimmedName)
    .eq("filter_type", type)
    .neq("id", id)
    .limit(1)
    .maybeSingle();

  if (duplicateError) throw duplicateError;

  if (duplicate) {
    throw new Error("This industry already exists");
  }

  const { error } = await supabase
    .from("company_search_industries")
    .update({ name: trimmedName })
    .eq("id", id)
    .eq("filter_type", type)
    .eq("is_active", true);

  if (error) throw error;

  return true;
}

// SOFT DELETE industry
export async function deleteCompanySearchIndustry(
  id: number,
  type: CompanyIndustryFilterType
): Promise<boolean> {
  const { data, error } = await supabase
    .from("company_search_industries")
    .update({ is_active: false })
    .eq("id", id)
    .eq("filter_type", type)
    .eq("is_active", true)
    .select("id");

  if (error) throw error;

  return (data?.length ?? 0) > 0;
}

export { validateFilterType };
