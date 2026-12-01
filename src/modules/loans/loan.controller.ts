import { Request, Response } from "express";
import { LoanService } from "./loan.service";
import { parseBooleanQuery, parsePagination } from "../../shared/utils/validators";

export class LoanController {

    private readonly loanService = new LoanService();

    create = async (req: Request, res: Response): Promise<void> => {
        const loan = await this.loanService.create(req.body);
        res.status(201).json(loan);
    };

    /** GET /loans?returned=false&bookId=...&page=1&limit=10 */
    findAll = async (req: Request, res: Response): Promise<void> => {
        const filter = {
            returned: parseBooleanQuery(req.query.returned, "returned"),
            bookId: LoanService.parseBookFilter(req.query.bookId),
        };
        const { data, total } = await this.loanService.findAll(filter, parsePagination(req.query));
        res.setHeader("X-Total-Count", String(total));
        res.status(200).json(data);
    };

    /** Extra: GET /loans/active (préstamos con returned: false) */
    findActive = async (req: Request, res: Response): Promise<void> => {
        const { data, total } = await this.loanService.findAll({ returned: false }, parsePagination(req.query));
        res.setHeader("X-Total-Count", String(total));
        res.status(200).json(data);
    };

    findById = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const loan = await this.loanService.findById(req.params.id);
        res.status(200).json(loan);
    };

    update = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        const loan = await this.loanService.update(req.params.id, req.body);
        res.status(200).json(loan);
    };

    delete = async (req: Request<{ id: string }>, res: Response): Promise<void> => {
        await this.loanService.delete(req.params.id);
        res.status(204).send();
    };
}
