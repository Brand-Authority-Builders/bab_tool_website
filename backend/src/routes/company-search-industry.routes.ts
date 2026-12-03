
import { Router } from "express";

import {
  getCompanySearchIndustryOptions,
  createCompanySearchIndustryOption,
  updateCompanySearchIndustryOption,
  deleteCompanySearchIndustryOption,
} from "../controllers/company-search-industry.controller";

const router = Router();

// Public GET routes
router.get("/:type", getCompanySearchIndustryOptions);

// Public CRUD routes
router.post("/:type", createCompanySearchIndustryOption);
router.put("/:type/:id", updateCompanySearchIndustryOption);
router.delete("/:type/:id", deleteCompanySearchIndustryOption);

export default router;
