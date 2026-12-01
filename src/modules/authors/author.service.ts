import { ObjectId } from "mongodb";
import { Author, AuthorDTO } from "./author.model";
import { AuthorRepository } from "./author.repository";
import { BookRepository } from "../books/book.repository";
import { Book } from "../books/book.model";
import { BadRequestError, ConflictError, NotFoundError } from "../../shared/errors/AppError";
import {
    Paginated,
    Pagination,
    optionalPositiveInt,
    requireString,
    toObjectId,
} from "../../shared/utils/validators";

export class AuthorService {

    private readonly authorRepository = new AuthorRepository();
    private readonly bookRepository = new BookRepository();

    async create(data: AuthorDTO): Promise<Author> {
        const name = requireString(data?.name, "name");
        const nationality = requireString(data?.nationality, "nationality");
        const birthYear = optionalPositiveInt(data?.birthYear, "birthYear");

        const now = new Date();
        return this.authorRepository.create({
            name,
            nationality,
            ...(birthYear !== undefined ? { birthYear } : {}),
            createdAt: now,
            updatedAt: now,
        });
    }

    async findAll(pagination: Pagination): Promise<Paginated<Author>> {
        return this.authorRepository.findAll(pagination);
    }

    async findById(id: string): Promise<Author> {
        const author = await this.authorRepository.findById(toObjectId(id));
        if (!author) {
            throw new NotFoundError("Autor no encontrado");
        }
        return author;
    }

    /** Usado por el módulo de libros para validar la relación. */
    async ensureExists(id: ObjectId): Promise<void> {
        const author = await this.authorRepository.findById(id);
        if (!author) {
            throw new NotFoundError("El autor indicado (authorId) no existe");
        }
    }

    /** Extra: GET /authors/:id/books */
    async findBooks(id: string, pagination: Pagination): Promise<Paginated<Book>> {
        const author = await this.findById(id);
        return this.bookRepository.findAll({ authorId: author._id }, pagination);
    }

    async update(id: string, data: AuthorDTO): Promise<Author> {
        const objectId = toObjectId(id);
        const changes: Partial<Author> = {};
        const unset: string[] = [];

        if (data?.name !== undefined) changes.name = requireString(data.name, "name");
        if (data?.nationality !== undefined) changes.nationality = requireString(data.nationality, "nationality");
        if (data?.birthYear !== undefined) {
            const birthYear = optionalPositiveInt(data.birthYear, "birthYear");
            if (birthYear === undefined) unset.push("birthYear");
            else changes.birthYear = birthYear;
        }

        if (Object.keys(changes).length === 0 && unset.length === 0) {
            throw new BadRequestError("No se enviaron campos para actualizar");
        }
        changes.updatedAt = new Date();

        const updated = await this.authorRepository.update(objectId, changes, unset);
        if (!updated) {
            throw new NotFoundError("Autor no encontrado");
        }
        return updated;
    }

    /** Regla de negocio: no se puede eliminar un autor que tenga libros asociados. */
    async delete(id: string): Promise<void> {
        const objectId = toObjectId(id);
        const author = await this.authorRepository.findById(objectId);
        if (!author) {
            throw new NotFoundError("Autor no encontrado");
        }

        const booksCount = await this.bookRepository.countByAuthor(objectId);
        if (booksCount > 0) {
            throw new ConflictError(
                `No se puede eliminar el autor porque tiene ${booksCount} libro(s) asociado(s)`
            );
        }

        await this.authorRepository.delete(objectId);
    }
}
