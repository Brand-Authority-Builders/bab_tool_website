// import { Router } from "express";
// import { searchPeople } from "../controllers/people.controller";

// const router = Router();

// router.post("/search", searchPeople);

// export default router;

import { Router } from "express";
import { searchPeople } from "../controllers/people.controller";
import { searchAccessMiddleware } from "../middleware/searchAccess.middleware";

const router = Router();

router.post("/search", ...searchAccessMiddleware, searchPeople);

export default router;