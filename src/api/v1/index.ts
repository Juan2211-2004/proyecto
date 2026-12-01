import { Router } from "express";
import authorRoutes from "../../modules/authors/author.routes";
import bookRoutes from "../../modules/books/book.routes";
import loanRoutes from "../../modules/loans/loan.routes";

const router = Router();

router.use("/authors", authorRoutes);
router.use("/books", bookRoutes);
router.use("/loans", loanRoutes);

export default router;
