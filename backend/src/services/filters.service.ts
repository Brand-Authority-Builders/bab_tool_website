
import type { RowDataPacket, ResultSetHeader } from "mysql2";
import pool from "../config/db";

// ======================================================
// TYPES
// ======================================================

export interface Industry {
  id: number;
  name: string;
}

export interface CompanyFilterOption {
  id: number;
  label: string;
}

interface IndustryRow extends RowDataPacket {
  id: number;
  name: string;
  sort_order: number;
}

interface OptionRow extends RowDataPacket {
  id: number;
  label: string;
  sort_order: number;
}

// ======================================================
// INDUSTRIES CACHE
// ======================================================

let industryCache: {
  data: Industry[];
  expiresAt: number;
} | null = null;

const INDUSTRY_CACHE_TTL = 60 * 60 * 1000;

function invalidateIndustryCache(): void {
  industryCache = null;
}

// ======================================================
// INDUSTRIES CRUD
// ======================================================

export async function getActiveIndustries(): Promise<Industry[]> {
  if (industryCache && industryCache.expiresAt > Date.now()) {
    return industryCache.data;
  }

  const [rows] = await pool.query<IndustryRow[]>(
    `SELECT id, name, sort_order
     FROM industries
     WHERE is_active = 1
     ORDER BY sort_order ASC, name ASC`
  );

  const industries: Industry[] = rows.map((row) => ({
    id: row.id,
    name: row.name,
  }));

  industryCache = {
    data: industries,
    expiresAt: Date.now() + INDUSTRY_CACHE_TTL,
  };

  return industries;
}

export async function createIndustry(name: string): Promise<number> {
  const [sortRows] = await pool.query<RowDataPacket[]>(
    `SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_sort_order
     FROM industries`
  );

  const sortOrder = Number(sortRows[0].next_sort_order);

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO industries (name, sort_order)
     VALUES (?, ?)`,
    [name, sortOrder]
  );

  invalidateIndustryCache();

  return result.insertId;
}

export async function updateIndustry(
  id: number,
  name: string
): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE industries
     SET name = ?
     WHERE id = ? AND is_active = 1`,
    [name, id]
  );

  if (result.affectedRows === 0) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id FROM industries
       WHERE id = ? AND is_active = 1`,
      [id]
    );

    if (rows.length === 0) return false;
  }

  invalidateIndustryCache();

  return true;
}

export async function deleteIndustry(id: number): Promise<boolean> {
  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE industries
     SET is_active = 0
     WHERE id = ? AND is_active = 1`,
    [id]
  );

  if (result.affectedRows === 0) return false;

  invalidateIndustryCache();

  return true;
}

// ======================================================
// COMPANY FILTER OPTION CONFIGURATION
// ======================================================

type CompanyOptionType =
  | "type"
  | "last-funding-round-name"
  | "funding-rounds-name"
  | "employee-count-seniority"
  | "employee-count-department"
  | "ownership-status"
  | "visits-breakdown-gender"
  | "tab"
  | "company-size"
  | "seniority"
  | "job-function"
  | "people-department"
  | "people-management-level"
  | "education-degree";

const COMPANY_OPTION_TABLES: Record<CompanyOptionType, string> = {
  type: "company_types",
  "last-funding-round-name": "last_funding_round_names",
  "funding-rounds-name": "funding_round_names",
  "employee-count-seniority": "employee_count_seniorities",
  "employee-count-department": "employee_count_departments",
  "ownership-status": "ownership_statuses",
  "visits-breakdown-gender": "visits_breakdown_genders",
  tab: "tabs",
  "company-size": "company_sizes",
  seniority: "seniority_options",
  "job-function": "job_functions",
    "people-department": "people_filter_departments",
  "people-management-level": "people_management_levels",
  "education-degree": "education_degrees",
};

// ======================================================
// COMPANY FILTER OPTION CACHE
// ======================================================

const OPTION_CACHE_TTL = 60 * 60 * 1000;

const optionCache: Partial<
  Record<
    CompanyOptionType,
    {
      data: CompanyFilterOption[];
      expiresAt: number;
    }
  >
> = {};

function invalidateOptionCache(type: CompanyOptionType): void {
  delete optionCache[type];
}

// ======================================================
// GENERIC COMPANY FILTER OPTION CRUD
// ======================================================

async function getActiveOptions(
  type: CompanyOptionType
): Promise<CompanyFilterOption[]> {
  const cached = optionCache[type];

  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const table = COMPANY_OPTION_TABLES[type];

  const [rows] = await pool.query<OptionRow[]>(
    `SELECT id, label, sort_order
     FROM ${table}
     WHERE is_active = 1
     ORDER BY sort_order ASC, label ASC`
  );

  const options: CompanyFilterOption[] = rows.map((row) => ({
    id: row.id,
    label: row.label,
  }));

  optionCache[type] = {
    data: options,
    expiresAt: Date.now() + OPTION_CACHE_TTL,
  };

  return options;
}

async function createOption(
  type: CompanyOptionType,
  label: string
): Promise<number> {
  const table = COMPANY_OPTION_TABLES[type];

  const [sortRows] = await pool.query<RowDataPacket[]>(
    `SELECT COALESCE(MAX(sort_order), 0) + 1 AS next_sort_order
     FROM ${table}`
  );

  const sortOrder = Number(sortRows[0].next_sort_order);

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO ${table} (label, sort_order)
     VALUES (?, ?)`,
    [label, sortOrder]
  );

  invalidateOptionCache(type);

  return result.insertId;
}

async function updateOption(
  type: CompanyOptionType,
  id: number,
  label: string
): Promise<boolean> {
  const table = COMPANY_OPTION_TABLES[type];

  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE ${table}
     SET label = ?
     WHERE id = ? AND is_active = 1`,
    [label, id]
  );

  if (result.affectedRows === 0) {
    const [rows] = await pool.execute<RowDataPacket[]>(
      `SELECT id
       FROM ${table}
       WHERE id = ? AND is_active = 1`,
      [id]
    );

    if (rows.length === 0) return false;
  }

  invalidateOptionCache(type);

  return true;
}

async function deleteOption(
  type: CompanyOptionType,
  id: number
): Promise<boolean> {
  const table = COMPANY_OPTION_TABLES[type];

  const [result] = await pool.execute<ResultSetHeader>(
    `UPDATE ${table}
     SET is_active = 0
     WHERE id = ? AND is_active = 1`,
    [id]
  );

  if (result.affectedRows === 0) return false;

  invalidateOptionCache(type);

  return true;
}

// ======================================================
// TYPE CRUD
// ======================================================

export async function getActiveCompanyTypes() {
  return getActiveOptions("type");
}

export async function createCompanyType(label: string) {
  return createOption("type", label);
}

export async function updateCompanyType(
  id: number,
  label: string
) {
  return updateOption("type", id, label);
}

export async function deleteCompanyType(id: number) {
  return deleteOption("type", id);
}

// ======================================================
// LAST FUNDING ROUND NAME CRUD
// ======================================================

export async function getActiveLastFundingRoundNames() {
  return getActiveOptions("last-funding-round-name");
}

export async function createLastFundingRoundName(label: string) {
  return createOption("last-funding-round-name", label);
}

export async function updateLastFundingRoundName(
  id: number,
  label: string
) {
  return updateOption("last-funding-round-name", id, label);
}

export async function deleteLastFundingRoundName(id: number) {
  return deleteOption("last-funding-round-name", id);
}

// ======================================================
// FUNDING ROUNDS NAME CRUD
// ======================================================

export async function getActiveFundingRoundsNames() {
  return getActiveOptions("funding-rounds-name");
}

export async function createFundingRoundsName(label: string) {
  return createOption("funding-rounds-name", label);
}

export async function updateFundingRoundsName(
  id: number,
  label: string
) {
  return updateOption("funding-rounds-name", id, label);
}

export async function deleteFundingRoundsName(id: number) {
  return deleteOption("funding-rounds-name", id);
}


// ======================================================
// EMPLOYEE COUNT SENIORITY CRUD
// ======================================================

export async function getActiveEmployeeCountSeniorities() {
  return getActiveOptions("employee-count-seniority");
}

export async function createEmployeeCountSeniority(label: string) {
  return createOption("employee-count-seniority", label);
}

export async function updateEmployeeCountSeniority(id: number, label: string) {
  return updateOption("employee-count-seniority", id, label);
}

export async function deleteEmployeeCountSeniority(id: number) {
  return deleteOption("employee-count-seniority", id);
}

// ======================================================
// EMPLOYEE COUNT DEPARTMENT CRUD
// ======================================================

export async function getActiveEmployeeCountDepartments() {
  return getActiveOptions("employee-count-department");
}

export async function createEmployeeCountDepartment(label: string) {
  return createOption("employee-count-department", label);
}

export async function updateEmployeeCountDepartment(id: number, label: string) {
  return updateOption("employee-count-department", id, label);
}

export async function deleteEmployeeCountDepartment(id: number) {
  return deleteOption("employee-count-department", id);
}

// ======================================================
// OWNERSHIP STATUS CRUD
// ======================================================

export async function getActiveOwnershipStatuses() {
  return getActiveOptions("ownership-status");
}

export async function createOwnershipStatus(label: string) {
  return createOption("ownership-status", label);
}

export async function updateOwnershipStatus(id: number, label: string) {
  return updateOption("ownership-status", id, label);
}

export async function deleteOwnershipStatus(id: number) {
  return deleteOption("ownership-status", id);
}

// ======================================================
// VISITS BREAKDOWN BY GENDER CRUD
// ======================================================

export async function getActiveVisitsBreakdownGenders() {
  return getActiveOptions("visits-breakdown-gender");
}

export async function createVisitsBreakdownGender(label: string) {
  return createOption("visits-breakdown-gender", label);
}

export async function updateVisitsBreakdownGender(id: number, label: string) {
  return updateOption("visits-breakdown-gender", id, label);
}

export async function deleteVisitsBreakdownGender(id: number) {
  return deleteOption("visits-breakdown-gender", id);
}

// ======================================================
// TAB CRUD
// ======================================================

export async function getActiveTabs() {
  return getActiveOptions("tab");
}

export async function createTab(label: string) {
  return createOption("tab", label);
}

export async function updateTab(id: number, label: string) {
  return updateOption("tab", id, label);
}

export async function deleteTab(id: number) {
  return deleteOption("tab", id);
}

// ======================================================
// COMPANY SIZES
// ======================================================

export async function getActiveCompanySizes() {
  return getActiveOptions("company-size");
}

// ======================================================
// SENIORITIES
// ======================================================

export async function getActiveSeniorities() {
  return getActiveOptions("seniority");
}

// ======================================================
// JOB FUNCTIONS
// ======================================================

export async function getActiveJobFunctions() {
  return getActiveOptions("job-function");
}


// ======================================================
// PEOPLE FILTER DEPARTMENTS CRUD
// ======================================================

export async function getActivePeopleDepartments() {
  return getActiveOptions("people-department");
}

export async function createPeopleDepartment(label: string) {
  return createOption("people-department", label);
}

export async function updatePeopleDepartment(id: number, label: string) {
  return updateOption("people-department", id, label);
}

export async function deletePeopleDepartment(id: number) {
  return deleteOption("people-department", id);
}

// ======================================================
// PEOPLE MANAGEMENT LEVELS CRUD
// ======================================================

export async function getActivePeopleManagementLevels() {
  return getActiveOptions("people-management-level");
}

export async function createPeopleManagementLevel(label: string) {
  return createOption("people-management-level", label);
}

export async function updatePeopleManagementLevel(id: number, label: string) {
  return updateOption("people-management-level", id, label);
}

export async function deletePeopleManagementLevel(id: number) {
  return deleteOption("people-management-level", id);
}

// ======================================================
// EDUCATION DEGREES CRUD
// ======================================================

export async function getActiveEducationDegrees() {
  return getActiveOptions("education-degree");
}

export async function createEducationDegree(label: string) {
  return createOption("education-degree", label);
}

export async function updateEducationDegree(id: number, label: string) {
  return updateOption("education-degree", id, label);
}

export async function deleteEducationDegree(id: number) {
  return deleteOption("education-degree", id);
}