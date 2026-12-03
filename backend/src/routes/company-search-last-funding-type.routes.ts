
import { Router } from "express";

import {
  getCompanySearchFundingTypeOptions,
  createCompanySearchFundingTypeOption,
  updateCompanySearchFundingTypeOption,
  deleteCompanySearchFundingTypeOption,
} from "../controllers/company-search-last-funding-type.controller";

const router = Router();

// Global shared options. No authentication middleware.

router.get("/:type", getCompanySearchFundingTypeOptions);
router.post("/:type", createCompanySearchFundingTypeOption);
router.put("/:type/:id", updateCompanySearchFundingTypeOption);
router.delete("/:type/:id", deleteCompanySearchFundingTypeOption);

export default router;
