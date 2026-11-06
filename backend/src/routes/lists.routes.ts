
import { Router } from "express";

import {
  fetchLists,
  createNewList,
  fetchListDetails,
  saveProfiles,
  removeSavedProfile,
  removeList,
  updateListName,
} from "../controllers/lists.controller";

import { requireSupabaseAuth } from "../middleware/requireSupabaseAuth";

const router = Router();

router.use(requireSupabaseAuth);

router.get("/", fetchLists);
router.post("/", createNewList);

router.get("/:listId", fetchListDetails);
router.put("/:listId", updateListName);

router.post("/:listId/profiles", saveProfiles);

router.delete(
  "/:listId/profiles/:profileId",
  removeSavedProfile
);

router.delete("/:listId", removeList);

export default router;
