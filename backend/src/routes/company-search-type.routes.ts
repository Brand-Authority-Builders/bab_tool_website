
import { Router } from "express";

import {
  getCompanySearchTypeOptions,
  createCompanySearchTypeOption,
  updateCompanySearchTypeOption,
  deleteCompanySearchTypeOption,
} from "../controllers/company-search-type.controller";

const router = Router();

// No authentication: options are global and shared.

router.get("/:type", getCompanySearchTypeOptions);
router.post("/:type", createCompanySearchTypeOption);
router.put("/:type/:id", updateCompanySearchTypeOption);
router.delete("/:type/:id", deleteCompanySearchTypeOption);

export default router;
