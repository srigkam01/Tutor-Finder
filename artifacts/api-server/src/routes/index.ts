import { Router, type IRouter, type ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import healthRouter from "./health";
import authRouter from "./auth";
import tutorsRouter from "./tutors";
import reviewsRouter from "./reviews";
import adminRouter from "./admin";
import metaRouter from "./meta";
import storageRouter from "./storage";
import invitesRouter from "./invites";
import verificationsRouter from "./verifications";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(tutorsRouter);
router.use(reviewsRouter);
router.use(adminRouter);
router.use(metaRouter);
router.use(storageRouter);
router.use(invitesRouter);
router.use(verificationsRouter);

const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    req.log?.warn({ err: err.issues }, "Validation error");
    res.status(400).json({ error: "Validation error", issues: err.issues });
    return;
  }
  req.log?.error({ err }, "Unhandled route error");
  res.status(500).json({ error: "Internal server error" });
};

router.use(errorHandler);

export default router;
