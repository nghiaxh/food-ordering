import { Router } from "express";
import { badRequest } from "../../lib/errors.js";
import { requireRole } from "../../middleware/auth.js";
import * as favoriteService from "./service.js";
const idParam = (raw) => {
    const id = Number(raw);
    if (!Number.isInteger(id) || id <= 0)
        throw badRequest("ID không hợp lệ");
    return id;
};
export const favoriteRouter = Router();
favoriteRouter.use(requireRole("CUSTOMER"));
favoriteRouter.get("/", async (req, res) => {
    res.json(await favoriteService.listFavorites(req.user.email));
});
favoriteRouter.post("/:foodId", async (req, res) => {
    res.json(await favoriteService.addFavorite(req.user.email, idParam(req.params.foodId)));
});
favoriteRouter.delete("/:foodId", async (req, res) => {
    await favoriteService.removeFavorite(req.user.email, idParam(req.params.foodId));
    res.json({});
});
