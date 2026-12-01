import { ObjectId } from "mongodb";

/** Documento tal como se guarda en la colección "loans". */
export interface Loan {
    _id?: ObjectId;
    bookId: ObjectId; // referencia a books._id
    userName: string;
    loanDate: Date;
    returnDate?: Date;
    returned: boolean;
    createdAt: Date;
    updatedAt: Date;
}

/** Lo que el cliente puede enviar. */
export interface LoanDTO {
    bookId?: unknown;
    userName?: unknown;
    loanDate?: unknown;
    returnDate?: unknown;
    returned?: unknown;
}

/** Filtros del listado: GET /loans?returned=false&bookId=... */
export interface LoanFilter {
    returned?: boolean;
    bookId?: ObjectId;
}
