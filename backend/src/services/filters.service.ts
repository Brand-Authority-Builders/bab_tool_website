import pool from "../config/db";

export interface Industry {
  id: number;
  name: string;
}

export async function getActiveIndustries(): Promise<Industry[]> {
  // Temporary diagnostic
  const [diagnostics] = await pool.query(`
    SELECT
      DATABASE() AS database_name,
      COUNT(*) AS total_industries,
      SUM(is_active = 1) AS active_industries
    FROM industries
  `);

  console.log("INDUSTRY DATABASE DIAGNOSTICS:", diagnostics);

  const [rows] = await pool.query(
    `SELECT id, name
     FROM industries
     WHERE is_active = 1
     ORDER BY sort_order ASC, name ASC`
  );

  console.log("INDUSTRIES RETURNED:", (rows as Industry[]).length);

  return rows as Industry[];
}


export interface CompanySize {
  id: number;
  label: string;
  value: string;
}

export async function getActiveCompanySizes(): Promise<CompanySize[]> {
  const [rows] = await pool.query(
    `SELECT id, label, value
     FROM company_sizes
     WHERE is_active = 1
     ORDER BY sort_order ASC, id ASC`
  );

  return rows as CompanySize[];
}


export interface Seniority {
  id: number;
  label: string;
  value: string;
}

export async function getActiveSeniorities(): Promise<Seniority[]> {
  const [rows] = await pool.query(
    `SELECT id, label, value
     FROM seniority_options
     WHERE is_active = 1
     ORDER BY sort_order ASC, id ASC`
  );

  return rows as Seniority[];
}

export const getActiveJobFunctions = async () => {
  const [rows] = await pool.query(
    `SELECT id, label, value
     FROM job_functions
     WHERE is_active = 1
     ORDER BY sort_order ASC`
  );

  return rows;
};