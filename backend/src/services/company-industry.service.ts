// import type { ResultSetHeader, RowDataPacket } from "mysql2";
// import pool from "../config/db";

// export type IndustryFilterType = "include" | "exclude";

// interface IndustryRow extends RowDataPacket {
//   id: number;
//   name: string;
//   filter_type: IndustryFilterType;
//   sort_order: number;
// }

// export interface Industry {
//   id: number;
//   name: string;
// }

// function validateFilterType(type: string): type is IndustryFilterType {
//   return type === "include" || type === "exclude";
// }

// export async function getIndustries(
//   filterType: IndustryFilterType
// ): Promise<Industry[]> {
//   const [rows] = await pool.query<IndustryRow[]>(
//     `SELECT id, name
//      FROM company_industries
//      WHERE filter_type = ? AND is_active = 1
//      ORDER BY sort_order ASC, name ASC`,
//     [filterType]
//   );

//   return rows.map((row) => ({
//     id: row.id,
//     name: row.name,
//   }));
// }

// export async function createIndustry(
//   filterType: IndustryFilterType,
//   name: string
// ): Promise<Industry> {
//   const cleanName = name.trim();

//   const [existing] = await pool.query<IndustryRow[]>(
//     `SELECT id, name
//      FROM company_industries
//      WHERE filter_type = ?
//        AND is_active = 1
//        AND LOWER(name) = LOWER(?)
//      LIMIT 1`,
//     [filterType, cleanName]
//   );

//   if (existing.length > 0) {
//     throw new Error("This industry already exists in this list.");
//   }

//   const [maxRows] = await pool.query<RowDataPacket[]>(
//     `SELECT COALESCE(MAX(sort_order), 0) AS max_order
//      FROM company_industries
//      WHERE filter_type = ? AND is_active = 1`,
//     [filterType]
//   );

//   const nextOrder = Number(maxRows[0]?.max_order ?? 0) + 1;

//   const [result] = await pool.query<ResultSetHeader>(
//     `INSERT INTO company_industries
//       (name, filter_type, sort_order, is_active)
//      VALUES (?, ?, ?, 1)`,
//     [cleanName, filterType, nextOrder]
//   );

//   return {
//     id: result.insertId,
//     name: cleanName,
//   };
// }

// export async function updateIndustry(
//   filterType: IndustryFilterType,
//   id: number,
//   name: string
// ): Promise<Industry | null> {
//   const cleanName = name.trim();

//   const [existing] = await pool.query<IndustryRow[]>(
//     `SELECT id
//      FROM company_industries
//      WHERE filter_type = ?
//        AND is_active = 1
//        AND LOWER(name) = LOWER(?)
//        AND id != ?
//      LIMIT 1`,
//     [filterType, cleanName, id]
//   );

//   if (existing.length > 0) {
//     throw new Error("Another industry with this name already exists in this list.");
//   }

//   const [result] = await pool.query<ResultSetHeader>(
//     `UPDATE company_industries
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

// export async function deleteIndustry(
//   filterType: IndustryFilterType,
//   id: number
// ): Promise<boolean> {
//   const [result] = await pool.query<ResultSetHeader>(
//     `UPDATE company_industries
//      SET is_active = 0
//      WHERE id = ?
//        AND filter_type = ?
//        AND is_active = 1`,
//     [id, filterType]
//   );

//   return result.affectedRows > 0;
// }

// export { validateFilterType };




import supabase from "../config/supabase";

export type IndustryFilterType = "include" | "exclude";

export interface Industry {
  id: number;
  name: string;
}

function validateFilterType(type: string): type is IndustryFilterType {
  return type === "include" || type === "exclude";
}

function escapeIlike(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function getIndustries(
  filterType: IndustryFilterType
): Promise<Industry[]> {
  const { data, error } = await supabase
    .from("company_industries")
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

export async function createIndustry(
  filterType: IndustryFilterType,
  name: string
): Promise<Industry> {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error("Industry name is required");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_industries")
    .select("id")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .ilike("name", escapeIlike(cleanName))
    .limit(1);

  if (existingError) throw existingError;

  if (existing && existing.length > 0) {
    throw new Error("This industry already exists in this list.");
  }

  const { data: maxRow, error: maxError } = await supabase
    .from("company_industries")
    .select("sort_order")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (maxError) throw maxError;

  const nextOrder = Number(maxRow?.sort_order ?? 0) + 1;

  const { data, error } = await supabase
    .from("company_industries")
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

export async function updateIndustry(
  filterType: IndustryFilterType,
  id: number,
  name: string
): Promise<Industry | null> {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error("Industry name is required");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_industries")
    .select("id")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .ilike("name", escapeIlike(cleanName))
    .neq("id", id)
    .limit(1);

  if (existingError) throw existingError;

  if (existing && existing.length > 0) {
    throw new Error(
      "Another industry with this name already exists in this list."
    );
  }

  const { data, error } = await supabase
    .from("company_industries")
    .update({ name: cleanName })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .select("id")
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id,
    name: cleanName,
  };
}

export async function deleteIndustry(
  filterType: IndustryFilterType,
  id: number
): Promise<boolean> {
  const { data, error } = await supabase
    .from("company_industries")
    .update({ is_active: false })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .select("id");

  if (error) throw error;

  return (data?.length ?? 0) > 0;
}

export { validateFilterType };
