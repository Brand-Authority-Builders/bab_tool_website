
import { Router } from "express";

import {
  getCompanySearchMxOptions,
  createCompanySearchMxOption,
  updateCompanySearchMxOption,
  deleteCompanySearchMxOption,
} from "../controllers/company-search-mx.controller";

const router = Router();

// Global shared options. No authentication middleware.

router.get("/:type", getCompanySearchMxOptions);
router.post("/:type", createCompanySearchMxOption);
router.put("/:type/:id", updateCompanySearchMxOption);
router.delete("/:type/:id", deleteCompanySearchMxOption);

export default router;
