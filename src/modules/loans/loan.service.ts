import { ObjectId } from "mongodb";
import { Loan, LoanDTO, LoanFilter } from "./loan.model";
import { LoanRepository } from "./loan.repository";
import { BookRepository } from "../books/book.repository";
import { BadRequestError, ConflictError, NotFoundError } from "../../shared/errors/AppError";
import {
    Paginated,
    Pagination,
    requireBoolean,
    requireDate,
    requireString,
    toObjectId,
} from "../../shared/utils/validators";

export class LoanService {

    private readonly loanRepository = new LoanRepository();
    private readonly bookRepository = new BookRepository();

    /**
     * Regla de negocio: el libro debe existir y estar disponible.
     * Al prestarlo pasa a available: false.
     */
    async create(data: LoanDTO): Promise<Loan> {
        const bookId = toObjectId(data?.bookId, "bookId");
        const userName = requireString(data?.userName, "userName");
        const loanDate = requireDate(data?.loanDate, "loanDate");
        if (data?.returned !== undefined && requireBoolean(data.returned, "returned")) {
            throw new BadRequestError("Un préstamo se registra activo; para devolverlo usa PUT con returned: true");
        }
        if (data?.returnDate !== undefined) {
            throw new BadRequestError("La 'returnDate' se asigna al devolver el libro, no al registrar el préstamo");
        }

        // Reserva atómica: solo cambia a false si estaba en true
        const reserved = await this.bookRepository.reserveIfAvailable(bookId);
        if (!reserved) {
            const book = await this.bookRepository.findById(bookId);
            if (!book) {
                throw new NotFoundError("El libro indicado (bookId) no existe");
            }
            throw new ConflictError("El libro no está disponible: ya se encuentra prestado");
        }

        const now = new Date();
        try {
            return await this.loanRepository.create({
                bookId,
                userName,
                loanDate,
                returned: false,
                createdAt: now,
                updatedAt: now,
            });
        } catch (error) {
            // Si no se pudo guardar el préstamo, se libera el libro
            await this.bookRepository.setAvailable(bookId, true);
            throw error;
        }
    }

    async findAll(filter: LoanFilter, pagination: Pagination): Promise<Paginated<Loan>> {
        return this.loanRepository.findAll(filter, pagination);
    }

    async findById(id: string): Promise<Loan> {
        const loan = await this.loanRepository.findById(toObjectId(id));
        if (!loan) {
            throw new NotFoundError("Préstamo no encontrado");
        }
        return loan;
    }

    /**
     * Regla de negocio: al marcar returned: true se asigna la returnDate
     * (la enviada o la fecha actual) y el libro vuelve a available: true.
     */
    async update(id: string, data: LoanDTO): Promise<Loan> {
        const objectId = toObjectId(id);
        const current = await this.loanRepository.findById(objectId);
        if (!current) {
            throw new NotFoundError("Préstamo no encontrado");
        }

        if (data?.bookId !== undefined) {
            throw new BadRequestError("No se puede cambiar el libro de un préstamo; elimínalo y registra uno nuevo");
        }

        const changes: Partial<Loan> = {};
        if (data?.userName !== undefined) changes.userName = requireString(data.userName, "userName");
        if (data?.loanDate !== undefined) changes.loanDate = requireDate(data.loanDate, "loanDate");

        const returned = data?.returned === undefined ? undefined : requireBoolean(data.returned, "returned");
        const returnDate = data?.returnDate === undefined ? undefined : requireDate(data.returnDate, "returnDate");

        if (current.returned && returned === false) {
            throw new BadRequestError("Un préstamo devuelto no se puede volver a abrir; registra un préstamo nuevo");
        }
        if (!current.returned && returned !== true && returnDate !== undefined) {
            throw new BadRequestError("Para asignar 'returnDate' envía también returned: true");
        }

        const isReturning = !current.returned && returned === true;
        const finalLoanDate = changes.loanDate ?? current.loanDate;
        const finalReturnDate = isReturning ? (returnDate ?? new Date()) : (returnDate ?? current.returnDate);
        if (finalReturnDate && finalReturnDate < finalLoanDate) {
            throw new BadRequestError("La 'returnDate' no puede ser anterior a la 'loanDate'");
        }
        if (current.returned && returnDate !== undefined) changes.returnDate = returnDate;

        if (!isReturning && Object.keys(changes).length === 0) {
            throw new BadRequestError("No se enviaron campos para actualizar");
        }
        changes.updatedAt = new Date();

        if (isReturning) {
            changes.returnDate = finalReturnDate;
            const updated = await this.loanRepository.markReturned(objectId, changes);
            if (!updated) {
                throw new ConflictError("El préstamo ya había sido devuelto");
            }
            await this.bookRepository.setAvailable(current.bookId, true);
            return updated;
        }

        const updated = await this.loanRepository.update(objectId, changes);
        if (!updated) {
            throw new NotFoundError("Préstamo no encontrado");
        }
        return updated;
    }

    /** Si se elimina un préstamo activo, el libro queda disponible otra vez. */
    async delete(id: string): Promise<void> {
        const objectId = toObjectId(id);
        const loan = await this.loanRepository.findById(objectId);
        if (!loan) {
            throw new NotFoundError("Préstamo no encontrado");
        }
        await this.loanRepository.delete(objectId);
        if (!loan.returned) {
            await this.bookRepository.setAvailable(loan.bookId, true);
        }
    }

    static parseBookFilter(value: unknown): ObjectId | undefined {
        return value === undefined ? undefined : toObjectId(value, "bookId");
    }
}
