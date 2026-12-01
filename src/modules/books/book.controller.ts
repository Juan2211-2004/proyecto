import { Request, Response } from "express";
import { BookService } from "./book.service";
import { parseBooleanQuery, parsePagination } from "../../shared/utils/validators";

export class BookController {

    private readonly bookService = new BookService();

    create = async (req: Request, res: Response): Promise<void> => {
        const book = await this.bookService.create(req.body);
        res.status(201).json(book);
    };

    /** GET /books?available=true&authorId=...&page=1&limit=10 */
    findAll = async (req: Request, res: Response): Promise<void> => {
        const filter = {
            available: parseBooleanQuery(req.query.available, "available"),
            authorId: BookService.parseAuthorFilter(req.query.authorId),
        };
        const { data, total } = await this.bookService.findAll(filter, parsePagination(req.query));
        res.setHeader("X-Total-Count", String(total));
        res.status(200).json(data);
    };

    findById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const book = await this.bookService.findById(req.params.id);
        res.status(200).json(book);
    };

    update = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const book = await this.bookService.update(req.params.id, req.body);
        res.status(200).json(book);
    };

    delete = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        await this.bookService.delete(req.params.id);
        res.status(204).send();
    };
}
