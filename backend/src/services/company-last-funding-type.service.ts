
// import pool from "../config/db";

// export type CompanyLastFundingTypeFilter = "include" | "exclude";

// export function validateCompanyLastFundingTypeFilter(
//   value: string
// ): value is CompanyLastFundingTypeFilter {
//   return value === "include" || value === "exclude";
// }

// export async function getCompanyLastFundingTypes(
//   filterType: CompanyLastFundingTypeFilter
// ) {
//   const [rows] = await pool.query(
//     `SELECT id, name
//      FROM company_last_funding_types
//      WHERE filter_type = ? AND is_active = 1
//      ORDER BY sort_order ASC, name ASC`,
//     [filterType]
//   );

//   return rows;
// }

// export async function createCompanyLastFundingType(
//   name: string,
//   filterType: CompanyLastFundingTypeFilter
// ) {
//   const [existing]: any = await pool.query(
//     `SELECT id
//      FROM company_last_funding_types
//      WHERE name = ? AND filter_type = ? AND is_active = 1
//      LIMIT 1`,
//     [name, filterType]
//   );

//   if (existing.length > 0) {
//     throw new Error("This funding type already exists in this list");
//   }

//   const [sortRows]: any = await pool.query(
//     `SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_order
//      FROM company_last_funding_types
//      WHERE filter_type = ?`,
//     [filterType]
//   );

//   const sortOrder = sortRows[0].next_order;

//   const [result]: any = await pool.query(
//     `INSERT INTO company_last_funding_types
//      (name, filter_type, sort_order, is_active)
//      VALUES (?, ?, ?, 1)`,
//     [name, filterType, sortOrder]
//   );

//   return {
//     id: result.insertId,
//     name,
//   };
// }

// export async function updateCompanyLastFundingType(
//   id: number,
//   name: string,
//   filterType: CompanyLastFundingTypeFilter
// ) {
//   const [existing]: any = await pool.query(
//     `SELECT id
//      FROM company_last_funding_types
//      WHERE name = ? AND filter_type = ? AND is_active = 1 AND id != ?
//      LIMIT 1`,
//     [name, filterType, id]
//   );

//   if (existing.length > 0) {
//     throw new Error("This funding type already exists in this list");
//   }

//   const [result]: any = await pool.query(
//     `UPDATE company_last_funding_types
//      SET name = ?
//      WHERE id = ? AND filter_type = ? AND is_active = 1`,
//     [name, id, filterType]
//   );

//   if ((result as any).affectedRows === 0) {
//     throw new Error("Funding type not found");
//   }

//   return { id, name };
// }

// export async function deleteCompanyLastFundingType(
//   id: number,
//   filterType: CompanyLastFundingTypeFilter
// ) {
//   const [result]: any = await pool.query(
//     `UPDATE company_last_funding_types
//      SET is_active = 0
//      WHERE id = ? AND filter_type = ? AND is_active = 1`,
//     [id, filterType]
//   );

//   if ((result as any).affectedRows === 0) {
//     throw new Error("Funding type not found");
//   }

//   return true;
// }




import supabase from "../config/supabase";

export type CompanyLastFundingTypeFilter = "include" | "exclude";

export function validateCompanyLastFundingTypeFilter(
  value: string
): value is CompanyLastFundingTypeFilter {
  return value === "include" || value === "exclude";
}

export async function getCompanyLastFundingTypes(
  filterType: CompanyLastFundingTypeFilter
) {
  const { data, error } = await supabase
    .from("company_last_funding_types")
    .select("id, name")
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (error) throw error;

  return data || [];
}

export async function createCompanyLastFundingType(
  name: string,
  filterType: CompanyLastFundingTypeFilter
) {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error("Funding type is required.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_last_funding_types")
    .select("id")
    .ilike("name", cleanName)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .limit(1);

  if (existingError) throw existingError;

  if (existing?.length) {
    throw new Error("This funding type already exists in this list");
  }

  const { data: maxRow, error: maxError } = await supabase
    .from("company_last_funding_types")
    .select("sort_order")
    .eq("filter_type", filterType)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (maxError) throw maxError;

  const sortOrder = Number(maxRow?.sort_order ?? 0) + 1;

  const { data, error } = await supabase
    .from("company_last_funding_types")
    .insert({
      name: cleanName,
      filter_type: filterType,
      sort_order: sortOrder,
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

export async function updateCompanyLastFundingType(
  id: number,
  name: string,
  filterType: CompanyLastFundingTypeFilter
) {
  const cleanName = name.trim();

  if (!cleanName) {
    throw new Error("Funding type is required.");
  }

  const { data: existing, error: existingError } = await supabase
    .from("company_last_funding_types")
    .select("id")
    .ilike("name", cleanName)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .neq("id", id)
    .limit(1);

  if (existingError) throw existingError;

  if (existing?.length) {
    throw new Error("This funding type already exists in this list");
  }

  const { data, error } = await supabase
    .from("company_last_funding_types")
    .update({ name: cleanName })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .select("id")
    .maybeSingle();

  if (error) throw error;

  if (!data) {
    throw new Error("Funding type not found");
  }

  return { id, name: cleanName };
}

export async function deleteCompanyLastFundingType(
  id: number,
  filterType: CompanyLastFundingTypeFilter
) {
  const { data, error } = await supabase
    .from("company_last_funding_types")
    .update({ is_active: false })
    .eq("id", id)
    .eq("filter_type", filterType)
    .eq("is_active", true)
    .select("id");

  if (error) throw error;

  if (!data?.length) {
    throw new Error("Funding type not found");
  }

  return true;
}
