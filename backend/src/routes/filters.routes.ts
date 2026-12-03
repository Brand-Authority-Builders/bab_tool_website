
import { Router } from "express";

import {
  getCompanyLastFundingTypesHandler,
  createCompanyLastFundingTypeHandler,
  updateCompanyLastFundingTypeHandler,
  deleteCompanyLastFundingTypeHandler,
} from "../controllers/company-last-funding-type.controller";

import {
  getCompanyMxHandler,
  createCompanyMxHandler,
  updateCompanyMxHandler,
  deleteCompanyMxHandler,
} from "../controllers/company-mx.controller";

import {
  getCompanyTypesHandler,
  createCompanyTypeHandler,
  updateCompanyTypeHandler,
  deleteCompanyTypeHandler,
} from "../controllers/company-type.controller";

import {
  getIndustries,
  getCompanySizes,
  getSeniorities,
  getJobFunctions,

  createIndustry,
  updateIndustry,
  deleteIndustry,

  getCompanyTypes,
  createCompanyTypeOption,
  updateCompanyTypeOption,
  deleteCompanyTypeOption,

  getLastFundingRoundNames,
  createLastFundingRoundNameOption,
  updateLastFundingRoundNameOption,
  deleteLastFundingRoundNameOption,

  getFundingRoundsNames,
  createFundingRoundsNameOption,
  updateFundingRoundsNameOption,
  deleteFundingRoundsNameOption,

  getEmployeeCountSeniorities,
  createEmployeeCountSeniorityOption,
  updateEmployeeCountSeniorityOption,
  deleteEmployeeCountSeniorityOption,

  getEmployeeCountDepartments,
  createEmployeeCountDepartmentOption,
  updateEmployeeCountDepartmentOption,
  deleteEmployeeCountDepartmentOption,

  getOwnershipStatuses,
  createOwnershipStatusOption,
  updateOwnershipStatusOption,
  deleteOwnershipStatusOption,

  getVisitsBreakdownGenders,
  createVisitsBreakdownGenderOption,
  updateVisitsBreakdownGenderOption,
  deleteVisitsBreakdownGenderOption,

  getTabs,
  createTabOption,
  updateTabOption,
  deleteTabOption,

  // People filters
  getPeopleDepartments,
  createPeopleDepartmentOption,
  updatePeopleDepartmentOption,
  deletePeopleDepartmentOption,

  getPeopleManagementLevels,
  createPeopleManagementLevelOption,
  updatePeopleManagementLevelOption,
  deletePeopleManagementLevelOption,

  getEducationDegrees,
  createEducationDegreeOption,
  updateEducationDegreeOption,
  deleteEducationDegreeOption,
} from "../controllers/filters.controller";

import {
  getCompanyIndustries,
  createCompanyIndustry,
  updateCompanyIndustry,
  deleteCompanyIndustry,
} from "../controllers/company-industry.controller";

import {
  getCompanyOptions,
  getCompanyOptionByType,
  createCompanyOption,
  updateCompanyOption,
  deleteCompanyOption,
} from "../controllers/company-options.controller";

const router = Router();

// ======================================================
// INDUSTRIES
// Shared by People and Company filters
// ======================================================

router.get("/industries", getIndustries);
router.post("/industries", createIndustry);
router.put("/industries/:id", updateIndustry);
router.delete("/industries/:id", deleteIndustry);

// ======================================================
// EXISTING COMPANY FILTERS
// ======================================================

router.get("/company-sizes", getCompanySizes);
router.get("/seniorities", getSeniorities);
router.get("/job-functions", getJobFunctions);

// ======================================================
// COMPANY TYPE
// ======================================================

router.get("/types", getCompanyTypes);
router.post("/types", createCompanyTypeOption);
router.put("/types/:id", updateCompanyTypeOption);
router.delete("/types/:id", deleteCompanyTypeOption);

// ======================================================
// LAST FUNDING ROUND NAME
// ======================================================

router.get("/last-funding-round-names", getLastFundingRoundNames);
router.post("/last-funding-round-names", createLastFundingRoundNameOption);
router.put("/last-funding-round-names/:id", updateLastFundingRoundNameOption);
router.delete("/last-funding-round-names/:id", deleteLastFundingRoundNameOption);

// ======================================================
// FUNDING ROUNDS NAME
// ======================================================

router.get("/funding-rounds-names", getFundingRoundsNames);
router.post("/funding-rounds-names", createFundingRoundsNameOption);
router.put("/funding-rounds-names/:id", updateFundingRoundsNameOption);
router.delete("/funding-rounds-names/:id", deleteFundingRoundsNameOption);

// ======================================================
// EMPLOYEE COUNT SENIORITY
// ======================================================

router.get("/employee-count-seniorities", getEmployeeCountSeniorities);
router.post("/employee-count-seniorities", createEmployeeCountSeniorityOption);
router.put("/employee-count-seniorities/:id", updateEmployeeCountSeniorityOption);
router.delete("/employee-count-seniorities/:id", deleteEmployeeCountSeniorityOption);

// ======================================================
// EMPLOYEE COUNT DEPARTMENT
// ======================================================

router.get("/employee-count-departments", getEmployeeCountDepartments);
router.post("/employee-count-departments", createEmployeeCountDepartmentOption);
router.put("/employee-count-departments/:id", updateEmployeeCountDepartmentOption);
router.delete("/employee-count-departments/:id", deleteEmployeeCountDepartmentOption);

// ======================================================
// OWNERSHIP STATUS
// ======================================================

router.get("/ownership-statuses", getOwnershipStatuses);
router.post("/ownership-statuses", createOwnershipStatusOption);
router.put("/ownership-statuses/:id", updateOwnershipStatusOption);
router.delete("/ownership-statuses/:id", deleteOwnershipStatusOption);

// ======================================================
// VISITS BREAKDOWN BY GENDER
// ======================================================

router.get("/visits-breakdown-genders", getVisitsBreakdownGenders);
router.post("/visits-breakdown-genders", createVisitsBreakdownGenderOption);
router.put("/visits-breakdown-genders/:id", updateVisitsBreakdownGenderOption);
router.delete("/visits-breakdown-genders/:id", deleteVisitsBreakdownGenderOption);

// ======================================================
// TAB
// Shared by People and Company filters
// ======================================================

router.get("/tabs", getTabs);
router.post("/tabs", createTabOption);
router.put("/tabs/:id", updateTabOption);
router.delete("/tabs/:id", deleteTabOption);

// ======================================================
// PEOPLE FILTERS
// ======================================================

// Department
router.get("/people/departments", getPeopleDepartments);
router.post("/people/departments", createPeopleDepartmentOption);
router.put("/people/departments/:id", updatePeopleDepartmentOption);
router.delete("/people/departments/:id", deletePeopleDepartmentOption);

// Management Level
router.get("/people/management-levels", getPeopleManagementLevels);
router.post("/people/management-levels", createPeopleManagementLevelOption);
router.put("/people/management-levels/:id", updatePeopleManagementLevelOption);
router.delete("/people/management-levels/:id", deletePeopleManagementLevelOption);

// Education Degrees
router.get("/people/education-degrees", getEducationDegrees);
router.post("/people/education-degrees", createEducationDegreeOption);
router.put("/people/education-degrees/:id", updateEducationDegreeOption);
router.delete("/people/education-degrees/:id", deleteEducationDegreeOption);

// ======================================================
// EXISTING COMPANY SIGNALS AND NEWS OPTIONS
// ======================================================

router.get("/company-options", getCompanyOptions);
router.get("/company-options/:type", getCompanyOptionByType);

router.post("/company-options/:type", createCompanyOption);
router.put("/company-options/:type/:id", updateCompanyOption);
router.delete("/company-options/:type/:id", deleteCompanyOption);


// Company Industry Include / Exclude

router.get(
  "/company/industry/:type",
  getCompanyIndustries
);

router.post(
  "/company/industry/:type",
  createCompanyIndustry
);

router.put(
  "/company/industry/:type/:id",
  updateCompanyIndustry
);

router.delete(
  "/company/industry/:type/:id",
  deleteCompanyIndustry
);
// Company Type Include / Exclude

router.get(
  "/company/type/:type",
  getCompanyTypesHandler
);

router.post(
  "/company/type/:type",
  createCompanyTypeHandler
);

router.put(
  "/company/type/:type/:id",
  updateCompanyTypeHandler
);

router.delete(
  "/company/type/:type/:id",
  deleteCompanyTypeHandler
);

// Company MX Include / Exclude

router.get(
  "/company/mx/:type",
  getCompanyMxHandler
);

router.post(
  "/company/mx/:type",
  createCompanyMxHandler
);

router.put(
  "/company/mx/:type/:id",
  updateCompanyMxHandler
);

router.delete(
  "/company/mx/:type/:id",
  deleteCompanyMxHandler
);

router.get("/company/last-funding-type/:type", getCompanyLastFundingTypesHandler);

router.post("/company/last-funding-type/:type", createCompanyLastFundingTypeHandler);

router.put("/company/last-funding-type/:type/:id", updateCompanyLastFundingTypeHandler);

router.delete("/company/last-funding-type/:type/:id", deleteCompanyLastFundingTypeHandler);

export default router;
