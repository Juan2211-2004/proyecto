import { ObjectId } from "mongodb";
import { Book, BookDTO, BookFilter } from "./book.model";
import { BookRepository } from "./book.repository";
import { AuthorService } from "../authors/author.service";
import { LoanRepository } from "../loans/loan.repository";
import { BadRequestError, ConflictError, NotFoundError } from "../../shared/errors/AppError";
import {
    Paginated,
    Pagination,
    optionalInt,
    requireBoolean,
    requireString,
    toObjectId,
} from "../../shared/utils/validators";

export class BookService {

    private readonly bookRepository = new BookRepository();
    private readonly authorService = new AuthorService();
    private readonly loanRepository = new LoanRepository();

    async create(data: BookDTO): Promise<Book> {
        const title = requireString(data?.title, "title");
        const isbn = requireString(data?.isbn, "isbn");
        const authorId = toObjectId(data?.authorId, "authorId");
        const year = optionalInt(data?.year, "year");
        const available = data?.available === undefined ? true : requireBoolean(data.available, "available");

        // Relación: el autor debe existir
        await this.authorService.ensureExists(authorId);
        // ISBN único
        await this.ensureIsbnIsFree(isbn);

        const now = new Date();
        return this.bookRepository.create({
            title,
            isbn,
            authorId,
            ...(year !== undefined ? { year } : {}),
            available,
            createdAt: now,
            updatedAt: now,
        });
    }

    async findAll(filter: BookFilter, pagination: Pagination): Promise<Paginated<Book>> {
        return this.bookRepository.findAll(filter, pagination);
    }

    async findById(id: string): Promise<Book> {
        const book = await this.bookRepository.findById(toObjectId(id));
        if (!book) {
            throw new NotFoundError("Libro no encontrado");
        }
        return book;
    }

    async update(id: string, data: BookDTO): Promise<Book> {
        const objectId = toObjectId(id);
        const current = await this.bookRepository.findById(objectId);
        if (!current) {
            throw new NotFoundError("Libro no encontrado");
        }

        const changes: Partial<Book> = {};
        const unset: string[] = [];

        if (data?.title !== undefined) changes.title = requireString(data.title, "title");
        if (data?.isbn !== undefined) {
            const isbn = requireString(data.isbn, "isbn");
            if (isbn !== current.isbn) await this.ensureIsbnIsFree(isbn);
            changes.isbn = isbn;
        }
        if (data?.authorId !== undefined) {
            const authorId = toObjectId(data.authorId, "authorId");
            await this.authorService.ensureExists(authorId);
            changes.authorId = authorId;
        }
        if (data?.year !== undefined) {
            const year = optionalInt(data.year, "year");
            if (year === undefined) unset.push("year");
            else changes.year = year;
        }
        if (data?.available !== undefined) {
            const available = requireBoolean(data.available, "available");
            const activeLoans = await this.loanRepository.countActiveByBook(objectId);
            if (available && activeLoans > 0) {
                throw new ConflictError(
                    "El libro tiene un préstamo activo; para dejarlo disponible registra la devolución del préstamo"
                );
            }
            changes.available = available;
        }

        if (Object.keys(changes).length === 0 && unset.length === 0) {
            throw new BadRequestError("No se enviaron campos para actualizar");
        }
        changes.updatedAt = new Date();

        const updated = await this.bookRepository.update(objectId, changes, unset);
        if (!updated) {
            throw new NotFoundError("Libro no encontrado");
        }
        return updated;
    }

    /** No se puede eliminar un libro que está prestado en este momento. */
    async delete(id: string): Promise<void> {
        const objectId = toObjectId(id);
        const book = await this.bookRepository.findById(objectId);
        if (!book) {
            throw new NotFoundError("Libro no encontrado");
        }
        const activeLoans = await this.loanRepository.countActiveByBook(objectId);
        if (activeLoans > 0) {
            throw new ConflictError("No se puede eliminar el libro porque tiene un préstamo activo");
        }
        await this.bookRepository.delete(objectId);
    }

    private async ensureIsbnIsFree(isbn: string): Promise<void> {
        const existing = await this.bookRepository.findByIsbn(isbn);
        if (existing) {
            throw new ConflictError(`Ya existe un libro con el ISBN ${isbn}`);
        }
    }

    /** Expuesto para que el controlador convierta ?authorId= en ObjectId. */
    static parseAuthorFilter(value: unknown): ObjectId | undefined {
        return value === undefined ? undefined : toObjectId(value, "authorId");
    }
}
