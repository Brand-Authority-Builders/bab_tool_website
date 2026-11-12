
import { Request, Response } from "express";

import {
  getActiveIndustries,
  getActiveCompanySizes,
  getActiveSeniorities,
  getActiveJobFunctions,

  createIndustry as createIndustryService,
  updateIndustry as updateIndustryService,
  deleteIndustry as deleteIndustryService,

  getActiveCompanyTypes,
  createCompanyType,
  updateCompanyType,
  deleteCompanyType,

  getActiveLastFundingRoundNames,
  createLastFundingRoundName,
  updateLastFundingRoundName,
  deleteLastFundingRoundName,

  getActiveFundingRoundsNames,
  createFundingRoundsName,
  updateFundingRoundsName,
  deleteFundingRoundsName,

  getActiveEmployeeCountSeniorities,
  createEmployeeCountSeniority,
  updateEmployeeCountSeniority,
  deleteEmployeeCountSeniority,

  getActiveEmployeeCountDepartments,
  createEmployeeCountDepartment,
  updateEmployeeCountDepartment,
  deleteEmployeeCountDepartment,

  getActiveOwnershipStatuses,
  createOwnershipStatus,
  updateOwnershipStatus,
  deleteOwnershipStatus,

  getActiveVisitsBreakdownGenders,
  createVisitsBreakdownGender,
  updateVisitsBreakdownGender,
  deleteVisitsBreakdownGender,

  getActiveTabs,
  createTab,
  updateTab,
  deleteTab,

    getActivePeopleDepartments,
  createPeopleDepartment,
  updatePeopleDepartment,
  deletePeopleDepartment,

  getActivePeopleManagementLevels,
  createPeopleManagementLevel,
  updatePeopleManagementLevel,
  deletePeopleManagementLevel,

  getActiveEducationDegrees,
  createEducationDegree,
  updateEducationDegree,
  deleteEducationDegree,
} from "../services/filters.service";

// ======================================================
// SHARED HELPERS
// ======================================================

function parseId(value: string | string[] | undefined): number | null {
  if (typeof value !== "string") return null;

  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function getLabel(body: any): string {
  return typeof body?.label === "string" ? body.label.trim() : "";
}

function getName(body: any): string {
  return typeof body?.name === "string" ? body.name.trim() : "";
}

function setFilterCache(res: Response): void {
  res.setHeader(
    "Cache-Control",
    "public, max-age=3600, stale-while-revalidate=86400"
  );
}

// ======================================================
// INDUSTRIES
// ======================================================

export async function getIndustries(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const industries = await getActiveIndustries();

    setFilterCache(res);

    res.status(200).json({
      success: true,
      data: industries,
    });
  } catch (error) {
    console.error("Failed to fetch industries:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch industries",
    });
  }
}

export async function createIndustry(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const name = getName(req.body);

    if (!name || name.length > 255) {
      res.status(400).json({
        success: false,
        message: "Industry name is required and must be at most 255 characters.",
      });
      return;
    }

    const id = await createIndustryService(name);

    res.status(201).json({
      success: true,
      message: "Industry created successfully",
      data: { id, name },
    });
  } catch (error) {
    console.error("Failed to create industry:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create industry",
    });
  }
}

export async function updateIndustry(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const id = parseId(req.params.id);
    const name = getName(req.body);

    if (!id) {
      res.status(400).json({
        success: false,
        message: "A valid industry ID is required.",
      });
      return;
    }

    if (!name || name.length > 255) {
      res.status(400).json({
        success: false,
        message: "Industry name is required and must be at most 255 characters.",
      });
      return;
    }

    const updated = await updateIndustryService(id, name);

    if (!updated) {
      res.status(404).json({
        success: false,
        message: "Industry not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Industry updated successfully",
      data: { id, name },
    });
  } catch (error) {
    console.error("Failed to update industry:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update industry",
    });
  }
}

export async function deleteIndustry(
  req: Request,
  res: Response
): Promise<void> {
  try {
    const id = parseId(req.params.id);

    if (!id) {
      res.status(400).json({
        success: false,
        message: "A valid industry ID is required.",
      });
      return;
    }

    const deleted = await deleteIndustryService(id);

    if (!deleted) {
      res.status(404).json({
        success: false,
        message: "Industry not found",
      });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Industry deleted successfully",
    });
  } catch (error) {
    console.error("Failed to delete industry:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete industry",
    });
  }
}

// ======================================================
// EXISTING FILTERS
// ======================================================

export async function getCompanySizes(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const companySizes = await getActiveCompanySizes();

    setFilterCache(res);

    res.status(200).json({
      success: true,
      data: companySizes,
    });
  } catch (error) {
    console.error("Failed to fetch company sizes:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch company sizes",
    });
  }
}

export async function getSeniorities(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const seniorities = await getActiveSeniorities();

    setFilterCache(res);

    res.status(200).json({
      success: true,
      data: seniorities,
    });
  } catch (error) {
    console.error("Failed to fetch seniorities:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch seniorities",
    });
  }
}

export async function getJobFunctions(
  _req: Request,
  res: Response
): Promise<void> {
  try {
    const data = await getActiveJobFunctions();

    setFilterCache(res);

    res.status(200).json({
      success: true,
      data,
    });
  } catch (error) {
    console.error("Error fetching job functions:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch job functions",
    });
  }
}

// ======================================================
// REUSABLE FILTER OPTION CRUD HANDLERS
// ======================================================

type GetOptionsFunction = () => Promise<{ id: number; label: string }[]>;
type CreateOptionFunction = (label: string) => Promise<number>;
type UpdateOptionFunction = (id: number, label: string) => Promise<boolean>;
type DeleteOptionFunction = (id: number) => Promise<boolean>;

function createOptionHandlers(
  category: string,
  getOptions: GetOptionsFunction,
  createOption: CreateOptionFunction,
  updateOption: UpdateOptionFunction,
  deleteOption: DeleteOptionFunction
) {
  const getAll = async (_req: Request, res: Response): Promise<void> => {
    try {
      const data = await getOptions();

      setFilterCache(res);

      res.status(200).json({
        success: true,
        data,
      });
    } catch (error) {
      console.error(`Failed to fetch ${category}:`, error);

      res.status(500).json({
        success: false,
        message: `Failed to fetch ${category}`,
      });
    }
  };

  const create = async (req: Request, res: Response): Promise<void> => {
    try {
      const label = getLabel(req.body);

      if (!label || label.length > 255) {
        res.status(400).json({
          success: false,
          message: "Label is required and must be at most 255 characters.",
        });
        return;
      }

      const id = await createOption(label);

      res.status(201).json({
        success: true,
        message: `${category} option created successfully`,
        data: { id, label },
      });
    } catch (error) {
      console.error(`Failed to create ${category}:`, error);

      res.status(500).json({
        success: false,
        message: `Failed to create ${category}`,
      });
    }
  };

  const update = async (req: Request, res: Response): Promise<void> => {
    try {
      const id = parseId(req.params.id);
      const label = getLabel(req.body);

      if (!id) {
        res.status(400).json({
          success: false,
          message: "A valid ID is required.",
        });
        return;
      }

      if (!label || label.length > 255) {
        res.status(400).json({
          success: false,
          message: "Label is required and must be at most 255 characters.",
        });
        return;
      }

      const updated = await updateOption(id, label);

      if (!updated) {
        res.status(404).json({
          success: false,
          message: `${category} option not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: `${category} option updated successfully`,
        data: { id, label },
      });
    } catch (error) {
      console.error(`Failed to update ${category}:`, error);

      res.status(500).json({
        success: false,
        message: `Failed to update ${category}`,
      });
    }
  };

  const remove = async (req: Request, res: Response): Promise<void> => {
    try {
      const id = parseId(req.params.id);

      if (!id) {
        res.status(400).json({
          success: false,
          message: "A valid ID is required.",
        });
        return;
      }

      const deleted = await deleteOption(id);

      if (!deleted) {
        res.status(404).json({
          success: false,
          message: `${category} option not found`,
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: `${category} option deleted successfully`,
      });
    } catch (error) {
      console.error(`Failed to delete ${category}:`, error);

      res.status(500).json({
        success: false,
        message: `Failed to delete ${category}`,
      });
    }
  };

  return { getAll, create, update, remove };
}

// ======================================================
// COMPANY TYPE
// ======================================================

const companyTypeHandlers = createOptionHandlers(
  "Company type",
  getActiveCompanyTypes,
  createCompanyType,
  updateCompanyType,
  deleteCompanyType
);

export const getCompanyTypes = companyTypeHandlers.getAll;
export const createCompanyTypeOption = companyTypeHandlers.create;
export const updateCompanyTypeOption = companyTypeHandlers.update;
export const deleteCompanyTypeOption = companyTypeHandlers.remove;

// ======================================================
// LAST FUNDING ROUND NAME
// ======================================================

const lastFundingRoundHandlers = createOptionHandlers(
  "Last funding round name",
  getActiveLastFundingRoundNames,
  createLastFundingRoundName,
  updateLastFundingRoundName,
  deleteLastFundingRoundName
);

export const getLastFundingRoundNames = lastFundingRoundHandlers.getAll;
export const createLastFundingRoundNameOption = lastFundingRoundHandlers.create;
export const updateLastFundingRoundNameOption = lastFundingRoundHandlers.update;
export const deleteLastFundingRoundNameOption = lastFundingRoundHandlers.remove;

// ======================================================
// FUNDING ROUNDS NAME
// ======================================================

const fundingRoundsHandlers = createOptionHandlers(
  "Funding rounds name",
  getActiveFundingRoundsNames,
  createFundingRoundsName,
  updateFundingRoundsName,
  deleteFundingRoundsName
);

export const getFundingRoundsNames = fundingRoundsHandlers.getAll;
export const createFundingRoundsNameOption = fundingRoundsHandlers.create;
export const updateFundingRoundsNameOption = fundingRoundsHandlers.update;
export const deleteFundingRoundsNameOption = fundingRoundsHandlers.remove;

// ======================================================
// EMPLOYEE COUNT SENIORITY
// ======================================================

const employeeCountSeniorityHandlers = createOptionHandlers(
  "Employee count seniority",
  getActiveEmployeeCountSeniorities,
  createEmployeeCountSeniority,
  updateEmployeeCountSeniority,
  deleteEmployeeCountSeniority
);

export const getEmployeeCountSeniorities = employeeCountSeniorityHandlers.getAll;
export const createEmployeeCountSeniorityOption = employeeCountSeniorityHandlers.create;
export const updateEmployeeCountSeniorityOption = employeeCountSeniorityHandlers.update;
export const deleteEmployeeCountSeniorityOption = employeeCountSeniorityHandlers.remove;

// ======================================================
// EMPLOYEE COUNT DEPARTMENT
// ======================================================

const employeeCountDepartmentHandlers = createOptionHandlers(
  "Employee count department",
  getActiveEmployeeCountDepartments,
  createEmployeeCountDepartment,
  updateEmployeeCountDepartment,
  deleteEmployeeCountDepartment
);

export const getEmployeeCountDepartments = employeeCountDepartmentHandlers.getAll;
export const createEmployeeCountDepartmentOption = employeeCountDepartmentHandlers.create;
export const updateEmployeeCountDepartmentOption = employeeCountDepartmentHandlers.update;
export const deleteEmployeeCountDepartmentOption = employeeCountDepartmentHandlers.remove;

// ======================================================
// OWNERSHIP STATUS
// ======================================================

const ownershipStatusHandlers = createOptionHandlers(
  "Ownership status",
  getActiveOwnershipStatuses,
  createOwnershipStatus,
  updateOwnershipStatus,
  deleteOwnershipStatus
);

export const getOwnershipStatuses = ownershipStatusHandlers.getAll;
export const createOwnershipStatusOption = ownershipStatusHandlers.create;
export const updateOwnershipStatusOption = ownershipStatusHandlers.update;
export const deleteOwnershipStatusOption = ownershipStatusHandlers.remove;

// ======================================================
// VISITS BREAKDOWN BY GENDER
// ======================================================

const visitsBreakdownGenderHandlers = createOptionHandlers(
  "Visits breakdown by gender",
  getActiveVisitsBreakdownGenders,
  createVisitsBreakdownGender,
  updateVisitsBreakdownGender,
  deleteVisitsBreakdownGender
);

export const getVisitsBreakdownGenders = visitsBreakdownGenderHandlers.getAll;
export const createVisitsBreakdownGenderOption = visitsBreakdownGenderHandlers.create;
export const updateVisitsBreakdownGenderOption = visitsBreakdownGenderHandlers.update;
export const deleteVisitsBreakdownGenderOption = visitsBreakdownGenderHandlers.remove;

// ======================================================
// TAB
// ======================================================

const tabHandlers = createOptionHandlers(
  "Tab",
  getActiveTabs,
  createTab,
  updateTab,
  deleteTab
);

export const getTabs = tabHandlers.getAll;
export const createTabOption = tabHandlers.create;
export const updateTabOption = tabHandlers.update;
export const deleteTabOption = tabHandlers.remove;


// ======================================================
// PEOPLE FILTER DEPARTMENTS
// ======================================================

const peopleDepartmentHandlers = createOptionHandlers(
  "People department",
  getActivePeopleDepartments,
  createPeopleDepartment,
  updatePeopleDepartment,
  deletePeopleDepartment
);

export const getPeopleDepartments = peopleDepartmentHandlers.getAll;
export const createPeopleDepartmentOption = peopleDepartmentHandlers.create;
export const updatePeopleDepartmentOption = peopleDepartmentHandlers.update;
export const deletePeopleDepartmentOption = peopleDepartmentHandlers.remove;


// ======================================================
// PEOPLE MANAGEMENT LEVELS
// ======================================================

const peopleManagementLevelHandlers = createOptionHandlers(
  "People management level",
  getActivePeopleManagementLevels,
  createPeopleManagementLevel,
  updatePeopleManagementLevel,
  deletePeopleManagementLevel
);

export const getPeopleManagementLevels =
  peopleManagementLevelHandlers.getAll;

export const createPeopleManagementLevelOption =
  peopleManagementLevelHandlers.create;

export const updatePeopleManagementLevelOption =
  peopleManagementLevelHandlers.update;

export const deletePeopleManagementLevelOption =
  peopleManagementLevelHandlers.remove;


// ======================================================
// EDUCATION DEGREES
// ======================================================

const educationDegreeHandlers = createOptionHandlers(
  "Education degree",
  getActiveEducationDegrees,
  createEducationDegree,
  updateEducationDegree,
  deleteEducationDegree
);

export const getEducationDegrees = educationDegreeHandlers.getAll;
export const createEducationDegreeOption = educationDegreeHandlers.create;
export const updateEducationDegreeOption = educationDegreeHandlers.update;
export const deleteEducationDegreeOption = educationDegreeHandlers.remove;