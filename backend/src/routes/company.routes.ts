
// import { Router } from "express";
// import { searchCompanies } from "../controllers/company.controller";

// const router = Router();

// router.post("/search", searchCompanies);

// export default router;



import { Router } from "express";
import { searchCompanies } from "../controllers/company.controller";
import { searchAccessMiddleware } from "../middleware/searchAccess.middleware";

const router = Router();

router.post("/search", ...searchAccessMiddleware, searchCompanies);

export default router;