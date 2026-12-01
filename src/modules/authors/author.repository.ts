import { Collection, ObjectId, UpdateFilter } from "mongodb";
import { getDb } from "../../config/database";
import { Author } from "./author.model";
import { Paginated, Pagination } from "../../shared/utils/validators";

export class AuthorRepository {

    private collection(): Collection<Author> {
        return getDb().collection<Author>("authors");
    }

    async create(data: Omit<Author, "_id">): Promise<Author> {
        const result = await this.collection().insertOne(data as Author);
        return { _id: result.insertedId, ...data };
    }

    async findAll(pagination: Pagination): Promise<Paginated<Author>> {
        const [data, total] = await Promise.all([
            this.collection().find().sort({ name: 1 }).skip(pagination.skip).limit(pagination.limit).toArray(),
            this.collection().countDocuments(),
        ]);
        return { data, total };
    }

    async findById(id: ObjectId): Promise<Author | null> {
        return this.collection().findOne({ _id: id });
    }

    async update(id: ObjectId, changes: Partial<Author>, unset: string[] = []): Promise<Author | null> {
        const update: UpdateFilter<Author> = { $set: changes };
        if (unset.length > 0) {
            update.$unset = Object.fromEntries(unset.map((field) => [field, ""])) as Record<string, "">;
        }
        return this.collection().findOneAndUpdate({ _id: id }, update, { returnDocument: "after" });
    }

    async delete(id: ObjectId): Promise<boolean> {
        const result = await this.collection().deleteOne({ _id: id });
        return result.deletedCount === 1;
    }
}
