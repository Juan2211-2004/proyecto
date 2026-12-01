import { Request, Response } from "express";
import { AuthorService } from "./author.service";
import { parsePagination } from "../../shared/utils/validators";

export class AuthorController {

    private readonly authorService = new AuthorService();

    create = async (req: Request, res: Response): Promise<void> => {
        const author = await this.authorService.create(req.body);
        res.status(201).json(author);
    };

    findAll = async (req: Request, res: Response): Promise<void> => {
        const { data, total } = await this.authorService.findAll(parsePagination(req.query));
        res.setHeader("X-Total-Count", String(total));
        res.status(200).json(data);
    };

    findById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const author = await this.authorService.findById(req.params.id);
        res.status(200).json(author);
    };

    findBooks = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const { data, total } = await this.authorService.findBooks(req.params.id, parsePagination(req.query));
        res.setHeader("X-Total-Count", String(total));
        res.status(200).json(data);
    };

    update = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const author = await this.authorService.update(req.params.id, req.body);
        res.status(200).json(author);
    };

    delete = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        await this.authorService.delete(req.params.id);
        res.status(204).send();
    };
}
