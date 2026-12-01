import { Collection, Filter, ObjectId, UpdateFilter } from "mongodb";
import { getDb } from "../../config/database";
import { Book, BookFilter } from "./book.model";
import { Paginated, Pagination } from "../../shared/utils/validators";

export class BookRepository {

    private collection(): Collection<Book> {
        return getDb().collection<Book>("books");
    }

    async create(data: Omit<Book, "_id">): Promise<Book> {
        const result = await this.collection().insertOne(data as Book);
        return { _id: result.insertedId, ...data };
    }

    async findAll(filter: BookFilter, pagination: Pagination): Promise<Paginated<Book>> {
        const query: Filter<Book> = {};
        if (filter.available !== undefined) query.available = filter.available;
        if (filter.authorId !== undefined) query.authorId = filter.authorId;

        const [data, total] = await Promise.all([
            this.collection().find(query).sort({ title: 1 }).skip(pagination.skip).limit(pagination.limit).toArray(),
            this.collection().countDocuments(query),
        ]);
        return { data, total };
    }

    async findById(id: ObjectId): Promise<Book | null> {
        return this.collection().findOne({ _id: id });
    }

    async findByIsbn(isbn: string): Promise<Book | null> {
        return this.collection().findOne({ isbn });
    }

    async countByAuthor(authorId: ObjectId): Promise<number> {
        return this.collection().countDocuments({ authorId });
    }

    async update(id: ObjectId, changes: Partial<Book>, unset: string[] = []): Promise<Book | null> {
        const update: UpdateFilter<Book> = { $set: changes };
        if (unset.length > 0) {
            update.$unset = Object.fromEntries(unset.map((field) => [field, ""])) as Record<string, "">;
        }
        return this.collection().findOneAndUpdate({ _id: id }, update, { returnDocument: "after" });
    }

    /**
     * Marca el libro como prestado SOLO si está disponible, en una sola operación atómica.
     * Si dos personas lo piden a la vez, solo una lo consigue (la otra recibe null).
     */
    async reserveIfAvailable(id: ObjectId): Promise<Book | null> {
        return this.collection().findOneAndUpdate(
            { _id: id, available: true },
            { $set: { available: false, updatedAt: new Date() } },
            { returnDocument: "after" }
        );
    }

    async setAvailable(id: ObjectId, available: boolean): Promise<void> {
        await this.collection().updateOne({ _id: id }, { $set: { available, updatedAt: new Date() } });
    }

    async delete(id: ObjectId): Promise<boolean> {
        const result = await this.collection().deleteOne({ _id: id });
        return result.deletedCount === 1;
    }
}
