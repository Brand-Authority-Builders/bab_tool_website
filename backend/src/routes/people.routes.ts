import { Router } from "express";
import { searchPeople } from "../controllers/people.controller";

const router = Router();

router.post("/search", searchPeople);

export default router;