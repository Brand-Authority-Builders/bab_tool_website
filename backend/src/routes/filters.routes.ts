import { Router } from "express";
import { getIndustries, getCompanySizes } from "../controllers/filters.controller";
import { getSeniorities } from "../controllers/filters.controller";
import { getJobFunctions } from "../controllers/filters.controller";


const router = Router();

router.get("/industries", getIndustries);
router.get("/company-sizes", getCompanySizes);
router.get("/seniorities", getSeniorities);
router.get("/job-functions", getJobFunctions);

export default router;