
// import type { ResultSetHeader, RowDataPacket } from "mysql2";
// import pool from "../config/db";

// export type CompanyTypeFilter = "include" | "exclude";

// interface CompanyTypeRow extends RowDataPacket {
//   id: number;
//   name: string;
//   filter_type: CompanyTypeFilter;
// }

// export interface CompanyType {
//   id: number;
//   name: string;
// }

// export function validateCompanyTypeFilter(
//   type: string
// ): type is CompanyTypeFilter {
//   return type === "include" || type === "exclude";
// }

// export async function getCompanyTypes(
//   filterType: CompanyTypeFilter
// ): Promise<CompanyType[]> {
//   const [rows] = await pool.query<CompanyTypeRow[]>(
//     `SELECT id, name
//      FROM company_types
//      WHERE filter_type = ? AND is_active = 1
//      ORDER BY sort_order ASC, name ASC`,
//     [filterType]
//   );

//   return rows.map((row) => ({
//     id: row.id,
//     name: row.name,
//   }));
// }

// export async function createCompanyType(
//   filterType: CompanyTypeFilter,
//   name: string
// ): Promise<CompanyType> {
//   const cleanName = name.trim();

//   const [existing] = await pool.query<CompanyTypeRow[]>(
//     `SELECT id
//      FROM company_types
//      WHERE filter_type = ?
//        AND is_active = 1
//        AND LOWER(name) = LOWER(?)
//      LIMIT 1`,
//     [filterType, cleanName]
//   );

//   if (existing.length > 0) {
//     throw new Error("This company type already exists in this list.");
//   }

//   const [maxRows] = await pool.query<RowDataPacket[]>(
//     `SELECT COALESCE(MAX(sort_order), 0) AS max_order
//      FROM company_types
//      WHERE filter_type = ? AND is_active = 1`,
//     [filterType]
//   );

//   const nextOrder = Number(maxRows[0]?.max_order ?? 0) + 1;

//   const [result] = await pool.query<ResultSetHeader>(
//     `INSERT INTO company_types
//       (name, filter_type, sort_order, is_active)
//      VALUES (?, ?, ?, 1)`,
//     [cleanName, filterType, nextOrder]
//   );

//   return {
//     id: result.insertId,
//     name: cleanName,
//   };
// }

// export async function updateCompanyType(
//   filterType: CompanyTypeFilter,
//   id: number,
//   name: string
// ): Promise<CompanyType | null> {
//   const cleanName = name.trim();

//   const [existing] = await pool.query<CompanyTypeRow[]>(
//     `SELECT id
//      FROM company_types
//      WHERE filter_type = ?
//        AND is_active = 1
//        AND LOWER(name) = LOWER(?)
//        AND id != ?
//      LIMIT 1`,
//     [filterType, cleanName, id]
//   );

//   if (existing.length > 0) {
//     throw new Error("Another company type with this name already exists in this list.");
//   }

//   const [result] = await pool.query<ResultSetHeader>(
//     `UPDATE company_types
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

// export async function deleteCompanyType(
//   filterType: CompanyTypeFilter,
//   id: number
// ): Promise<boolean> {
//   const [result] = await pool.query<ResultSetHeader>(
//     `UPDATE company_types
//      SET is_active = 0
//      WHERE id = ?
//        AND filter_type = ?
//        AND is_active = 1`,
//     [id, filterType]
//   );

//   return result.affectedRows > 0;
// }




import supabase from "../config/supabase";

export type CompanyTypeFilter = "include" | "exclude";

export interface CompanyType {
  id: number;
  name: string;
}

export function validateCompanyTypeFilter(
  type: string
): type is CompanyTypeFilter {
  return type === "include" || type === "exclude";
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function getCompanyTypes(
  filterType: CompanyTypeFilter
): Promise<CompanyType[]> {
  const { data, error } = await supabase
    .from("company_types")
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

export async function createCompanyType(
  filterType: CompanyTypeFilter,
  name: string
): Promise<CompanyType> {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error("Company type is required.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_types")
    .select("id")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .ilike("name", escapeIlike(cleanName))
    .limit(1);

  if (existingError) throw existingError;

  if (existing?.length) {
    throw new Error("This company type already exists in this list.");
  }

  const { data: maxRow, error: maxError } = await supabase
    .from("company_types")
    .select("sort_order")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (maxError) throw maxError;

  const nextOrder = Number(maxRow?.sort_order ?? 0) + 1;

  const { data, error } = await supabase
    .from("company_types")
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

export async function updateCompanyType(
  filterType: CompanyTypeFilter,
  id: number,
  name: string
): Promise<CompanyType | null> {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error("Company type is required.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_types")
    .select("id")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .ilike("name", escapeIlike(cleanName))
    .neq("id", id)
    .limit(1);

  if (existingError) throw existingError;

  if (existing?.length) {
    throw new Error(
      "Another company type with this name already exists in this list."
    );
  }

  const { data, error } = await supabase
    .from("company_types")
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

export async function deleteCompanyType(
  filterType: CompanyTypeFilter,
  id: number
): Promise<boolean> {
  const { data, error } = await supabase
    .from("company_types")
    .update({ is_active: false })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .select("id");

  if (error) throw error;

  return (data?.length ?? 0) > 0;
}
