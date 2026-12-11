import "dotenv";
import express, { Router } from "express";
import { authRouter } from "./modules/auth";

const router = Router();

router.use("/auth", authRouter);

const app = express();

app.use(express.json());
app.use(router);

app.listen(8000, (error) => {
  console.error(error);
  if (!error) {
    console.log("listening on port: 8000");
  }
});
