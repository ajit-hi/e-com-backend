import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import z from "zod";

export const authRouter = Router();

const createUserSchema = z.object({
  first_name: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "First name is required"
          : "First name should be string",
    })
    .min(2, "First name should contain atleast 2 characters"),
  last_name: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Last name is required"
          : "Last name should be a string",
    })
    .min(1, "Last name is required"),
  email: z
    .email({
      error: (issue) => (issue.input === undefined ? "Email is required" : ""),
    })
    .nonempty("Email is required"),
  password: z
    .string("Password is required")
    .min(4, "Password must be at least 4 characters long"),
});

type CreateUserBody = z.infer<typeof createUserSchema>;

async function validateUserData(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const result = createUserSchema.safeParse(req.body);
  if (!result.success) {
    const { fieldErrors } = z.flattenError(result.error);
    res.status(400).json({
      errors: fieldErrors,
    });
  } else {
    next();
  }
}

authRouter.post(
  "/create-user",
  validateUserData,
  async (req: Request, res: Response) => {
    res.end("ho ho ho!");
  },
);
