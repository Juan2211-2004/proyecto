import { Collection, Filter, ObjectId } from "mongodb";
import { getDb } from "../../config/database";
import { Loan, LoanFilter } from "./loan.model";
import { Paginated, Pagination } from "../../shared/utils/validators";

export class LoanRepository {

    private collection(): Collection<Loan> {
        return getDb().collection<Loan>("loans");
    }

    async create(data: Omit<Loan, "_id">): Promise<Loan> {
        const result = await this.collection().insertOne(data as Loan);
        return { _id: result.insertedId, ...data };
    }

    async findAll(filter: LoanFilter, pagination: Pagination): Promise<Paginated<Loan>> {
        const query: Filter<Loan> = {};
        if (filter.returned !== undefined) query.returned = filter.returned;
        if (filter.bookId !== undefined) query.bookId = filter.bookId;

        const [data, total] = await Promise.all([
            this.collection().find(query).sort({ loanDate: -1 }).skip(pagination.skip).limit(pagination.limit).toArray(),
            this.collection().countDocuments(query),
        ]);
        return { data, total };
    }

    async findById(id: ObjectId): Promise<Loan | null> {
        return this.collection().findOne({ _id: id });
    }

    async countActiveByBook(bookId: ObjectId): Promise<number> {
        return this.collection().countDocuments({ bookId, returned: false });
    }

    async update(id: ObjectId, changes: Partial<Loan>): Promise<Loan | null> {
        return this.collection().findOneAndUpdate({ _id: id }, { $set: changes }, { returnDocument: "after" });
    }

    /**
     * Marca el préstamo como devuelto SOLO si seguía activo (operación atómica),
     * así una doble petición no "devuelve" el libro dos veces.
     */
    async markReturned(id: ObjectId, changes: Partial<Loan>): Promise<Loan | null> {
        return this.collection().findOneAndUpdate(
            { _id: id, returned: false },
            { $set: { ...changes, returned: true } },
            { returnDocument: "after" }
        );
    }

    async delete(id: ObjectId): Promise<boolean> {
        const result = await this.collection().deleteOne({ _id: id });
        return result.deletedCount === 1;
    }
}
