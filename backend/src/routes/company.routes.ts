
import { Router } from "express";
import { searchCompanies } from "../controllers/company.controller";

const router = Router();

router.post("/search", searchCompanies);

export default router;
